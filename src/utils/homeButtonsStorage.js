import AsyncStorage from "@react-native-async-storage/async-storage";

import {
  defaultEnabledButtons,
  homeSections,
  mainButtons,
} from "../constants/mainButtons";

const STORAGE_KEY = "enabled-home-buttons";

const SECTIONS_ORDER_KEY = "home-sections-order";

const BUTTONS_ORDER_KEY = "home-buttons-order";

const STORAGE_MIGRATIONS_KEY = "enabled-home-buttons-migrations";

const ENABLED_BUTTON_MIGRATIONS = ["tasks"];

const ENABLED_SECTIONS_KEY = "enabled-home-sections";

const DISMISSED_SECTIONS_KEY = "dismissed-home-sections";

// The secondary round action on the home screen (next to Play). One of
// "camera" | "hours" | "play". Configurable in Customize Home Screen.
const SECONDARY_ACTION_KEY = "home-secondary-action";
export const SECONDARY_ACTIONS = ["camera", "hours", "play"];
export const DEFAULT_SECONDARY_ACTION = "camera";

export async function getSecondaryAction() {
  const data = await AsyncStorage.getItem(SECONDARY_ACTION_KEY);
  if (data && SECONDARY_ACTIONS.includes(data)) {
    return data;
  }
  return DEFAULT_SECONDARY_ACTION;
}

export async function saveSecondaryAction(action) {
  await AsyncStorage.setItem(SECONDARY_ACTION_KEY, action);
}

// Top-of-home parts the user can switch off in Customize: "project" (the
// project selector), "timer" (the clock) and "actions" (the round Play +
// secondary buttons). Stored as the hidden ids.
const HIDDEN_CORE_KEY = "home-hidden-core";
// "info" — the live badges on the home buttons (off = the minimal look, owner 04.12).
export const CORE_PARTS = ["project", "timer", "actions", "info"];

export async function getHiddenCore() {
  const data = await AsyncStorage.getItem(HIDDEN_CORE_KEY);
  if (!data) {
    return [];
  }
  return JSON.parse(data).filter((id) => CORE_PARTS.includes(id));
}

export async function saveHiddenCore(hidden) {
  await AsyncStorage.setItem(HIDDEN_CORE_KEY, JSON.stringify(hidden));
}

// Applies a home preset picked in onboarding. `force` is for an explicit
// answer — someone tapping "I work on my own" is asking for that layout, so it
// replaces what is there. Without it the preset never overwrites a layout the
// person arranged themselves.
export async function applyHomePreset(preset, { force = false } = {}) {
  if (!preset) return false;
  try {
    const [buttons, sections] = await Promise.all([
      AsyncStorage.getItem(STORAGE_KEY),
      AsyncStorage.getItem(ENABLED_SECTIONS_KEY),
    ]);
    if (!force && (buttons || sections)) {
      return false;
    }
    await AsyncStorage.multiSet([
      [STORAGE_KEY, JSON.stringify(preset.buttons)],
      [ENABLED_SECTIONS_KEY, JSON.stringify(preset.sections)],
    ]);
    return true;
  } catch {
    // A preset that fails to save just leaves the defaults in place.
    return false;
  }
}

export async function saveEnabledButtons(buttons) {
  await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(buttons));
}

export async function getEnabledButtons() {
  const data = await AsyncStorage.getItem(STORAGE_KEY);

  if (!data) {
    return null;
  }

  const savedButtons = JSON.parse(data);
  const appliedMigrationsData = await AsyncStorage.getItem(
    STORAGE_MIGRATIONS_KEY,
  );
  const appliedMigrations = appliedMigrationsData
    ? JSON.parse(appliedMigrationsData)
    : [];
  const pendingButtonIds = ENABLED_BUTTON_MIGRATIONS.filter(
    function filterPendingMigration(buttonId) {
      return !appliedMigrations.includes(buttonId);
    },
  );

  if (pendingButtonIds.length === 0) {
    return savedButtons;
  }

  const migratedButtons = [
    ...savedButtons,
    ...pendingButtonIds.filter(function filterDefaultButton(buttonId) {
      return (
        defaultEnabledButtons.includes(buttonId) &&
        !savedButtons.includes(buttonId)
      );
    }),
  ];

  await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(migratedButtons));
  await AsyncStorage.setItem(
    STORAGE_MIGRATIONS_KEY,
    JSON.stringify([...appliedMigrations, ...pendingButtonIds]),
  );

  return migratedButtons;
}

// Returns null when the user has never customised sections, so the caller can
// apply the role-aware default (see getDefaultEnabledSections).
export async function getEnabledSections() {
  const savedSections = await AsyncStorage.getItem(ENABLED_SECTIONS_KEY);

  if (!savedSections) {
    return null;
  }

  return JSON.parse(savedSections);
}

export async function saveEnabledSections(sections) {
  await AsyncStorage.setItem(ENABLED_SECTIONS_KEY, JSON.stringify(sections));
}

// Full ordered list of home section ids (enabled or not). New sections
// added to the app are appended so a saved order never hides them.
export async function getSectionsOrder() {
  const allIds = homeSections.map((section) => section.id);
  const data = await AsyncStorage.getItem(SECTIONS_ORDER_KEY);

  if (!data) {
    return allIds;
  }

  const saved = JSON.parse(data);
  const known = saved.filter((id) => allIds.includes(id));
  const missing = allIds.filter((id) => !known.includes(id));

  return [...known, ...missing];
}

export async function saveSectionsOrder(order) {
  await AsyncStorage.setItem(SECTIONS_ORDER_KEY, JSON.stringify(order));
}

// Full ordered list of home button ids. New buttons added to the app are
// appended so a saved order never hides them.
export async function getButtonsOrder() {
  const allIds = mainButtons.map((button) => button.id);
  const data = await AsyncStorage.getItem(BUTTONS_ORDER_KEY);

  if (!data) {
    return allIds;
  }

  const saved = JSON.parse(data);
  const known = saved.filter((id) => allIds.includes(id));
  const missing = allIds.filter((id) => !known.includes(id));

  return [...known, ...missing];
}

export async function saveButtonsOrder(order) {
  await AsyncStorage.setItem(BUTTONS_ORDER_KEY, JSON.stringify(order));
}

export async function getDismissedSections() {
  const data = await AsyncStorage.getItem(DISMISSED_SECTIONS_KEY);

  if (!data) {
    return [];
  }

  return JSON.parse(data);
}

export async function saveDismissedSections(sections) {
  await AsyncStorage.setItem(DISMISSED_SECTIONS_KEY, JSON.stringify(sections));
}
