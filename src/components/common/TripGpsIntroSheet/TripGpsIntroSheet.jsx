import React, { useMemo } from "react";
import {
  Animated,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { useTranslation } from "react-i18next";

import useSheetEnter from "../../../hooks/useSheetEnter";
import { useTheme } from "../../../theme/ThemeContext";
import { onDark } from "../../../theme/colorUtils";
import { radius, size } from "../../../theme/tokens";

// Shown once before the first GPS trip: what the phone measures, and that the
// route is never saved. «Fortsätt» goes on to the permission prompt.
export function TripGpsIntroSheet({ visible, onContinue, onClose }) {
  const { t } = useTranslation();
  const { theme } = useTheme();
  const styles = useMemo(() => createStyles(theme.content), [theme.content]);
  const sheetEnter = useSheetEnter(visible);

  const points = [
    t("tripGps.introKm"),
    t("tripGps.introRoute"),
    t("tripGps.introStop"),
  ];

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <Pressable style={styles.backdrop} onPress={onClose} />
      <Animated.View style={[styles.container, sheetEnter]}>
        <View style={styles.handle} />
        <View style={styles.content}>
          <Text
            style={[
              styles.title,
              { fontFamily: theme.text.fontFamily.semiBold },
            ]}
          >
            {t("tripGps.introTitle")}
          </Text>
          {points.map((point) => (
            <View key={point} style={styles.point}>
              <Text style={styles.bullet}>•</Text>
              <Text style={styles.pointText}>{point}</Text>
            </View>
          ))}
          <TouchableOpacity
            testID="trip-gps-intro-continue"
            style={styles.continue}
            onPress={onContinue}
            activeOpacity={0.85}
          >
            <Text style={styles.continueText}>
              {t("tripGps.introContinue")}
            </Text>
          </TouchableOpacity>
        </View>
      </Animated.View>
    </Modal>
  );
}

const createStyles = (c) =>
  StyleSheet.create({
    backdrop: {
      position: "absolute",
      top: 0,
      left: 0,
      right: 0,
      bottom: 0,
      backgroundColor: "rgba(0,0,0,0.4)",
    },
    container: {
      position: "absolute",
      left: 0,
      right: 0,
      bottom: 0,
      backgroundColor: c.surface,
      borderTopLeftRadius: radius.sheet,
      borderTopRightRadius: radius.sheet,
      paddingTop: 10,
      paddingBottom: 28,
    },
    handle: {
      alignSelf: "center",
      backgroundColor: onDark(c, c.divider, "#CCCCCC"),
      width: 40,
      height: 4,
      borderRadius: 2,
    },
    content: { paddingHorizontal: 20, paddingTop: 12, gap: 12 },
    title: { color: c.textPrimary, fontSize: 22, textAlign: "center" },
    point: { flexDirection: "row", gap: 8 },
    bullet: { color: c.textMuted, fontSize: 16, lineHeight: 22 },
    pointText: { flex: 1, color: c.textPrimary, fontSize: 16, lineHeight: 22 },
    continue: {
      height: size.control,
      borderRadius: radius.control,
      backgroundColor: "#0785F4",
      alignItems: "center",
      justifyContent: "center",
      marginTop: 4,
    },
    continueText: { color: "#FFFFFF", fontSize: 16, fontWeight: "700" },
  });

export default TripGpsIntroSheet;
