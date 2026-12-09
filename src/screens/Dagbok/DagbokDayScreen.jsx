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
import { dagbokService, projectService } from "../../services";
import { Screen } from "../../components/common/Screen/Screen";
import { BottomBar } from "../../components/common/BottomBar/BottomBar";
import { FieldCard, FieldRow } from "../../components/common/FieldRow/FieldRow";
import { DateField } from "../../components/common/DateField/DateField";
import { ProjectPicker } from "../../components/common/ProjectPicker/ProjectPicker";
import { ImagePreviewModal } from "../../components/common/ImagePreviewModal/ImagePreviewModal";
import { Badge, Button, FormFooter } from "../../components/common/ui";
import { layout, space } from "../../theme/spacing";
import { radius } from "../../theme/tokens";
import { getEntityId } from "../../utils/entityId";
import { isoDate } from "../../utils/dateLocale";
import { resolveUploadUrl } from "../../utils/shifts";
import { canSignDagbok } from "../../utils/userRoles";
import { projectDisplayName } from "../../utils/internalProject";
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

const NEW_ORDER = "__new__";

// One Dagbok day — only what a byggdagbok is for (AB 04/ABT 06: the record
// of what matters for the contract): date, what was done, ÄTA and delays,
// photos; the foreman signs it; the day's PDF from the round button. The
// crew comes from that day's shifts without a field (owner 08.12: «не надо
// столько шагов», no weather). Old days keep what they had on the server.
export default function DagbokDayScreen() {
  const navigation = useNavigation();
  const { params = {} } = useRoute();
  const { t } = useTranslation();
  const { theme } = useTheme();
  const c = theme.content;
  const accent = theme.colors.primary;
  const styles = useMemo(() => createStyles(c), [c]);
  const { user } = useContext(AuthContext);

  // The order: the one it was opened on, or picked / created right here with
  // the shared ProjectPicker (owner 08.12: «либо выбрать ордер, либо создать
  // новый прям на странице» — as in Egenkontroll, no detour to Projects).
  const [projectId, setProjectId] = useState(params.projectId || NEW_ORDER);
  const [projects, setProjects] = useState([]);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [address, setAddress] = useState("");
  const isNewOrder = projectId === NEW_ORDER;
  const pickedProject = projects.find((p) => getEntityId(p) === projectId);
  const projectName = isNewOrder
    ? ""
    : pickedProject
      ? projectDisplayName(pickedProject, t)
      : params.projectName || "";
  const [entry, setEntry] = useState(params.entry || null);
  const [form, setForm] = useState(() =>
    params.entry
      ? entryToForm(params.entry)
      : emptyDagbokForm(params.date || undefined),
  );
  // Which action is running: "save" | "sign" | "photo" | "pdf".
  const [pending, setPending] = useState(null);
  const [preview, setPreview] = useState(null);

  useEffect(() => {
    if (params.entry) return;
    projectService
      .getMyProjects({ sort: "newest" })
      .then((list) => setProjects(Array.isArray(list) ? list : []))
      .catch(() => {});
  }, [params.entry]);

  const set = (key) => (value) =>
    setForm((prev) => ({ ...prev, [key]: value }));
  const dirty = isFormDirty(form, entry);
  const signed = !!entry?.signedAt;

  // Prefill for a new, unsaved day — again when its date changes. Values the
  // last prefill put in (and nobody edited) make way for the new date's.
  const prefilledRef = useRef({});
  useEffect(() => {
    if (entry || !projectId || isNewOrder) return undefined;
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
    let pid = projectId;
    if (!entry && pid === NEW_ORDER) {
      // A new order from the address typed here (name = the address).
      const site = address.replace(/\s+/g, " ").trim();
      const project = await projectService.create({
        name: site || `${t("dagbok.title")} ${form.date}`,
        location: site || undefined,
      });
      pid = getEntityId(project);
      setProjects((prev) => [project, ...prev]);
      setProjectId(pid);
    }
    const payload = formToPayload(form, entry ? undefined : pid);
    const saved = entry
      ? await dagbokService.update(getEntityId(entry), payload)
      : await dagbokService.create(payload);
    setEntry(saved);
    setForm(entryToForm(saved));
    return saved;
  }, [entry, form, projectId, address, t]);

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

        {!entry ? (
          <FieldCard>
            <FieldRow
              variant="select"
              icon="briefcase"
              label={t("createTask.projectLabel")}
              value={isNewOrder ? t("egenkontroll.newProject") : projectName}
              onPress={() => setPickerOpen(true)}
              isLast={!isNewOrder}
            />
            {isNewOrder ? (
              <FieldRow
                variant="input"
                floating
                label={t("egenkontroll.address")}
                value={address}
                onChangeText={setAddress}
                autoCapitalize="words"
                isLast
              />
            ) : null}
          </FieldCard>
        ) : null}

        <FieldCard>
          <DateField
            label={t("dagbok.date")}
            value={ymdToDate(form.date)}
            onChange={(date) => set("date")(isoDate(date))}
          />
          {input("personnel", { multiline: true })}
          {input("workPerformed", { multiline: true })}
          {input("deviations", { multiline: true })}
          {input("hinder", { multiline: true, isLast: true })}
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
              icon="edit-3"
              title={t("dagbok.sign")}
              loading={pending === "sign"}
              onPress={sign}
            />
          </FormFooter>
        ) : null}
      </ScrollView>

      {/* The day's PDF from the round bar button, as on Egenkontroll. Not
          signed yet → «Signera dagen» is the blue step and this one is quiet;
          signed → it is the blue one (owner 09.12). */}
      <BottomBar
        onLeftPress={() => navigation.navigate("Main")}
        onRightPress={() => navigation.navigate("Menu")}
        showAddButton={!!entry}
        actionIcon="share"
        actionMuted={canSign}
        actionLoading={pending === "pdf"}
        onAddPress={sharePdf}
        addAccessibilityLabel={t("common.shareDocument")}
      />

      <ProjectPicker
        visible={pickerOpen}
        onClose={() => setPickerOpen(false)}
        projects={projects}
        selectedId={isNewOrder ? null : projectId}
        noneLabel={t("egenkontroll.newProject")}
        onSelect={(project) => {
          setPickerOpen(false);
          setProjectId(project ? getEntityId(project) : NEW_ORDER);
        }}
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
