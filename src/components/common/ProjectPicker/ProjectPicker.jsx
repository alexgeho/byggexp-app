import React, {
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { useTranslation } from "react-i18next";

import AuthContext from "../../../contexts/AuthContext";
import { projectService } from "../../../services";
import { ordersNewestFirst } from "../../../utils/sortByNewest";
import {
  isInternalProject,
  projectDisplayName,
} from "../../../utils/internalProject";
import { ListCard } from "../ListCard/ListCard";
import { ProjectListCard } from "../ProjectListCard/ProjectListCard";
import { PickerSheet, PickerTopRow } from "../PickerSheet/PickerSheet";

const idOf = (project) => String(project?._id || project?.id || "");

const searchOf = (t) => (project) => [
  projectDisplayName(project, t),
  project.projectNumber,
  project.location,
  project.address,
  project.clientName,
];

// THE order (project) picker of the app (owner 05.12: one picker, seven
// copies before). A sheet with search and the same card as the Projects list.
//  - single: a tap is the choice → onSelect(project)
//  - multiple: a tap toggles → onSelect(project), «Klar» → onDone (or close)
//  - noneLabel: a row on top («Alla order», «Ingen order», «Nytt projekt»)
//    that picks nothing → onSelect(null)
//  - filter: keep only some orders (e.g. trips)
//  - without `projects` it loads the user's orders itself on open.
export function ProjectPicker({
  visible,
  onClose,
  title,
  projects,
  selectedId,
  selectedIds,
  multiple = false,
  onSelect,
  onDone,
  noneLabel,
  filter,
  loading: loadingProp = false,
  emptyText,
  testID,
}) {
  const { t } = useTranslation();
  const { user } = useContext(AuthContext);
  const [loaded, setLoaded] = useState([]);
  const [loadingOwn, setLoadingOwn] = useState(false);
  const selfLoading = projects === undefined;
  const isSuperAdmin = user?.role === "superadmin";

  const load = useCallback(async () => {
    setLoadingOwn(true);
    try {
      // GET /projects is superadmin-only; everyone else lists their company's
      // orders through /projects/my (the wrong one answered 403).
      const data = isSuperAdmin
        ? await projectService.getAll()
        : await projectService.getMyProjects();
      setLoaded(Array.isArray(data) ? data : []);
    } catch (error) {
      console.error("Failed to load projects:", error);
      setLoaded([]);
    } finally {
      setLoadingOwn(false);
    }
  }, [isSuperAdmin]);

  useEffect(() => {
    if (visible && selfLoading) load();
  }, [visible, selfLoading, load]);

  const items = useMemo(() => {
    const list = ordersNewestFirst((selfLoading ? loaded : projects) || []);
    return filter ? list.filter(filter) : list;
  }, [selfLoading, loaded, projects, filter]);

  const chosen = useMemo(
    () =>
      multiple
        ? new Set((selectedIds || []).map(String))
        : new Set(selectedId ? [String(selectedId)] : []),
    [multiple, selectedIds, selectedId],
  );

  const search = useMemo(() => searchOf(t), [t]);

  const renderRow = (project) => {
    const selected = chosen.has(idOf(project));
    const onPress = () => onSelect(project);
    // «Intern tid» has no date or place: just its name, as on Projects.
    return isInternalProject(project) ? (
      <ListCard
        onPress={onPress}
        selected={selected}
        title={projectDisplayName(project, t)}
        // Same three lines as every order card (empty = «—»).
        line2={null}
        line3={null}
      />
    ) : (
      <ProjectListCard
        project={project}
        selected={selected}
        onPress={onPress}
      />
    );
  };

  return (
    <PickerSheet
      visible={visible}
      onClose={onClose}
      title={title ?? t("billing.selectProject")}
      onDone={multiple ? onDone || onClose : undefined}
      items={items}
      keyOf={idOf}
      renderRow={renderRow}
      searchOf={search}
      searchPlaceholder={t("billing.searchProject")}
      emptyText={emptyText ?? t("projects.notFound")}
      loading={loadingProp || (selfLoading && loadingOwn)}
      extraData={chosen}
      topRow={
        noneLabel ? (
          <PickerTopRow
            label={noneLabel}
            selected={chosen.size === 0}
            onPress={() => onSelect(null)}
          />
        ) : null
      }
      testID={testID}
    />
  );
}

export default ProjectPicker;
