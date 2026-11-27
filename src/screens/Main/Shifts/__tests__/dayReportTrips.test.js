import React from "react";
import TestRenderer, { act } from "react-test-renderer";
import { Alert, Text, TextInput, TouchableOpacity } from "react-native";

import { ThemeProvider } from "../../../../theme/ThemeContext";
import DayReportScreen from "../DayReportScreen";
import { companyService, shiftService } from "../../../../services";

jest.mock("react-native-vector-icons/Feather", () => "Icon");
jest.mock("@react-native-async-storage/async-storage", () =>
  require("@react-native-async-storage/async-storage/jest/async-storage-mock"),
);
jest.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (k) => k, i18n: { language: "sv" } }),
  initReactI18next: { type: "3rdParty", init: () => {} },
}));

let mockRouteParams = {};
jest.mock("@react-navigation/native", () => {
  const React = require("react");
  return {
    useNavigation: () => ({ goBack: jest.fn(), navigate: jest.fn() }),
    useRoute: () => ({ params: mockRouteParams }),
    useFocusEffect: (cb) => React.useEffect(cb, [cb]),
  };
});
jest.mock("../../../../components/common/BackButton/BackButton", () => ({
  BackButton: () => null,
}));
jest.mock("../../../../contexts/FeedbackContext", () => ({
  useFeedback: () => ({ showSuccess: jest.fn() }),
}));
jest.mock("../../../../services", () => ({
  shiftService: {
    getLastDayReport: jest.fn(async () => null),
    getAtaOptions: jest.fn(async () => []),
    saveDayReport: jest.fn(async () => ({})),
    uploadPhotos: jest.fn(),
  },
  expenseService: { list: jest.fn(async () => []) },
  projectService: {
    getById: jest.fn(async () => ({ location: "Storgatan 1, Malmö" })),
  },
  companyService: { getMyCompany: jest.fn(async () => ({})) },
}));

const flush = async () => {
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 0));
  });
};

const render = async (shift) => {
  mockRouteParams = { shift };
  let tree;
  await act(async () => {
    tree = TestRenderer.create(
      <ThemeProvider>
        <DayReportScreen />
      </ThemeProvider>,
    );
  });
  await flush();
  return tree;
};

const pressByText = async (tree, text) => {
  const button = tree.root
    .findAllByType(TouchableOpacity)
    .find((node) =>
      node.findAllByType(Text).some((t) => t.props.children === text),
    );
  await act(async () => {
    button.props.onPress();
  });
};

const inputByLabel = (tree, label) =>
  tree.root
    .findAllByType(TextInput)
    .filter((node) => node.props.accessibilityLabel === label);

const SHIFT = {
  _id: "s1",
  projectId: "p1",
  projectNameSnapshot: "Villa Ek",
  shiftDate: "2026-11-27",
  travelKm: 12,
  // The dev backend always returns the array; prod has no such key.
  trips: [],
};

const lastPayload = () =>
  shiftService.saveDayReport.mock.calls.at(-1)?.[1] || null;
const hasText = (tree, text) =>
  tree.root.findAllByType(Text).some((node) => node.props.children === text);
const removeButtons = (tree) =>
  tree.root
    .findAllByType(TouchableOpacity)
    .filter((node) => node.props.accessibilityLabel === "dayReport.removeTrip");

describe("Dagens rapport — Körjournal", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.spyOn(Alert, "alert").mockImplementation(() => {});
    companyService.getMyCompany.mockResolvedValue({});
  });

  it("without trips the km field stays manual; untouched list → no trips key", async () => {
    const tree = await render(SHIFT);
    expect(tree.root.findAllByProps({ testID: "day-report-km-sum" })).toEqual(
      [],
    );
    await pressByText(tree, "common.save");
    expect(lastPayload().travelKm).toBe(12);
    expect("trips" in lastPayload()).toBe(false);
  });

  it("a backend without trips (no key) → no trip list and no trips sent", async () => {
    const { trips, ...oldShift } = SHIFT;
    expect(trips).toEqual([]);
    const tree = await render(oldShift);
    expect(tree.root.findAllByProps({ testID: "day-report-add-trip" })).toEqual(
      [],
    );
    expect(hasText(tree, "dayReport.km")).toBe(true);
    await pressByText(tree, "common.save");
    expect(lastPayload().travelKm).toBe(12);
    expect("trips" in lastPayload()).toBe(false);
  });

  it("new trip: project address and name; the first takes the day's km; sum read-only with comma", async () => {
    const tree = await render(SHIFT);
    await pressByText(tree, "＋ dayReport.addTrip");

    expect(inputByLabel(tree, "dayReport.tripTo")[0].props.value).toBe(
      "Storgatan 1, Malmö",
    );
    expect(inputByLabel(tree, "dayReport.tripPurpose")[0].props.value).toBe(
      "Villa Ek",
    );
    const km = inputByLabel(tree, "dayReport.tripKm")[0];
    expect(km.props.value).toBe("12");
    expect(km.props.selectTextOnFocus).toBe(true);
    await act(async () => km.props.onChangeText("7,5"));

    await pressByText(tree, "＋ dayReport.addTrip");
    expect(inputByLabel(tree, "dayReport.tripKm")[1].props.value).toBe("");
    await act(async () =>
      inputByLabel(tree, "dayReport.tripKm")[1].props.onChangeText("4"),
    );

    const sum = tree.root.findByProps({ testID: "day-report-km-sum" });
    expect(sum.props.children).toBe("11,5");

    await pressByText(tree, "common.save");
    expect(lastPayload().travelKm).toBe(11.5);
    expect(lastPayload().trips).toEqual([
      { from: "", to: "Storgatan 1, Malmö", purpose: "Villa Ek", km: 7.5 },
      { from: "", to: "Storgatan 1, Malmö", purpose: "Villa Ek", km: 4 },
    ]);
  });

  it("a trip without km and odometer is not saved", async () => {
    const tree = await render({ ...SHIFT, travelKm: 0 });
    await pressByText(tree, "＋ dayReport.addTrip");
    await pressByText(tree, "common.save");
    expect(lastPayload().trips).toEqual([]);
  });

  it("trip text fields are single-line with maxLength 200", async () => {
    const tree = await render(SHIFT);
    await pressByText(tree, "＋ dayReport.addTrip");
    ["dayReport.tripFrom", "dayReport.tripTo", "dayReport.tripPurpose"].forEach(
      (label) => {
        const input = inputByLabel(tree, label)[0];
        expect(input.props.maxLength).toBe(200);
        expect(input.props.multiline).toBeFalsy();
      },
    );
  });

  it("odometer: whole numbers (number-pad), fills the trip's km", async () => {
    const tree = await render({ ...SHIFT, travelKm: 0 });
    await pressByText(tree, "＋ dayReport.addTrip");
    await pressByText(tree, "＋ dayReport.odometer");
    const start = inputByLabel(tree, "dayReport.odometerStart")[0];
    expect(start.props.keyboardType).toBe("number-pad");
    await act(async () => start.props.onChangeText("1000"));
    await act(async () =>
      inputByLabel(tree, "dayReport.odometerEnd")[0].props.onChangeText("1023"),
    );
    expect(inputByLabel(tree, "dayReport.tripKm")[0].props.value).toBe("23");
  });

  it("more than 2000 km → warning, nothing sent", async () => {
    const tree = await render(SHIFT);
    await pressByText(tree, "＋ dayReport.addTrip");
    await act(async () =>
      inputByLabel(tree, "dayReport.tripKm")[0].props.onChangeText("2500"),
    );
    await pressByText(tree, "common.save");
    expect(shiftService.saveDayReport).not.toHaveBeenCalled();
    expect(Alert.alert).toHaveBeenCalledWith(
      "common.error",
      "dayReport.tooManyKm",
    );
  });

  it("a 400 from the server shows the server's text", async () => {
    shiftService.saveDayReport.mockRejectedValueOnce({
      response: { status: 400, data: { message: ["trips.0.km must be ≥ 0"] } },
    });
    const tree = await render(SHIFT);
    await pressByText(tree, "common.save");
    expect(Alert.alert).toHaveBeenCalledWith(
      "common.error",
      "trips.0.km must be ≥ 0",
    );
  });

  it("deleting every trip sends trips: [] and the km the field shows", async () => {
    const tree = await render({
      ...SHIFT,
      trips: [{ from: "A", to: "B", purpose: "C", km: 12 }],
    });
    expect(
      tree.root.findByProps({ testID: "day-report-km-sum" }).props.children,
    ).toBe("12");
    await act(async () => removeButtons(tree)[0].props.onPress());
    expect(tree.root.findAllByProps({ testID: "day-report-km-sum" })).toEqual(
      [],
    );
    const km = tree.root
      .findAllByType(TextInput)
      .find((node) => node.props.value === "12");
    await act(async () => km.props.onChangeText("9,5"));
    await pressByText(tree, "common.save");
    expect(lastPayload()).toMatchObject({ travelKm: 9.5, trips: [] });
  });

  it("saved trips left untouched are not sent again (only travelKm = sum)", async () => {
    const tree = await render({
      ...SHIFT,
      travelKm: 12,
      trips: [{ from: "A", to: "B", purpose: "C", km: 12 }],
    });
    await pressByText(tree, "common.save");
    expect(lastPayload().travelKm).toBe(12);
    expect("trips" in lastPayload()).toBe(false);
  });

  it("«Kopiera» repeats the last day's trips without the odometer", async () => {
    shiftService.getLastDayReport.mockResolvedValueOnce({
      shiftDate: "2026-11-26",
      travelKm: 30,
      trips: [
        {
          from: "Hem",
          to: "Bygget",
          purpose: "Villa Ek",
          km: 30,
          odometerStart: 100,
          odometerEnd: 130,
        },
      ],
    });
    const tree = await render(SHIFT);
    await pressByText(tree, "dayReport.copyLast");
    expect(inputByLabel(tree, "dayReport.tripFrom")[0].props.value).toBe("Hem");
    expect(inputByLabel(tree, "dayReport.odometerStart")).toEqual([]);
    await pressByText(tree, "common.save");
    expect(lastPayload().travelKm).toBe(30);
    expect(lastPayload().trips).toEqual([
      { from: "Hem", to: "Bygget", purpose: "Villa Ek", km: 30 },
    ]);
  });

  it("employer hid mileage → no km field, no trips; «Kopiera» leaves km and trips alone", async () => {
    companyService.getMyCompany.mockResolvedValue({
      hiddenReportFields: ["mileage"],
    });
    shiftService.getLastDayReport.mockResolvedValueOnce({
      shiftDate: "2026-11-26",
      travelKm: 30,
      perDiem: "full",
      trips: [{ from: "Hem", to: "Bygget", purpose: "X", km: 30 }],
    });
    const tree = await render(SHIFT);
    await flush();
    expect(tree.root.findAllByProps({ testID: "day-report-add-trip" })).toEqual(
      [],
    );
    expect(hasText(tree, "dayReport.km")).toBe(false);
    await pressByText(tree, "dayReport.copyLast");
    await pressByText(tree, "common.save");
    expect(lastPayload().perDiem).toBe("full");
    expect(lastPayload().travelKm).toBe(12);
    expect("trips" in lastPayload()).toBe(false);
  });
});
