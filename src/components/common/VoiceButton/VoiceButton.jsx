import React, { useRef, useState } from "react";
import { Alert, StyleSheet, TouchableOpacity } from "react-native";
import { useTranslation } from "react-i18next";

// An installed app without the native module (built before 09.12, updated
// over the air) shows no mic instead of crashing.
let speech = null;
try {
  speech = require("expo-speech-recognition");
  if (!speech?.ExpoSpeechRecognitionModule?.start) speech = null;
} catch {
  speech = null;
}
const noop = () => {};
const useSpeechEvent = speech ? speech.useSpeechRecognitionEvent : noop;

import { AppIcon } from "../AppIcon";
import { useTheme } from "../../../theme/ThemeContext";

// The app's language → the phone's speech locale (Swedish site talk by
// default: the diary is written in Swedish).
const SPEECH_LOCALES = {
  sv: "sv-SE",
  en: "en-US",
  ru: "ru-RU",
  uk: "uk-UA",
  no: "nb-NO",
  fi: "fi-FI",
  pl: "pl-PL",
  et: "et-EE",
  lt: "lt-LT",
  lv: "lv-LV",
  bs: "bs-BA",
};

export const voiceAvailable = () => Boolean(speech);

// THE mic of a text field (owner 09.12: «чтоб можно было войс заполнить»).
// Tap → listen, the words go after what is already typed, tap again → stop.
// On-device recognition (iOS Speech / Android SpeechRecognizer), no upload.
export function VoiceButton({ value, onChangeText, testID }) {
  const { t, i18n } = useTranslation();
  const { theme } = useTheme();
  const [listening, setListening] = useState(false);
  const baseRef = useRef("");
  const activeRef = useRef(false);

  const join = (said) =>
    [baseRef.current.trimEnd(), said.trim()].filter(Boolean).join(" ");

  useSpeechEvent("result", (event) => {
    if (!activeRef.current) return;
    const said = event.results?.[0]?.transcript || "";
    onChangeText(join(said));
    if (event.isFinal) baseRef.current = join(said);
  });
  useSpeechEvent("end", () => {
    if (!activeRef.current) return;
    activeRef.current = false;
    setListening(false);
  });
  useSpeechEvent("error", (event) => {
    if (!activeRef.current) return;
    activeRef.current = false;
    setListening(false);
    if (event.error !== "no-speech" && event.error !== "aborted") {
      Alert.alert(t("voice.failed"));
    }
  });

  const toggle = async () => {
    if (listening) {
      speech.ExpoSpeechRecognitionModule.stop();
      return;
    }
    const { granted } =
      await speech.ExpoSpeechRecognitionModule.requestPermissionsAsync();
    if (!granted) {
      Alert.alert(t("voice.noPermission"));
      return;
    }
    baseRef.current = value || "";
    activeRef.current = true;
    setListening(true);
    speech.ExpoSpeechRecognitionModule.start({
      lang: SPEECH_LOCALES[(i18n.language || "sv").slice(0, 2)] || "sv-SE",
      interimResults: true,
      continuous: true,
      addsPunctuation: true,
    });
  };

  if (!speech) return null;
  const color = theme.colors.primary;
  return (
    <TouchableOpacity
      onPress={toggle}
      style={[
        styles.button,
        { borderColor: color },
        listening && { backgroundColor: color },
      ]}
      hitSlop={8}
      accessibilityRole="button"
      accessibilityLabel={t(listening ? "voice.stop" : "voice.start")}
      testID={testID}
    >
      <AppIcon
        name={listening ? "square" : "mic"}
        size={16}
        color={listening ? "#FFFFFF" : color}
      />
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  button: {
    width: 32,
    height: 32,
    borderRadius: 16,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
    marginLeft: 12,
  },
});

export default VoiceButton;
