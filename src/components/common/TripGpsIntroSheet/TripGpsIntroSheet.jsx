import React, { useMemo } from "react";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { useTranslation } from "react-i18next";

import { useTheme } from "../../../theme/ThemeContext";
import { radius, size } from "../../../theme/tokens";
import { BottomSheet } from "../BottomSheet/BottomSheet";

// Shown once before the first GPS trip: what the phone measures, and that the
// route is never saved. «Fortsätt» goes on to the permission prompt.
export function TripGpsIntroSheet({ visible, onContinue, onClose }) {
  const { t } = useTranslation();
  const { theme } = useTheme();
  const styles = useMemo(() => createStyles(theme.content), [theme.content]);

  const points = [
    t("tripGps.introKm"),
    t("tripGps.introRoute"),
    t("tripGps.introStop"),
  ];

  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      title={t("tripGps.introTitle")}
    >
      <View style={styles.points}>
        {points.map((point) => (
          <View key={point} style={styles.point}>
            <Text style={styles.bullet}>•</Text>
            <Text style={styles.pointText}>{point}</Text>
          </View>
        ))}
      </View>
      <TouchableOpacity
        testID="trip-gps-intro-continue"
        style={styles.continue}
        onPress={onContinue}
        activeOpacity={0.85}
      >
        <Text style={styles.continueText}>{t("tripGps.introContinue")}</Text>
      </TouchableOpacity>
    </BottomSheet>
  );
}

const createStyles = (c) =>
  StyleSheet.create({
    points: { gap: 12 },
    point: { flexDirection: "row", gap: 8 },
    bullet: { color: c.textMuted, fontSize: 16, lineHeight: 22 },
    pointText: { flex: 1, color: c.textPrimary, fontSize: 16, lineHeight: 22 },
    continue: {
      height: size.control,
      borderRadius: radius.control,
      backgroundColor: "#0785F4",
      alignItems: "center",
      justifyContent: "center",
    },
    continueText: { color: "#FFFFFF", fontSize: 16, fontWeight: "700" },
  });

export default TripGpsIntroSheet;
