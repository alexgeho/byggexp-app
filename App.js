import React, { useEffect, useState } from "react";
import { Linking, StyleSheet, Text, TextInput } from "react-native";
import { StatusBar } from "expo-status-bar";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { SafeAreaProvider } from "react-native-safe-area-context";
import * as Font from "expo-font";
import * as Updates from "expo-updates";
import { Oswald_500Medium } from "@expo-google-fonts/oswald";
import AppNavigator from "./src/navigation/AppNavigator";
import { AuthProvider } from "./src/contexts/AuthContext";
import { FeedbackProvider } from "./src/contexts/FeedbackContext";
import { ThemeProvider, useTheme } from "./src/theme/ThemeContext";
import NotificationBootstrap from "./src/components/NotificationBootstrap";
import { wasOpenedFromNotification } from "./src/services/notifications.service";
import ShiftLocationMonitor from "./src/components/ShiftLocationMonitor";
import LocationConsentBootstrap from "./src/components/LocationConsentBootstrap";
import MagicLinkHandler from "./src/components/MagicLinkHandler";
import { WelcomeSlides } from "./src/components/common/WelcomeSlides/WelcomeSlides";
// Side-effect imports: register the background location tasks via
// TaskManager.defineTask at module load, before the OS can invoke them
// headless. iOS uses the native geofence task; Android uses the
// foreground-service location task. tripGpsTask is the körjournal's own
// stream («Starta resa (GPS)»), separate from both.
import "./src/tasks/shiftGeofenceTask";
import "./src/tasks/shiftLocationUpdatesTask";
import "./src/tasks/tripGpsTask";
import ErrorBoundary from "./src/components/common/ErrorBoundary/ErrorBoundary";
import { initSentry } from "./src/utils/sentry";
import { loadStoredLanguage } from "./src/i18n";

// Start crash reporting as early as possible (no-op without a DSN).
initSentry();

const defaultTextStyle = { fontFamily: "System" };

const mergeDefaultStyle = (currentStyle) => {
  if (Array.isArray(currentStyle)) {
    const hasFontFamily = currentStyle.some((style) => style?.fontFamily);
    return hasFontFamily ? currentStyle : [defaultTextStyle, ...currentStyle];
  }

  if (currentStyle?.fontFamily) {
    return currentStyle;
  }

  return currentStyle ? [defaultTextStyle, currentStyle] : defaultTextStyle;
};

Text.defaultProps = Text.defaultProps || {};
Text.defaultProps.style = mergeDefaultStyle(Text.defaultProps.style);

TextInput.defaultProps = TextInput.defaultProps || {};
TextInput.defaultProps.style = mergeDefaultStyle(TextInput.defaultProps.style);

// The phone's own clock and icons: dark on the light themes, light on the
// dark one. They were pinned to dark and vanished into the black theme's
// background.
function ThemedStatusBar() {
  const { theme } = useTheme();
  return (
    <StatusBar style={theme?.content?.scheme === "dark" ? "light" : "dark"} />
  );
}

export default function App() {
  const [fontsLoaded, setFontsLoaded] = useState(false);

  // An over-the-air update downloads in the background and, with
  // fallbackToCacheTimeout at 0, only takes effect on the NEXT launch — so a
  // fix looks like it never shipped until the app is restarted twice. Check on
  // start and reload straight into the new bundle instead.
  useEffect(() => {
    if (__DEV__ || !Updates.isEnabled) {
      return;
    }

    let cancelled = false;

    (async () => {
      try {
        const { isAvailable } = await Updates.checkForUpdateAsync();
        if (!isAvailable || cancelled) {
          return;
        }
        await Updates.fetchUpdateAsync();
        // Opened from a push (or a link): the user is already on that screen —
        // a reload would drop them on Home. The update applies next launch.
        if (
          cancelled ||
          wasOpenedFromNotification() ||
          (await Linking.getInitialURL())
        ) {
          return;
        }
        await Updates.reloadAsync();
      } catch {
        // No network, or the check failed — the app simply runs what it has.
      }
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    async function bootstrap() {
      try {
        // The persisted-language read and the font load are independent — run
        // them together instead of serially so the first paint isn't gated on
        // an AsyncStorage round-trip followed by the font decode.
        await Promise.all([
          loadStoredLanguage(),
          Font.loadAsync({
            "DMSans-Regular": require("./src/assets/fonts/DMSans-Regular.ttf"),
            "DMSans-Bold": require("./src/assets/fonts/DMSans-Bold.ttf"),
            "DMSans-Medium": require("./src/assets/fonts/DMSans-Medium.ttf"),
            "DMSans-SemiBold": require("./src/assets/fonts/DMSans-Medium.ttf"),
            "Landasans-Medium": require("./src/assets/fonts/Landasans-Medium.otf"),
            Oswald_500Medium,
          }),
        ]);
      } catch (error) {
        console.error("Error during bootstrap (fonts/language):", error);
      } finally {
        setFontsLoaded(true);
      }
    }

    bootstrap();
  }, []);

  if (!fontsLoaded) {
    return null;
  }

  return (
    <GestureHandlerRootView style={styles.root}>
      <ErrorBoundary>
        <ThemeProvider>
          <AuthProvider>
            <SafeAreaProvider>
              <ThemedStatusBar />
              <FeedbackProvider>
                <NotificationBootstrap />
                <ShiftLocationMonitor />
                <LocationConsentBootstrap />
                <MagicLinkHandler />
                <AppNavigator />
                <WelcomeSlides />
              </FeedbackProvider>
            </SafeAreaProvider>
          </AuthProvider>
        </ThemeProvider>
      </ErrorBoundary>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
});
