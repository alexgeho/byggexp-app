import React from "react";
import TestRenderer, { act } from "react-test-renderer";
import { Text, TextInput, TouchableOpacity } from "react-native";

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
};

describe("Dagens rapport — Körjournal", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    companyService.getMyCompany.mockResolvedValue({});
  });

  it("without trips the km field stays a manual input and trips go as []", async () => {
    const tree = await render(SHIFT);
    expect(tree.root.findAllByProps({ testID: "day-report-km-sum" })).toEqual(
      [],
    );
    await pressByText(tree, "common.save");
    expect(shiftService.saveDayReport).toHaveBeenCalledWith(
      "s1",
      expect.objectContaining({ travelKm: 12, trips: [] }),
    );
  });

  it("a new trip is prefilled with the project's address and name; km becomes the read-only sum", async () => {
    const tree = await render(SHIFT);
    await pressByText(tree, "＋ dayReport.addTrip");

    expect(inputByLabel(tree, "dayReport.tripTo")[0].props.value).toBe(
      "Storgatan 1, Malmö",
    );
    expect(inputByLabel(tree, "dayReport.tripPurpose")[0].props.value).toBe(
      "Villa Ek",
    );
    const km = inputByLabel(tree, "dayReport.tripKm")[0];
    expect(km.props.selectTextOnFocus).toBe(true);
    await act(async () => km.props.onChangeText("7,5"));

    await pressByText(tree, "＋ dayReport.addTrip");
    await act(async () =>
      inputByLabel(tree, "dayReport.tripKm")[1].props.onChangeText("4"),
    );

    const sum = tree.root.findByProps({ testID: "day-report-km-sum" });
    expect(sum.props.children).toBe("11.5");

    await pressByText(tree, "common.save");
    const payload = shiftService.saveDayReport.mock.calls[0][1];
    expect(payload.travelKm).toBe(11.5);
    expect(payload.trips).toEqual([
      { from: "", to: "Storgatan 1, Malmö", purpose: "Villa Ek", km: 7.5 },
      { from: "", to: "Storgatan 1, Malmö", purpose: "Villa Ek", km: 4 },
    ]);
  });

  it("odometer start/slut fills the trip's km", async () => {
    const tree = await render(SHIFT);
    await pressByText(tree, "＋ dayReport.addTrip");
    await pressByText(tree, "＋ dayReport.odometer");
    await act(async () =>
      inputByLabel(tree, "dayReport.odometerStart")[0].props.onChangeText(
        "1000",
      ),
    );
    await act(async () =>
      inputByLabel(tree, "dayReport.odometerEnd")[0].props.onChangeText("1023"),
    );
    expect(inputByLabel(tree, "dayReport.tripKm")[0].props.value).toBe("23");
  });

  it("removing the last trip gives the manual km field back", async () => {
    const tree = await render({
      ...SHIFT,
      trips: [{ from: "A", to: "B", purpose: "C", km: 12 }],
    });
    expect(
      tree.root.findByProps({ testID: "day-report-km-sum" }).props.children,
    ).toBe("12");
    const remove = tree.root
      .findAllByType(TouchableOpacity)
      .find((node) => node.props.accessibilityLabel === "dayReport.removeTrip");
    await act(async () => remove.props.onPress());
    expect(tree.root.findAllByProps({ testID: "day-report-km-sum" })).toEqual(
      [],
    );
  });

  it("employer hid mileage → no km field and no trips", async () => {
    companyService.getMyCompany.mockResolvedValue({
      hiddenReportFields: ["mileage"],
    });
    const tree = await render(SHIFT);
    await flush();
    expect(tree.root.findAllByProps({ testID: "day-report-add-trip" })).toEqual(
      [],
    );
    expect(
      tree.root
        .findAllByType(Text)
        .some((node) => node.props.children === "dayReport.km"),
    ).toBe(false);
  });
  it("deleting every trip sends trips: [] and the km the field shows", async () => {
    const tree = await render({
      ...SHIFT,
      trips: [{ from: "A", to: "B", purpose: "C", km: 12 }],
    });
    const remove = tree.root
      .findAllByType(TouchableOpacity)
      .find((node) => node.props.accessibilityLabel === "dayReport.removeTrip");
    await act(async () => remove.props.onPress());
    const km = tree.root
      .findAllByType(TextInput)
      .find((node) => node.props.value === "12");
    await act(async () => km.props.onChangeText("9,5"));
    await pressByText(tree, "common.save");
    expect(shiftService.saveDayReport).toHaveBeenCalledWith(
      "s1",
      expect.objectContaining({ travelKm: 9.5, trips: [] }),
    );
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
    const payload = shiftService.saveDayReport.mock.calls[0][1];
    expect(payload.travelKm).toBe(30);
    expect(payload.trips).toEqual([
      { from: "Hem", to: "Bygget", purpose: "Villa Ek", km: 30 },
    ]);
  });
});
