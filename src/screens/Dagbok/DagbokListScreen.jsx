import React, {
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { Alert, View } from "react-native";
import {
  useFocusEffect,
  useNavigation,
  useRoute,
} from "@react-navigation/native";
import { useTranslation } from "react-i18next";

import AuthContext from "../../contexts/AuthContext";
import { dagbokService, projectService, shiftService } from "../../services";
import { useTheme } from "../../theme/ThemeContext";
import {
  effectiveDurationMs,
  getCurrentMonthKey,
  getTodayDateKey,
} from "../../utils/shifts";
import { monthKeyOf, weekDateKeys } from "../../utils/shiftsCalendar";
import { ShiftWeekPicker } from "../Main/Shifts/ShiftsScreen.parts";
import { createStyles as createShiftStyles } from "../Main/Shifts/ShiftsScreen.styles";
import { EntityListScreen } from "../../components/common/EntityListScreen/EntityListScreen";
import { ListCard } from "../../components/common/ListCard/ListCard";
import { ProjectFilterSelector } from "../../components/common/ProjectFilterSelector/ProjectFilterSelector";
import { HeaderTextButton } from "../../components/common/ScreenHeader/HeaderTextButton";
import { getEntityId } from "../../utils/entityId";
import { isoDate } from "../../utils/dateLocale";
import { isDagbokOnly } from "../../utils/companyModules";
import { canCreateProjects } from "../../utils/userRoles";
import { projectDisplayName } from "../../utils/internalProject";
import { daysNewestFirst, crewLine, workLine } from "../../utils/dagbok";

const monthEnd = (monthKey) => {
  const [y, m] = monthKey.split("-").map(Number);
  return `${monthKey}-${String(new Date(y, m, 0).getDate()).padStart(2, "0")}`;
};

// Dagbok — «Alla order» filter, then THE week calendar of Arbetspass /
// Körjournal with the hours worked per day (owner 08.12: «позаимствовать
// элементы»), and under it the chosen day's diary (one card per order):
// date + «Signerad», order · crew, what was done, ÄTA / Hinder.
// PDF of the whole order once one is filtered.
// «+» opens a new day (today's, if it already exists), «PDF» the whole diary.
// For the solo Dagbok plan it is the home screen (no back button).
export default function DagbokListScreen({ isHome = false }) {
  const navigation = useNavigation();
  const route = useRoute();
  const { t } = useTranslation();
  const { user, selectedProject } = useContext(AuthContext);
  const { theme } = useTheme();
  const home = isHome || isDagbokOnly();
  // Spacing as on Arbetspass (owner 09.12): 10 under the order filter, 12
  // under the week card — that 12 is the list's own gap, so the card adds 0.
  const shiftStyles = useMemo(() => {
    const s = createShiftStyles(theme.content, theme.colors.primary);
    return { ...s, weekCard: [s.weekCard, { marginBottom: 0 }] };
  }, [theme.content, theme.colors.primary]);
  const todayKey = getTodayDateKey();
  const maxMonthKey = getCurrentMonthKey();
  const [focusedDate, setFocusedDate] = useState(todayKey);
  const [hoursByDay, setHoursByDay] = useState(() => new Map());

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
    // «Alla order» unless a known order was asked for (like every list).
    setProjectId((current) =>
      current && arr.map(getEntityId).includes(current) ? current : null,
    );
    return arr;
  }, []);

  const loadEntries = useCallback(
    async (pid) => {
      wantedRef.current = pid;
      try {
        setLoading(true);
        const list = await dagbokService.getAll(pid || undefined);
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

  // Hours worked per day on the order (all orders under «Alla order»), for
  // the month and the shown week — the same numbers as in Arbetspass.
  const selectedMonth = monthKeyOf(focusedDate);
  const weekKeys = weekDateKeys(focusedDate);
  const from = [`${selectedMonth}-01`, weekKeys[0]].sort()[0];
  const to = [monthEnd(selectedMonth), weekKeys[6]].sort()[1];
  useFocusEffect(
    useCallback(() => {
      let live = true;
      shiftService
        .list({ from, to, ...(projectId ? { projectId } : {}) })
        .then((list) => {
          if (!live) return;
          const shifts = Array.isArray(list) ? list : list?.shifts || [];
          const map = new Map();
          shifts.forEach((sh) => {
            const key = String(sh?.shiftDate || "").slice(0, 10);
            map.set(key, (map.get(key) || 0) + effectiveDurationMs(sh));
          });
          setHoursByDay(map);
        })
        .catch(() => live && setHoursByDay(new Map()));
      return () => {
        live = false;
      };
    }, [from, to, projectId]),
  );
  const dayEntries = entries.filter((e) => e.date === focusedDate);

  const nameOf = (id) => {
    const p = projects.find((x) => getEntityId(x) === String(id || ""));
    return p ? projectDisplayName(p, t) : "";
  };
  const projectName = nameOf(projectId);

  // Tap on Dagbok = today's day at once (owner 08.12: «минимизируем шаги»);
  // the list of days and the PDF are one «back» away. Once per visit.
  const openedTodayRef = useRef(false);
  useEffect(() => {
    if (openedTodayRef.current || !projectsLoaded || loading) return;
    if (wantedRef.current !== projectId) return;
    openedTodayRef.current = true;
    add(todayKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [projectsLoaded, loading, projectId]);

  const openDay = (entry) =>
    navigation.navigate("DagbokDay", {
      projectId: String(entry.projectId || projectId),
      projectName: nameOf(entry.projectId || projectId),
      entry,
    });

  // «+»: today's day if it is already written (one day = one page), else a
  // new one. No order yet → the day itself offers «+ Ny order» (owner 08.12).
  // The order: the filtered one, else the one chosen on Home, else the
  // newest; none at all → the day offers «+ Ny order».
  const add = (date) => {
    const ids = projects.map(getEntityId);
    const homeId = getEntityId(selectedProject);
    const pid =
      projectId || (homeId && ids.includes(homeId) ? homeId : ids[0]) || null;
    if (!pid && !canCreateProjects(user?.role)) {
      Alert.alert(t("dagbok.title"), t("dagbok.noOrders"));
      return;
    }
    const day = date || focusedDate || isoDate(new Date());
    const existing = entries.find(
      (e) => e.date === day && String(e.projectId) === String(pid),
    );
    if (existing) openDay(existing);
    else
      navigation.navigate(
        "DagbokDay",
        pid
          ? { projectId: pid, projectName: nameOf(pid), date: day }
          : { date: day },
      );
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
        entries.length && projectId ? (
          <HeaderTextButton
            title="PDF"
            onPress={sharePdf}
            disabled={pdfBusy}
            accessibilityLabel={t("common.shareDocument")}
          />
        ) : null
      }
      beforeList={
        <>
          {projects.length ? (
            <View style={shiftStyles.filtersRow}>
              <ProjectFilterSelector
                projects={projects}
                selectedProjectId={projectId}
                onSelect={(id) => {
                  // Old days must not show under the new order's name.
                  if ((id || null) === projectId) return;
                  setEntries([]);
                  setProjectId(id || null);
                }}
              />
            </View>
          ) : null}
          <ShiftWeekPicker
            styles={shiftStyles}
            t={t}
            semiBoldFontFamily={theme.text.fontFamily.semiBold}
            focusedDate={focusedDate}
            todayDateKey={todayKey}
            selectedMonth={selectedMonth}
            maxMonthKey={maxMonthKey}
            weekdayLabels={t("shifts.weekdays", { returnObjects: true })}
            dayMap={hoursByDay}
            daySourceMs={(ms) => ms || 0}
            sourceColor={theme.colors.primary}
            hoursSource="dagbok"
            pendingManual={{}}
            selectMode={false}
            selectedDates={[]}
            onDayPress={setFocusedDate}
            onFocusDate={setFocusedDate}
            onPickMonth={(monthKey) =>
              setFocusedDate(
                monthKey === maxMonthKey ? todayKey : `${monthKey}-01`,
              )
            }
            showBars={false}
          />
        </>
      }
      data={dayEntries}
      loading={!projectsLoaded || (loading && !entries.length)}
      keyExtractor={(item) => getEntityId(item)}
      emptyText={projects.length ? t("dagbok.empty") : t("dagbok.noOrders")}
      onAdd={() => add(focusedDate)}
      onDelete={remove}
      renderCard={(item) => (
        <ListCard
          onPress={() => openDay(item)}
          title={item.date}
          badgeLabel={item.signedAt ? t("dagbok.signed") : undefined}
          badgeTone="success"
          line2={[
            projectId ? "" : nameOf(item.projectId),
            crewLine(item, (count) => t("dagbok.crewShort", { count })),
            item.deviations?.trim() ? t("dagbok.ata") : "",
            item.hinder?.trim() ? t("dagbok.hinderShort") : "",
          ]
            .filter(Boolean)
            .join(" · ")}
          line3={workLine(item)}
        />
      )}
    />
  );
}
