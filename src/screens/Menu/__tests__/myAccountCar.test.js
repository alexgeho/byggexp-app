import React from "react";
import TestRenderer, { act } from "react-test-renderer";
import { Text, TextInput } from "react-native";

import { ThemeProvider } from "../../../theme/ThemeContext";
import { MyAccount } from "../MyAccount";
import { shiftService, userService } from "../../../services";

jest.mock("react-native-vector-icons/Feather", () => "Icon");
jest.mock("@react-native-async-storage/async-storage", () =>
  require("@react-native-async-storage/async-storage/jest/async-storage-mock"),
);
// A stable t: the screen reloads the profile whenever t changes.
jest.mock("react-i18next", () => {
  const t = (k) => k;
  return {
    useTranslation: () => ({ t, i18n: { language: "sv" } }),
    initReactI18next: { type: "3rdParty", init: () => {} },
  };
});
jest.mock("expo-image-picker", () => ({}));
jest.mock("expo-updates", () => ({ updateId: "x", runtimeVersion: "1" }));
jest.mock("@react-navigation/native", () => {
  const React = require("react");
  return {
    useNavigation: () => ({ goBack: jest.fn(), navigate: jest.fn() }),
    useFocusEffect: (cb) => React.useEffect(cb, [cb]),
  };
});
// The screen's own AuthContext module pulls in push/notification natives.
jest.mock("../../../contexts/AuthContext", () => {
  const React = require("react");
  return { __esModule: true, default: React.createContext({}) };
});
jest.mock("../../../contexts/FeedbackContext", () => ({
  useFeedback: () => ({ showSuccess: jest.fn() }),
}));
jest.mock("../../../components/common/BottomBar/BottomBar", () => ({
  BottomBar: () => null,
}));
jest.mock("../../../components/common/Screen/Screen", () => ({
  Screen: ({ children, right }) => (
    <>
      {right}
      {children}
    </>
  ),
}));
jest.mock(
  "../../../components/common/FloatingActionButton/FloatingActionButton",
  () => ({
    __esModule: true,
    default: (props) => {
      const { TouchableOpacity } = require("react-native");
      return <TouchableOpacity testID="save" onPress={props.onPress} />;
    },
  }),
);
// The shared period sheet, reduced to what it does: on open it reports the
// period on its wheels (the real one opens on the current month), Apply.
jest.mock("../../../components/common/PeriodSheet/PeriodSheet", () => ({
  PeriodSheet: ({ visible, onChange, onApply }) => {
    const React = require("react");
    const { TouchableOpacity } = require("react-native");
    React.useEffect(() => {
      if (visible) onChange({ from: "2026-11-01", to: "2026-11-30" });
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [visible]);
    return visible ? (
      <TouchableOpacity testID="period-apply" onPress={onApply} />
    ) : null;
  },
}));
jest.mock("../../../utils/onboardingStorage", () => ({
  setOnboardingProfileSaved: jest.fn(),
}));
jest.mock("../../../services", () => ({
  userService: { getById: jest.fn(), update: jest.fn() },
  shiftService: { downloadKorjournal: jest.fn(async () => ({})) },
}));

const AuthContext = require("../../../contexts/AuthContext").default;

const render = async (userData) => {
  userService.getById.mockResolvedValue(userData);
  userService.update.mockImplementation(async (_id, payload) => ({
    ...userData,
    ...payload,
  }));
  let tree;
  await act(async () => {
    tree = TestRenderer.create(
      <ThemeProvider>
        <AuthContext.Provider
          value={{
            user: userData,
            userId: "u1",
            updateStoredUser: jest.fn(),
            logout: jest.fn(),
          }}
        >
          <MyAccount />
        </AuthContext.Provider>
      </ThemeProvider>,
    );
  });
  await act(async () => {});
  return tree;
};

const hasText = (tree, text) =>
  tree.root.findAllByType(Text).some((node) => node.props.children === text);
const save = async (tree) => {
  await act(async () =>
    tree.root.findByProps({ testID: "save" }).props.onPress(),
  );
};

const WORKER = {
  _id: "u1",
  name: "Anna",
  role: "worker",
  carRegNumber: "ABC123",
  carCo2GPerKm: null,
};

beforeEach(() => jest.clearAllMocks());

test("car fields show when the backend has them and are saved (blank CO₂ = null)", async () => {
  const tree = await render(WORKER);
  expect(hasText(tree, "myAccount.carRegNumber")).toBe(true);
  const co2 = tree.root
    .findAllByType(TextInput)
    .find((node) => node.props.keyboardType === "decimal-pad");
  expect(co2.props.selectTextOnFocus).toBe(true);
  await save(tree);
  expect(userService.update.mock.calls[0][1]).toMatchObject({
    carRegNumber: "ABC123",
    carCo2GPerKm: null,
  });
  await act(async () => co2.props.onChangeText("118,5"));
  await save(tree);
  expect(userService.update.mock.calls[1][1].carCo2GPerKm).toBe(118.5);
});

test("older backend (no carCo2GPerKm key) → no car fields, no Körjournal, nothing car-related sent", async () => {
  const { carRegNumber, carCo2GPerKm, ...oldUser } = WORKER;
  expect([carRegNumber, carCo2GPerKm]).toEqual(["ABC123", null]);
  const tree = await render(oldUser);
  expect(hasText(tree, "myAccount.carRegNumber")).toBe(false);
  expect(tree.root.findAllByProps({ testID: "my-account-korjournal" })).toEqual(
    [],
  );
  await save(tree);
  const payload = userService.update.mock.calls[0][1];
  expect(payload).not.toHaveProperty("carRegNumber");
  expect(payload).not.toHaveProperty("carCo2GPerKm");
});

test("Körjournal: period picked in the shared sheet → PDF for that period", async () => {
  const tree = await render(WORKER);
  await act(async () =>
    tree.root.findByProps({ testID: "my-account-korjournal" }).props.onPress(),
  );
  await act(async () =>
    tree.root.findByProps({ testID: "period-apply" }).props.onPress(),
  );
  await act(async () => {});
  expect(shiftService.downloadKorjournal).toHaveBeenCalledWith({
    from: "2026-11-01",
    to: "2026-11-30",
  });
});

test("subcontractor: car fields yes, Körjournal row no", async () => {
  const tree = await render({ ...WORKER, role: "subcontractor" });
  expect(hasText(tree, "myAccount.carRegNumber")).toBe(true);
  expect(tree.root.findAllByProps({ testID: "my-account-korjournal" })).toEqual(
    [],
  );
});
