import React, {
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  ActivityIndicator,
  Alert,
  Image,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import Icon from "react-native-vector-icons/Feather";
import { useNavigation, useRoute } from "@react-navigation/native";
import { useTranslation } from "react-i18next";

import AuthContext from "../../contexts/AuthContext";
import { useTheme } from "../../theme/ThemeContext";
import { dagbokService } from "../../services";
import { Screen } from "../../components/common/Screen/Screen";
import { BottomBar } from "../../components/common/BottomBar/BottomBar";
import { FieldCard, FieldRow } from "../../components/common/FieldRow/FieldRow";
import { DateField } from "../../components/common/DateField/DateField";
import { ImagePreviewModal } from "../../components/common/ImagePreviewModal/ImagePreviewModal";
import { Badge, Button, FormFooter } from "../../components/common/ui";
import { layout, space } from "../../theme/spacing";
import { radius } from "../../theme/tokens";
import { getEntityId } from "../../utils/entityId";
import { isoDate } from "../../utils/dateLocale";
import { resolveUploadUrl } from "../../utils/shifts";
import { canSignDagbok } from "../../utils/userRoles";
import { pickFromCamera, pickFromPhotoLibrary } from "../../utils/uploadPicker";
import {
  clearPrefilled,
  emptyDagbokForm,
  entryToForm,
  formToPayload,
  isFormDirty,
  mergePrefill,
  signedLine,
  ymdToDate,
} from "../../utils/dagbok";

// One Dagbok day: date, weather, crew, what was done, deviations, deliveries,
// notes and photos; the foreman signs it; the day's PDF from the round button.
// A new day is prefilled (weather from the order's address, crew from that
// day's shifts) — only into empty fields, never over what was typed.
export default function DagbokDayScreen() {
  const navigation = useNavigation();
  const { params = {} } = useRoute();
  const { t } = useTranslation();
  const { theme } = useTheme();
  const c = theme.content;
  const accent = theme.colors.primary;
  const styles = useMemo(() => createStyles(c), [c]);
  const { user } = useContext(AuthContext);

  const projectId = params.projectId;
  const projectName = params.projectName || "";
  const [entry, setEntry] = useState(params.entry || null);
  const [form, setForm] = useState(() =>
    params.entry ? entryToForm(params.entry) : emptyDagbokForm(),
  );
  // Which action is running: "save" | "sign" | "photo" | "pdf".
  const [pending, setPending] = useState(null);
  const [preview, setPreview] = useState(null);

  const set = (key) => (value) =>
    setForm((prev) => ({ ...prev, [key]: value }));
  const dirty = isFormDirty(form, entry);
  const signed = !!entry?.signedAt;

  // Prefill for a new, unsaved day — again when its date changes. Values the
  // last prefill put in (and nobody edited) make way for the new date's.
  const prefilledRef = useRef({});
  useEffect(() => {
    if (entry || !projectId) return undefined;
    let active = true;
    const date = form.date;
    dagbokService
      .prefill(projectId, date)
      .then((data) => {
        if (!active) return;
        setForm((prev) => {
          if (prev.date !== date) return prev;
          const base = clearPrefilled(prev, prefilledRef.current);
          const next = mergePrefill(base, data);
          prefilledRef.current = Object.fromEntries(
            Object.keys(next)
              .filter((k) => next[k] !== base[k])
              .map((k) => [k, next[k]]),
          );
          return next;
        });
      })
      .catch(() => {});
    return () => {
      active = false;
    };
    // Only the date (and the day being new) decide a prefill.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [form.date, !!entry, projectId]);

  // Save the form (create or update). Returns the saved entry or null.
  const persist = useCallback(async () => {
    const payload = formToPayload(form, entry ? undefined : projectId);
    const saved = entry
      ? await dagbokService.update(getEntityId(entry), payload)
      : await dagbokService.create(payload);
    setEntry(saved);
    setForm(entryToForm(saved));
    return saved;
  }, [entry, form, projectId]);

  // Runs one action; the matching button spins, the rest ignore taps.
  const run = async (what, fn, errorKey = "dagbok.saveFailed") => {
    if (pending) return null;
    setPending(what);
    try {
      return await fn();
    } catch (error) {
      console.error(`Dagbok ${what} failed:`, error);
      Alert.alert(t("common.error"), t(errorKey));
      return null;
    } finally {
      setPending(null);
    }
  };

  // ✓ — save and back to the list.
  const save = async () => {
    const saved = await run("save", persist);
    if (saved) navigation.goBack();
  };

  // Unsaved changes go first, so what is signed / printed is what is shown.
  const savedEntry = async () => (entry && !dirty ? entry : persist());

  const sign = () =>
    pending ||
    Alert.alert(t("dagbok.signTitle"), t("dagbok.signMessage"), [
      { text: t("common.cancel"), style: "cancel" },
      {
        text: t("dagbok.sign"),
        onPress: () =>
          run("sign", async () => {
            const current = await savedEntry();
            const next = await dagbokService.sign(getEntityId(current));
            setEntry(next);
            setForm(entryToForm(next));
            return next;
          }),
      },
    ]);

  const sharePdf = () =>
    run(
      "pdf",
      async () => {
        const current = await savedEntry();
        await dagbokService.downloadPdf({
          projectId: current.projectId || projectId,
          projectName,
          from: current.date,
          to: current.date,
        });
        return current;
      },
      "dagbok.pdfFailed",
    );

  const addPhotos = (fromCamera) =>
    run(
      "photo",
      async () => {
        const assets = fromCamera
          ? await pickFromCamera({ fileNamePrefix: "dagbok" })
          : await pickFromPhotoLibrary({
              allowsMultipleSelection: true,
              fileNamePrefix: "dagbok",
            });
        if (!assets.length) return null;
        // A new day is saved first — a photo needs the day to hang on.
        let current = await savedEntry();
        for (const asset of assets) {
          current = await dagbokService.uploadPhoto(
            getEntityId(current),
            asset,
          );
        }
        setEntry(current);
        setForm((prev) => ({ ...prev, date: current.date || prev.date }));
        return current;
      },
      "dagbok.photoFailed",
    );

  // One photo action: the native source chooser (as in Egenkontroll).
  const choosePhotoSource = () =>
    pending ||
    Alert.alert(t("dayReport.addPhoto"), undefined, [
      { text: t("egenkontroll.takePhoto"), onPress: () => addPhotos(true) },
      { text: t("egenkontroll.fromLibrary"), onPress: () => addPhotos(false) },
      { text: t("common.cancel"), style: "cancel" },
    ]);

  const input = (key, extra = {}) => (
    <FieldRow
      variant="input"
      floating
      label={t(`dagbok.${key}`)}
      value={form[key]}
      onChangeText={set(key)}
      {...extra}
    />
  );

  const photos = entry?.photoUrls || [];
  const canSign = canSignDagbok(user?.role) && !signed;

  return (
    <Screen
      title={entry ? entry.date : t("dagbok.newDay")}
      onBack={() => navigation.goBack()}
      onSave={dirty ? save : undefined}
      saving={pending === "save"}
      saveLabel={t("common.save")}
    >
      <ScrollView
        style={styles.flex}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {signed ? (
          <Badge
            tone="success"
            label={t("dagbok.signedBy", { who: signedLine(entry) })}
            style={styles.signedBadge}
          />
        ) : null}

        <FieldCard>
          <DateField
            label={t("dagbok.date")}
            value={ymdToDate(form.date)}
            onChange={(date) => set("date")(isoDate(date))}
          />
          {input("weather", { autoCapitalize: "sentences" })}
          {input("temperature")}
          {input("crewCount", {
            keyboardType: "number-pad",
            inputProps: { selectTextOnFocus: true },
          })}
          {input("personnel", { autoCapitalize: "words", isLast: true })}
        </FieldCard>

        <FieldCard>
          {input("workPerformed", { multiline: true })}
          {input("deviations", { multiline: true })}
          {input("materials", { multiline: true })}
          {input("notes", { multiline: true, isLast: true })}
        </FieldCard>

        <FieldCard>
          {photos.length ? (
            <View style={styles.tiles}>
              {photos.map((url) => (
                <TouchableOpacity
                  key={url}
                  activeOpacity={0.7}
                  onPress={() => setPreview(resolveUploadUrl(url))}
                  accessibilityRole="imagebutton"
                >
                  <Image
                    source={{ uri: resolveUploadUrl(url) }}
                    style={styles.tile}
                  />
                </TouchableOpacity>
              ))}
            </View>
          ) : null}
          <TouchableOpacity
            style={styles.actionRow}
            onPress={choosePhotoSource}
            activeOpacity={0.7}
            accessibilityRole="button"
          >
            {pending === "photo" ? (
              <ActivityIndicator size="small" color={accent} />
            ) : (
              <Icon name="camera" size={20} color={accent} />
            )}
            <Text style={[styles.actionText, { color: accent }]}>
              {t("dayReport.addPhoto")}
            </Text>
          </TouchableOpacity>
        </FieldCard>

        {canSign ? (
          <FormFooter inline>
            <Button
              variant="outline"
              icon="edit-3"
              title={t("dagbok.sign")}
              loading={pending === "sign"}
              onPress={sign}
            />
          </FormFooter>
        ) : null}
      </ScrollView>

      {/* The day's PDF from the round bar button, as on Egenkontroll. */}
      <BottomBar
        onLeftPress={() => navigation.navigate("Main")}
        onRightPress={() => navigation.navigate("Menu")}
        showAddButton={!!entry}
        actionIcon="share"
        actionLoading={pending === "pdf"}
        onAddPress={sharePdf}
        addAccessibilityLabel={t("common.shareDocument")}
      />

      <ImagePreviewModal uri={preview} onClose={() => setPreview(null)} />
    </Screen>
  );
}

const createStyles = (c) =>
  StyleSheet.create({
    flex: { flex: 1 },
    content: { gap: space.xxl, paddingBottom: layout.listBottom },
    signedBadge: { alignSelf: "flex-start" },
    tiles: {
      flexDirection: "row",
      flexWrap: "wrap",
      gap: space.sm,
      paddingHorizontal: space.lg,
      paddingTop: space.md,
    },
    tile: {
      width: 72,
      height: 72,
      borderRadius: radius.sm,
      backgroundColor: c.inputSurface,
    },
    actionRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: space.md,
      minHeight: 56,
      paddingHorizontal: space.lg,
    },
    actionText: { fontSize: 16 },
  });
