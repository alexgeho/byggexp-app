import React, { useCallback, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Linking,
  Modal,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { CameraView, useCameraPermissions } from "expo-camera";
import { useTranslation } from "react-i18next";

import { BackButton } from "../BackButton/BackButton";
import { createStyles } from "./QrScannerModal.styles";
import { useTheme } from "../../../theme/ThemeContext";

// THE QR scanner of the app (owner 05.12: one component per kind) — reads
// one QR code and hands the raw string to `onScanned`. Used to register a tool
// from the label already stuck on it (CreateTool) and to look a tool up
// (Tools → «Skanna»). `onScanned` may return a promise: while it runs the hint
// says «Läser…»; if it resolves to `false` (not found) scanning resumes after a
// short cooldown. `error` shows under the frame, `paused` stops reading (a sheet
// is open over the camera), `children` render inside the scanner (that sheet).
export function QrScannerModal({
  visible,
  onClose,
  onScanned,
  title,
  hint,
  error,
  paused = false,
  children,
}) {
  const { t } = useTranslation();
  const { theme } = useTheme();
  const styles = useMemo(() => createStyles(theme.content), [theme.content]);
  const [permission, requestPermission] = useCameraPermissions();
  const lockRef = useRef(false);
  const [scanning, setScanning] = useState(false);

  const handleScan = useCallback(
    async ({ data }) => {
      if (lockRef.current || !data) {
        return;
      }
      lockRef.current = true;
      setScanning(true);
      let accepted = true;
      try {
        accepted = (await onScanned(String(data).trim())) !== false;
      } catch (_error) {
        accepted = false;
      }
      setScanning(false);
      if (accepted) {
        lockRef.current = false;
      } else {
        // Allow a re-scan after a short cooldown.
        setTimeout(() => {
          lockRef.current = false;
        }, 1500);
      }
    },
    [onScanned],
  );

  const renderHeader = (dark) => (
    <View style={styles.header}>
      <BackButton
        backgroundColor={
          dark ? "rgba(255,255,255,0.15)" : "rgba(255, 255, 255, 0.6)"
        }
        tint={dark ? "dark" : "light"}
        borderColor="#FFFFFF50"
        onPress={onClose}
        iconSource={require("../../../assets/Arrow-left.png")}
      />
      <Text style={[styles.title, dark && { color: "#fff" }]}>
        {title || t("toolScan.title")}
      </Text>
      <View style={{ width: 44 }} />
    </View>
  );

  const renderBody = () => {
    if (!permission) {
      return (
        <View style={styles.center}>
          <ActivityIndicator size="large" color="#0785F4" />
        </View>
      );
    }

    if (!permission.granted) {
      return (
        <View style={styles.centerScreen}>
          {renderHeader(false)}
          <View style={styles.center}>
            <Text style={styles.permTitle}>
              {t("camera.cameraAccessTitle")}
            </Text>
            <Text style={styles.permText}>{t("toolScan.permText")}</Text>
            <TouchableOpacity
              style={styles.permBtn}
              onPress={
                permission.canAskAgain
                  ? requestPermission
                  : () => Linking.openSettings()
              }
            >
              <Text style={styles.permBtnText}>
                {permission.canAskAgain
                  ? t("toolScan.allowCamera")
                  : t("camera.openSettings")}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      );
    }

    return (
      <View style={styles.fill}>
        <CameraView
          style={StyleSheet.absoluteFill}
          facing="back"
          barcodeScannerSettings={{ barcodeTypes: ["qr"] }}
          onBarcodeScanned={paused ? undefined : handleScan}
        />
        <View style={styles.overlay} pointerEvents="box-none">
          {renderHeader(true)}
          <View style={styles.frameWrap} pointerEvents="none">
            <View style={styles.frame} />
            <Text style={styles.hint}>
              {scanning ? t("toolScan.reading") : hint || t("toolScan.aimHint")}
            </Text>
            {error ? <Text style={styles.error}>{error}</Text> : null}
          </View>
        </View>
        {children}
      </View>
    );
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      onRequestClose={onClose}
      statusBarTranslucent
    >
      {renderBody()}
    </Modal>
  );
}

export default QrScannerModal;
