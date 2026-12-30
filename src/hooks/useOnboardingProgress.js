import { useCallback, useEffect, useState } from "react";
import { DeviceEventEmitter } from "react-native";
import { useFocusEffect } from "@react-navigation/native";
import * as Location from "expo-location";

import {
  projectService,
  shiftService,
  userService,
  taskService,
  toolService,
} from "../services";
import { companyService } from "../services/company.service";
import { offerService } from "../services/offer.service";
import { invoiceService } from "../services/invoice.service";
import { clientService } from "../services/client.service";
import { articleService } from "../services/article.service";
import {
  getOnboardingDismissed,
  getOnboardingCustomizeOpened,
  getOnboardingProfileSaved,
  ONBOARDING_CUSTOMIZED_EVENT,
} from "../utils/onboardingStorage";

const asArray = (value) => (Array.isArray(value) ? value : []);

// People whose checklist was seen complete during this app session. Checking
// it costs an admin nine list requests (projects, team, tasks, tools, company,
// offers, invoices, clients, articles) on every return to Home — for a card
// that stays hidden once everything is done. After that, skip the checks
// until the app restarts.
const completedThisSession = new Set();
const sessionKey = (role, userId) => (userId ? `${role}:${userId}` : null);

// "Report your time" is done once this person has hours on the clock, from
// ANY source — stamped, planned or typed in by hand. /shifts/history answers
// with a month summary object (month totals + a day list), not an array, so
// counting it as a list left the step permanently unticked however many hours
// were entered.
const hasReportedTime = (history) => {
  if (!history) return false;
  const totals = [
    history.monthTotalDurationMs,
    history.monthManualDurationMs,
    history.monthPlannedDurationMs,
    history.previousMonthTotalDurationMs,
  ];
  if (totals.some((value) => Number(value) > 0)) return true;
  return asArray(history.days).some((day) =>
    [day?.totalDurationMs, day?.manualDurationMs, day?.plannedDurationMs].some(
      (value) => Number(value) > 0,
    ),
  );
};

const sameId = (a, b) => Boolean(a) && Boolean(b) && String(a) === String(b);

// A checklist step is about what THIS user did, not about what the company
// already has: a tool a colleague registered, or a client the office added
// before, must not tick the step for someone who never did it themselves.
const madeByMe = (items, userId) =>
  asArray(items).some((item) => sameId(item?.createdByUserId, userId));

const permGranted = async (getter) => {
  try {
    const res = await getter();
    return Boolean(res?.granted);
  } catch {
    return false;
  }
};

// Role-aware "Kom igång" home checklist progress.
// - Workers: pick a project -> report time -> fill in profile -> customise.
// - Admins:  a two-direction focus (mirrors the web) — "fieldwork" (project,
//   team, task, tools) or "billing" (company details, offer/invoice). Until the
//   focus question is answered, all steps are shown.
// Every step's done-state comes from real signals, and those signals are
// PER-USER: a step is done only if this user did it. Things the company already
// owns (a colleague's tool, an older client) never tick someone else's step.
// A failed check just leaves the step un-done.
export function useOnboardingProgress({
  role,
  userId,
  selectedProjectId,
  focus,
}) {
  const isWorker = role === "worker";
  const enabled = Boolean(role);

  const [state, setState] = useState({
    loading: true,
    dismissed: false,
    hasLocation: false,
    hasProject: false,
    hasTeam: false,
    hasShift: false,
    hasProfile: false,
    hasCustomized: false,
    hasTask: false,
    hasTools: false,
    hasCompanyDetails: false,
    hasClient: false,
    hasArticle: false,
    hasBilling: false,
  });

  // The customize drawer opens over Home (no refocus): tick the step the
  // moment anything there changes.
  useEffect(() => {
    const sub = DeviceEventEmitter.addListener(
      ONBOARDING_CUSTOMIZED_EVENT,
      () => setState((prev) => ({ ...prev, hasCustomized: true })),
    );
    return () => sub.remove();
  }, []);

  useFocusEffect(
    useCallback(
      function loadProgress() {
        let active = true;

        if (!enabled) {
          setState((prev) => ({ ...prev, loading: false }));
          return () => {
            active = false;
          };
        }

        // Already complete: the card is hidden and stays hidden, nothing to
        // ask the server.
        if (completedThisSession.has(sessionKey(role, userId))) {
          return () => {
            active = false;
          };
        }

        async function fetchAll() {
          const dismissed = await getOnboardingDismissed();
          if (dismissed) {
            if (active) {
              setState((prev) => ({
                ...prev,
                loading: false,
                dismissed: true,
              }));
            }
            return;
          }

          const shiftsP = shiftService.getHistory().catch(() => null);

          if (isWorker) {
            const [location, shifts, profile, customized, profileSaved] =
              await Promise.all([
                permGranted(Location.getForegroundPermissionsAsync),
                shiftsP,
                userId
                  ? userService.getInfo(userId).catch(() => null)
                  : Promise.resolve(null),
                getOnboardingCustomizeOpened(),
                getOnboardingProfileSaved(),
              ]);
            if (!active) return;
            setState((prev) => ({
              ...prev,
              loading: false,
              dismissed: false,
              hasLocation: location,
              hasProject: Boolean(selectedProjectId),
              hasShift: hasReportedTime(shifts),
              hasProfile: Boolean(
                profileSaved || profile?.profession || profile?.phoneNumber,
              ),
              hasCustomized: customized,
            }));
            return;
          }

          // Admin — all signals for the two-direction checklist.
          const [
            projects,
            team,
            tasks,
            tools,
            company,
            offers,
            invoices,
            clients,
            articles,
            customized,
          ] = await Promise.all([
            projectService.getMyProjects().catch(() => []),
            userService.getMyCompanyUsers().catch(() => []),
            taskService.getAll().catch(() => []),
            toolService.getAll().catch(() => []),
            companyService.getMyCompany().catch(() => null),
            offerService.getAll().catch(() => []),
            invoiceService.getAll().catch(() => []),
            clientService.getAll().catch(() => []),
            articleService.getAll().catch(() => []),
            getOnboardingCustomizeOpened(),
          ]);
          if (!active) return;
          setState((prev) => ({
            ...prev,
            loading: false,
            dismissed: false,
            // Created by me: I own it or I lead it (projects carry no
            // createdBy — owner/manager is the closest "this is mine").
            hasProject: asArray(projects).some(
              (project) =>
                sameId(project?.ownerId, userId) ||
                sameId(project?.projectManagerId, userId),
            ),
            // "Invite your team" is done as soon as there's at least one company
            // user besides the admin — an invited/pending employee counts (the
            // backend list includes them), no need for every field to be filled.
            hasTeam: asArray(team).some(
              (u) =>
                String(u?._id || u?.id || "") !== String(userId || "") &&
                sameId(u?.createdBy, userId),
            ),
            hasTask: madeByMe(tasks, userId),
            hasTools: madeByMe(tools, userId),
            // Company details are the company's, not a person's: one record,
            // shared by everyone in it. Once the owner has filled it in, every
            // other admin inherits it — nagging them to fill in what is
            // already on their invoices would be asking for the same work
            // twice. (Tools, clients and the rest stay per-user: those are
            // things this person did.)
            hasCompanyDetails: Boolean(company?.orgNumber),
            // Like the company details: the client list, the article
            // catalogue and the documents belong to the company, not to
            // whoever typed them in. Once the firm has them, every admin
            // inherits the tick instead of being sent to enter them again.
            hasClient: asArray(clients).length > 0,
            hasArticle: asArray(articles).length > 0,
            hasBilling:
              asArray(offers).length > 0 || asArray(invoices).length > 0,
            hasCustomized: customized,
          }));
        }

        fetchAll();

        return () => {
          active = false;
        };
      },
      [enabled, isWorker, role, userId, selectedProjectId],
    ),
  );

  const rememberComplete = (allDone) => {
    const key = sessionKey(role, userId);
    if (allDone && key && !state.loading && !state.dismissed) {
      completedThisSession.add(key);
    }
  };

  // Worker: single fixed 4-step flow.
  if (isWorker) {
    const steps = [
      { key: "selectProject", done: state.hasProject, action: "selectProject" },
      {
        key: "timeReport",
        done: state.hasShift,
        action: "time",
        mode: state.hasLocation ? "auto" : "manual",
      },
      { key: "profile", done: state.hasProfile, screen: "MyAccount" },
      { key: "customize", done: state.hasCustomized, action: "customize" },
    ];
    const completed = steps.filter((s) => s.done).length;
    const allDone = completed === steps.length;
    rememberComplete(allDone);
    return {
      loading: state.loading,
      dismissed: state.dismissed,
      steps,
      completed,
      total: steps.length,
      allDone,
      needsFocus: false,
      visible: enabled && !state.loading && !state.dismissed && !allDone,
    };
  }

  // "Anpassa startsidan" (customize the home screen) — a personal step relevant
  // to any admin regardless of focus, so it's appended to BOTH lists (shows in
  // whichever focus they pick). Same step the worker gets.
  const customizeStep = {
    key: "customize",
    done: state.hasCustomized,
    action: "customize",
  };

  // Admin: two-direction focus (fieldwork / billing).
  // Every step opens the form that FINISHES it, not the list it lives in —
  // the same deep links the web checklist uses (`?create=1`). A step that drops
  // you on an empty list leaves you to find the + yourself.
  const fieldwork = [
    { key: "project", done: state.hasProject, screen: "CreateProject" },
    { key: "team", done: state.hasTeam, screen: "CreateEmployee" },
    { key: "task", done: state.hasTask, screen: "CreateTask" },
    { key: "tools", done: state.hasTools, screen: "CreateTool" },
    customizeStep,
  ];
  // Billing order is the web's: company details, the client, the article
  // catalogue, then the offer/invoice that uses all three.
  const billing = [
    {
      key: "companyDetails",
      done: state.hasCompanyDetails,
      screen: "CompanyDetails",
    },
    { key: "client", done: state.hasClient, screen: "CreateClient" },
    { key: "article", done: state.hasArticle, screen: "CreateArticle" },
    { key: "billing", done: state.hasBilling, screen: "CreateInvoice" },
    customizeStep,
  ];

  let steps;
  let needsFocus = false;
  if (focus === "fieldwork") steps = fieldwork;
  else if (focus === "billing") steps = billing;
  else if (focus === "solo") {
    // Legacy answer — the question now offers the web's two tracks, but a
    // stored "solo" keeps the list it was given.
    // Working alone means own jobs and own invoices, and never "invite a team".
    // The article catalogue stays in: a one-man firm bills from the same
    // price list as everyone else, and an invoice with no articles to pick
    // from is the step that stalls.
    steps = [
      { key: "project", done: state.hasProject, screen: "CreateProject" },
      {
        key: "companyDetails",
        done: state.hasCompanyDetails,
        screen: "CompanyDetails",
      },
      { key: "client", done: state.hasClient, screen: "CreateClient" },
      { key: "article", done: state.hasArticle, screen: "CreateArticle" },
      { key: "billing", done: state.hasBilling, screen: "CreateInvoice" },
      customizeStep,
    ];
  } else {
    // No valid focus yet (null) — or a legacy "skip" value persisted by the old
    // build. ALWAYS show the routing question here; never dump all 8 steps at
    // once (that broke the focus hierarchy — one clear choice, not a wall). The
    // "Hoppa över" button now dismisses the card instead of expanding to all.
    // Both lists carry the shared customize step — keep it once in the combined
    // (routing) state so the count isn't double-inflated.
    steps = [...fieldwork, ...billing.filter((s) => s.key !== "customize")];
    needsFocus = true;
  }

  const completed = steps.filter((s) => s.done).length;
  // The chosen track is finished...
  const trackDone = steps.length > 0 && completed === steps.length;
  // ...but the card only leaves for good once BOTH tracks are, the way the
  // web checklist works. Finishing "manage projects" used to hide the card
  // outright, and with it the only way into the billing track.
  const otherTrack =
    focus === "fieldwork"
      ? "billing"
      : focus === "billing"
        ? "fieldwork"
        : null;
  const everyStepDone = [
    ...fieldwork,
    ...billing.filter((step) => step.key !== "customize"),
  ].every((step) => step.done);
  const allDone = otherTrack ? everyStepDone : trackDone;
  rememberComplete(allDone);

  return {
    loading: state.loading,
    dismissed: state.dismissed,
    steps,
    completed,
    total: steps.length,
    allDone,
    // The current track is complete and another one is waiting — the card
    // stays, and the hand-off to that track becomes its point.
    trackDone: trackDone && Boolean(otherTrack),
    needsFocus,
    visible: enabled && !state.loading && !state.dismissed && !allDone,
  };
}
