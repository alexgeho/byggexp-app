import React from "react";
import { View } from "react-native";
import { useTranslation } from "react-i18next";
import HomeButtonInfoBadge from "./HomeButtonInfoBadge";
import { formatDurationShort as formatDuration } from "../../../utils/shifts";
import { formatDecimal } from "../../../utils/parseDecimal";

export function HomeButtonExtraInfo({
  buttonId,
  showEmployeeStats,
  employeeStats,
  taskDeadlines,
  projectStart,
  projectDeadline,
  extras = {},
  style,
}) {
  const { t } = useTranslation();
  const column = [style, { flexDirection: "column", alignItems: "flex-start" }];

  // Planering: today's bookings on the order (owner 04.12, variant A).
  if (buttonId === "planning" && extras.planning) {
    return (
      <View style={column}>
        <HomeButtonInfoBadge
          label={`${t("home.info.today")} · ${t("home.info.booked", {
            count: extras.planning.today,
          })}`}
          variant="shift"
        />
      </View>
    );
  }

  // Arbetspass: hours today and this week.
  if (buttonId === "shifts" && extras.shifts) {
    return (
      <View style={column}>
        <HomeButtonInfoBadge
          label={`${t("home.info.today")} · ${formatDuration(
            extras.shifts.todayMs,
          )} h`}
          variant="shift"
        />
        <HomeButtonInfoBadge
          label={`${t("home.info.week")} · ${formatDuration(
            extras.shifts.weekMs,
          )} h`}
          variant="shift"
        />
      </View>
    );
  }

  // Körjournal: this month's km and trips.
  if (buttonId === "korjournal" && extras.korjournal) {
    return (
      <View style={column}>
        <HomeButtonInfoBadge
          label={`${t("home.info.month")} · ${formatDecimal(
            extras.korjournal.km,
          )} km`}
          variant="shift"
        />
        <HomeButtonInfoBadge
          label={t("korjournal.tripsCount", { count: extras.korjournal.trips })}
          variant="shift"
        />
      </View>
    );
  }

  if (buttonId === "tasks" && taskDeadlines?.length) {
    return (
      <View
        style={[style, { flexDirection: "column", alignItems: "flex-start" }]}
      >
        {taskDeadlines.map((deadline, index) => (
          <HomeButtonInfoBadge
            key={`${deadline.label}-${index}`}
            label={deadline.label}
            variant={deadline.overdue ? "overdue" : "deadline"}
          />
        ))}
      </View>
    );
  }

  if (buttonId === "projects" && (projectStart || projectDeadline)) {
    return (
      <View
        style={[style, { flexDirection: "column", alignItems: "flex-start" }]}
      >
        {projectStart ? (
          <HomeButtonInfoBadge
            label={`${t("home.projectStart")} · ${projectStart}`}
            variant="deadline"
          />
        ) : null}
        {projectDeadline ? (
          <HomeButtonInfoBadge
            label={`${t("home.projectEnd")} · ${projectDeadline}`}
            variant="deadline"
          />
        ) : null}
      </View>
    );
  }

  if (buttonId === "employees" && showEmployeeStats) {
    return (
      <View style={style}>
        <HomeButtonInfoBadge
          label={`• ${t("employees.atWork")} - ${employeeStats.live}`}
          variant="live"
        />
        <HomeButtonInfoBadge
          label={`• ${t("employees.notAtWork")} - ${employeeStats.notAtWork}`}
          variant="notAtWork"
        />
      </View>
    );
  }

  return null;
}
