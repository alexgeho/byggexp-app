import React from "react";
import TestRenderer, { act } from "react-test-renderer";
import { Text, TextInput } from "react-native";

import { SafeAreaProvider } from "react-native-safe-area-context";

import { ThemeProvider } from "../../../theme/ThemeContext";
import DagbokDayScreen from "../DagbokDayScreen";
import { dagbokService } from "../../../services";

jest.mock("react-native-vector-icons/Feather", () => "Icon");
jest.mock("@react-native-async-storage/async-storage", () =>
  require("@react-native-async-storage/async-storage/jest/async-storage-mock"),
);
jest.mock("react-i18next", () => {
  const t = (k, o) => (o?.who ? `${k}:${o.who}` : k);
  return {
    useTranslation: () => ({ t, i18n: { language: "sv" } }),
    initReactI18next: { type: "3rdParty", init: () => {} },
  };
});
jest.mock("../../../i18n", () => ({
  __esModule: true,
  default: { language: "sv", t: (k) => k },
}));
jest.mock("expo-image-picker", () => ({}));
jest.mock("expo-document-picker", () => ({}));
const mockGoBack = jest.fn();
let mockParams = {};
jest.mock("@react-navigation/native", () => ({
  useNavigation: () => ({ goBack: mockGoBack, navigate: jest.fn() }),
  useRoute: () => ({ params: mockParams }),
}));
jest.mock("../../../contexts/AuthContext", () => {
  const React = require("react");
  return { __esModule: true, default: React.createContext({}) };
});
jest.mock("../../../components/common/BottomBar/BottomBar", () => ({
  BottomBar: () => null,
}));
jest.mock("../../../components/common/DateField/DateField", () => ({
  DateField: () => null,
}));
jest.mock("../../../components/common/Screen/Screen", () => ({
  Screen: ({ children, onSave }) => {
    const { TouchableOpacity } = require("react-native");
    return (
      <>
        {onSave ? <TouchableOpacity testID="save" onPress={onSave} /> : null}
        {children}
      </>
    );
  },
}));
jest.mock("../../../services", () => ({
  dagbokService: {
    prefill: jest.fn(),
    create: jest.fn(),
    update: jest.fn(),
    sign: jest.fn(),
    uploadPhoto: jest.fn(),
    downloadPdf: jest.fn(),
  },
}));

const AuthContext = require("../../../contexts/AuthContext").default;

const METRICS = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 0, left: 0, right: 0, bottom: 0 },
};

const flush = () => act(async () => {});

const render = async (role = "projectAdmin") => {
  let tree;
  await act(async () => {
    tree = TestRenderer.create(
      <SafeAreaProvider initialMetrics={METRICS}>
        <ThemeProvider>
          <AuthContext.Provider value={{ user: { role, name: "Roger" } }}>
            <DagbokDayScreen />
          </AuthContext.Provider>
        </ThemeProvider>
      </SafeAreaProvider>,
    );
  });
  await flush();
  return tree;
};

// The inputs in form order: weather, temperature, crew, personnel, then the
// four long texts.
const inputs = (tree) => tree.root.findAllByType(TextInput);
const texts = (tree) =>
  tree.root
    .findAllByType(Text)
    .map((n) => [].concat(n.props.children).join(""));

beforeEach(() => {
  jest.clearAllMocks();
  mockParams = { projectId: "p1", projectName: "Villa" };
});

it("a new day is prefilled into empty fields", async () => {
  dagbokService.prefill.mockResolvedValue({
    weather: "Molnigt",
    temperature: "+4°C",
    crewCount: 3,
    personnel: "Anna, Bo, Cecilia",
  });
  const tree = await render();
  expect(dagbokService.prefill).toHaveBeenCalledWith(
    "p1",
    expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/),
  );
  const [w, temp, crew, people] = inputs(tree);
  expect(w.props.value).toBe("Molnigt");
  expect(temp.props.value).toBe("+4°C");
  expect(crew.props.value).toBe("3");
  expect(people.props.value).toBe("Anna, Bo, Cecilia");
});

it("what was typed before the prefill came back stays", async () => {
  let answer;
  dagbokService.prefill.mockReturnValue(
    new Promise((resolve) => {
      answer = resolve;
    }),
  );
  const tree = await render();
  await act(async () => inputs(tree)[0].props.onChangeText("Sol"));
  await act(async () =>
    answer({ weather: "Molnigt", temperature: "+4°C", crewCount: 0 }),
  );
  await flush();
  const [w, temp, crew] = inputs(tree);
  expect(w.props.value).toBe("Sol");
  expect(temp.props.value).toBe("+4°C");
  expect(crew.props.value).toBe("");
});

it("✓ creates the day on the order and goes back", async () => {
  dagbokService.prefill.mockResolvedValue({});
  dagbokService.create.mockImplementation(async (body) => ({
    _id: "e1",
    ...body,
  }));
  const tree = await render();
  await act(async () => inputs(tree)[4].props.onChangeText("Gjutning"));
  await act(async () =>
    tree.root.findByProps({ testID: "save" }).props.onPress(),
  );
  expect(dagbokService.create).toHaveBeenCalledWith(
    expect.objectContaining({
      projectId: "p1",
      workPerformed: "Gjutning",
      crewCount: null,
    }),
  );
  expect(mockGoBack).toHaveBeenCalled();
});

it("a saved day is not prefilled and shows who signed it", async () => {
  mockParams = {
    projectId: "p1",
    entry: {
      _id: "e1",
      projectId: "p1",
      date: "2026-12-08",
      weather: "",
      signedAt: new Date(2026, 11, 8, 14, 5).toISOString(),
      signedByName: "Roger E",
    },
  };
  const tree = await render();
  expect(dagbokService.prefill).not.toHaveBeenCalled();
  expect(texts(tree)).toContain("dagbok.signedBy:Roger E, 2026-12-08 14:05");
  // Signed already — no «Signera dagen».
  expect(texts(tree)).not.toContain("dagbok.sign");
  // Nothing changed — no ✓.
  expect(tree.root.findAllByProps({ testID: "save" })).toHaveLength(0);
});

it("«Signera dagen» is for foreman / admin only", async () => {
  dagbokService.prefill.mockResolvedValue({});
  const admin = await render("projectAdmin");
  expect(texts(admin)).toContain("dagbok.sign");
  const worker = await render("worker");
  expect(texts(worker)).not.toContain("dagbok.sign");
});
