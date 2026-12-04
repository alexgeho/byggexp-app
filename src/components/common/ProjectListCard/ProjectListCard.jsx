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
// Projects list AND every project picker so the two never diverge — pass
// `selected` to highlight a chosen project in a picker.
export function ProjectListCard({ project, onPress, selected = false }) {
  const { t } = useTranslation();
  const { theme } = useTheme();

  return (
    <ListCard
      onPress={onPress}
      selected={selected}
      title={project.name}
      badgeLabel={t(
        `projects.status.${project.status}`,
        formatProjectStatus(project.status),
      )}
      badgeStyle={getProjectStatusBadgeStyle(project.status, theme.content)}
      {...orderCardLines(project, t, formatDateOrNull)}
    />
  );
}

export default ProjectListCard;
