import { useCallback, useEffect, useState } from "react";
import {
  chatService,
  checklistService,
  dagbokService,
  invoiceService,
  offerService,
  projectService,
  shiftService,
  taskService,
  toolService,
  userService,
} from "../services";
import { assignmentService } from "../services/assignment.service";
import { getEffectiveToolStatus } from "../components/common/ToolListCard/ToolListCard";
import { isoDate } from "../utils/dateLocale";
import { getCurrentMonthKey } from "../utils/shifts";
import { korjournalPeriod } from "../screens/Main/Korjournal/korjournalPeriod";

// Live badges for every home button (owner 04.12: «Detaljer» on = badges on
// ALL buttons, also when no order is picked). Only what a visible button needs
// is fetched; with «Detaljer» off nothing is fetched at all. With an order
// picked the numbers are that order's, otherwise the whole company's.
const mondayOf = (d) => {
  const m = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  m.setDate(m.getDate() - ((m.getDay() + 6) % 7));
  return m;
};

const asList = (data, ...keys) => {
  if (Array.isArray(data)) return data;
  for (const k of keys) if (Array.isArray(data?.[k])) return data[k];
  return [];
};

const countBy = (list, test) => list.filter(test).length;

const sameProject = (item, projectId) => {
  if (!projectId) return true;
  const id = item?.projectId?._id || item?.projectId || item?.project?._id;
  return !id || String(id) === String(projectId);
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

// One loader per button: returns that button's numbers.
const LOADERS = {
  planning: async ({ projectId, today, todayKey }) => {
    const next = new Date(today);
    next.setDate(today.getDate() + 1);
    const tomorrowKey = isoDate(next);
    const list = await assignmentService.getRange(
      todayKey,
      tomorrowKey,
      projectId || undefined,
    );
    const on = (key) =>
      countBy(list, (a) => String(a?.date || "").slice(0, 10) === key);
    return { today: on(todayKey), tomorrow: on(tomorrowKey) };
  },
  camera: async ({ projectId, today, todayKey }) => {
    const history = await shiftService.getHistory({
      month: getCurrentMonthKey(),
      ...(projectId ? { projectId } : {}),
    });
    const day = (history?.days || []).find(
      (d) => String(d?.date || "").slice(0, 10) === todayKey,
    );
    return {
      photos: (day?.shifts || []).reduce(
        (sum, shift) => sum + (shift?.photos || []).length,
        0,
      ),
    };
  },
  chats: async () => {
    const chats = asList(await chatService.getAll(), "chats");
    return { total: chats.length };
  },
  shifts: async ({ projectId, today }) => {
    const history = await shiftService.getHistory({
      month: getCurrentMonthKey(),
      ...(projectId ? { projectId } : {}),
    });
    return sumShiftHours(history?.days || [], today);
  },
  korjournal: async ({ today }) => {
    const report = await shiftService.getKorjournal(
      korjournalPeriod("month", {}, today),
    );
    return { km: report?.totalKm || 0, trips: (report?.rows || []).length };
  },
  employees: async () => {
    const users = await userService
      .getMyCompanyUsers()
      .catch(() => userService.getColleagues());
    const list = asList(users, "users");
    return {
      total: list.length,
      atWork: countBy(list, (u) => u?.workStatus === "working"),
    };
  },
  tools: async () => {
    const tools = asList(await toolService.getAll(), "tools");
    return {
      available: countBy(
        tools,
        (x) => getEffectiveToolStatus(x) === "available",
      ),
      occupied: countBy(tools, (x) => getEffectiveToolStatus(x) === "occupied"),
      broken: countBy(tools, (x) =>
        ["broken", "in_repair"].includes(getEffectiveToolStatus(x)),
      ),
    };
  },
  projects: async () => {
    const projects = asList(await projectService.getMyProjects(), "projects");
    return {
      inProgress: countBy(projects, (p) => p?.status === "in_progress"),
      planned: countBy(projects, (p) => p?.status === "planning"),
    };
  },
  tasks: async ({ projectId }) => {
    const tasks = asList(
      projectId
        ? await taskService.getByProject(projectId)
        : await taskService.getAll(),
      "tasks",
    );
    return {
      open: countBy(tasks, (x) => x?.status !== "completed"),
      done: countBy(tasks, (x) => x?.status === "completed"),
    };
  },
  egenkontroll: async ({ projectId }) => {
    const docs = asList(
      await checklistService.getAll(projectId || undefined),
      "checklists",
    );
    return {
      draft: countBy(docs, (d) => d?.status !== "signed"),
      signed: countBy(docs, (d) => d?.status === "signed"),
    };
  },
  dagbok: async ({ projectId }) => {
    const days = asList(await dagbokService.getAll(projectId || undefined));
    return {
      unsigned: countBy(days, (d) => !d?.signedAt),
      signed: countBy(days, (d) => !!d?.signedAt),
    };
  },
  offer: async ({ projectId }) => {
    const offers = asList(await offerService.getAll(), "offers").filter((o) =>
      sameProject(o, projectId),
    );
    return {
      draft: countBy(offers, (o) => o?.status === "draft"),
      sent: countBy(offers, (o) => o?.status === "sent"),
    };
  },
  invoice: async ({ projectId }) => {
    const invoices = asList(await invoiceService.getAll(), "invoices").filter(
      (i) => sameProject(i, projectId),
    );
    return {
      sent: countBy(invoices, (i) => i?.status === "sent"),
      overdue: countBy(invoices, (i) => i?.status === "overdue"),
    };
  },
};

export function useHomeButtonExtras({ projectId, buttonIds = [], enabled }) {
  const [extras, setExtras] = useState({});
  const wanted = enabled ? buttonIds.filter((id) => LOADERS[id]).sort() : [];
  const key = `${projectId || ""}|${wanted.join(",")}`;

  const load = useCallback(async () => {
    if (!wanted.length) {
      setExtras({});
      return;
    }
    const today = new Date();
    const context = { projectId, today, todayKey: isoDate(today) };
    const next = {};
    await Promise.all(
      wanted.map((id) =>
        LOADERS[id](context)
          .then((value) => {
            next[id] = value;
          })
          .catch(() => {}),
      ),
    );
    setExtras(next);
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    void load();
  }, [load]);

  return { extras, refreshExtras: load };
}
