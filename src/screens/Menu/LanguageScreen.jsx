import React, { useMemo } from "react";
import { ScrollView } from "react-native";
import { useNavigation } from "@react-navigation/native";
import { useTranslation } from "react-i18next";
import { Screen } from "../../components/common/Screen/Screen";
import { BottomBar } from "../../components/common/BottomBar/BottomBar";
import { createStyles } from "./LanguageScreen.styles";
import { useTheme } from "../../theme/ThemeContext";
import { setLanguage } from "../../i18n";
import { LanguageList } from "../../components/common/LanguageList/LanguageList";

export default function LanguageScreen() {
  const navigation = useNavigation();
  const { theme } = useTheme();
  const styles = useMemo(() => createStyles(theme.content), [theme.content]);
  const { t, i18n } = useTranslation();
  const activeLanguage = i18n.language;

  return (
    <Screen title={t("language.title")} onBack={() => navigation.goBack()}>
      <ScrollView
        style={styles.scrollContainer}
        contentContainerStyle={styles.scrollContent}
      >
        <LanguageList
          value={activeLanguage}
          onSelect={(code) => setLanguage(code)}
        />
      </ScrollView>

      <BottomBar
        onLeftPress={() => navigation.navigate("Main")}
        onRightPress={() => navigation.navigate("Menu")}
        showAddButton={false}
      />
    </Screen>
  );
}
