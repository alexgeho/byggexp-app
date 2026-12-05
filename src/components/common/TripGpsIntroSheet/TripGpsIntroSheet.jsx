import React, { useMemo } from "react";
import { StyleSheet, Text, View } from "react-native";
import { useTranslation } from "react-i18next";

import { useTheme } from "../../../theme/ThemeContext";
import { BottomSheet } from "../BottomSheet/BottomSheet";
import { Button } from "../ui/Button";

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
      <Button
        testID="trip-gps-intro-continue"
        title={t("tripGps.introContinue")}
        onPress={onContinue}
      />
    </BottomSheet>
  );
}

const createStyles = (c) =>
  StyleSheet.create({
    points: { gap: 12 },
    point: { flexDirection: "row", gap: 8 },
    bullet: { color: c.textMuted, fontSize: 16, lineHeight: 22 },
    pointText: { flex: 1, color: c.textPrimary, fontSize: 16, lineHeight: 22 },
  });

export default TripGpsIntroSheet;
