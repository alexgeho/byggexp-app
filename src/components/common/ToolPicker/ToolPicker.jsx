import { useMemo } from "react";
import { useTranslation } from "react-i18next";

import { ToolListCard } from "../ToolListCard/ToolListCard";
import { PickerList, PickerSheet } from "../PickerSheet/PickerSheet";

const idOf = (tool) => String(tool?._id || tool?.id || "");

const searchOf = (tool) => [tool.name, tool.notes, tool.qrId];

// Rows, search and selection shared by the sheet and the full-height list.
function useToolListProps({ tools, selectedIds, onSelect, emptyText }) {
  const { t } = useTranslation();
  const chosen = useMemo(
    () => new Set((selectedIds || []).map(String)),
    [selectedIds],
  );
  return {
    items: tools || [],
    keyOf: idOf,
    searchOf,
    searchPlaceholder: t("createProject.searchInstruments"),
    emptyText: emptyText ?? t("tools.emptyTitle"),
    extraData: chosen,
    renderRow: (tool) => (
      <ToolListCard
        tool={tool}
        selected={chosen.has(idOf(tool))}
        onPress={() => onSelect(tool)}
      />
    ),
  };
}

// THE tool picker of the app (owner 05.12): a sheet with search and the same
// card as Verktyg. Several can be chosen: a tap toggles → onSelect(tool),
// «Klar» → onDone (or close).
export function ToolPicker({
  visible,
  onClose,
  title,
  onDone,
  loading,
  testID,
  ...rest
}) {
  const { t } = useTranslation();
  const listProps = useToolListProps(rest);
  return (
    <PickerSheet
      visible={visible}
      onClose={onClose}
      title={title ?? t("createProject.attachInstruments")}
      onDone={onDone || onClose}
      loading={loading}
      testID={testID}
      {...listProps}
    />
  );
}

// The same list, full height, for a screen of its own (Lägg till verktyg).
export function ToolPickerList({
  loading,
  style,
  contentContainerStyle,
  testID,
  ...rest
}) {
  const listProps = useToolListProps(rest);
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

export default ToolPicker;
