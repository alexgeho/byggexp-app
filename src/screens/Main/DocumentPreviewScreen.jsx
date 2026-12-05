import React, { useMemo, useState } from "react";
import { ActivityIndicator, Alert, Image, Text, View } from "react-native";
import { styles } from "./DocumentPreviewScreen.styles";
import { useNavigation, useRoute } from "@react-navigation/native";
import { useTranslation } from "react-i18next";
import { WebView } from "react-native-webview";
import { useTheme } from "../../theme/ThemeContext";
import { ScreenHeader } from "../../components/common/ScreenHeader/ScreenHeader";
import { BottomBar } from "../../components/common/BottomBar/BottomBar";
import {
  buildPdfPreviewUrl,
  downloadAndShareDocument,
  getDocumentNameFromUrl,
  isImageDocument,
  isPdfDocument,
} from "../../utils/documentPreview";

export default function DocumentPreviewScreen() {
  const navigation = useNavigation();
  const route = useRoute();
  const { t } = useTranslation();
  const { theme } = useTheme();
  const [loading, setLoading] = useState(false);
  const [imageLoading, setImageLoading] = useState(true);
  const [webLoading, setWebLoading] = useState(true);

  const document = route.params?.document || {};
  const sourceUrl = document?.url || "";
  const documentName =
    document?.name ||
    getDocumentNameFromUrl(sourceUrl, t("documentPreview.fallbackName"));
  const mimeType = document?.mimeType || "";

  const showImagePreview = isImageDocument({
    mimeType,
    name: documentName,
    url: sourceUrl,
  });
  const showPdfPreview = isPdfDocument({
    mimeType,
    name: documentName,
    url: sourceUrl,
  });
  const pdfPreviewUrl = useMemo(
    () => buildPdfPreviewUrl(sourceUrl),
    [sourceUrl],
  );

  const handleDownload = async () => {
    try {
      setLoading(true);
      await downloadAndShareDocument({
        url: sourceUrl,
        fileName: documentName,
      });
    } catch (error) {
      console.error("Failed to download document:", error);
      Alert.alert(
        t("documentPreview.downloadFailedTitle"),
        t("documentPreview.downloadFailedMessage"),
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <View
      style={[styles.container, { backgroundColor: theme.content.background }]}
    >
      {/* The one ScreenHeader: back · the document's name (owner 05.12). */}
      <ScreenHeader
        title={documentName}
        onBack={() => navigation.goBack()}
        standalone
      />

      <View style={styles.content}>
        <View
          style={[
            styles.previewCard,
            {
              backgroundColor: theme.content.surface,
              borderColor: theme.content.border,
            },
          ]}
        >
          {showImagePreview ? (
            <>
              <Image
                source={{ uri: sourceUrl }}
                style={styles.imagePreview}
                resizeMode="contain"
                onLoadEnd={() => setImageLoading(false)}
              />
              {imageLoading ? (
                <View style={styles.loadingOverlay}>
                  <ActivityIndicator
                    size="large"
                    color={theme.colors.primary}
                  />
                </View>
              ) : null}
            </>
          ) : null}

          {showPdfPreview ? (
            <>
              <WebView
                source={{ uri: pdfPreviewUrl }}
                style={styles.webview}
                startInLoadingState={true}
                onLoadEnd={() => setWebLoading(false)}
                renderLoading={() => (
                  <View style={styles.loadingOverlay}>
                    <ActivityIndicator
                      size="large"
                      color={theme.colors.primary}
                    />
                  </View>
                )}
                allowsInlineMediaPlayback={true}
                originWhitelist={["*"]}
              />
              {webLoading ? (
                <View style={styles.loadingOverlay}>
                  <ActivityIndicator
                    size="large"
                    color={theme.colors.primary}
                  />
                </View>
              ) : null}
            </>
          ) : null}

          {!showImagePreview && !showPdfPreview ? (
            <View style={styles.unsupportedWrap}>
              <Text
                style={[
                  styles.unsupportedTitle,
                  {
                    color: theme.content.textPrimary,
                    fontFamily: theme.text.fontFamily.semiBold,
                  },
                ]}
              >
                {t("documentPreview.previewUnavailable")}
              </Text>
              <Text
                style={[
                  styles.unsupportedText,
                  {
                    color: theme.content.textSecondary,
                    fontFamily: theme.text.fontFamily.medium,
                  },
                ]}
              >
                {t("documentPreview.unsupportedText")}
              </Text>
            </View>
          ) : null}
        </View>
      </View>

      {loading ? (
        <View style={styles.downloadOverlay} pointerEvents="none">
          <ActivityIndicator size="large" color={theme.colors.primary} />
        </View>
      ) : null}

      {/* One document, one format: the round share button shares it
          directly, as on Arbetspass/Körjournal. */}
      <BottomBar
        onLeftPress={() => navigation.navigate("Main")}
        onRightPress={() => navigation.navigate("Menu")}
        actionIcon="share"
        onAddPress={handleDownload}
        addDisabled={loading}
        addAccessibilityLabel={t("common.shareDocument")}
      />
    </View>
  );
}
