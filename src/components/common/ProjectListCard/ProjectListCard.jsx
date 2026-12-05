import React from "react";
import { useTranslation } from "react-i18next";

import { ListCard } from "../ListCard/ListCard";
import { useTheme } from "../../../theme/ThemeContext";
import { formatDateOrNull } from "../../../utils/dateLocale";
import { orderCardLines } from "../../../utils/orderType";
import {
  formatProjectStatus,
  getProjectStatusBadgeStyle,
} from "../../../utils/projectStatus";

// Shared project card (name + status badge + start date + location). Used by the
// Projects list, the employee profile AND every project picker so they never
// diverge — pass `selected` to highlight a chosen project in a picker, `title`
// only to decorate the name (the ★ of a favourite in Mina order).
export function ProjectListCard({ project, onPress, selected = false, title }) {
  const { t } = useTranslation();
  const { theme } = useTheme();

  return (
    <ListCard
      onPress={onPress}
      selected={selected}
      title={title || project.name}
      badgeLabel={t(
        `projects.status.${project.status}`,
        formatProjectStatus(project.status),
      )}
      badgeStyle={getProjectStatusBadgeStyle(
        project.status,
        theme.content,
        theme.colors.primary,
      )}
      {...orderCardLines(project, t, formatDateOrNull)}
    />
  );
}

export default ProjectListCard;
