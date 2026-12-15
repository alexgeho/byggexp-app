import React from "react";
import TestRenderer, { act } from "react-test-renderer";
import { Image, Keyboard, Platform, StyleSheet, TextInput } from "react-native";

import { ThemeProvider } from "../../../../theme/ThemeContext";
import PhotoCommentSheet from "../PhotoCommentSheet";

jest.mock("react-native-vector-icons/Feather", () => "Icon");
jest.mock("@react-native-async-storage/async-storage", () =>
  require("@react-native-async-storage/async-storage/jest/async-storage-mock"),
);

const render = (node) => {
  let tree;
  act(() => {
    tree = TestRenderer.create(<ThemeProvider>{node}</ThemeProvider>);
  });
  return tree;
};
const byId = (tree, id) =>
  tree.root.findAll(
    (n) => n.props.testID === id && typeof n.type !== "string",
  )[0];

// DESIGN-SYSTEM «Фото: комментарий сразу после снимка» (owner 14–15.12).
describe("PhotoCommentSheet", () => {
  const assets = [{ uri: "file:///a.jpg" }];

  it("shows a small thumbnail beside the field and two equal buttons in one row", () => {
    const tree = render(
      <PhotoCommentSheet assets={assets} onSubmit={jest.fn()} />,
    );
    const thumb = StyleSheet.flatten(tree.root.findByType(Image).props.style);
    expect(thumb.width).toBe(72);
    expect(thumb.height).toBe(72);
    const skip = StyleSheet.flatten(
      byId(tree, "photo-comment-skip").props.style,
    );
    const save = StyleSheet.flatten(
      byId(tree, "photo-comment-save").props.style,
    );
    expect(skip.flex).toBe(1);
    expect(save.flex).toBe(1);
  });

  it("saves with the comment, skips without, return key saves", async () => {
    const onSubmit = jest.fn(() => Promise.resolve());
    const tree = render(
      <PhotoCommentSheet assets={assets} onSubmit={onSubmit} />,
    );
    const input = tree.root.findByType(TextInput);
    act(() => input.props.onChangeText("  Spricka i väggen "));
    await act(async () => byId(tree, "photo-comment-save").props.onPress());
    expect(onSubmit).toHaveBeenLastCalledWith("Spricka i väggen");
    await act(async () => byId(tree, "photo-comment-skip").props.onPress());
    expect(onSubmit).toHaveBeenLastCalledWith("");
    await act(async () =>
      tree.root.findByType(TextInput).props.onSubmitEditing(),
    );
    expect(onSubmit).toHaveBeenCalledTimes(3);
  });

  it("on iOS the sheet stands on the keyboard's top edge", () => {
    const listeners = {};
    jest.spyOn(Keyboard, "addListener").mockImplementation((name, cb) => {
      listeners[name] = cb;
      return { remove: jest.fn() };
    });
    Platform.OS = "ios";
    const tree = render(
      <PhotoCommentSheet assets={assets} onSubmit={jest.fn()} />,
    );
    act(() => listeners.keyboardWillShow({ endCoordinates: { height: 300 } }));
    const sheet = tree.root.findAll(
      (n) => n.props.testID === "photo-comment-sheet" && n.props.style,
    )[0];
    expect(StyleSheet.flatten(sheet.props.style).paddingBottom).toBe(316);
  });
});
