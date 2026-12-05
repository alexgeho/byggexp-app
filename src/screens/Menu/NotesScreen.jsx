import React, { useCallback, useState } from "react";
import { Alert } from "react-native";
import { useFocusEffect, useNavigation } from "@react-navigation/native";
import { useTranslation } from "react-i18next";

import { notesService } from "../../services";
import { EntityListScreen } from "../../components/common/EntityListScreen/EntityListScreen";
import { ListCard } from "../../components/common/ListCard/ListCard";
import { formatYmd } from "../../utils/dateLocale";
import { getEntityId } from "../../utils/entityId";

const formatDate = (value) => {
  if (!value) {
    return "";
  }
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return "";
  }
  return formatYmd(date);
};

// First non-empty line of the note body — the card's third line.
const firstLine = (text) =>
  (text || "")
    .split("\n")
    .map((line) => line.trim())
    .find(Boolean) || "";

export default function NotesScreen() {
  const navigation = useNavigation();
  const { t } = useTranslation();

  const [notes, setNotes] = useState([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    try {
      setLoading(true);
      const data = await notesService.getAll();
      setNotes(Array.isArray(data) ? data : []);
    } catch (error) {
      console.error("Failed to load notes:", error);
      setNotes([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const deleteNote = useCallback(
    async (note) => {
      const id = getEntityId(note);
      try {
        await notesService.remove(id);
        setNotes((previous) =>
          previous.filter((item) => getEntityId(item) !== id),
        );
      } catch (error) {
        console.error("Failed to delete note:", error);
        Alert.alert(t("common.error"), t("notes.deleteFailed"));
      }
    },
    [t],
  );

  return (
    <EntityListScreen
      title={t("notes.title")}
      data={notes}
      loading={loading}
      keyExtractor={(note) => getEntityId(note)}
      onDelete={deleteNote}
      emptyText={t("notes.emptyTitle")}
      emptySubtitle={t("notes.emptySubtitle")}
      addScreen="CreateNote"
      renderCard={(note) => (
        <ListCard
          title={(note.title || "").trim() || t("notes.untitled")}
          line2={formatDate(note.updatedAt || note.createdAt)}
          line3={firstLine(note.body)}
          onPress={() =>
            navigation.navigate("CreateNote", { noteId: getEntityId(note) })
          }
        />
      )}
    />
  );
}
