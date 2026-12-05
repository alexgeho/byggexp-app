import React from "react";
import { Platform } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useNavigation } from "@react-navigation/native";
import { layout, space } from "../../../theme/spacing";
import { screenPaddingTop } from "../../../styles/screenLayout";
import { BottomBar } from "../BottomBar/BottomBar";

const IS_WEB = Platform.OS === "web";

// Bottom clearance a form's scroll content needs under the floating BottomBar.
export const formBottomClearance = layout.listBottom;

// Root of a FormHeader screen. On native the top is the same fixed pad every
// standard screen uses (48 + its 20 header pad), so a form's header and first
// card sit at the exact height of Create project's — not wherever the device's
// safe-area inset happens to put them. Web keeps the real inset.
//
// Every form carries the same BottomBar (home · menu, no round button) as
// Skapa projekt and the rest of the app (owner 05.12). `bottomBar={false}`
// only for a form with its own pinned FormFooter (Bokning, owner 17.11).
// The scroll content then ends `formBottomClearance` above the bottom.
export function FormScreen({
  style,
  edges = ["top"],
  bottomBar = true,
  children,
}) {
  const bar = bottomBar ? <FormBottomBar /> : null;
  if (IS_WEB) {
    return (
      <SafeAreaView style={style} edges={edges}>
        {children}
        {bar}
      </SafeAreaView>
    );
  }
  return (
    <SafeAreaView
      style={[
        style,
        { paddingTop: screenPaddingTop + space.xl - layout.headerToContent },
      ]}
      edges={edges.filter((e) => e !== "top")}
    >
      {children}
      {bar}
    </SafeAreaView>
  );
}

function FormBottomBar() {
  const navigation = useNavigation();
  return (
    <BottomBar
      onLeftPress={() => navigation.navigate("Main")}
      onRightPress={() => navigation.navigate("Menu")}
      showAddButton={false}
    />
  );
}
