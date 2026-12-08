import { useEffect, useState } from "react";

// The company's enabled modules + plan, as configured on the web (plan preset
// + superadmin overrides). Fail-open: until loaded, or if the call is not
// allowed for this role, every module counts as enabled.
let state = { plan: null, enabled: null, loadedFor: null };
const listeners = new Set();

const emit = () => listeners.forEach((fn) => fn(state));

export const isModuleEnabled = (key) =>
  !key || !state.enabled || state.enabled.includes(key);

// Always-on modules (mirrors backend CORE_MODULES).
const CORE = [
  "dashboard",
  "approvals",
  "my-tasks",
  "profile",
  "billing",
  "modules",
];

// Solo mode: a plan that is just one module (+ projects + core), or a company
// whose only enabled toggleable modules are that one (+ projects). The app
// then opens straight on that module and shows nothing else. One rule for
// every solo plan — Egenkontroll (module "kma") and Dagbok.
export const isSoloModule = (snap, plan, moduleKey) =>
  !!snap &&
  (snap.plan === plan ||
    (Array.isArray(snap.enabled) &&
      snap.enabled.includes(moduleKey) &&
      snap.enabled.every(
        (k) => CORE.includes(k) || k === moduleKey || k === "projects",
      )));

export const isEgenkontrollOnly = (snap = state) =>
  isSoloModule(snap, "egenkontroll", "kma");

export const isDagbokOnly = (snap = state) =>
  isSoloModule(snap, "dagbok", "dagbok");

// Any solo plan: home is that module's list, not the dashboard.
export const isSoloMode = (snap = state) =>
  isEgenkontrollOnly(snap) || isDagbokOnly(snap);

export async function loadCompanyModules(companyId) {
  if (!companyId) {
    state = { plan: null, enabled: null, loadedFor: null };
    emit();
    return;
  }
  if (state.loadedFor === companyId) return;
  try {
    // Lazy: userRoles imports this file, and api pulls in native storage.
    const api = require("../services/api").default;
    const { data } = await api.get(`/company/${companyId}/modules`);
    state = {
      plan: data?.plan ?? null,
      enabled: Array.isArray(data?.enabled) ? data.enabled : null,
      loadedFor: companyId,
    };
  } catch {
    state = { plan: null, enabled: null, loadedFor: companyId };
  }
  emit();
}

export function useCompanyModules(companyId) {
  const [snapshot, setSnapshot] = useState(state);
  useEffect(() => {
    listeners.add(setSnapshot);
    loadCompanyModules(companyId);
    return () => listeners.delete(setSnapshot);
  }, [companyId]);
  return snapshot;
}
