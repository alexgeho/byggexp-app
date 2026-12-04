import React, { useContext, useState } from "react";
import { View, Text, TouchableOpacity, Image } from "react-native";
import Svg, { Defs, RadialGradient, Stop, Rect } from "react-native-svg";
import { useNavigation, useFocusEffect } from "@react-navigation/native";
import Icon from "react-native-vector-icons/Feather";
import { AppIcon, isCustomIcon } from "../AppIcon";
import { useTranslation } from "react-i18next";
import { useTheme } from "../../../theme/ThemeContext";
import {
  mainButtons,
  getDefaultEnabledButtons,
} from "../../../constants/mainButtons";
import {
  getEnabledButtons,
  getButtonsOrder,
} from "../../../utils/homeButtonsStorage";
import {
  canCreateProjects,
  isHomeButtonVisible,
  canViewEmployeeStatsForProject,
} from "../../../utils/userRoles";
import AuthContext from "../../../contexts/AuthContext";
import { useUnreadChats } from "../../../hooks/useUnreadChats";
import { useTaskProjectBadges } from "../../../hooks/useTaskProjectBadges";
import { useHomeButtonStats } from "../../../hooks/useHomeButtonStats";
import { useHomeButtonExtras } from "../../../hooks/useHomeButtonExtras";
import UnreadBadge from "../UnreadBadge/UnreadBadge";
import { HomeButtonExtraInfo } from "./HomeButtonExtraInfo";
import { createStyles } from "./MainButtonsGrid.styles";

// When rendered inside the Home customize drawer, the parent passes live
// overrides so toggling a button previews instantly; standalone it loads its
// own config from storage on focus.
export default function MainButtonsGrid({
  enabledButtonsOverride,
  buttonsOrderOverride,
  onAddPress,
  // false = the minimal look (owner 04.12): no badges on any button.
  showInfo = true,
} = {}) {
  const navigation = useNavigation();
  const { t } = useTranslation();
  const { user, userId, selectedProject, hasPermission } =
    useContext(AuthContext);
  const { theme } = useTheme();
  const selectedProjectId = selectedProject?._id || selectedProject?.id;

  const styles = createStyles(theme);
  const { unreadCount } = useUnreadChats();
  const { overdueTaskCount, taskDeadlines, projectStart, projectDeadline } =
    useTaskProjectBadges({
      projectId: selectedProjectId,
    });
  const showEmployeeStats = canViewEmployeeStatsForProject(
    user?.role,
    userId || user?._id || user?.id,
    selectedProject,
  );
  const { employeeStats, shiftStats, refreshStats } = useHomeButtonStats({
    projectId: selectedProjectId,
    loadEmployeeStats: showEmployeeStats,
  });

  // Re-fetch the "at work" / employee counts every time Home regains focus, so
  // they reconcile with the backend after adding an employee, checking in, etc.
  // (the hook otherwise only refetches when the project id changes).
  useFocusEffect(
    React.useCallback(() => {
      refreshStats?.();
    }, [refreshStats]),
  );

  const [enabledButtons, setEnabledButtons] = useState(() =>
    getDefaultEnabledButtons(user?.role),
  );
  const [buttonsOrder, setButtonsOrder] = useState(() =>
    mainButtons.map((button) => button.id),
  );

  // Measure the grid width so the two columns get equal gaps (theme.gridGap)
  // both horizontally and vertically, with the outer edges flush to the
  // container. Without this, a percentage width + "space-between" makes the
  // horizontal gap differ from the vertical one.
  const [gridWidth, setGridWidth] = useState(0);
  const gridGap = theme.homeButton.gridGap;
  // Floor the width so two columns always fit: a fractional width rounds up on
  // Android's pixel grid and pushes the second button onto its own row.
  const columnButtonWidth =
    gridWidth > 0
      ? Math.floor((gridWidth - gridGap) / 2)
      : theme.homeButton.width;

  useFocusEffect(
    React.useCallback(
      function loadButtons() {
        async function fetchButtons() {
          const savedButtons = await getEnabledButtons();
          const savedOrder = await getButtonsOrder();

          setEnabledButtons(
            savedButtons ?? getDefaultEnabledButtons(user?.role),
          );

          setButtonsOrder(savedOrder);
        }

        fetchButtons();
      },
      [user?.role],
    ),
  );

  // Live overrides (from the customize drawer) win over the storage-loaded
  // state so toggles/reorders preview instantly.
  const effectiveEnabled = enabledButtonsOverride ?? enabledButtons;
  const effectiveOrder = buttonsOrderOverride ?? buttonsOrder;

  const orderedButtons = effectiveOrder
    .map(function toButton(id) {
      return mainButtons.find(function byId(button) {
        return button.id === id;
      });
    })
    .filter(Boolean)
    .filter(function filterButtons(button) {
      return isHomeButtonVisible(
        button,
        effectiveEnabled,
        user?.role,
        hasPermission,
      );
    });

  const { extras, refreshExtras } = useHomeButtonExtras({
    projectId: selectedProjectId,
    buttonIds: orderedButtons.map((button) => button.id),
    enabled: showInfo,
  });
  // Fresh hours / bookings / km each time home is back in front.
  useFocusEffect(
    React.useCallback(() => {
      refreshExtras?.();
    }, [refreshExtras]),
  );

  function handlePress(screen) {
    // Körjournal (owner 04.12, variant A): the worker sees his trips; the
    // foreman gets the trip orders (as «Mina order», with «＋»), the first
    // card being his own körjournal.
    if (screen === "Korjournal" && canCreateProjects(user?.role)) {
      navigation.navigate("Projects", { orderType: "trip" });
      return;
    }
    navigation.navigate(screen);
  }

  return (
    <View
      style={styles.container}
      onLayout={function onGridLayout(event) {
        const nextWidth = event.nativeEvent.layout.width;
        setGridWidth(function keepStable(previousWidth) {
          return Math.abs(previousWidth - nextWidth) > 0.5
            ? nextWidth
            : previousWidth;
        });
      }}
    >
      {orderedButtons.map(function renderButton(button) {
        const buttonColor = theme.colors.buttonColors?.[button.id];
        // Vector icons take the label's colour, so the icon and the word
        // under it read as one thing (the coloured cards keep white).
        const iconColor = buttonColor ? "#FFFFFF" : styles.buttonText.color;

        return (
          <View
            key={button.id}
            style={[
              styles.button,
              { width: columnButtonWidth },
              buttonColor && {
                backgroundColor: buttonColor,
                borderColor: "#FFFFFF",
              },
            ]}
          >
            {theme.colors.cardGlow && !buttonColor ? (
              // Fixed-size glow anchored to the bottom-right corner, so it
              // looks identical whatever the card's height (Figma blurred
              // ellipse). Card overflow:hidden clips it to the rounded corner.
              <Svg
                pointerEvents="none"
                width={190}
                height={190}
                style={{ position: "absolute", right: -30, bottom: -30 }}
              >
                <Defs>
                  <RadialGradient
                    id={`cardGlow-${button.id}`}
                    cx="50%"
                    cy="50%"
                    r="50%"
                  >
                    <Stop
                      offset="0"
                      stopColor={theme.colors.cardGlow}
                      stopOpacity="0.13"
                    />
                    <Stop
                      offset="0.55"
                      stopColor={theme.colors.cardGlow}
                      stopOpacity="0.05"
                    />
                    <Stop
                      offset="1"
                      stopColor={theme.colors.cardGlow}
                      stopOpacity="0"
                    />
                  </RadialGradient>
                </Defs>
                <Rect
                  x="0"
                  y="0"
                  width="190"
                  height="190"
                  fill={`url(#cardGlow-${button.id})`}
                />
              </Svg>
            ) : null}
            <TouchableOpacity
              style={styles.buttonInner}
              onPress={function onButtonPress() {
                handlePress(button.screen);
              }}
            >
              <View style={styles.iconWrapper}>
                {isCustomIcon(button.vectorIcon) ? (
                  // A glyph Feather lacks (the Körjournal car), with the
                  // font's stroke so it matches the other buttons.
                  <AppIcon
                    name={button.vectorIcon}
                    size={theme.homeButton.iconSize}
                    color={iconColor}
                    strokeWidth={2}
                  />
                ) : button.vectorIcon ? (
                  <Icon
                    name={button.vectorIcon}
                    size={theme.homeButton.iconSize}
                    color={iconColor}
                  />
                ) : (
                  <Image
                    source={button.icon}
                    style={[
                      styles.buttonIcon,
                      buttonColor && { tintColor: "#FFFFFF" },
                    ]}
                  />
                )}

                {/* With Detaljer on the count is in the badge «Olästa · N». */}
                {button.id === "chats" && !showInfo ? (
                  <UnreadBadge count={unreadCount} />
                ) : null}

                {button.id === "tasks" ? (
                  <UnreadBadge count={overdueTaskCount} />
                ) : null}
              </View>

              <Text
                style={[styles.buttonText, buttonColor && { color: "#FFFFFF" }]}
              >
                {t(`home.buttons.${button.id}`, button.title)}
              </Text>

              {showInfo ? (
                <HomeButtonExtraInfo
                  buttonId={button.id}
                  extras={extras}
                  unreadCount={unreadCount}
                  projectName={selectedProject?.name}
                  showEmployeeStats={showEmployeeStats}
                  employeeStats={employeeStats}
                  shiftStats={shiftStats}
                  taskDeadlines={taskDeadlines}
                  projectStart={projectStart}
                  projectDeadline={projectDeadline}
                  style={styles.infoBadgesRow}
                />
              ) : null}
            </TouchableOpacity>
          </View>
        );
      })}
      {onAddPress && orderedButtons.length % 2 === 1 ? (
        // An odd count leaves a hole in the last row: fill it with «+», which
        // opens the home-screen editor.
        <View style={[styles.button, { width: columnButtonWidth }]}>
          <TouchableOpacity
            style={[styles.buttonInner, styles.addInner]}
            onPress={onAddPress}
            accessibilityLabel={t("menu.customizeHome")}
          >
            <Icon
              name="plus"
              size={theme.homeButton.iconSize}
              color={styles.buttonText.color}
              style={styles.addIcon}
            />
          </TouchableOpacity>
        </View>
      ) : null}
    </View>
  );
}
