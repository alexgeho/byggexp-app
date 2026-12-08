import React, {
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import { Alert } from "react-native";
import {
  useFocusEffect,
  useNavigation,
  useRoute,
} from "@react-navigation/native";
import { useTranslation } from "react-i18next";

import AuthContext from "../../contexts/AuthContext";
import { dagbokService, projectService } from "../../services";
import { EntityListScreen } from "../../components/common/EntityListScreen/EntityListScreen";
import { ListCard } from "../../components/common/ListCard/ListCard";
import { ProjectFilterSelector } from "../../components/common/ProjectFilterSelector/ProjectFilterSelector";
import { HeaderTextButton } from "../../components/common/ScreenHeader/HeaderTextButton";
import { getEntityId } from "../../utils/entityId";
import { isoDate } from "../../utils/dateLocale";
import { isDagbokOnly } from "../../utils/companyModules";
import { canCreateProjects } from "../../utils/userRoles";
import { projectDisplayName } from "../../utils/internalProject";
import { daysNewestFirst, weatherCrewLine, workLine } from "../../utils/dagbok";

// Dagbok list — the order on top (the shared order field), its days below as
// the app's list cards: date + «Signerad», weather · crew, what was done.
// «+» opens a new day (today's, if it already exists), «PDF» the whole diary.
// For the solo Dagbok plan it is the home screen (no back button).
export default function DagbokListScreen({ isHome = false }) {
  const navigation = useNavigation();
  const route = useRoute();
  const { t } = useTranslation();
  const { user, selectedProject } = useContext(AuthContext);
  const home = isHome || isDagbokOnly();

  const [projects, setProjects] = useState([]);
  const [projectId, setProjectId] = useState(route.params?.projectId || null);
  const [entries, setEntries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [pdfBusy, setPdfBusy] = useState(false);
  const [projectsLoaded, setProjectsLoaded] = useState(false);
  // The order whose days are wanted — a late answer for another is dropped.
  const wantedRef = useRef(projectId);

  // Orders, newest first; opens on the order chosen on Home, else the newest.
  const loadProjects = useCallback(async () => {
    const list = await projectService
      .getMyProjects({ sort: "newest" })
      .catch(() => []);
    const arr = Array.isArray(list) ? list : [];
    setProjects(arr);
    setProjectsLoaded(true);
    setProjectId((current) => {
      const ids = arr.map(getEntityId);
      if (current && ids.includes(current)) return current;
      const homeId = getEntityId(selectedProject);
      if (homeId && ids.includes(homeId)) return homeId;
      return ids[0] || null;
    });
    return arr;
  }, [selectedProject]);

  const loadEntries = useCallback(
    async (pid) => {
      wantedRef.current = pid;
      if (!pid) {
        setEntries([]);
        setLoading(false);
        return;
      }
      try {
        setLoading(true);
        const list = await dagbokService.getAll(pid);
        if (wantedRef.current === pid) setEntries(daysNewestFirst(list));
      } catch (error) {
        if (wantedRef.current !== pid) return;
        console.error("Failed to load dagbok:", error);
        Alert.alert(t("common.error"), t("dagbok.loadFailed"));
      } finally {
        if (wantedRef.current === pid) setLoading(false);
      }
    },
    [t],
  );

  useFocusEffect(
    useCallback(() => {
      loadProjects().then((arr) => {
        if (!arr.length) setLoading(false);
      });
    }, [loadProjects]),
  );

  // Back from a day (focus) and a new order choice both reload the days.
  useFocusEffect(
    useCallback(() => {
      loadEntries(projectId);
    }, [loadEntries, projectId]),
  );

  const project = projects.find((p) => getEntityId(p) === projectId);
  const projectName = project ? projectDisplayName(project, t) : "";

  // Tap on Dagbok = today's day at once (owner 08.12: «минимизируем шаги»);
  // the list of days and the PDF are one «back» away. Once per visit.
  const openedTodayRef = useRef(false);
  useEffect(() => {
    if (openedTodayRef.current || !projectsLoaded || loading) return;
    if (projectId && wantedRef.current !== projectId) return;
    openedTodayRef.current = true;
    add();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [projectsLoaded, loading, projectId]);

  const openDay = (entry) =>
    navigation.navigate("DagbokDay", { projectId, projectName, entry });

  // «+»: today's day if it is already written (one day = one page), else a
  // new one. No order yet → the day itself offers «+ Ny order» (owner 08.12).
  const add = () => {
    if (!projectId) {
      if (canCreateProjects(user?.role)) navigation.navigate("DagbokDay", {});
      else Alert.alert(t("dagbok.title"), t("dagbok.noOrders"));
      return;
    }
    const today = isoDate(new Date());
    const existing = entries.find((e) => e.date === today);
    if (existing) openDay(existing);
    else navigation.navigate("DagbokDay", { projectId, projectName });
  };

  const remove = (entry) =>
    Alert.alert(t("dagbok.deleteTitle"), entry.date, [
      { text: t("common.cancel"), style: "cancel" },
      {
        text: t("common.delete"),
        style: "destructive",
        onPress: async () => {
          try {
            await dagbokService.remove(getEntityId(entry));
            setEntries((prev) =>
              prev.filter((e) => getEntityId(e) !== getEntityId(entry)),
            );
          } catch (error) {
            console.error("Failed to delete dagbok day:", error);
            Alert.alert(t("common.error"), t("dagbok.saveFailed"));
          }
        },
      },
    ]);

  const sharePdf = async () => {
    if (pdfBusy) return;
    setPdfBusy(true);
    try {
      await dagbokService.downloadPdf({ projectId, projectName });
    } catch (error) {
      console.error("Dagbok PDF failed:", error);
      Alert.alert(t("common.error"), t("dagbok.pdfFailed"));
    } finally {
      setPdfBusy(false);
    }
  };

  return (
    <EntityListScreen
      title={t("dagbok.title")}
      hideBack={home}
      onNavigateHome={home ? () => loadEntries(projectId) : undefined}
      headerRight={
        entries.length ? (
          <HeaderTextButton
            title="PDF"
            onPress={sharePdf}
            disabled={pdfBusy}
            accessibilityLabel={t("common.shareDocument")}
          />
        ) : null
      }
      beforeList={
        projects.length ? (
          <ProjectFilterSelector
            projects={projects}
            selectedProjectId={projectId}
            onSelect={(id) => {
              // Old days must not show under the new order's name.
              if (!id || id === projectId) return;
              setEntries([]);
              setProjectId(id);
            }}
            allOption={false}
            placeholder={t("createTask.projectLabel")}
            title={t("createTask.projectLabel")}
          />
        ) : null
      }
      data={entries}
      loading={!projectsLoaded || (loading && !entries.length)}
      keyExtractor={(item) => getEntityId(item)}
      emptyText={projects.length ? t("dagbok.empty") : t("dagbok.noOrders")}
      onAdd={add}
      onDelete={remove}
      renderCard={(item) => (
        <ListCard
          onPress={() => openDay(item)}
          title={item.date}
          badgeLabel={item.signedAt ? t("dagbok.signed") : undefined}
          badgeTone="success"
          line2={weatherCrewLine(item, (count) =>
            t("dagbok.crewShort", { count }),
          )}
          line3={workLine(item)}
        />
      )}
    />
  );
}
