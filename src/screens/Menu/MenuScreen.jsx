import React, {
  useContext,
  useMemo,
  useState,
  useCallback,
  useRef,
} from "react";
import {
  Alert,
  View,
  Text,
  Image,
  ScrollView,
  TouchableOpacity,
  Modal,
  TextInput,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
} from "react-native";
import { useNavigation, useFocusEffect } from "@react-navigation/native";
import { useTranslation } from "react-i18next";
import { useTheme } from "../../theme/ThemeContext";
import { MenuButton } from "../../components/common/MenuButton/MenuButton";
import AuthContext from "../../contexts/AuthContext";
import { userService } from "../../services";
import { BottomBar } from "../../components/common/BottomBar/BottomBar";
import { BackButton } from "../../components/common/BackButton/BackButton";
import { createStyles } from "./MenuScreen.styles";
import useHiddenReportFields from "../../hooks/useHiddenReportFields";
import { resolveUploadUrl } from "../../utils/shifts";
import {
  isEgenkontrollOnly,
  isModuleEnabled,
} from "../../utils/companyModules";

// Menu entry → web module key (company plan / module settings).
const MENU_MODULES = {
  tasks: "tasks",
  shifts: "shifts",
  employees: "users",
  tools: "tools",
  projects: "projects",
  egenkontroll: "kma",
  planning: "schedule",
  economy: "invoices",
};

// One icon collection for the whole menu (Feather), keyed by item id — replaces
// the mixed PNG glyphs so every row reads as the same set.
const MENU_ICONS = {
  customizeHome: "home",
  logout: "log-out",
  account: "user",
  notifications: "bell",
  documents: "file-text",
  chats: "message-circle",
  employees: "user-plus",
  tools: "tool",
  korjournal: "navigation",
  planning: "calendar",
  economy: "dollar-sign",
  tasks: "check-square",
  shifts: "clock",
  workShifts: "clock",
  projects: "folder",
  offers: "file-text",
  invoices: "file",
  // The bills that come in — the inbox, next to the ones we send out.
  "supplier-invoices": "inbox",
  clients: "users",
  articles: "package",
  suppliers: "truck",
  company: "briefcase",
  language: "globe",
  legal: "shield",
  guide: "book-open",
  help: "help-circle",
  reportBug: "alert-triangle",
  about: "info",
};

export default function MenuScreen() {
  const navigation = useNavigation();
  const { t } = useTranslation();
  const showMileage = !useHiddenReportFields().includes("mileage");
  const { theme } = useTheme();
  const styles = createStyles(theme);
  const { user, logout, hasPermission, updateStoredUser } =
    useContext(AuthContext);
  // The persisted AuthContext `user` (from login / getInfo) may not carry an
  // avatarUrl, so the header would fall back to the placeholder even when the
  // account has a real photo. Fetch the full profile on focus — like MyAccount —
  // and prefer its avatarUrl, falling back to the context user.
  const profileId = user?._id || user?.id || null;
  // Seed from the (persisted) user so the real photo shows immediately on
  // entry instead of flashing the default avatar while the profile loads.
  const [profileAvatarUrl, setProfileAvatarUrl] = useState(
    () => user?.avatarUrl ?? null,
  );

  // Keep the latest user / updater reachable from the focus effect without
  // widening its deps (which would re-fetch on every unrelated user change).
  const userRef = useRef(user);
  userRef.current = user;
  const updateStoredUserRef = useRef(updateStoredUser);
  updateStoredUserRef.current = updateStoredUser;

  useFocusEffect(
    useCallback(() => {
      if (!profileId) {
        return undefined;
      }

      let active = true;
      userService
        .getById(profileId)
        .then((profile) => {
          if (!active) {
            return;
          }
          const nextAvatarUrl = profile?.avatarUrl ?? null;
          setProfileAvatarUrl(nextAvatarUrl);
          // Persist the avatar + job title onto the shared user so they're there
          // instantly on the next entry (and after a cold start) — killing the
          // default-avatar flash for good, and picking up an admin-set profession.
          const nextProfession = (profile?.profession ?? "").trim();
          const avatarChanged =
            nextAvatarUrl && nextAvatarUrl !== userRef.current?.avatarUrl;
          const professionChanged =
            profile?.profession != null &&
            nextProfession !== (userRef.current?.profession ?? "").trim();
          if (avatarChanged || professionChanged) {
            updateStoredUserRef.current?.({
              ...userRef.current,
              ...(avatarChanged ? { avatarUrl: nextAvatarUrl } : {}),
              ...(professionChanged ? { profession: nextProfession } : {}),
            });
          }
        })
        .catch((error) => {
          console.error("MenuScreen: Failed to load profile avatar:", error);
        });

      return () => {
        active = false;
      };
    }, [profileId]),
  );

  // Collapsible categories: the page was one long scroll, so it opens on
  // "Inställningar" alone and every other category starts collapsed — one open
  // section is what the screen is for, the rest are a tap away.
  const [collapsedSections, setCollapsedSections] = useState({
    projects: true,
    economy: true,
    information: true,
    support: true,
  });
  const toggleSection = useCallback((id) => {
    setCollapsedSections((prev) => ({ ...prev, [id]: !prev[id] }));
  }, []);

  const avatarSource = resolveUploadUrl(profileAvatarUrl || user?.avatarUrl);
  // Economy/invoicing is gated on the finance.manage capability, so a delegated
  // "office" user sees it even without an admin role.
  const canFinance = hasPermission("finance.manage");

  // Profile: the person's name + a self-authored job title (yrkestitel /
  // `profession`) badge — the same for everyone (worker AND admin). If the title
  // is unset, the badge is a tappable invite to add one. Tapping it opens an
  // inline editor that persists the title to the profile.
  const professionText = (user?.profession || "").trim();
  const badgeIsPlaceholder = !professionText;
  const badgeText = professionText || t("menu.addTitle");
  const displayName = user?.name || t("menu.userFallback");

  const [titleModalOpen, setTitleModalOpen] = useState(false);
  const [titleDraft, setTitleDraft] = useState("");
  const [savingTitle, setSavingTitle] = useState(false);

  const openTitleEditor = useCallback(() => {
    setTitleDraft((user?.profession || "").trim());
    setTitleModalOpen(true);
  }, [user?.profession]);

  const saveTitle = useCallback(async () => {
    if (!profileId) {
      return;
    }
    const next = titleDraft.trim();
    if (next === (user?.profession || "").trim()) {
      setTitleModalOpen(false);
      return;
    }
    try {
      setSavingTitle(true);
      await userService.update(profileId, { profession: next });
      updateStoredUser?.({ ...user, profession: next });
      setTitleModalOpen(false);
    } catch (error) {
      console.error("MenuScreen: Failed to save job title:", error);
    } finally {
      setSavingTitle(false);
    }
  }, [titleDraft, user, profileId, updateStoredUser]);

  const menuItems = useMemo(() => {
    const baseItems = [
      {
        id: "customizeHome",
        // Open Home and slide the customize drawer in over it, so theme /
        // layout changes preview live on the visible part of the home screen.
        // Solo Egenkontroll: home is the list (no drawer) — open the theme
        // picker as its own screen instead.
        ...(isEgenkontrollOnly()
          ? { screen: "CustomizeHomeScreen", title: t("home.themes") }
          : {
              screen: "Main",
              params: { openCustomize: true },
              title: t("menu.customizeHome"),
            }),
        icon: require("../../assets/Home.png"),
        color: theme.colors.primary,
      },
      {
        id: "account",
        screen: "MyAccount",
        title: t("menu.myAccount"),
        icon: require("../../assets/Account.png"),
        color: theme.colors.primary,
      },
      {
        id: "notifications",
        screen: "NotificationsSettings",
        title: t("menu.notifications"),
        icon: require("../../assets/Notifications.png"),
        color: theme.colors.primary,
      },
      {
        id: "documents",
        screen: "Documents",
        title: t("menu.documents"),
        icon: require("../../assets/Documents.png"),
        color: theme.colors.primary,
      },
      {
        id: "chats",
        screen: "Chats",
        title: t("menu.chats", "Chats"),
        icon: require("../../assets/mainButtons/messager.png"),
        color: theme.colors.primary,
      },
    ];

    const employeesItem = {
      id: "employees",
      screen: "Employees",
      title: t("menu.employees"),
      icon: require("../../assets/mainButtons/employees.png"),
      color: theme.colors.primary,
    };

    const egenkontrollItem = {
      id: "egenkontroll",
      screen: "EgenkontrollList",
      title: t("egenkontroll.title"),
      icon: require("../../assets/Tasks.png"),
      color: theme.colors.primary,
    };

    const toolsItem = {
      id: "tools",
      screen: "Tools",
      title: t("menu.instruments"),
      icon: require("../../assets/Tracker.png"),
      color: theme.colors.primary,
    };

    const planningItem = {
      id: "planning",
      screen: "Schedule",
      title: t("menu.planning"),
      icon: require("../../assets/WorkShifts.png"),
      color: theme.colors.primary,
    };

    // TODO: swap for a dedicated economy/invoice icon when available.
    const economyItem = {
      id: "economy",
      screen: "Economy",
      title: t("menu.economy"),
      icon: require("../../assets/Documents.png"),
      color: theme.colors.primary,
    };

    // SuperAdmin
    if (user?.role === "superadmin") {
      return [
        ...baseItems,
        {
          id: "tasks",
          screen: "Tasks",
          title: t("menu.tasks"),
          icon: require("../../assets/Tasks.png"),
          color: theme.colors.primary,
        },
        {
          id: "shifts",
          screen: "Shifts",
          title: t("menu.shifts"),
          icon: require("../../assets/WorkShifts.png"),
          color: theme.colors.primary,
        },
        employeesItem,
        toolsItem,
        {
          id: "projects",
          screen: "Projects",
          title: t("menu.projects"),
          icon: require("../../assets/Projekts.png"),
          color: theme.colors.primary,
        },
        egenkontrollItem,
        planningItem,
        ...(canFinance ? [economyItem] : []),
      ];
    }

    // CompanyAdmin
    if (user?.role === "companyAdmin") {
      return [
        ...baseItems,
        {
          id: "tasks",
          screen: "Tasks",
          title: t("menu.tasks"),
          icon: require("../../assets/Tasks.png"),
          color: theme.colors.primary,
        },
        {
          id: "shifts",
          screen: "Shifts",
          title: t("menu.shifts"),
          icon: require("../../assets/WorkShifts.png"),
          color: theme.colors.primary,
        },
        employeesItem,
        toolsItem,
        {
          id: "projects",
          screen: "Projects",
          title: t("menu.projects"),
          icon: require("../../assets/Projekts.png"),
          color: theme.colors.primary,
        },
        egenkontrollItem,
        planningItem,
        ...(canFinance ? [economyItem] : []),
      ];
    }

    // ProjectAdmin
    if (user?.role === "projectAdmin") {
      return [
        ...baseItems,
        {
          id: "tasks",
          screen: "Tasks",
          title: t("menu.tasks"),
          icon: require("../../assets/Tasks.png"),
          color: theme.colors.primary,
        },
        {
          id: "shifts",
          screen: "Shifts",
          title: t("menu.shifts"),
          icon: require("../../assets/WorkShifts.png"),
          color: theme.colors.primary,
        },
        {
          id: "projects",
          screen: "Projects",
          title: t("menu.projects"),
          icon: require("../../assets/Projekts.png"),
          color: theme.colors.primary,
        },
        employeesItem,
        toolsItem,
        egenkontrollItem,
        planningItem,
        ...(canFinance ? [economyItem] : []),
      ];
    }

    // Worker — only screens they can actually open
    return [
      ...baseItems,
      {
        id: "projects",
        screen: "Projects",
        title: t("menu.projects"),
        icon: require("../../assets/Projekts.png"),
        color: theme.colors.primary,
      },
      toolsItem,
      {
        id: "tasks",
        screen: "Tasks",
        title: t("menu.tasks"),
        icon: require("../../assets/Tasks.png"),
        color: theme.colors.primary,
      },
      {
        id: "workShifts",
        screen: "Shifts",
        title: t("menu.workShifts"),
        icon: require("../../assets/WorkShifts.png"),
        color: theme.colors.primary,
      },
      ...(canFinance ? [economyItem] : []),
    ];
  }, [theme.colors.primary, user?.role, t, canFinance]);

  // Hide entries whose web module is switched off for the company (plan /
  // module settings) — e.g. the solo Egenkontroll plan shows just that.
  const visibleMenuItems = [
    ...menuItems,
    // Körjournal (owner 04.12) — for everyone whose employer keeps mileage.
    ...(showMileage
      ? [
          {
            id: "korjournal",
            screen: "Korjournal",
            title: t("korjournal.title"),
            color: theme.colors.primary,
          },
        ]
      : []),
  ].filter(
    (item) =>
      isModuleEnabled(MENU_MODULES[item.id]) &&
      // Solo Egenkontroll plan: projects live behind the scenes, no menu entry.
      !(item.id === "projects" && isEgenkontrollOnly()),
  );

  const settingsItems = [
    {
      id: "language",
      screen: "Language",
      title: t("menu.language"),
      icon: require("../../assets/About.png"),
      color: theme.colors.primary,
    },
    {
      id: "legal",
      screen: "LegalPolicies",
      title: t("menu.legal"),
      icon: require("../../assets/Legal.png"),
      color: theme.colors.primary,
    },
    {
      id: "guide",
      screen: "HelpGuide",
      title: t("menu.guide"),
      icon: require("../../assets/Help.png"),
      color: theme.colors.primary,
    },
    {
      id: "help",
      screen: "HelpSupport",
      title: t("menu.help"),
      icon: require("../../assets/Help.png"),
      color: theme.colors.primary,
    },
    {
      id: "reportBug",
      screen: "ReportBug",
      title: t("menu.reportBug"),
      icon: require("../../assets/Help.png"),
      color: theme.colors.primary,
    },
    {
      id: "about",
      screen: "AboutApp",
      title: t("menu.about"),
      icon: require("../../assets/About.png"),
      color: theme.colors.primary,
    },
  ];

  // Settings groups the personal + app-configuration entries: My account,
  // Documents, Customize screens, Language and Notifications.
  const settingsSectionItems = [
    ...visibleMenuItems.filter((item) => item.id === "account"),
    ...visibleMenuItems.filter((item) => item.id === "documents"),
    ...visibleMenuItems.filter((item) => item.id === "customizeHome"),
    ...settingsItems.filter((item) => item.id === "language"),
    ...visibleMenuItems.filter((item) => item.id === "notifications"),
    // Last row (was the bottom-bar button); confirmed before it runs.
    {
      id: "logout",
      title: t("menu.logOut"),
      onPress: () =>
        Alert.alert(t("menu.logOutConfirm"), undefined, [
          { text: t("common.cancel"), style: "cancel" },
          { text: t("menu.logOut"), style: "destructive", onPress: logout },
        ]),
    },
  ];

  // Economy is its own category with every register surfaced directly: offers
  // and invoices are separate entities with their own screens, like clients and
  // articles. Gated on finance.manage.
  const economySectionItems = [
    {
      id: "offers",
      screen: "Offers",
      title: t("economy.offers"),
      icon: require("../../assets/Documents.png"),
      color: theme.colors.primary,
    },
    {
      id: "invoices",
      screen: "Invoices",
      title: t("economy.invoices"),
      icon: require("../../assets/Legal.png"),
      color: theme.colors.primary,
    },
    {
      // The bills to pay, next to the ones we send.
      id: "supplier-invoices",
      screen: "SupplierInvoices",
      title: t("supplierInvoices.title"),
      icon: require("../../assets/Legal.png"),
      color: theme.colors.primary,
    },
    {
      id: "clients",
      screen: "Clients",
      title: t("clientForm.title"),
      icon: require("../../assets/mainButtons/employees.png"),
      color: theme.colors.primary,
    },
    {
      id: "articles",
      screen: "Articles",
      title: t("articleForm.title"),
      icon: require("../../assets/Tracker.png"),
      color: theme.colors.primary,
    },
    // Grossists material is ordered from — the admin web's «Leverantörer».
    ...(user?.role === "companyAdmin" || user?.role === "superadmin"
      ? [
          {
            id: "suppliers",
            screen: "Suppliers",
            title: t("suppliers.title"),
            icon: require("../../assets/Tracker.png"),
            color: theme.colors.primary,
          },
        ]
      : []),
    {
      id: "company",
      screen: "CompanyDetails",
      title: t("companyDetails.title"),
      icon: require("../../assets/About.png"),
      color: theme.colors.primary,
    },
  ];

  // Group the flat menu items into labelled, collapsible categories.
  // Settings sits first: account, home layout, language and notifications are
  // what people come to this screen to change — the work itself is reached from
  // the home screen, not from here.
  const menuSections = [
    {
      id: "settings",
      title: t("menu.sectionSettings"),
      items: settingsSectionItems,
    },
    {
      id: "projects",
      title: t("menu.sectionProjects", "Projekt & arbete"),
      items: visibleMenuItems.filter((item) =>
        [
          "projects",
          "egenkontroll",
          "planning",
          "tasks",
          "shifts",
          "workShifts",
          "korjournal",
          "employees",
          "tools",
          "chats",
        ].includes(item.id),
      ),
    },
    ...(canFinance && isModuleEnabled("invoices")
      ? [
          {
            id: "economy",
            title: t("menu.economy"),
            items: economySectionItems,
          },
        ]
      : []),
    {
      id: "information",
      title: t("menu.sectionInformation", "Information"),
      items: settingsItems.filter((item) =>
        ["legal", "about"].includes(item.id),
      ),
    },
    {
      id: "support",
      title: t("menu.sectionSupport", "Support"),
      items: settingsItems.filter((item) =>
        ["guide", "help", "reportBug"].includes(item.id),
      ),
    },
  ].filter((section) => section.items.length > 0);

  return (
    <View style={styles.container}>
      {/* HEADER */}
      <View style={styles.header}>
        <BackButton
          backgroundColor={"rgb(253 253 253)"}
          tint={"light"}
          borderColor="#FFFFFF50"
          onPress={() => navigation.goBack()}
          iconSource={require("../../assets/Arrow-left.png")}
        />

        {/* TITLE */}
        <Text
          style={[
            styles.headerTitle,
            { fontFamily: theme.text.fontFamily["semiBold"] },
          ]}
        >
          {t("menu.title")}
        </Text>
        <View style={styles.placeholder} />
      </View>

      {/* AVATAR SECTION*/}
      {user && (
        <View style={styles.userInfoContainer}>
          {/* PHOTO */}
          <Image
            style={styles.userAvatar}
            source={
              avatarSource
                ? { uri: avatarSource }
                : require("../../assets/Avatar.png")
            }
          />

          {/* NAME */}
          <View style={styles.userInfo}>
            <Text
              style={[
                styles.userName,
                { fontFamily: theme.text.fontFamily["bold"] },
              ]}
              numberOfLines={2}
              ellipsizeMode="tail"
            >
              {displayName}
            </Text>
          </View>

          {/* BADGE — self-authored job title (tap to edit) */}
          <TouchableOpacity
            style={[
              styles.roleBadge,
              badgeIsPlaceholder && styles.roleBadgePlaceholder,
            ]}
            onPress={openTitleEditor}
            accessibilityRole="button"
            accessibilityLabel={t("menu.editTitle")}
          >
            <Text
              style={[
                styles.roleText,
                badgeIsPlaceholder && styles.roleTextPlaceholder,
              ]}
              numberOfLines={1}
              ellipsizeMode="tail"
            >
              {badgeText}
            </Text>
          </TouchableOpacity>
        </View>
      )}

      {/* MAIN */}
      <ScrollView contentContainerStyle={styles.scrollContent}>
        {menuSections.map((section) => {
          const collapsed = !!collapsedSections[section.id];
          return (
            <View key={section.id} style={styles.menuSection}>
              <TouchableOpacity
                style={styles.sectionHeaderRow}
                activeOpacity={0.7}
                onPress={() => toggleSection(section.id)}
                accessibilityRole="button"
                accessibilityLabel={section.title}
                accessibilityState={{ expanded: !collapsed }}
              >
                <Text style={styles.sectionHeaderTitle}>{section.title}</Text>
                <Image
                  style={styles.sectionChevron}
                  source={
                    collapsed
                      ? require("../../assets/Arrow-right.png")
                      : require("../../assets/Arrow-down.png")
                  }
                  resizeMode="contain"
                />
              </TouchableOpacity>
              {!collapsed && (
                <View style={styles.groupCard}>
                  {section.items.map((item, index) => (
                    <MenuButton
                      key={item.id}
                      screen={item.screen ? item.screen : "Menu"}
                      params={item.params}
                      onPress={item.onPress}
                      // Action rows (Logga ut) don't navigate — no chevron.
                      chevron={!item.onPress}
                      title={item.title}
                      icon={MENU_ICONS[item.id] || "circle"}
                      isLast={index === section.items.length - 1}
                    />
                  ))}
                </View>
              )}
            </View>
          );
        })}
      </ScrollView>
      <BottomBar
        onLeftPress={() => navigation.navigate("Main")}
        onRightPress={() => navigation.navigate("Menu")}
        showAddButton={false}
      />

      {/* Inline job-title (yrkestitel) editor */}
      <Modal
        visible={titleModalOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setTitleModalOpen(false)}
      >
        <KeyboardAvoidingView
          style={styles.titleModalOverlay}
          behavior={Platform.OS === "ios" ? "padding" : undefined}
        >
          <TouchableOpacity
            style={styles.titleModalBackdrop}
            activeOpacity={1}
            onPress={() => setTitleModalOpen(false)}
          />
          <View style={styles.titleModalCard}>
            <Text style={styles.titleModalTitle}>{t("menu.editTitle")}</Text>
            <Text style={styles.titleModalSubtitle}>
              {t("menu.editTitleHint")}
            </Text>
            <TextInput
              style={styles.titleModalInput}
              value={titleDraft}
              onChangeText={setTitleDraft}
              placeholder={t("menu.titlePlaceholder")}
              placeholderTextColor={theme.content.placeholder}
              maxLength={60}
              autoFocus
              returnKeyType="done"
              onSubmitEditing={saveTitle}
            />
            <View style={styles.titleModalActions}>
              <TouchableOpacity
                style={[styles.titleModalButton, styles.titleModalCancel]}
                onPress={() => setTitleModalOpen(false)}
                disabled={savingTitle}
              >
                <Text style={styles.titleModalCancelText}>
                  {t("common.cancel")}
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.titleModalButton, styles.titleModalSave]}
                onPress={saveTitle}
                disabled={savingTitle}
              >
                {savingTitle ? (
                  <ActivityIndicator size="small" color="#ffffff" />
                ) : (
                  <Text style={styles.titleModalSaveText}>
                    {t("common.save")}
                  </Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
}
