import React, { useMemo, useState } from "react";
import { Text, TouchableOpacity, View } from "react-native";
import { useTranslation } from "react-i18next";
import Icon from "react-native-vector-icons/Feather";
import { useTheme } from "../../../theme/ThemeContext";
import { projectDisplayName } from "../../../utils/internalProject";
import { ProjectPicker } from "../ProjectPicker/ProjectPicker";
import { createStyles } from "./ProjectFilterSelector.styles";

const getProjectId = (project) => project?._id || project?.id;

// The order field of a filter row: shows the chosen order and opens the
// shared ProjectPicker sheet (it used to leave for the whole Projects screen).
// `allOption` adds «Alla order» on top (a filter); without it the field is a
// plain choice with `placeholder`. triggerStyle / textStyle let a screen tone
// the trigger down where the filter is a background setting.
export function ProjectFilterSelector({
  projects,
  selectedProjectId,
  onSelect,
  triggerStyle,
  textStyle,
  allOption = true,
  placeholder,
  title,
}) {
  const { t } = useTranslation();
  const { theme } = useTheme();
  const styles = useMemo(() => createStyles(theme.content), [theme.content]);
  const [open, setOpen] = useState(false);

  const selectedProject = projects.find(
    (project) => getProjectId(project) === selectedProjectId,
  );
  const emptyLabel = allOption ? t("projects.all") : placeholder;
  const label = selectedProject
    ? projectDisplayName(selectedProject, t)
    : emptyLabel;

  const pick = (project) => {
    setOpen(false);
    onSelect(project ? getProjectId(project) : null);
  };

  return (
    <View style={styles.container}>
      <TouchableOpacity
        style={[styles.trigger, triggerStyle]}
        activeOpacity={0.85}
        accessibilityRole="button"
        accessibilityLabel={label}
        onPress={() => setOpen(true)}
      >
        <Text
          style={[
            styles.triggerText,
            textStyle,
            !selectedProject && styles.triggerPlaceholder,
          ]}
          numberOfLines={1}
          ellipsizeMode="tail"
        >
          {label}
        </Text>
        <Icon name="chevron-down" size={18} color={theme.content.textMuted} />
      </TouchableOpacity>

      <ProjectPicker
        visible={open}
        onClose={() => setOpen(false)}
        title={title}
        projects={projects}
        selectedId={selectedProjectId}
        onSelect={pick}
        noneLabel={allOption ? t("projects.all") : undefined}
      />
    </View>
  );
}
