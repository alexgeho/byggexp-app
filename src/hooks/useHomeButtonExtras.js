import { useCallback, useEffect, useState } from "react";
import { shiftService } from "../services";
import { assignmentService } from "../services/assignment.service";
import { isoDate } from "../utils/dateLocale";
import { getCurrentMonthKey } from "../utils/shifts";
import { korjournalPeriod } from "../screens/Main/Korjournal/korjournalPeriod";

// Live lines for the home buttons that had none (owner 04.12, variant A:
// every button carries its own badges). Only what a visible button needs is
// fetched; with «Detaljer» off on home nothing is fetched at all.
//   planning   — today's bookings on the order
//   shifts     — hours today and this week on the order
//   korjournal — this month's km and trips
const mondayOf = (d) => {
  const m = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  m.setDate(m.getDate() - ((m.getDay() + 6) % 7));
  return m;
};

export function sumShiftHours(days = [], today = new Date()) {
  const todayKey = isoDate(today);
  const weekStart = isoDate(mondayOf(today));
  let todayMs = 0;
  let weekMs = 0;
  days.forEach((day) => {
    const key = String(day?.date || "").slice(0, 10);
    const ms = day?.totalDurationMs || 0;
    if (key === todayKey) todayMs += ms;
    if (key >= weekStart && key <= todayKey) weekMs += ms;
  });
  return { todayMs, weekMs };
}

export function useHomeButtonExtras({ projectId, buttonIds = [], enabled }) {
  const [extras, setExtras] = useState({});
  const wants = (id) => enabled && buttonIds.includes(id);
  const key = [
    projectId,
    wants("planning"),
    wants("shifts"),
    wants("korjournal"),
  ].join("|");

  const load = useCallback(async () => {
    if (!enabled) {
      setExtras({});
      return;
    }
    const today = new Date();
    const todayKey = isoDate(today);
    const next = {};
    await Promise.all([
      wants("planning") && projectId
        ? assignmentService
            .getRange(todayKey, todayKey, projectId)
            .then((list) => {
              next.planning = {
                today: list.filter(
                  (a) => String(a?.date || "").slice(0, 10) === todayKey,
                ).length,
              };
            })
            .catch(() => {})
        : null,
      wants("shifts") && projectId
        ? shiftService
            .getHistory({ month: getCurrentMonthKey(), projectId })
            .then((history) => {
              next.shifts = sumShiftHours(history?.days || [], today);
            })
            .catch(() => {})
        : null,
      wants("korjournal")
        ? shiftService
            .getKorjournal(korjournalPeriod("month", {}, today))
            .then((report) => {
              next.korjournal = {
                km: report?.totalKm || 0,
                trips: (report?.rows || []).length,
              };
            })
            .catch(() => {})
        : null,
    ]);
    setExtras(next);
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    void load();
  }, [load]);

  return { extras, refreshExtras: load };
}
