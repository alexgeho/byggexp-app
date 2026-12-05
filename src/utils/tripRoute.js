// Körjournal — route control (owner 05.12, variant A): a trip order can carry
// a planned route «Från → Till» (project.tripRoute: the road as [lat, lng]
// points and an allowed deviation in km). While a GPS trip runs on such an
// order, every accepted fix is checked against the route; leaving the
// corridor and coming back are events the server turns into a push and an
// e-mail to the boss. Only the part driven outside the corridor is kept (for
// the red piece on the admin's map); the rest of the route is never stored.
//
// Pure functions, testable without a phone.

import { distanceMeters } from "./tripDistance";
import { round1 } from "./parseDecimal";

const EARTH_RADIUS_M = 6371000;
const toRadians = (deg) => (deg * Math.PI) / 180;

// Two fixes in a row outside (inside) the corridor before it counts: one odd
// fix is the GPS, not the car.
export const ROUTE_CONFIRM_FIXES = 2;
// Back inside only well within the corridor, so a car driving along its edge
// doesn't flip the state (and the boss's phone) back and forth.
const RETURN_FACTOR = 0.8;
// The kept piece outside the corridor: a point every 100 m, at most 300.
const TRACK_STEP_M = 100;
const TRACK_MAX_POINTS = 300;
// Events waiting to be sent (no network in a tunnel): the newest 20.
const MAX_PENDING_EVENTS = 20;
const DEFAULT_CORRIDOR_KM = 2;
const MAX_ROUTE_POINTS = 2000;

// project.tripRoute → the route the trip carries, or null when the order has
// no usable route.
export const routeFromProject = (project) => {
  const route = project?.tripRoute;
  const points = Array.isArray(route?.points)
    ? route.points
        .map((p) => [Number(p?.[0]), Number(p?.[1])])
        .filter(([lat, lng]) => Number.isFinite(lat) && Number.isFinite(lng))
        .slice(0, MAX_ROUTE_POINTS)
    : [];
  if (points.length < 2) return null;
  const km = Number(route?.corridorKm);
  const corridorKm = Number.isFinite(km) && km > 0 ? km : DEFAULT_CORRIDOR_KM;
  return {
    projectId: String(project?._id || project?.id || ""),
    corridorM: corridorKm * 1000,
    points,
    outside: false,
    streak: 0,
    outsideSince: null,
    deviationMeters: 0,
    deviationMs: 0,
    maxDistanceM: 0,
    track: [],
    pendingEvents: [],
  };
};

// Metres from a point to the segment a–b (local flat projection: fine for
// the few km a corridor is about).
const toSegmentMeters = (p, a, b) => {
  const lat0 = toRadians(p.latitude);
  const x = (lng) => toRadians(lng) * Math.cos(lat0) * EARTH_RADIUS_M;
  const y = (lat) => toRadians(lat) * EARTH_RADIUS_M;
  const px = x(p.longitude);
  const py = y(p.latitude);
  const ax = x(a[1]);
  const ay = y(a[0]);
  const bx = x(b[1]);
  const by = y(b[0]);
  const dx = bx - ax;
  const dy = by - ay;
  const len2 = dx * dx + dy * dy;
  const t = len2 > 0 ? ((px - ax) * dx + (py - ay) * dy) / len2 : 0;
  const k = Math.max(0, Math.min(1, t));
  return Math.hypot(px - (ax + k * dx), py - (ay + k * dy));
};

// Metres from the fix to the nearest point of the route.
export const distanceToRouteMeters = (fix, points) => {
  if (!Array.isArray(points) || points.length === 0) return Infinity;
  if (points.length === 1)
    return distanceMeters(fix, {
      latitude: points[0][0],
      longitude: points[0][1],
    });
  let best = Infinity;
  for (let i = 1; i < points.length; i += 1) {
    const d = toSegmentMeters(fix, points[i - 1], points[i]);
    if (d < best) best = d;
  }
  return best;
};

const pushEvent = (route, event) => ({
  ...route,
  pendingEvents: [...(route.pendingEvents || []), event].slice(
    -MAX_PENDING_EVENTS,
  ),
});

const addTrackPoint = (track, fix, force = false) => {
  const list = Array.isArray(track) ? track : [];
  const point = [fix.latitude, fix.longitude];
  const last = list[list.length - 1];
  if (
    !force &&
    last &&
    distanceMeters(fix, { latitude: last[0], longitude: last[1] }) <
      TRACK_STEP_M
  )
    return list;
  if (list.length >= TRACK_MAX_POINTS) return list;
  return [...list, point];
};

// One accepted fix (and the metres it added) onto the route state. Returns
// the next route state; leaving and coming back queue an event in
// pendingEvents.
export const routeStep = (route, fix, meters = 0) => {
  if (!route || !fix) return route;
  const distance = distanceToRouteMeters(fix, route.points);
  const beyond = distance > route.corridorM;
  const within = distance <= route.corridorM * RETURN_FACTOR;
  let next = route;

  if (route.outside) {
    next = {
      ...next,
      deviationMeters: (Number(next.deviationMeters) || 0) + (meters || 0),
      maxDistanceM: Math.max(Number(next.maxDistanceM) || 0, distance),
      track: addTrackPoint(next.track, fix),
    };
    const streak = within ? (Number(route.streak) || 0) + 1 : 0;
    if (streak < ROUTE_CONFIRM_FIXES) return { ...next, streak };
    const since = Date.parse(route.outsideSince);
    const ms = Number.isFinite(since) ? Math.max(0, fix.timestamp - since) : 0;
    next = {
      ...next,
      outside: false,
      streak: 0,
      outsideSince: null,
      deviationMs: (Number(next.deviationMs) || 0) + ms,
      track: addTrackPoint(next.track, fix, true),
    };
    return pushEvent(next, {
      type: "returned",
      at: new Date(fix.timestamp).toISOString(),
      latitude: fix.latitude,
      longitude: fix.longitude,
      deviationKm: round1((Number(next.deviationMeters) || 0) / 1000),
      deviationMinutes: Math.round((Number(next.deviationMs) || 0) / 60000),
    });
  }

  const streak = beyond ? (Number(route.streak) || 0) + 1 : 0;
  if (streak < ROUTE_CONFIRM_FIXES) return { ...next, streak };
  next = {
    ...next,
    outside: true,
    streak: 0,
    outsideSince: new Date(fix.timestamp).toISOString(),
    maxDistanceM: Math.max(Number(next.maxDistanceM) || 0, distance),
    track: addTrackPoint(next.track, fix, true),
  };
  return pushEvent(next, {
    type: "left",
    at: new Date(fix.timestamp).toISOString(),
    latitude: fix.latitude,
    longitude: fix.longitude,
    distanceKm: round1(distance / 1000),
  });
};

// The ended trip's deviation for the körjournal (null when it never left the
// corridor). A trip that ends outside counts the time up to its end.
export const routeDeviation = (route, endedAt = new Date()) => {
  if (!route) return null;
  const since = Date.parse(route.outsideSince);
  const openMs =
    route.outside && Number.isFinite(since)
      ? Math.max(0, endedAt.getTime() - since)
      : 0;
  const ms = (Number(route.deviationMs) || 0) + openMs;
  const meters = Number(route.deviationMeters) || 0;
  const track = Array.isArray(route.track) ? route.track : [];
  if (!track.length && meters <= 0 && ms <= 0) return null;
  return {
    km: round1(meters / 1000),
    minutes: Math.round(ms / 60000),
    maxDistanceKm: round1((Number(route.maxDistanceM) || 0) / 1000),
    points: track,
  };
};
