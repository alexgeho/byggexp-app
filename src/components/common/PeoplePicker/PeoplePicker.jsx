import React, { useMemo } from "react";
import { useTranslation } from "react-i18next";

import { useTheme } from "../../../theme/ThemeContext";
import { getWorkerStatusBadge } from "../../../utils/workerStatusBadge";
import { PersonListItem } from "../PersonListItem/PersonListItem";
import {
  PickerList,
  PickerSheet,
  PickerTopRow,
} from "../PickerSheet/PickerSheet";

const idOf = (person) => String(person?._id || person?.id || "");

const searchOf = (person) => [person.name, person.email, person.profession];

// Rows, search and selection shared by the sheet and the full-height list.
function usePeopleListProps({
  people,
  multiple,
  selectedId,
  selectedIds,
  onSelect,
  subtitleOf,
  showStatus = false,
  statusProjectId = null,
  noneLabel,
  emptyText,
}) {
  const { t } = useTranslation();
  const { theme } = useTheme();
  const chosen = useMemo(
    () =>
      multiple
        ? new Set((selectedIds || []).map(String))
        : new Set(selectedId ? [String(selectedId)] : []),
    [multiple, selectedIds, selectedId],
  );
  return {
    items: people || [],
    keyOf: idOf,
    searchOf,
    searchPlaceholder: t("createProject.searchWorkers"),
    emptyText: emptyText ?? t("workers.notFound"),
    // PersonListItem carries its own 10 under each row.
    rowGap: 0,
    extraData: chosen,
    topRow: noneLabel ? (
      <PickerTopRow
        label={noneLabel}
        selected={chosen.size === 0}
        onPress={() => onSelect(null)}
      />
    ) : null,
    renderRow: (person) => (
      <PersonListItem
        person={person}
        subtitle={
          subtitleOf
            ? subtitleOf(person)
            : person.profession || t("employees.noProfession")
        }
        statusBadge={
          showStatus
            ? getWorkerStatusBadge(person, statusProjectId, t, theme.content)
            : undefined
        }
        selectable
        selected={chosen.has(idOf(person))}
        onPress={() => onSelect(person)}
      />
    ),
  };
}

// THE people picker of the app (owner 05.12): a sheet with search and the
// same person row as Anställda.
//  - single: a tap is the choice → onSelect(person)
//  - multiple: a tap toggles → onSelect(person), «Klar» → onDone (or close)
//  - noneLabel: a row on top («Alla anställda») → onSelect(null)
//  - subtitleOf: the row's second line (default: profession)
//  - showStatus (+ statusProjectId): the presence badge, as on Anställda.
export function PeoplePicker({
  visible,
  onClose,
  title,
  multiple = false,
  onDone,
  loading,
  testID,
  ...rest
}) {
  const { t } = useTranslation();
  const listProps = usePeopleListProps({ multiple, ...rest });
  return (
    <PickerSheet
      visible={visible}
      onClose={onClose}
      title={title ?? t("workers.selectTitle")}
      onDone={multiple ? onDone || onClose : undefined}
      loading={loading}
      testID={testID}
      {...listProps}
    />
  );
}

// The same list, full height, for a screen of its own (Lägg till arbetare).
export function PeoplePickerList({
  multiple = false,
  loading,
  style,
  contentContainerStyle,
  testID,
  ...rest
}) {
  const listProps = usePeopleListProps({ multiple, ...rest });
  return (
    <PickerList
      loading={loading}
      style={style}
      contentContainerStyle={contentContainerStyle}
      testID={testID}
      {...listProps}
    />
  );
}

export default PeoplePicker;
