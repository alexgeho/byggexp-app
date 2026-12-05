import React, {
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { useNavigation } from "@react-navigation/native";
import { useTranslation } from "react-i18next";
import Icon from "react-native-vector-icons/Feather";

import { useTheme } from "../../../theme/ThemeContext";
import AuthContext from "../../../contexts/AuthContext";
import { taskService } from "../../../services";
import { ReminderSheet } from "../ReminderSheet/ReminderSheet";
import { normalizeId } from "../../../utils/schedule";
import { formatYmd } from "../../../utils/dateLocale";
// Reuse the shift-history preview styles for an identical look.
import { createStyles } from "../ShiftHistoryPreview/ShiftHistoryPreview.styles";

const DONE_STATUSES = new Set(["done", "completed", "closed"]);

// Overdue badge red — same as the UnreadBadge count badge.
const OVERDUE_COLOR = "#FF3B30";

const startOfToday = () => {
  const date = new Date();
  date.setHours(0, 0, 0, 0);
  return date.getTime();
};

const formatDue = (value) => {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return "";
  }
  return formatYmd(date);
};

// Home-screen preview of open tasks, mirroring ShiftHistoryPreview.
// Scoped to the selected project; soonest deadlines first.
export function TasksPreview({ colorMode = "dark", onClose, refreshKey = 0 }) {
  const navigation = useNavigation();
  const { t } = useTranslation();
  const { theme } = useTheme();
  const { selectedProject } = useContext(AuthContext);
  const projectId = selectedProject?._id || selectedProject?.id;
  const styles = createStyles(theme, colorMode);
  // Icons on the card: full strength for the bell of a task that has a
  // reminder, dimmer for everything secondary. One colour, no second hue.
  const iconColor = colorMode === "light" ? theme.colors.text : "#FFFFFF";
  const secondaryIconColor =
    colorMode === "light" ? `${theme.colors.text}80` : "rgba(255,255,255,0.72)";
  const [loading, setLoading] = useState(true);
  const [tasks, setTasks] = useState([]);
  const [completingIds, setCompletingIds] = useState([]);
  // Task whose bell sheet is open.
  const [reminderTask, setReminderTask] = useState(null);

  // The project whose tasks are on the card. A reload for the same project
  // keeps them on screen; the spinner is for a card with nothing to show yet.
  const loadedProjectRef = useRef(undefined);

  const load = useCallback(async () => {
    try {
      if (loadedProjectRef.current !== projectId) {
        setLoading(true);
      }
      const data = await taskService.getAll();
      const scoped = (Array.isArray(data) ? data : [])
        .filter(
          // Tasks of the selected project plus the user's personal tasks
          // (personal tasks have no projectId).
          (task) =>
            !projectId ||
            !task.projectId ||
            normalizeId(task.projectId) === String(projectId),
        )
        .filter(
          (task) => !DONE_STATUSES.has(String(task.status || "").toLowerCase()),
        );

      const withDate = scoped
        .filter((task) => task.dueDate)
        .sort(
          (left, right) =>
            new Date(left.dueDate).getTime() -
            new Date(right.dueDate).getTime(),
        );
      const withoutDate = scoped.filter((task) => !task.dueDate);

      setTasks([...withDate, ...withoutDate]);
      loadedProjectRef.current = projectId;
    } catch (error) {
      console.error("Failed to load tasks preview:", error);
      setTasks([]);
    } finally {
      setLoading(false);
    }
  }, [projectId]);

  // Home reloads every card on each focus through refreshKey, so the card
  // doesn't ask on focus itself as well (that sent each request twice).
  useEffect(() => {
    void load();
  }, [load, refreshKey]);

  // Tap the checkbox to complete a task right from the home screen. The row
  // disappears immediately (completed tasks are hidden); reloads on failure.
  const handleComplete = useCallback(
    async (task) => {
      const id = task._id || task.id;
      if (!id || completingIds.includes(id)) {
        return;
      }
      setCompletingIds((prev) => [...prev, id]);
      setTasks((prev) => prev.filter((item) => (item._id || item.id) !== id));
      try {
        await taskService.complete(id);
      } catch (error) {
        console.error("Failed to complete task:", error);
        await load();
      } finally {
        setCompletingIds((prev) => prev.filter((item) => item !== id));
      }
    },
    [completingIds, load],
  );

  // Bell on a task row — the same contract the admin panel writes: the chosen
  // moment becomes the due date, and a repeat interval turns on "nag until
  // done". Interval 0 = a single ping.
  const saveReminder = useCallback(
    async ({ when, intervalMinutes }) => {
      const task = reminderTask;
      const id = task?._id || task?.id;
      if (!id) return;
      setReminderTask(null);
      const existing = task.notificationSettings || {};
      try {
        await taskService.update(id, {
          dueDate: when.toISOString(),
          notificationSettings: {
            ...existing,
            assignees: existing.assignees || [],
            allMembersNotification: true,
            autoReminder: true,
            repeat: intervalMinutes > 0 ? "minutes" : "none",
            repeatIntervalMinutes:
              intervalMinutes > 0
                ? intervalMinutes
                : Number(existing.repeatIntervalMinutes) || 15,
            remindUntilDone: intervalMinutes > 0,
          },
        });
        await load();
      } catch (error) {
        console.error("Failed to set task reminder:", error);
      }
    },
    [reminderTask, load],
  );

  const clearReminder = useCallback(async () => {
    const task = reminderTask;
    const id = task?._id || task?.id;
    if (!id) return;
    setReminderTask(null);
    const existing = task.notificationSettings || {};
    try {
      // Keep the due date, just switch the reminder off.
      await taskService.update(id, {
        notificationSettings: {
          ...existing,
          autoReminder: false,
          repeat: "none",
          remindUntilDone: false,
        },
      });
      await load();
    } catch (error) {
      console.error("Failed to clear task reminder:", error);
    }
  }, [reminderTask, load]);

  const hasReminder = (task) =>
    Boolean(task?.dueDate) &&
    Boolean(
      task?.notificationSettings?.remindUntilDone ||
      task?.notificationSettings?.autoReminder,
    );

  const today = startOfToday();

  return (
    <View style={styles.section}>
      <View style={styles.header}>
        <Text style={styles.title}>{t("menu.tasks")}</Text>

        <View style={styles.headerActions}>
          <TouchableOpacity
            style={styles.linkButton}
            onPress={() => navigation.navigate("Tasks")}
            activeOpacity={0.8}
          >
            <Text style={styles.linkText}>{t("common.viewAll")}</Text>
            <Icon
              name="arrow-right"
              size={18}
              color={secondaryIconColor}
              style={styles.linkIcon}
            />
          </TouchableOpacity>
        </View>
      </View>

      <View
        style={[
          styles.card,
          !loading && tasks.length <= 1 && extraStyles.cardShort,
        ]}
      >
        {onClose ? (
          <TouchableOpacity
            style={styles.closeButton}
            onPress={onClose}
            activeOpacity={0.8}
          >
            <Icon name="x" size={18} color={secondaryIconColor} />
          </TouchableOpacity>
        ) : null}

        {loading ? (
          <View style={styles.loadingState}>
            <ActivityIndicator color="#FFFFFF" />
          </View>
        ) : tasks.length ? (
          <ScrollView
            style={styles.scrollArea}
            contentContainerStyle={styles.list}
            showsVerticalScrollIndicator={false}
            nestedScrollEnabled={true}
          >
            {tasks.map((task, index) => {
              const due = task.dueDate
                ? new Date(task.dueDate).getTime()
                : null;
              const overdue = due != null && due < today;

              return (
                <View
                  key={task._id || task.id || `${task.taskTitle}-${index}`}
                  style={[
                    extraStyles.item,
                    index !== tasks.length - 1 && styles.itemDivider,
                  ]}
                >
                  <Text style={styles.dateText}>
                    {task.dueDate
                      ? formatDue(task.dueDate)
                      : t("tasksPreview.noDate")}
                  </Text>

                  <View style={extraStyles.titleRow}>
                    {overdue ? (
                      <View
                        style={extraStyles.overdueBadge}
                        accessibilityLabel={t("task.status.overdue")}
                      >
                        <Text style={extraStyles.overdueBadgeText}>!</Text>
                      </View>
                    ) : null}

                    <Text
                      style={[styles.projectText, extraStyles.titleText]}
                      numberOfLines={2}
                    >
                      {task.taskTitle || t("tasksPreview.untitled")}
                    </Text>

                    <TouchableOpacity
                      style={extraStyles.rowIcon}
                      onPress={() => setReminderTask(task)}
                      hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                      activeOpacity={0.7}
                      accessibilityLabel={t("reminder.title")}
                    >
                      <Icon name="bell" size={16} color={iconColor} />
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={[
                        extraStyles.checkbox,
                        extraStyles.rowIcon,
                        { borderColor: iconColor },
                      ]}
                      onPress={() => handleComplete(task)}
                      hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                      activeOpacity={0.7}
                      accessibilityRole="checkbox"
                      accessibilityLabel={t("tasksPreview.complete")}
                    />
                  </View>
                </View>
              );
            })}
          </ScrollView>
        ) : (
          <TouchableOpacity
            style={styles.emptyState}
            activeOpacity={0.8}
            onPress={() => navigation.navigate("Tasks")}
          >
            <Icon
              name="check-square"
              size={26}
              color={styles.emptyText.color}
            />
            <Text style={styles.emptyText}>{t("tasksPreview.noTasks")}</Text>
          </TouchableOpacity>
        )}
      </View>

      <ReminderSheet
        visible={!!reminderTask}
        showRepeat={true}
        value={reminderTask?.dueDate ? new Date(reminderTask.dueDate) : null}
        intervalMinutes={
          reminderTask?.notificationSettings?.remindUntilDone
            ? Number(
                reminderTask?.notificationSettings?.repeatIntervalMinutes,
              ) || 15
            : 0
        }
        onSave={saveReminder}
        onClear={hasReminder(reminderTask) ? clearReminder : undefined}
        onClose={() => setReminderTask(null)}
      />
    </View>
  );
}

const extraStyles = StyleSheet.create({
  // Shorter card when there is at most one task so it doesn't look empty.
  cardShort: {
    height: 120,
  },
  item: {
    // Extra gap so the title row + checkbox sit clearly below the date row
    // and the checkbox never crowds the close (×) button.
    gap: 14,
  },
  // Title, status and checkbox share one row so the checkbox sits level
  // with the task text.
  titleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  titleText: {
    flex: 1,
  },
  // Small red "!" badge marking an overdue task (text stays default color).
  overdueBadge: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: OVERDUE_COLOR,
    borderWidth: 2,
    borderColor: "#FFFFFF",
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
  },
  overdueBadgeText: {
    color: "#FFFFFF",
    fontSize: 13,
    lineHeight: 16,
    fontFamily: "DMSans-Bold",
  },
  // Both sit at the task text's weight of presence: the card's ink at 50% —
  // the same dimming `projectText` uses — so they stop jumping off the line.
  rowIcon: {
    opacity: 0.5,
  },
  // An empty square the size of the bell beside it: one pair, same colour,
  // same stroke, same footprint. A white fill read as a solid tile rather
  // than as something to tick.
  checkbox: {
    width: 17,
    height: 17,
    borderRadius: 5,
    borderWidth: 1.5,
    backgroundColor: "transparent",
  },
});

export default TasksPreview;
