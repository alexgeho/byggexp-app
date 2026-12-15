import React from "react";
import TestRenderer, { act } from "react-test-renderer";
import { Text } from "react-native";

import { ThemeProvider } from "../../../../theme/ThemeContext";
import { PhotoDateGrid } from "../PhotoDateGrid";

jest.mock("react-native-vector-icons/Feather", () => "Icon");
jest.mock("expo-image", () => ({ Image: "ExpoImage" }));
jest.mock("@react-native-async-storage/async-storage", () =>
  require("@react-native-async-storage/async-storage/jest/async-storage-mock"),
);

// Owner 15.12: a photo's comment is on its tile — one line, ending in «…».
describe("PhotoDateGrid", () => {
  it("shows a photo's comment on the tile in one line", () => {
    let tree;
    act(() => {
      tree = TestRenderer.create(
        <ThemeProvider>
          <PhotoDateGrid
            sections={[
              {
                date: "2026-12-15",
                items: [
                  { url: "/a.jpg", comment: "Vad kostar golv?!" },
                  { url: "/b.jpg" },
                ],
              },
            ]}
          />
        </ThemeProvider>,
      );
    });
    const caption = tree.root
      .findAllByType(Text)
      .find((node) => node.props.children === "Vad kostar golv?!");
    expect(caption).toBeTruthy();
    expect(caption.props.numberOfLines).toBe(1);
  });

  it("marks a photo taken without a shift with the «!»", () => {
    let tree;
    act(() => {
      tree = TestRenderer.create(
        <ThemeProvider>
          <PhotoDateGrid
            sections={[
              {
                date: "2026-12-15",
                items: [{ url: "/a.jpg", loose: true }, { url: "/b.jpg" }],
              },
            ]}
          />
        </ThemeProvider>,
      );
    });
    const tags = tree.root.findAll(
      (node) =>
        node.props.testID === "photo-tile-loose" &&
        typeof node.type === "string",
    );
    expect(tags).toHaveLength(1);
  });
});
