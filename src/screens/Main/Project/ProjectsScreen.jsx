/* PROJECTS LIST */

import { formatDateOrNull } from "../../../utils/dateLocale";
import {
  useFocusEffect,
  useNavigation,
  useRoute,
} from "@react-navigation/native";
import React, {
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  InteractionManager,
  Alert,
} from "react-native";
import Icon from "react-native-vector-icons/Feather";
import { useTranslation } from "react-i18next";
import { useTheme } from "../../../theme/ThemeContext";
import AuthContext from "../../../contexts/AuthContext";
import {
  internalLast,
  isInternalProject,
} from "../../../utils/internalProject";
import { projectService } from "../../../services";
import { shiftService } from "../../../services/shift.service";
import { korjournalPeriod } from "../Korjournal/korjournalPeriod";
import { isTripProject } from "../../../components/common/TripGpsHomePanel/TripGpsHomePanel";
import { formatDecimal } from "../../../utils/parseDecimal";
import { orderTypeNote } from "../../../utils/orderType";
import { EntityListScreen } from "../../../components/common/EntityListScreen/EntityListScreen";
import { ListCard } from "../../../components/common/ListCard/ListCard";
import { sortByNewest } from "../../../utils/sortByNewest";
import {
  getFavouriteProjectIds,
  toggleFavouriteProject,
  sortByFavourite,
} from "../../../utils/favouriteProjects";
import { resolveLocalProjectSelection } from "../../../utils/localProjectSelection";
import { useCardStyles } from "../../../styles/cards";
import { createStyles } from "./ProjectsScreen.styles";
import { canCreateProjects } from "../../../utils/userRoles";
import {
  formatProjectStatus,
  getProjectStatusBadgeStyle,
} from "../../../utils/projectStatus";

// Show the search box only once the list is long enough to be worth scanning.
const SEARCH_MIN_PROJECTS = 10;

const projectsCache = new Map();

const getProjectId = (project) => project?._id || project?.id;

function getProjectsSignature(projects) {
  return projects
    .map((project) =>
      [
        getProjectId(project),
        project?.updatedAt,
        project?.name,
        project?.status,
        project?.location,
        project?.beginningDate,
      ].join("|"),
    )
    .join(";");
}

export default function ProjectsScreen() {
  const navigation = useNavigation();
  const route = useRoute();
  const { t } = useTranslation();
  const { theme } = useTheme();
  const cardStyles = useCardStyles();
  const styles = useMemo(() => createStyles(theme.content), [theme.content]);
  const {
    userId,
    isLoading: authLoading,
    user,
    selectedProject,
    setSelectedProject,
  } = useContext(AuthContext);
  const isSelectionMode = route.params?.mode === "select";
  const isLocalSelectionMode = route.params?.mode === "select-local";
  // "All projects" is offered only when a single project is currently
  // filtering the caller — that's when it means something. Arriving from the
  // "Alla projekt" state, it would just repeat what you tapped.
  const allowAllProjectsOption =
    isLocalSelectionMode && Boolean(route.params?.allowAll);
  const cacheKey = `${user?.role || "user"}:${userId || "anonymous"}:${
    isSelectionMode ? "pick" : "list"
  }`;
  const [projects, setProjects] = useState(
    () => projectsCache.get(cacheKey) || [],
  );
  const [loading, setLoading] = useState(projects.length === 0);
  const [searchQuery, setSearchQuery] = useState("");
  // Pinned projects (per device, like the home layout).
  const [favouriteIds, setFavouriteIds] = useState([]);
  const isFocusedRef = useRef(false);
  const isLeavingRef = useRef(false);
  const fetchRequestIdRef = useRef(0);
  const projectsSignatureRef = useRef(getProjectsSignature(projects));

  const showCreateProject = canCreateProjects(user?.role);
  // Körjournal for the foreman (owner 04.12, variant A): the same list, only
  // the trip orders, «＋» makes a trip order, and the first card opens his own
  // körjournal.
  const tripsMode = route.params?.orderType === "trip";
  const [myMonthKm, setMyMonthKm] = useState(null);
  useFocusEffect(
    useCallback(() => {
      if (!tripsMode) return undefined;
      let active = true;
      shiftService
        .getKorjournal(korjournalPeriod("month"))
        .then((report) => active && setMyMonthKm(report?.totalKm || 0))
        .catch(() => {});
      return () => {
        active = false;
      };
    }, [tripsMode]),
  );

  // Swipe a project card left to reveal a red "Ta bort" (delete) action. Only
  // for roles that can manage projects. Tapping it deletes immediately (no
  // confirm — the deliberate left-swipe is the safeguard).
  const handleDeleteProject = useCallback(
    async (project) => {
      const id = getProjectId(project);
      try {
        await projectService.delete(id);
        // Remove only once the backend confirms — no flash/re-appear on failure.
        setProjects((prev) => prev.filter((p) => getProjectId(p) !== id));
      } catch (err) {
        const status = err?.response?.status;
        const raw = err?.response?.data?.message ?? err?.message;
        const detail = Array.isArray(raw) ? raw.join(", ") : raw;
        console.error("Failed to delete project:", status, detail, err);
        Alert.alert(
          t("common.error", "Fel"),
          `${t("projects.deleteFailed", "Kunde inte ta bort projektet.")}\n[${status ?? "?"}] ${detail ?? ""}`,
        );
      }
    },
    [t],
  );

  const selectedProjectId = isLocalSelectionMode
    ? (route.params?.currentProjectId ?? null)
    : selectedProject?._id || selectedProject?.id;

  const projectsRef = useRef(projects);
  projectsRef.current = projects;

  const invalidatePendingFetches = useCallback(() => {
    isFocusedRef.current = false;
    fetchRequestIdRef.current += 1;
  }, []);

  const beginLeaving = useCallback(() => {
    if (isLeavingRef.current) {
      return false;
    }

    isLeavingRef.current = true;
    invalidatePendingFetches();
    return true;
  }, [invalidatePendingFetches]);

  const goBackSafely = useCallback(() => {
    if (!beginLeaving()) {
      return;
    }

    if (navigation.canGoBack()) {
      navigation.goBack();
      return;
    }

    navigation.navigate("Main");
  }, [beginLeaving, navigation]);

  const navigateSafely = useCallback(
    (screen, params) => {
      if (!beginLeaving()) {
        return;
      }

      navigation.navigate(screen, params);
    },
    [beginLeaving, navigation],
  );

  useEffect(
    () =>
      navigation.addListener("beforeRemove", () => {
        isLeavingRef.current = true;
        invalidatePendingFetches();
      }),
    [invalidatePendingFetches, navigation],
  );

  const fetchProjects = useCallback(
    async (silent = false) => {
      const requestId = ++fetchRequestIdRef.current;

      try {
        if (
          !silent &&
          isFocusedRef.current &&
          projectsRef.current.length === 0
        ) {
          setLoading(true);
        }

        // Backend already scopes projects by role (getMy / getAll).
        // Picking the project for a shift (Home) also offers «Intern tid».
        const scopeOptions = { includeInternal: isSelectionMode };
        const data =
          user?.role === "superadmin"
            ? await projectService.getAll(scopeOptions)
            : await projectService.getMyProjects(scopeOptions);

        const nextProjects = Array.isArray(data) ? data : [];
        const nextSignature = getProjectsSignature(nextProjects);
        projectsCache.set(cacheKey, nextProjects);

        if (
          isFocusedRef.current &&
          requestId === fetchRequestIdRef.current &&
          nextSignature !== projectsSignatureRef.current
        ) {
          projectsSignatureRef.current = nextSignature;
          setProjects(nextProjects);
        }
      } catch (err) {
        console.error("Failed to fetch projects:", err);
      } finally {
        if (
          !silent &&
          isFocusedRef.current &&
          requestId === fetchRequestIdRef.current
        ) {
          setLoading(false);
        }
      }
    },
    [cacheKey, user?.role, isSelectionMode],
  );

  useFocusEffect(
    useCallback(() => {
      isFocusedRef.current = true;
      isLeavingRef.current = false;

      if (!authLoading && userId) {
        fetchProjects(projectsRef.current.length > 0);
      }

      return () => {
        invalidatePendingFetches();
      };
    }, [authLoading, fetchProjects, invalidatePendingFetches, userId]),
  );

  const filteredProjects = useMemo(() => {
    const normalizedQuery = searchQuery.trim().toLowerCase();
    const visibleProjects = normalizedQuery
      ? projects.filter((project) => {
          const searchableText = [
            project?.name,
            project?.location,
            project?.status,
            project?.contractNumber,
            project?.description,
          ]
            .filter(Boolean)
            .join(" ")
            .toLowerCase();

          return searchableText.includes(normalizedQuery);
        })
      : projects;
    const scoped = tripsMode
      ? visibleProjects.filter(isTripProject)
      : visibleProjects;

    const byNewest = sortByNewest(scoped, (project) => [
      project?.createdAt,
      project?.updatedAt,
      project?.beginningDate,
    ]);

    // Pinned sites float to the top — on a phone the crew works on one or two
    // of them and should not scroll past everything else to find them.
    // «Intern tid» is not a client site: its own row at the very bottom.
    return internalLast(sortByFavourite(byNewest, favouriteIds, getProjectId));
  }, [projects, searchQuery, favouriteIds, tripsMode]);

  useEffect(() => {
    let active = true;
    getFavouriteProjectIds().then((ids) => {
      if (active) setFavouriteIds(ids);
    });
    return () => {
      active = false;
    };
  }, []);

  const handleToggleFavourite = useCallback(async (project) => {
    const next = await toggleFavouriteProject(getProjectId(project));
    setFavouriteIds(next);
  }, []);

  const handleProjectPress = (project) => {
    if (isSelectionMode) {
      // Go back first, then switch the global selected project AFTER the back
      // transition settles. Updating selectedProject re-renders Home; doing it
      // mid-transition raced react-native-screens on the New Architecture and
      // crashed with "Unable to find viewState for tag" (a release-only Fabric
      // mount race). Deferring past the interaction avoids the race.
      if (!beginLeaving()) {
        return;
      }
      navigation.goBack();
      InteractionManager.runAfterInteractions(() => {
        setSelectedProject(project);
      });
      return;
    }

    if (isLocalSelectionMode) {
      if (!beginLeaving()) {
        return;
      }
      navigation.goBack();
      InteractionManager.runAfterInteractions(() => {
        resolveLocalProjectSelection(project);
      });
      return;
    }

    navigateSafely("Project", { id: getProjectId(project) });
  };

  const themedAccentTextStyle = { color: theme.colors.primary };

  return (
    <EntityListScreen
      title={tripsMode ? t("korjournal.title") : t("projects.myProjects")}
      onBack={goBackSafely}
      onNavigateHome={() => navigateSafely("Main")}
      onNavigateMenu={() => navigateSafely("Menu")}
      data={filteredProjects}
      loading={authLoading || (loading && projects.length === 0)}
      keyExtractor={(project) => getProjectId(project)}
      onDelete={showCreateProject ? handleDeleteProject : undefined}
      leftAction={{
        icon: "star",
        label: t("projects.pin"),
        color: "#F3B530",
        onPress: handleToggleFavourite,
      }}
      emptyText={tripsMode ? t("korjournal.empty") : t("projects.notFound")}
      addScreen={showCreateProject ? "CreateProject" : undefined}
      onAdd={
        showCreateProject
          ? () =>
              navigateSafely(
                "CreateProject",
                tripsMode ? { orderType: "trip" } : undefined,
              )
          : undefined
      }
      beforeList={
        /* Search only earns its space once the list is long enough to scan —
           and not at all when the screen is just "pick one project": there
           the whole job is one tap on a name. */
        !isLocalSelectionMode && projects.length > SEARCH_MIN_PROJECTS ? (
          <View style={styles.searchContainer}>
            <View style={styles.searchInputWrapper}>
              <TextInput
                style={styles.searchInput}
                placeholder={t("common.search")}
                placeholderTextColor={theme.content.textMuted}
                value={searchQuery}
                onChangeText={setSearchQuery}
              />
              <View style={styles.searchIconWrapper} pointerEvents="none">
                <Icon name="search" size={18} color={theme.content.textMuted} />
              </View>
            </View>
          </View>
        ) : null
      }
      listHeader={
        tripsMode ? (
          <ListCard
            onPress={() => navigateSafely("Korjournal")}
            title={t("korjournal.mine")}
          >
            <Text style={[cardStyles.cardPrimaryText, themedAccentTextStyle]}>
              {`${myMonthKm == null ? "–" : formatDecimal(myMonthKm)} km · ${t(
                "shifts.currentMonth",
              )}`}
            </Text>
          </ListCard>
        ) : allowAllProjectsOption ? (
          /* Not a card: "All projects" is the heading this list sits under,
             so it reads as a heading — a slab that size carried more weight
             than the choice deserves. */
          <TouchableOpacity
            style={styles.allProjectsRow}
            onPress={() => {
              if (!beginLeaving()) {
                return;
              }
              navigation.goBack();
              InteractionManager.runAfterInteractions(() => {
                resolveLocalProjectSelection(null);
              });
            }}
            activeOpacity={0.7}
          >
            <Text
              style={[
                styles.allProjectsText,
                !selectedProjectId && styles.allProjectsTextActive,
              ]}
            >
              {t("projects.all")}
            </Text>
            {!selectedProjectId ? (
              <Icon name="check" size={18} color={theme.colors.primary} />
            ) : null}
          </TouchableOpacity>
        ) : null
      }
      renderCard={(project) =>
        isInternalProject(project) ? (
          <ListCard
            onPress={() => handleProjectPress(project)}
            selected={selectedProjectId === getProjectId(project)}
            title={t("projects.internalTime")}
          />
        ) : (
          <ListCard
            onPress={() => handleProjectPress(project)}
            selected={selectedProjectId === getProjectId(project)}
            title={
              favouriteIds.includes(String(getProjectId(project)))
                ? `★ ${project.name}`
                : project.name
            }
            badgeLabel={t(
              `projects.status.${project.status}`,
              formatProjectStatus(project.status),
            )}
            badgeStyle={getProjectStatusBadgeStyle(project.status)}
          >
            {formatDateOrNull(project.beginningDate) ? (
              <Text style={[cardStyles.cardPrimaryText, themedAccentTextStyle]}>
                {t("projects.startLabel", {
                  date: formatDateOrNull(project.beginningDate),
                })}
              </Text>
            ) : null}

            <Text style={[cardStyles.cardSecondaryText, styles.mutedText]}>
              {t("projects.locationLabel", { location: project.location })}
            </Text>
            {!tripsMode && orderTypeNote(project, t) ? (
              <Text style={[cardStyles.cardSecondaryText, styles.mutedText]}>
                {orderTypeNote(project, t)}
              </Text>
            ) : null}
          </ListCard>
        )
      }
    />
  );
}
