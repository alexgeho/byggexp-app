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
  InteractionManager,
  Linking,
  ScrollView,
  Text,
  View,
} from "react-native";
import Icon from "react-native-vector-icons/Feather";
import * as ImagePicker from "expo-image-picker";
import {
  useFocusEffect,
  useNavigation,
  useRoute,
} from "@react-navigation/native";
import { useTranslation } from "react-i18next";
import { BackButton } from "../../../components/common/BackButton/BackButton";
import { ScreenHeader } from "../../../components/common/ScreenHeader/ScreenHeader";
import { BottomBar } from "../../../components/common/BottomBar/BottomBar";
import { ImagePreviewModal } from "../../../components/common/ImagePreviewModal/ImagePreviewModal";
import { PhotoDateGrid } from "../../../components/common/PhotoDateGrid/PhotoDateGrid";
import AuthContext from "../../../contexts/AuthContext";
import { useFeedback } from "../../../contexts/FeedbackContext";
import { expenseService, shiftService } from "../../../services";
import ExpenseReviewSheet from "./ExpenseReviewSheet";
import {
  Button,
  EmptyState,
  Loader,
  SearchField,
} from "../../../components/common/ui";
import { PeriodTabs } from "../../../components/common/PeriodTabs/PeriodTabs";
import { useTheme } from "../../../theme/ThemeContext";
import { formatShiftDayLabel, resolveUploadUrl } from "../../../utils/shifts";
import { formatYmd } from "../../../utils/dateLocale";
import PhotoCommentSheet from "./PhotoCommentSheet";
import { formatHoursMs, formatMoney } from "../../../utils/format";
import { PickerSheet } from "../../../components/common/PickerSheet/PickerSheet";
import { ListCard } from "../../../components/common/ListCard/ListCard";
import {
  IMAGE_DOCUMENT_TYPES,
  RECEIPT_DOCUMENT_TYPES,
  isPdfName,
  pickUploadAssets,
} from "../../../utils/uploadPicker";
import {
  getDocumentNameFromUrl,
  openDocument,
} from "../../../utils/documentPreview";
import { createStyles } from "./CameraScreen.styles";

const CAMERA_TABS = [
  { key: "shift", labelKey: "camera.modeShift" },
  { key: "expense", labelKey: "camera.modeExpense" },
];

// Build date-grouped photo sections (newest first) from shift history days
// and the photos taken without a shift (`loose`, owner 15.12 — they carry the
// «!» on the tile). A photo sits under the day it was taken.
const buildPhotoSections = (days, loosePhotos = []) => {
  const groups = new Map();
  const add = (date, photo) => {
    if (!date) return;
    if (!groups.has(date)) groups.set(date, []);
    groups.get(date).push(photo);
  };
  (days || []).forEach((day) => {
    (day.shifts || []).forEach((shift) => {
      (shift.photos || []).forEach((photo) => {
        add(formatYmd(photo.uploadedAt) || day.date, { ...photo });
      });
    });
  });
  (loosePhotos || []).forEach((photo) => {
    add(formatYmd(photo.uploadedAt), { ...photo, loose: true });
  });
  groups.forEach((photos) =>
    photos.sort((a, b) =>
      String(a.uploadedAt || "") < String(b.uploadedAt || "") ? -1 : 1,
    ),
  );
  return Array.from(groups.entries())
    .map(([date, photos]) => ({
      date,
      label: formatShiftDayLabel(date),
      count: photos.length,
      photos,
    }))
    .sort((a, b) => (a.date < b.date ? 1 : -1));
};

// Group saved receipts (utlägg) into date sections, newest first — mirrors
// buildPhotoSections so the "Receipts" tab reads like the shift-photo gallery.
const buildReceiptSections = (expenses) => {
  const groups = new Map();
  (expenses || []).forEach((expense) => {
    const stamp = expense?.createdAt || expense?.date || "";
    const dayKey = String(stamp).slice(0, 10);
    if (!groups.has(dayKey)) {
      groups.set(dayKey, []);
    }
    groups.get(dayKey).push(expense);
  });
  return Array.from(groups.entries())
    .map(([date, receipts]) => ({
      date,
      label: date ? formatShiftDayLabel(date) : "",
      count: receipts.length,
      receipts,
    }))
    .sort((a, b) => (a.date < b.date ? 1 : -1));
};

export default function CameraScreen() {
  const navigation = useNavigation();
  const route = useRoute();
  const { t } = useTranslation();
  const { theme } = useTheme();
  const styles = useMemo(() => createStyles(theme.content), [theme.content]);
  const { showSuccess } = useFeedback();
  const { user } = useContext(AuthContext);
  const currentUserId = user?.id || user?._id || null;
  const [shift, setShift] = useState(null);
  // The worker's shifts (history) — the choice when a loose photo is moved
  // into a shift.
  const [historyDays, setHistoryDays] = useState([]);
  const [assignPhoto, setAssignPhoto] = useState(null);
  const [photoSections, setPhotoSections] = useState([]);
  const [receiptSections, setReceiptSections] = useState([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [mode, setMode] = useState("shift"); // 'shift' | 'expense'
  const [scanning, setScanning] = useState(false);
  const [reviewData, setReviewData] = useState(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [previewPhoto, setPreviewPhoto] = useState(null);
  // Photos taken / picked and waiting for their comment (or «Hoppa över»).
  const [pendingPhotos, setPendingPhotos] = useState(null);
  const [previewReceipt, setPreviewReceipt] = useState(null);
  const autoLaunchTriggeredRef = useRef(false);
  const cameraLaunchInFlightRef = useRef(false);

  const getPhotoFileName = useCallback(
    (photo) => {
      if (photo?.name) {
        return photo.name;
      }

      const urlSegment = photo?.url?.split("/").pop();
      return urlSegment || t("camera.photoFallback");
    },
    [t],
  );

  const refreshSections = useCallback(async () => {
    try {
      // The camera gallery shows only the current user's own shift photos,
      // never the whole project/company (admins would otherwise see everyone).
      const [history, loose] = await Promise.all([
        shiftService.getHistory(
          currentUserId ? { workerId: currentUserId } : {},
        ),
        shiftService.listLoosePhotos().catch(() => []),
      ]);
      setHistoryDays(history?.days || []);
      setPhotoSections(
        buildPhotoSections(
          history?.days || [],
          Array.isArray(loose) ? loose : [],
        ),
      );
    } catch (error) {
      console.error("Failed to load shift photos history:", error);
    }
  }, [currentUserId]);

  const refreshReceipts = useCallback(async () => {
    try {
      // Same scope as the photo gallery: only the current user's own receipts.
      // (Admins get the whole company from the API, so we filter client-side.)
      const list = await expenseService.list();
      const own = (Array.isArray(list) ? list : []).filter(
        (expense) =>
          !currentUserId || String(expense?.userId) === String(currentUserId),
      );
      setReceiptSections(buildReceiptSections(own));
    } catch (error) {
      console.error("Failed to load receipts:", error);
    }
  }, [currentUserId]);

  const confirmDeleteReceipt = useCallback(
    (receipt) => {
      const id = receipt?._id || receipt?.id;
      if (!id) return;
      Alert.alert(t("camera.deleteReceiptTitle"), undefined, [
        { text: t("common.cancel"), style: "cancel" },
        {
          text: t("common.delete"),
          style: "destructive",
          onPress: async () => {
            try {
              await expenseService.remove(id);
              setPreviewReceipt(null);
              await refreshReceipts();
            } catch (error) {
              Alert.alert(
                t("common.error"),
                error?.response?.status === 403
                  ? t("camera.deleteReceiptLocked")
                  : t("common.tryAgain"),
              );
            }
          },
        },
      ]);
    },
    [refreshReceipts, t],
  );

  const loadData = useCallback(
    async ({ silent = false } = {}) => {
      try {
        if (!silent) setLoading(true);
        const [currentShift] = await Promise.all([
          shiftService.getCurrent().catch(() => null),
          refreshSections(),
          refreshReceipts(),
        ]);

        if (
          route.params?.shiftId &&
          currentShift?.id !== route.params.shiftId
        ) {
          setShift(null);
        } else {
          setShift(currentShift);
        }
      } catch (error) {
        console.error("Failed to load camera data:", error);
        setShift(null);
      } finally {
        setLoading(false);
      }
    },
    [refreshSections, refreshReceipts, route.params?.shiftId],
  );

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Kamera stays in the stack: coming back to it (a shift started meanwhile)
  // re-reads the running shift and the photos quietly (owner 15.12).
  const focusedOnceRef = useRef(false);
  useFocusEffect(
    useCallback(() => {
      if (!focusedOnceRef.current) {
        focusedOnceRef.current = true;
        return;
      }
      loadData({ silent: true });
    }, [loadData]),
  );

  const uploadAssets = useCallback(
    async (assets, comment = "") => {
      if (!assets?.length) {
        return;
      }
      // A running shift always gets the photo — asked right before saving
      // (owner 15.12). Without one the photo stays on its own (no shift) and
      // can be moved into a shift later; never into some older shift.
      const running = await shiftService.getCurrent().catch(() => null);
      const files = assets.map((asset, index) => ({
        uri: asset.uri,
        name:
          asset.fileName ||
          asset.name ||
          `shift-photo-${Date.now()}-${index + 1}.jpg`,
        mimeType: asset.mimeType || asset.type || "image/jpeg",
        type: asset.mimeType || asset.type || "image/jpeg",
      }));
      if (!running?.id) {
        await shiftService.uploadLoosePhotos(files, comment);
        await refreshSections();
        return;
      }

      const updatedShift = await shiftService.uploadPhotos(
        running.id,
        files,
        comment,
      );
      setShift(updatedShift);
      await refreshSections();
    },
    [refreshSections],
  );

  // Kvitto mode: scan the captured photo (or attached PDF/image), then open
  // the review sheet.
  const handleExpensePhoto = useCallback(async (rawAsset) => {
    if (!rawAsset?.uri) {
      return;
    }
    const name =
      rawAsset.fileName || rawAsset.name || `kvitto-${Date.now()}.jpg`;
    const asset = {
      uri: rawAsset.uri,
      name,
      mimeType:
        rawAsset.mimeType ||
        rawAsset.type ||
        (isPdfName(name) ? "application/pdf" : "image/jpeg"),
    };
    setScanning(true);
    let scanned = {};
    try {
      scanned = await expenseService.scan(asset);
    } catch {
      scanned = {}; // fall back to manual entry
    } finally {
      setScanning(false);
    }
    setReviewData({ asset, scanned });
  }, []);

  const handleAttachFile = useCallback(async () => {
    try {
      setUploading(true);
      const pickedAssets = await pickUploadAssets({
        allowsMultipleSelection: mode !== "expense",
        documentTypes:
          mode === "expense" ? RECEIPT_DOCUMENT_TYPES : IMAGE_DOCUMENT_TYPES,
        fileNamePrefix: mode === "expense" ? "kvitto" : "shift-photo",
      });

      if (!pickedAssets.length) {
        return;
      }

      if (mode === "expense") {
        await handleExpensePhoto(pickedAssets[0]);
        return;
      }

      setPendingPhotos(pickedAssets);
    } catch (error) {
      console.error("Failed to attach shift file:", error);
      Alert.alert(
        t("camera.attachErrorTitle"),
        error?.response?.data?.message ||
          error?.message ||
          t("camera.attachFileError"),
      );
    } finally {
      setUploading(false);
    }
  }, [mode, handleExpensePhoto, t]);

  const promptOpenSettings = useCallback(() => {
    Alert.alert(
      t("camera.cameraAccessTitle"),
      t("camera.cameraAccessSettings"),
      [
        { text: t("common.cancel"), style: "cancel" },
        {
          text: t("camera.openSettings"),
          onPress: () => Linking.openSettings(),
        },
      ],
    );
  }, [t]);

  const handleTakePhoto = useCallback(async () => {
    if (cameraLaunchInFlightRef.current || uploading) {
      return;
    }

    try {
      cameraLaunchInFlightRef.current = true;
      setUploading(true);
      let permission = await ImagePicker.getCameraPermissionsAsync();

      if (!permission.granted) {
        permission = await ImagePicker.requestCameraPermissionsAsync();
      }

      if (!permission.granted) {
        if (permission.canAskAgain === false) {
          promptOpenSettings();
          return;
        }

        Alert.alert(
          t("camera.cameraAccessTitle"),
          t("camera.cameraAccessAllow"),
          [
            { text: t("common.cancel"), style: "cancel" },
            { text: t("camera.attachFile"), onPress: () => handleAttachFile() },
          ],
        );
        return;
      }

      let result;

      try {
        result = await ImagePicker.launchCameraAsync({
          quality: 0.7,
          allowsEditing: false,
          mediaTypes: ImagePicker.MediaTypeOptions.Images,
        });
      } catch (cameraError) {
        console.warn(
          "Camera unavailable, falling back to file picker:",
          cameraError,
        );
        Alert.alert(
          t("camera.cameraUnavailableTitle"),
          t("camera.cameraUnavailableMessage"),
          [
            { text: t("common.cancel"), style: "cancel" },
            { text: t("camera.attachFile"), onPress: () => handleAttachFile() },
          ],
        );
        return;
      }

      if (result.canceled || !result.assets?.length) {
        return;
      }

      if (mode === "expense") {
        await handleExpensePhoto(result.assets[0]);
        return;
      }

      setPendingPhotos(result.assets);
    } catch (error) {
      console.error("Failed to capture shift photo:", error);
      Alert.alert(
        t("camera.cameraErrorTitle"),
        error?.response?.data?.message ||
          error?.message ||
          t("camera.attachPhotoError"),
      );
    } finally {
      cameraLaunchInFlightRef.current = false;
      setUploading(false);
    }
  }, [
    mode,
    handleAttachFile,
    handleExpensePhoto,
    promptOpenSettings,
    t,
    uploading,
  ]);

  useEffect(() => {
    if (!route.params?.autoOpen || loading || autoLaunchTriggeredRef.current) {
      return;
    }

    autoLaunchTriggeredRef.current = true;

    let timeoutId;
    const interactionTask = InteractionManager.runAfterInteractions(() => {
      timeoutId = setTimeout(() => {
        handleTakePhoto();
      }, 350);
    });

    return () => {
      if (timeoutId) {
        clearTimeout(timeoutId);
      }
      interactionTask.cancel();
    };
  }, [handleTakePhoto, loading, route.params?.autoOpen]);

  // The worker's shifts, newest first — where a photo without a shift goes.
  const assignableShifts = useMemo(
    () =>
      (historyDays || [])
        .flatMap((day) =>
          (day.shifts || []).map((item) => ({
            id: String(item.id || item._id),
            projectName: item.projectName,
            durationMs: item.durationMs,
            date: item.shiftDate || day.date,
            label: formatShiftDayLabel(item.shiftDate || day.date),
          })),
        )
        .filter((item) => item.id && item.id !== "undefined")
        .sort((a, b) => (a.date < b.date ? 1 : -1)),
    [historyDays],
  );

  const assignToShift = useCallback(
    async (shiftId) => {
      const photo = assignPhoto;
      if (!photo?.id) return;
      try {
        await shiftService.assignLoosePhoto(photo.id, shiftId);
        setAssignPhoto(null);
        await refreshSections();
        showSuccess({ title: t("camera.assign.done") });
      } catch (error) {
        Alert.alert(
          t("common.error"),
          error?.response?.data?.message || t("common.tryAgain"),
        );
      }
    },
    [assignPhoto, refreshSections, showSuccess, t],
  );

  const toggleSearch = useCallback(() => {
    setSearchOpen((open) => {
      if (open) {
        setSearchQuery("");
      }
      return !open;
    });
  }, []);

  const visibleSections = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    if (!query) {
      return photoSections;
    }
    return photoSections
      .map((section) => {
        if (section.label.toLowerCase().includes(query)) {
          return section;
        }
        const photos = section.photos.filter(
          (photo) =>
            getPhotoFileName(photo).toLowerCase().includes(query) ||
            String(photo.comment || "")
              .toLowerCase()
              .includes(query),
        );
        return photos.length
          ? { ...section, photos, count: photos.length }
          : null;
      })
      .filter(Boolean);
  }, [photoSections, searchQuery, getPhotoFileName]);

  const getReceiptTitle = useCallback(
    (receipt) =>
      receipt?.supplierName?.trim() ||
      receipt?.category?.trim() ||
      t("camera.expense.title"),
    [t],
  );

  const visibleReceiptSections = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    if (!query) {
      return receiptSections;
    }
    return receiptSections
      .map((section) => {
        if (section.label.toLowerCase().includes(query)) {
          return section;
        }
        const receipts = section.receipts.filter((receipt) =>
          getReceiptTitle(receipt).toLowerCase().includes(query),
        );
        return receipts.length
          ? { ...section, receipts, count: receipts.length }
          : null;
      })
      .filter(Boolean);
  }, [receiptSections, searchQuery, getReceiptTitle]);

  const renderHeader = () => (
    <ScreenHeader
      title={t("home.buttons.camera")}
      onBack={() => navigation.goBack()}
      right={
        // A round header button looks like the back button.
        <BackButton
          icon={searchOpen ? "x" : "search"}
          onPress={toggleSearch}
          accessibilityLabel={t("a11y.search")}
        />
      }
    />
  );

  // THE segmented switch of the app (PeriodTabs), not a hand-made one.
  const renderTabs = () => (
    <View style={styles.tabs}>
      <PeriodTabs
        value={mode}
        onChange={setMode}
        testIDPrefix="camera-mode"
        onPage
        scroll
        options={CAMERA_TABS.map((tab) => ({
          value: tab.key,
          label: t(tab.labelKey),
        }))}
      />
    </View>
  );

  const renderEmpty = (title, hint) => (
    <EmptyState title={title} subtitle={hint} style={styles.emptyBlock} />
  );

  return (
    <View style={styles.container}>
      {renderHeader()}

      {searchOpen ? (
        <SearchField
          style={styles.searchBar}
          value={searchQuery}
          onChangeText={setSearchQuery}
          placeholder={t("camera.searchPlaceholder")}
          autoFocus
        />
      ) : null}

      {renderTabs()}

      {mode === "expense" ? (
        <Button
          variant="outline"
          icon="paperclip"
          title={t("camera.attachFile")}
          onPress={handleAttachFile}
          disabled={uploading || scanning}
          style={styles.attachButton}
        />
      ) : null}

      {loading ? (
        <Loader />
      ) : (
        <ScrollView
          style={styles.contentScroll}
          contentContainerStyle={styles.contentScrollContent}
          showsVerticalScrollIndicator={false}
        >
          {mode === "shift" ? (
            visibleSections.length ? (
              <PhotoDateGrid
                sections={visibleSections.map((section) => ({
                  date: section.date,
                  label: section.label,
                  count: section.count,
                  items: section.photos,
                }))}
                onPressItem={(photo, uri) => setPreviewPhoto({ uri, photo })}
              />
            ) : (
              renderEmpty(
                searchQuery ? t("camera.noResults") : t("camera.noPhotosYet"),
                searchQuery
                  ? t("camera.noResultsHint")
                  : t("camera.noPhotosHint"),
              )
            )
          ) : visibleReceiptSections.length ? (
            <PhotoDateGrid
              sections={visibleReceiptSections.map((section) => ({
                date: section.date,
                label: section.label,
                count: section.count,
                items: section.receipts,
              }))}
              keyExtractor={(receipt, index) =>
                `${receipt._id || receipt.id || index}`
              }
              onPressItem={(receipt) => {
                const receiptUri = receipt.receiptUrl
                  ? resolveUploadUrl(receipt.receiptUrl)
                  : null;
                if (isPdfName(receipt.receiptUrl)) {
                  openDocument({
                    navigation,
                    document: {
                      url: receiptUri,
                      name: getDocumentNameFromUrl(receiptUri),
                      mimeType: "application/pdf",
                    },
                    t,
                  });
                } else if (receiptUri) {
                  setPreviewReceipt(receipt);
                } else {
                  confirmDeleteReceipt(receipt);
                }
              }}
              onLongPressItem={confirmDeleteReceipt}
              renderTile={(receipt) => {
                const receiptUri = receipt.receiptUrl
                  ? resolveUploadUrl(receipt.receiptUrl)
                  : null;
                const receiptIsPdf = isPdfName(receipt.receiptUrl);
                return (
                  <>
                    {receiptIsPdf ? (
                      <Icon
                        name="file-text"
                        size={32}
                        color={theme.content.textMuted}
                      />
                    ) : receiptUri ? (
                      <Image
                        source={{ uri: receiptUri }}
                        style={styles.thumbImage}
                      />
                    ) : (
                      <Image
                        source={require("../../../assets/Camera-gray.png")}
                        style={styles.receiptPlaceholderIcon}
                      />
                    )}
                    {receipt.amount ? (
                      <View style={styles.receiptAmount}>
                        <Text
                          style={styles.receiptAmountText}
                          numberOfLines={1}
                        >
                          {formatMoney(receipt.amount, {
                            currency: receipt.currency,
                          })}
                        </Text>
                      </View>
                    ) : null}
                  </>
                );
              }}
            />
          ) : (
            renderEmpty(
              searchQuery
                ? t("camera.noResults")
                : t("camera.receiptsEmptyTitle"),
              searchQuery
                ? t("camera.noResultsHint")
                : t("camera.receiptsEmptyHint"),
            )
          )}
        </ScrollView>
      )}

      <BottomBar
        onLeftPress={() => navigation.navigate("Main")}
        onRightPress={() => navigation.navigate("Menu")}
        showAddButton
        onAddPress={handleTakePhoto}
        addDisabled={uploading}
        addAccessibilityLabel={t("a11y.camera")}
        actionIcon="camera"
        actionLoading={uploading}
      />

      {scanning ? (
        <View style={styles.scanOverlay}>
          <ActivityIndicator size="large" color="#ffffff" />
          <Text style={styles.scanOverlayText}>
            {t("camera.scanningReceipt")}
          </Text>
        </View>
      ) : null}

      <ExpenseReviewSheet
        visible={!!reviewData}
        asset={reviewData?.asset}
        scanned={reviewData?.scanned}
        shift={shift}
        onClose={() => setReviewData(null)}
        onSaved={() => {
          setReviewData(null);
          refreshReceipts();
          showSuccess({
            title: t("camera.expenseSaved"),
            message: t("camera.expenseSavedMessage"),
          });
        }}
      />

      <ImagePreviewModal
        uri={previewPhoto?.uri}
        caption={previewPhoto?.photo?.comment}
        onClose={() => setPreviewPhoto(null)}
        action={
          previewPhoto?.photo?.loose
            ? {
                title: t("camera.assign.action"),
                icon: "plus",
                onPress: () => {
                  const photo = previewPhoto.photo;
                  setPreviewPhoto(null);
                  // One modal at a time on iOS: the list opens once the
                  // preview has faded out.
                  setTimeout(() => setAssignPhoto(photo), 350);
                },
              }
            : null
        }
      />
      <PickerSheet
        visible={!!assignPhoto}
        onClose={() => setAssignPhoto(null)}
        title={t("camera.assign.title")}
        items={assignableShifts}
        keyOf={(item) => item.id}
        searchOf={(item) => [item.projectName, item.label]}
        searchPlaceholder={t("common.search")}
        emptyText={t("camera.assign.empty")}
        renderRow={(item) => (
          <ListCard
            title={item.projectName || "—"}
            line2={item.label}
            line3={formatHoursMs(item.durationMs)}
            onPress={() => assignToShift(item.id)}
          />
        )}
        testID="assign-shift-sheet"
      />
      <PhotoCommentSheet
        assets={pendingPhotos}
        onSubmit={async (comment) => {
          try {
            await uploadAssets(pendingPhotos, comment);
            setPendingPhotos(null);
            showSuccess({
              title: t("camera.photoAttached"),
              message: t("camera.photoAttachedMessage"),
            });
          } catch (error) {
            console.error("Failed to upload shift photo:", error);
            setPendingPhotos(null);
            Alert.alert(
              t("camera.attachErrorTitle"),
              error?.response?.data?.message ||
                error?.message ||
                t("camera.attachPhotoError"),
            );
          }
        }}
      />
      <ImagePreviewModal
        uri={
          previewReceipt?.receiptUrl
            ? resolveUploadUrl(previewReceipt.receiptUrl)
            : null
        }
        onClose={() => setPreviewReceipt(null)}
        onDelete={() => confirmDeleteReceipt(previewReceipt)}
      />
    </View>
  );
}
