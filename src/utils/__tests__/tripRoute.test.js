import {
  distanceToRouteMeters,
  routeDeviation,
  routeFromProject,
  routeStep,
} from "../tripRoute";

// A straight road north from (59.0, 18.0) to (59.1, 18.0) — about 11 km.
const project = {
  _id: "p1",
  tripRoute: {
    corridorKm: 2,
    points: [
      [59.0, 18.0],
      [59.1, 18.0],
    ],
  },
};
// 0.01° longitude at 59° ≈ 573 m.
const fix = (lat, lngOffsetKm, t) => ({
  latitude: lat,
  longitude: 18.0 + lngOffsetKm / 57.3,
  timestamp: t,
});

describe("routeFromProject", () => {
  it("takes the route and the corridor", () => {
    const route = routeFromProject(project);
    expect(route.projectId).toBe("p1");
    expect(route.corridorM).toBe(2000);
    expect(route.points).toHaveLength(2);
    expect(route.outside).toBe(false);
  });

  it("is null without a usable route", () => {
    expect(routeFromProject({})).toBeNull();
    expect(routeFromProject({ tripRoute: { points: [[59, 18]] } })).toBeNull();
  });

  it("defaults the corridor to 2 km", () => {
    const route = routeFromProject({
      tripRoute: { points: project.tripRoute.points },
    });
    expect(route.corridorM).toBe(2000);
  });
});

describe("distanceToRouteMeters", () => {
  it("measures across to the road", () => {
    const d = distanceToRouteMeters(fix(59.05, 3, 0), project.tripRoute.points);
    expect(d).toBeGreaterThan(2900);
    expect(d).toBeLessThan(3100);
  });

  it("is ~0 on the road", () => {
    expect(
      distanceToRouteMeters(fix(59.05, 0, 0), project.tripRoute.points),
    ).toBeLessThan(1);
  });
});

describe("routeStep", () => {
  it("needs two fixes outside, then queues «left»", () => {
    let route = routeFromProject(project);
    route = routeStep(route, fix(59.05, 3, 1000), 100);
    expect(route.outside).toBe(false);
    route = routeStep(route, fix(59.051, 3, 2000), 100);
    expect(route.outside).toBe(true);
    expect(route.pendingEvents).toHaveLength(1);
    expect(route.pendingEvents[0].type).toBe("left");
    expect(route.pendingEvents[0].distanceKm).toBeCloseTo(3, 0);
  });

  it("one odd fix outside is ignored", () => {
    let route = routeFromProject(project);
    route = routeStep(route, fix(59.05, 3, 1000), 100);
    route = routeStep(route, fix(59.051, 0, 2000), 100);
    route = routeStep(route, fix(59.052, 3, 3000), 100);
    expect(route.outside).toBe(false);
    expect(route.pendingEvents).toHaveLength(0);
  });

  it("counts km and minutes outside and queues «returned»", () => {
    let route = routeFromProject(project);
    route = routeStep(route, fix(59.05, 3, 0), 0);
    route = routeStep(route, fix(59.051, 3, 60000), 0);
    route = routeStep(route, fix(59.052, 4, 120000), 1500);
    route = routeStep(route, fix(59.053, 0.5, 600000), 2000);
    expect(route.outside).toBe(true);
    route = routeStep(route, fix(59.054, 0.2, 1200000), 500);
    expect(route.outside).toBe(false);
    const returned = route.pendingEvents[1];
    expect(returned.type).toBe("returned");
    expect(returned.deviationKm).toBe(4);
    expect(returned.deviationMinutes).toBe(19);
    expect(route.track.length).toBeGreaterThanOrEqual(2);
  });

  it("along the corridor's edge it doesn't flip back", () => {
    let route = routeFromProject(project);
    route = routeStep(route, fix(59.05, 2.5, 0), 0);
    route = routeStep(route, fix(59.051, 2.5, 1000), 0);
    route = routeStep(route, fix(59.052, 1.9, 2000), 0);
    route = routeStep(route, fix(59.053, 1.9, 3000), 0);
    expect(route.outside).toBe(true);
  });
});

describe("routeDeviation", () => {
  it("is null when the trip stayed on the route", () => {
    expect(routeDeviation(routeFromProject(project))).toBeNull();
    expect(routeDeviation(null)).toBeNull();
  });

  it("a trip ending outside counts the time up to its end", () => {
    let route = routeFromProject(project);
    route = routeStep(route, fix(59.05, 3, 0), 0);
    route = routeStep(route, fix(59.051, 3, 60000), 0);
    const dev = routeDeviation(route, new Date(60000 + 10 * 60000));
    expect(dev.minutes).toBe(10);
    expect(dev.points.length).toBeGreaterThan(0);
  });
});
