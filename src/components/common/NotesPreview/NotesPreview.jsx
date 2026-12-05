import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  InputAccessoryView,
  Keyboard,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { useTranslation } from "react-i18next";
import Icon from "react-native-vector-icons/Feather";

import { useTheme } from "../../../theme/ThemeContext";
import { notesService } from "../../../services";
import { ReminderSheet } from "../ReminderSheet/ReminderSheet";
import { formatYmd } from "../../../utils/dateLocale";
// Reuse the shift-history preview styles for an identical look.
import { createStyles } from "../ShiftHistoryPreview/ShiftHistoryPreview.styles";

// Same colour at ~40% opacity (hex #RGB/#RRGGBB[AA], rgb(), rgba()).
const fadeColor = (color, alpha = 0.4) => {
  const c = String(color || "");
  const hex = c.match(/^#([0-9a-f]{3}|[0-9a-f]{6})([0-9a-f]{2})?$/i);
  if (hex) {
    const full =
      hex[1].length === 3
        ? hex[1]
            .split("")
            .map((ch) => ch + ch)
            .join("")
        : hex[1];
    const a = Math.round(alpha * 255)
      .toString(16)
      .padStart(2, "0");
    return `#${full}${a}`;
  }
  const rgb = c.match(/^rgba?\(([^,]+),([^,]+),([^,)]+)/i);
  if (rgb) return `rgba(${rgb[1]},${rgb[2]},${rgb[3]},${alpha})`;
  return c;
};

// The quick-add field puts its send ring on the keyboard (InputAccessoryView).
// The inline-edit field instead shows the ring right inside the note row —
// iOS is unreliable moving a keyboard accessory to a second input, so editing a
// note kept losing the button.
const ACCESSORY_NEW = "notesQuickAddAccessory";

const noteText = (note) => (note?.body || note?.title || "").trim();

// Home-screen preview of the user's personal notes. Everything happens inline —
// write a new note at the top, tap any recent note to edit it in place. No
// internal list/detail screens.
export function NotesPreview({
  colorMode = "dark",
  onClose,
  refreshKey = 0,
  onInputFocus,
}) {
  const { t } = useTranslation();
  const { theme } = useTheme();
  const styles = createStyles(theme, colorMode);
  const secondaryIconColor =
    colorMode === "light" ? `${theme.colors.text}80` : "rgba(255,255,255,0.72)";
  const [loading, setLoading] = useState(true);
  const [notes, setNotes] = useState([]);
  const [draft, setDraft] = useState("");
  const [saving, setSaving] = useState(false);
  const [focused, setFocused] = useState(false);
  // Inline edit: id of the note currently being edited + its working text.
  const [editingId, setEditingId] = useState(null);
  const [editDraft, setEditDraft] = useState("");
  const inputRef = useRef(null);
  // Note whose bell sheet is open.
  const [reminderNote, setReminderNote] = useState(null);

  // After the first load a reload keeps the notes on screen instead of
  // blanking the card to a spinner on every return to Home.
  const hasLoadedRef = useRef(false);

  const load = useCallback(async () => {
    try {
      if (!hasLoadedRef.current) {
        setLoading(true);
      }
      const data = await notesService.getAll();
      setNotes(Array.isArray(data) ? data : []);
    } catch (error) {
      console.error("Failed to load notes preview:", error);
      setNotes([]);
    } finally {
      hasLoadedRef.current = true;
      setLoading(false);
    }
  }, []);

  // Home reloads every card on each focus through refreshKey, so the card
  // doesn't ask on focus itself as well (that sent each request twice).
  useEffect(() => {
    void load();
  }, [load, refreshKey]);

  // Quick-add straight from the Home card.
  const handleSend = useCallback(async () => {
    const body = draft.trim();
    if (!body || saving) {
      return;
    }
    try {
      setSaving(true);
      await notesService.create({ body });
      setDraft("");
      // Sending closes the field: drop focus + keyboard so the "Skriv en
      // anteckning…" placeholder comes back. (onBlur isn't guaranteed to fire on
      // Keyboard.dismiss(), so reset focused explicitly.) Tap the card again to
      // start another note.
      setFocused(false);
      Keyboard.dismiss();
      await load();
    } catch (error) {
      console.error("Failed to create note:", error);
    } finally {
      setSaving(false);
    }
  }, [draft, saving, load]);

  // Bell on a note: one push at the chosen moment. Saved straight onto the
  // note, so it survives an app restart (no local scheduling).
  const saveReminder = useCallback(
    async ({ when }) => {
      const note = reminderNote;
      const id = note?._id || note?.id;
      if (!id) return;
      setReminderNote(null);
      try {
        await notesService.update(id, { remindAt: when.toISOString() });
        await load();
      } catch (error) {
        console.error("Failed to set note reminder:", error);
      }
    },
    [reminderNote, load],
  );

  const clearReminder = useCallback(async () => {
    const note = reminderNote;
    const id = note?._id || note?.id;
    if (!id) return;
    setReminderNote(null);
    try {
      await notesService.update(id, { remindAt: null });
      await load();
    } catch (error) {
      console.error("Failed to clear note reminder:", error);
    }
  }, [reminderNote, load]);

  const startEdit = (note) => {
    setEditingId(note._id || note.id);
    setEditDraft(noteText(note));
  };

  // Delete a note. Confirmed first so a stray tap can't wipe it.
  const handleDelete = useCallback(
    async (id) => {
      if (id == null || saving) {
        return;
      }
      try {
        setSaving(true);
        await notesService.remove(id);
        if (editingId === id) {
          setEditingId(null);
          setEditDraft("");
        }
        await load();
      } catch (error) {
        console.error("Failed to delete note:", error);
      } finally {
        setSaving(false);
      }
    },
    [editingId, saving, load],
  );

  const confirmDelete = useCallback(
    (note) => {
      const id = note._id || note.id;
      Alert.alert(t("notes.deleteTitle", "Ta bort anteckning?"), undefined, [
        { text: t("common.cancel", "Avbryt"), style: "cancel" },
        {
          text: t("notes.delete", "Ta bort anteckning"),
          style: "destructive",
          onPress: () => handleDelete(id),
        },
      ]);
    },
    [t, handleDelete],
  );

  // Save the inline edit — called on blur and from the keyboard send button.
  // No-ops if unchanged/empty so tapping away without edits just closes it.
  const saveEdit = useCallback(async () => {
    if (editingId == null || saving) {
      return;
    }
    // Confirming/closing the editor drops focus + keyboard (no lingering cursor).
    Keyboard.dismiss();
    const body = editDraft.trim();
    const original = noteText(notes.find((n) => (n._id || n.id) === editingId));
    if (!body || body === original) {
      setEditingId(null);
      setEditDraft("");
      return;
    }
    try {
      setSaving(true);
      await notesService.update(editingId, { body });
      setEditingId(null);
      setEditDraft("");
      await load();
    } catch (error) {
      console.error("Failed to update note:", error);
    } finally {
      setSaving(false);
    }
  }, [editingId, editDraft, notes, saving, load]);

  // Ring colours: white on the coloured "glass" home, the theme link colour on a
  // light home. Used by both the keyboard accessory and the inline edit ring.
  const onLightSurface = colorMode === "light";
  const ringAccent = onLightSurface ? styles.linkText.color : "#FFFFFF";
  const ringIdle = onLightSurface
    ? secondaryIconColor
    : "rgba(255,255,255,0.5)";

  const isEditing = editingId != null;
  // With no notes yet the card shows the same centred icon + line as the other
  // Home previews; tapping it opens the quick-add field.
  const showEmptyState =
    !loading && !notes.length && !isEditing && !focused && !draft.trim();
  const canSend = isEditing
    ? !!editDraft.trim() &&
      editDraft.trim() !==
        noteText(notes.find((n) => (n._id || n.id) === editingId))
    : !!draft.trim();
  const commit = isEditing ? saveEdit : handleSend;

  // While editing, collapse the list to JUST the edited note so the card stays
  // short and its editor sits high up, clear of the keyboard (showing the whole
  // list pushed the edited row down against the keyboard).
  const visibleNotes = isEditing
    ? notes.filter((n) => (n._id || n.id) === editingId)
    : notes;

  // Ring around the send arrow — shared by the iOS keyboard accessory and the
  // Android focused-only fallback. `accent` = enabled, `idle` = empty state.
  // `big` gives the larger white ring used on the keyboard accessory.
  const renderSendButton = (accent, idle, big = false) => (
    <TouchableOpacity
      style={[
        big ? extraStyles.sendBtnBig : extraStyles.sendBtn,
        { borderColor: canSend ? accent : idle },
      ]}
      onPress={commit}
      disabled={!canSend}
      activeOpacity={0.7}
      hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
      accessibilityLabel={t("notes.add", "Lägg till anteckning")}
    >
      {saving ? (
        <ActivityIndicator size="small" color={idle} />
      ) : (
        <Icon
          name="arrow-up"
          size={big ? 24 : 16}
          color={canSend ? accent : idle}
        />
      )}
    </TouchableOpacity>
  );

  const renderNoteItem = (note, index) => {
    const id = note._id || note.id || index;
    const editing = editingId === (note._id || note.id);
    const divider = index !== visibleNotes.length - 1 && styles.itemDivider;
    return (
      <View key={id} style={[extraStyles.itemRow, divider]}>
        <View style={extraStyles.item}>
          <Text style={styles.dateText}>
            {formatYmd(note.updatedAt || note.createdAt)}
          </Text>
          {editing ? (
            <View style={extraStyles.editRow}>
              <TextInput
                style={[
                  extraStyles.input,
                  extraStyles.editInput,
                  { color: styles.projectText.color },
                ]}
                value={editDraft}
                onChangeText={setEditDraft}
                onFocus={() => onInputFocus?.()}
                onBlur={saveEdit}
                placeholderTextColor={styles.emptyText.color}
                // Enter inserts a newline and keeps the field open (submitBehavior
                // "newline"); save via the ring or by tapping away.
                multiline
                submitBehavior="newline"
                autoFocus
              />
              {/* Send lives right here in the row while editing (the keyboard
                accessory is unreliable for a 2nd input). */}
              {renderSendButton(ringAccent, ringIdle, true)}
            </View>
          ) : (
            // Tap the text to edit in place; bell + trash sit in a column on
            // the right, sized as real touch targets.
            <TouchableOpacity
              activeOpacity={0.6}
              onPress={() => startEdit(note)}
            >
              <Text style={styles.projectText} numberOfLines={2}>
                {noteText(note) || t("notes.untitled")}
              </Text>
            </TouchableOpacity>
          )}
        </View>
        {editing ? null : (
          <View style={extraStyles.actionsColumn}>
            <TouchableOpacity
              style={extraStyles.actionBtn}
              onPress={() => setReminderNote(note)}
              accessibilityLabel={t("reminder.title")}
            >
              <Icon
                name="bell"
                size={22}
                color={
                  note.remindAt ? theme.colors.primary : secondaryIconColor
                }
              />
            </TouchableOpacity>
            <TouchableOpacity
              style={extraStyles.actionBtn}
              onPress={() => confirmDelete(note)}
              accessibilityLabel={t("notes.delete", "Ta bort")}
            >
              <Icon name="trash-2" size={22} color={secondaryIconColor} />
            </TouchableOpacity>
          </View>
        )}
      </View>
    );
  };

  return (
    <View style={styles.section}>
      <View style={styles.header}>
        <Text style={styles.title}>{t("notes.title")}</Text>
      </View>

      <View
        style={[
          styles.card,
          extraStyles.card,
          showEmptyState && extraStyles.cardEmpty,
        ]}
      >
        {onClose ? (
          <TouchableOpacity
            style={styles.closeButton}
            onPress={onClose}
            activeOpacity={0.8}
          >
            <Icon name="x" size={18} color={secondaryIconColor} />
          </TouchableOpacity>
        ) : null}

        {/* Quick-add — write a note straight from Home. The send control lives on
            the keyboard (iOS InputAccessoryView) so it only shows while typing;
            Android falls back to an inline ring while the field is focused. */}
        {showEmptyState ? (
          <TouchableOpacity
            style={styles.emptyState}
            activeOpacity={0.8}
            // Expand the field first, then focus it — focusing a collapsed
            // (0-height) TextInput is unreliable on iOS.
            onPress={() => {
              setFocused(true);
              onInputFocus?.();
              requestAnimationFrame(() => inputRef.current?.focus());
            }}
          >
            <Icon name="edit-3" size={26} color={styles.emptyText.color} />
            <Text style={styles.emptyText}>
              {t("notes.quickAdd", "Skriv en anteckning…")}
            </Text>
          </TouchableOpacity>
        ) : null}

        {/* Kept mounted even while the empty state shows, so tapping it can
            focus this field straight away. */}
        <View
          style={[extraStyles.inputRow, showEmptyState && extraStyles.hidden]}
        >
          <TextInput
            ref={inputRef}
            style={[extraStyles.input, { color: styles.dateText.color }]}
            value={draft}
            onChangeText={setDraft}
            onFocus={() => {
              setFocused(true);
              onInputFocus?.();
            }}
            onBlur={() => setFocused(false)}
            // Always show the placeholder while the field is empty (iOS hides it
            // as soon as you type). Toggling it to "" on focus hit an RN quirk
            // where it wouldn't reappear after send until the input re-mounted.
            placeholder={t("notes.quickAdd", "Skriv en anteckning…")}
            // Placeholder fades while the field is active (and is gone as soon
            // as you type), so the caret reads as "ready to write".
            placeholderTextColor={
              focused
                ? fadeColor(styles.emptyText.color)
                : styles.emptyText.color
            }
            inputAccessoryViewID={
              Platform.OS === "ios" ? ACCESSORY_NEW : undefined
            }
            // Enter inserts a newline and keeps the field open (submitBehavior
            // "newline"); the note is sent only via the send ring (keyboard
            // accessory on iOS, inline ring on Android).
            multiline
            submitBehavior="newline"
          />
          {Platform.OS !== "ios" && focused && !isEditing ? (
            // Same ring as the inline editor (big, themed) so the quick-add and
            // edit send buttons look identical on Android.
            renderSendButton(ringAccent, ringIdle, true)
          ) : focused ? null : (
            // Pencil in the same column as the notes' bell/trash buttons;
            // hidden while typing.
            <TouchableOpacity
              style={extraStyles.actionBtn}
              onPress={() => inputRef.current?.focus()}
              accessibilityRole="button"
              accessibilityLabel={t("notes.quickAdd", "Skriv en anteckning…")}
            >
              <Icon name="edit-3" size={22} color={secondaryIconColor} />
            </TouchableOpacity>
          )}
        </View>

        {loading ? null : !notes.length ? null : isEditing ? (
          // While editing, drop the nested ScrollView and render the single
          // edited note as a plain View in the Home ScrollView's own flow — so
          // its `automaticallyAdjustKeyboardInsets` lifts the growing multiline
          // editor above the keyboard, exactly like the quick-add field. Inside
          // the nested ScrollView the outer inset couldn't reach it and the
          // cursor slid under the keyboard.
          <View style={extraStyles.editList}>
            {visibleNotes.map(renderNoteItem)}
          </View>
        ) : (
          <ScrollView
            style={[styles.scrollArea, extraStyles.listBelow]}
            contentContainerStyle={styles.list}
            showsVerticalScrollIndicator={false}
            nestedScrollEnabled={true}
            keyboardShouldPersistTaps="handled"
          >
            {visibleNotes.map(renderNoteItem)}
          </ScrollView>
        )}
      </View>

      <ReminderSheet
        visible={!!reminderNote}
        value={reminderNote?.remindAt ? new Date(reminderNote.remindAt) : null}
        onSave={saveReminder}
        onClear={reminderNote?.remindAt ? clearReminder : undefined}
        onClose={() => setReminderNote(null)}
      />

      {Platform.OS === "ios" ? (
        <InputAccessoryView nativeID={ACCESSORY_NEW}>
          <View style={extraStyles.accessoryBar}>
            {renderSendButton(ringAccent, ringIdle, true)}
          </View>
        </InputAccessoryView>
      ) : null}
    </View>
  );
}

const extraStyles = StyleSheet.create({
  // Let the card grow with the input + a few notes instead of a fixed height.
  card: {
    height: undefined,
    minHeight: 92,
  },
  // Same height as the other Home preview cards while the empty state shows.
  cardEmpty: {
    height: 130,
  },
  // Collapsed, not unmounted — the empty state focuses this field on tap.
  hidden: {
    height: 0,
    minHeight: 0,
    marginTop: 0,
    opacity: 0,
  },
  inputRow: {
    flexDirection: "row",
    // Same right inset as the notes list (styles.list) so the pencil lines up
    // with the bell/trash column.
    paddingRight: 4,
    alignItems: "center",
    gap: 10,
    minHeight: 44,
    marginTop: 6,
  },
  input: {
    flex: 1,
    fontSize: 15,
    fontFamily: "DMSans-Regular",
    maxHeight: 88,
    paddingTop: 0,
    paddingBottom: 0,
  },
  // The inline editor sits where the note's text was, same size as the title.
  editInput: {
    fontSize: 15,
    marginTop: 1,
  },
  // Row holding the inline editor + its send ring while editing a note.
  editRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  // Thin ring around the arrow — same stroke weight as the arrow/× icons.
  sendBtn: {
    width: 30,
    height: 30,
    borderRadius: 15,
    borderWidth: 1.5,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 14,
  },
  // Larger white ring for the keyboard accessory — visible on the coloured home.
  sendBtnBig: {
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 2,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 14,
  },
  // Sits above the keyboard (iOS). Transparent + slim so it reads as just the
  // send ring floating over the keyboard, not a thick white bar.
  accessoryBar: {
    flexDirection: "row",
    justifyContent: "flex-end",
    alignItems: "center",
    paddingHorizontal: 12,
    paddingVertical: 6,
    backgroundColor: "transparent",
  },
  listBelow: {
    marginTop: 12,
    maxHeight: 132,
  },
  // Editing container: no maxHeight so the multiline editor can grow, and no
  // ScrollView so the Home keyboard-inset lifts it above the keyboard.
  editList: {
    marginTop: 12,
  },
  // Note (date + text) on the left, bell/trash column on the right.
  itemRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  item: {
    flex: 1,
    gap: 4,
  },
  actionsColumn: {
    alignItems: "center",
  },
  actionBtn: {
    width: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
  },
});

export default NotesPreview;
