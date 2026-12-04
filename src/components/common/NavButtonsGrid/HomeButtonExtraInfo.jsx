import React from "react";
import { View } from "react-native";
import { useTranslation } from "react-i18next";
import HomeButtonInfoBadge from "./HomeButtonInfoBadge";
import { formatDurationShort as formatDuration } from "../../../utils/shifts";
import { formatDecimal } from "../../../utils/parseDecimal";

// The badges under a home button's title (owner 04.12, variant A: with
// «Detaljer» on EVERY button has them, also when no order is picked).
// Colours: white edge = a number, orange = a date, red = a problem, green =
// good news. Each button: up to two badges, «Label · number».
function badgesFor(buttonId, props, t) {
  const {
    showEmployeeStats,
    employeeStats,
    taskDeadlines,
    projectStart,
    projectDeadline,
    extras = {},
    unreadCount = 0,
    projectName,
  } = props;
  const x = extras[buttonId];
  const n = (label, value, variant = "shift") => ({
    label: `${label} · ${value}`,
    variant,
  });

  switch (buttonId) {
    case "employees":
      if (showEmployeeStats)
        return [
          {
            label: `• ${t("employees.atWork")} - ${employeeStats.live}`,
            variant: "live",
          },
          {
            label: `• ${t("employees.notAtWork")} - ${employeeStats.notAtWork}`,
            variant: "notAtWork",
          },
        ];
      return x ? [n(t("home.info.total"), x.total)] : [];
    case "projects":
      if (projectStart || projectDeadline)
        return [
          projectStart && n(t("home.projectStart"), projectStart, "deadline"),
          projectDeadline &&
            n(t("home.projectEnd"), projectDeadline, "deadline"),
        ];
      return x ? [n(t("projects.status.in_progress"), x.inProgress)] : [];
    case "tasks":
      if (taskDeadlines?.length)
        return taskDeadlines.map((d) => ({
          label: d.label,
          variant: d.overdue ? "overdue" : "deadline",
        }));
      return x ? [n(t("task.filter.open"), x.open)] : [];
    case "planning":
      return x
        ? [
            {
              label: `${t("home.info.today")} · ${t("home.info.booked", {
                count: x.today,
              })}`,
              variant: "shift",
            },
          ]
        : [];
    case "shifts":
      return x
        ? [
            n(t("home.info.today"), `${formatDuration(x.todayMs)} h`),
            n(t("home.info.week"), `${formatDuration(x.weekMs)} h`),
          ]
        : [];
    case "korjournal":
      return x
        ? [
            n(t("home.info.month"), `${formatDecimal(x.km)} km`),
            {
              label: t("korjournal.tripsCount", { count: x.trips }),
              variant: "shift",
            },
          ]
        : [];
    case "tools":
      return x
        ? [
            n(t("tools.status.available"), x.available, "live"),
            x.broken
              ? n(t("tools.status.broken"), x.broken, "overdue")
              : n(t("tools.status.occupied"), x.occupied, "deadline"),
          ]
        : [];
    case "chats":
      return [
        n(
          t("home.info.unread"),
          unreadCount,
          unreadCount ? "overdue" : "shift",
        ),
      ];
    case "camera":
      return [
        projectName
          ? { label: projectName, variant: "shift" }
          : { label: t("home.projectRequired"), variant: "deadline" },
      ];
    case "egenkontroll":
      return x
        ? [
            n(t("egenkontroll.status.draft"), x.draft, "deadline"),
            n(t("egenkontroll.status.signed"), x.signed, "live"),
          ]
        : [];
    case "offer":
      return x
        ? [
            n(t("economy.offerStatus.draft"), x.draft),
            n(t("economy.offerStatus.sent"), x.sent, "deadline"),
          ]
        : [];
    case "invoice":
      return x
        ? [
            n(t("economy.invoiceStatus.sent"), x.sent, "deadline"),
            n(
              t("economy.invoiceStatus.overdue"),
              x.overdue,
              x.overdue ? "overdue" : "shift",
            ),
          ]
        : [];
    default:
      return [];
  }
}

export function HomeButtonExtraInfo(props) {
  const { t } = useTranslation();
  const badges = badgesFor(props.buttonId, props, t).filter(Boolean);
  if (!badges.length) return null;
  return (
    <View
      style={[
        props.style,
        { flexDirection: "column", alignItems: "flex-start" },
      ]}
    >
      {badges.map((badge, index) => (
        <HomeButtonInfoBadge
          key={`${badge.label}-${index}`}
          label={badge.label}
          variant={badge.variant}
        />
      ))}
    </View>
  );
}
