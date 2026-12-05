import React, { useEffect, useState } from "react";
import { Alert } from "react-native";
import { useTranslation } from "react-i18next";

import { useFeedback } from "../../../contexts/FeedbackContext";
import { projectService, toolService, userService } from "../../../services";
import { PeoplePicker } from "../../../components/common/PeoplePicker/PeoplePicker";
import { ToolPicker } from "../../../components/common/ToolPicker/ToolPicker";

// Adding people and tools to an order: the same picker sheets as when the
// order is created (owner 05.12: one picker, no separate screens).
const toggle = (setter, id) =>
  setter((prev) =>
    prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
  );

export function AddWorkersSheet({ visible, projectId, onClose, onSaved }) {
  const { t } = useTranslation();
  const { showSuccess } = useFeedback();
  const [people, setPeople] = useState([]);
  const [selected, setSelected] = useState([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!visible) return;
    setSelected([]);
    setLoading(true);
    userService
      .getMyCompanyUsers()
      .then((all) => setPeople(all || []))
      .catch((error) => console.error("Error fetching workers:", error))
      .finally(() => setLoading(false));
  }, [visible]);

  const save = async () => {
    if (!projectId || selected.length === 0) {
      onClose();
      return;
    }
    try {
      setLoading(true);
      await projectService.addWorkers(projectId, selected);
      showSuccess({
        title: t("workers.added"),
        message: t("workers.addedMessage"),
      });
      onClose();
      onSaved?.();
    } catch (error) {
      console.error("Error adding workers:", error);
      Alert.alert(t("common.error"), t("workers.addFailed"));
    } finally {
      setLoading(false);
    }
  };

  return (
    <PeoplePicker
      visible={visible}
      onClose={onClose}
      title={t("workers.selectTitle")}
      people={people}
      loading={loading}
      showStatus
      statusProjectId={projectId}
      multiple
      selectedIds={selected}
      onSelect={(person) => toggle(setSelected, person._id)}
      onDone={save}
    />
  );
}

export function AddToolsSheet({ visible, projectId, onClose, onSaved }) {
  const { t } = useTranslation();
  const { showSuccess } = useFeedback();
  const [tools, setTools] = useState([]);
  const [selected, setSelected] = useState([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!visible) return;
    setSelected([]);
    setLoading(true);
    toolService
      .getRegister()
      .then((all) =>
        // Only tools not already on this order.
        setTools(
          (all || []).filter(
            (tool) =>
              !Array.isArray(tool.projectIds) ||
              !tool.projectIds.map(String).includes(String(projectId)),
          ),
        ),
      )
      .catch((error) => console.error("Error fetching tools:", error))
      .finally(() => setLoading(false));
  }, [visible, projectId]);

  const save = async () => {
    if (!projectId || selected.length === 0) {
      onClose();
      return;
    }
    try {
      setLoading(true);
      await toolService.attachToProject(projectId, selected);
      showSuccess({
        title: t("tools.added"),
        message: t("tools.addedMessage"),
      });
      onClose();
      onSaved?.();
    } catch (error) {
      console.error("Error attaching tools:", error);
      Alert.alert(t("common.error"), t("tools.addFailed"));
    } finally {
      setLoading(false);
    }
  };

  return (
    <ToolPicker
      visible={visible}
      onClose={onClose}
      title={t("tools.selectTitle")}
      tools={tools}
      loading={loading}
      emptyText={t("tools.noneAvailable")}
      selectedIds={selected}
      onSelect={(tool) => toggle(setSelected, tool._id || tool.id)}
      onDone={save}
    />
  );
}
