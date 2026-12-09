import React from "react";
import { act, create } from "react-test-renderer";
import {
  ExpoSpeechRecognitionModule,
  useSpeechRecognitionEvent,
} from "expo-speech-recognition";

jest.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (k) => k, i18n: { language: "sv" } }),
}));
jest.mock("../../../../theme/ThemeContext", () => ({
  useTheme: () => ({ theme: { colors: { primary: "#2F80ED" } } }),
}));
jest.mock("../../AppIcon", () => ({ AppIcon: () => null }));

const { VoiceButton } = require("../VoiceButton");

it("dictation goes after the typed text, in Swedish, and stops on a second tap", async () => {
  const handlers = {};
  useSpeechRecognitionEvent.mockImplementation((name, fn) => {
    handlers[name] = fn;
  });
  const onChangeText = jest.fn();
  let tree;
  await act(async () => {
    tree = create(
      <VoiceButton value="Gjutning." onChangeText={onChangeText} />,
    );
  });
  const button = () => tree.root.findByProps({ accessibilityRole: "button" });
  await act(async () => button().props.onPress());
  expect(ExpoSpeechRecognitionModule.start).toHaveBeenCalledWith(
    expect.objectContaining({ lang: "sv-SE", continuous: true }),
  );
  await act(async () =>
    handlers.result({
      results: [{ transcript: "Regn hela dagen" }],
      isFinal: true,
    }),
  );
  expect(onChangeText).toHaveBeenLastCalledWith("Gjutning. Regn hela dagen");
  await act(async () => button().props.onPress());
  expect(ExpoSpeechRecognitionModule.stop).toHaveBeenCalled();
});
