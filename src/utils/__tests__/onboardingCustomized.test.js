import { DeviceEventEmitter } from "react-native";

import {
  ONBOARDING_CUSTOMIZED_EVENT,
  setOnboardingCustomizeOpened,
} from "../onboardingStorage";

jest.mock("@react-native-async-storage/async-storage", () => ({
  setItem: jest.fn().mockResolvedValue(undefined),
}));

// Owner 30.12: any change in «Anpassa startsidan» ticks the step on Home at
// once — the drawer opens over Home, so Home is never refocused.
it("tells Home the moment the start page is customised", async () => {
  const seen = jest.fn();
  const sub = DeviceEventEmitter.addListener(ONBOARDING_CUSTOMIZED_EVENT, seen);
  await setOnboardingCustomizeOpened();
  sub.remove();
  expect(seen).toHaveBeenCalledTimes(1);
});
