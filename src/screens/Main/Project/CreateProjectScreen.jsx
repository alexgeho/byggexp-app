import { formatYmd } from "../../../utils/dateLocale";
import {
  View,
  Text,
  TouchableOpacity,
  Image,
  TextInput,
  ScrollView,
  Alert,
  Animated,
  Keyboard,
} from "react-native";
import { Toggle } from "../../../components/common/ui/Toggle";
import { Loader } from "../../../components/common/ui/Loader";
import { EmptyState } from "../../../components/common/ui/EmptyState";
import { Button } from "../../../components/common/ui/Button";
import { PillRow } from "../../../components/common/ui/Pills";
import { useTheme } from "../../../theme/ThemeContext";
import { useNavigation, useRoute } from "@react-navigation/native";
import { useTranslation } from "react-i18next";
import {
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import Icon from "react-native-vector-icons/Feather";
import DateTimePicker from "@react-native-community/datetimepicker";
import AuthContext from "../../../contexts/AuthContext";
import { useFeedback } from "../../../contexts/FeedbackContext";
import {
  projectService,
  toolService,
  userService,
  companyService,
} from "../../../services";
import { ScreenHeader } from "../../../components/common/ScreenHeader/ScreenHeader";
import { BottomSheet } from "../../../components/common/BottomSheet/BottomSheet";
import { BottomBar } from "../../../components/common/BottomBar/BottomBar";
import { shiftLocationPolicy } from "../../../config/shiftLocationPolicy";
import { useAddressSearch } from "../../../hooks/useAddressSearch";
import { useReverseGeocode } from "../../../hooks/useReverseGeocode";
import { pickUploadAssets } from "../../../utils/uploadPicker";
import {
  SHIFT_GRACE_MINUTE_OPTIONS,
  SHIFT_LUNCH_MINUTE_OPTIONS,
  buildShiftSchedulePayload,
  createDefaultShiftSchedule,
  parseTimeFromDate,
  parseTimeStringToDate,
} from "../../../utils/shiftSchedule";
import { canCreateProjects } from "../../../utils/userRoles";

import { PeoplePicker } from "../../../components/common/PeoplePicker/PeoplePicker";
import { ToolPicker } from "../../../components/common/ToolPicker/ToolPicker";
import { DatePickerSheet } from "../../../components/common/DateField/DateField";
import { createStyles, floatingLabelAnim } from "./CreateProjectScreen.styles";
import {
  FieldIcon,
  LocationPickerModal,
  EconomySection,
} from "./CreateProjectScreen.parts";
import { isTripsRouteSupported } from "../../../utils/tripsGpsSupport";
import {
  getDocumentTypeMeta,
  isImageDocument,
} from "../../../utils/documentPreview";

export default function CreateProjectScreen() {
  const navigation = useNavigation();
  const route = useRoute();
  const { t } = useTranslation();
  // Körjournal button (owner 04.12): the foreman taps it and creates a trip
  // order straight away — no switch, no order-type list. The worker who picks
  // that order gets the km, the trip time and one Play on home.
  const tripOrder = route?.params?.orderType === "trip";
  const { theme } = useTheme();
  const styles = useMemo(() => createStyles(theme.content), [theme.content]);
  const { showSuccess } = useFeedback();
  const { user, hasPermission } = useContext(AuthContext);
  const allowedToCreate = canCreateProjects(user?.role);
  // Financial fields (budget, rates, materials) are only shown to users who can
  // manage finance — same capability as the admin panel's Economy section.
  const canSeeFinance = hasPermission ? hasPermission("finance.manage") : false;

  const [projectName, setProjectName] = useState("");
  // What kind of order: project / service / installation / jour / garanti.
  // Contract / economy fields (mirrors the admin project form).
  const [littera, setLittera] = useState("");
  const [budget, setBudget] = useState("");
  const [plannedHours, setPlannedHours] = useState("");
  const [plannedMaterialsCost, setPlannedMaterialsCost] = useState("");
  const [spentMaterialsCost, setSpentMaterialsCost] = useState("");
  const [costRatePerHour, setCostRatePerHour] = useState("");
  const [billRatePerHour, setBillRatePerHour] = useState("");
  const [isProjectNameFocused, setIsProjectNameFocused] = useState(false);
  const [isLitteraFocused, setIsLitteraFocused] = useState(false);
  const [useLocationAsName, setUseLocationAsName] = useState(true);
  const [note, setNote] = useState("");
  const [location, setLocation] = useState("");
  const [locationRadiusMeters, setLocationRadiusMeters] = useState(
    shiftLocationPolicy.maxDistanceMeters,
  );
  const [selectedCoordinate, setSelectedCoordinate] = useState(null);
  // Route control on Ny resa (owner 05.12, variant A): «Till» and the allowed
  // deviation; the order's location is «Från». Offered only when the server
  // checks routes. pickerTarget says which address the picker is filling.
  const [routeSupported, setRouteSupported] = useState(false);
  const [toLocation, setToLocation] = useState("");
  const [toCoordinate, setToCoordinate] = useState(null);
  const [corridorKm, setCorridorKm] = useState("2");
  const [pickerTarget, setPickerTarget] = useState("from");
  const pickerTargetRef = useRef("from");
  const routeFields = tripOrder && routeSupported;
  const [isLocationPickerVisible, setIsLocationPickerVisible] = useState(false);
  const [locationSearch, setLocationSearch] = useState("");
  const [isLocationLoading, setIsLocationLoading] = useState(false);
  const {
    suggestions: locationSuggestions,
    loading: isLocationSearchLoading,
    clearSuggestions: clearLocationSuggestions,
  } = useAddressSearch(locationSearch, isLocationPickerVisible);
  const { resolveAddress, cacheAddress } = useReverseGeocode();
  const [beginningDate, setBeginningDate] = useState(null);
  const [endDate, setEndDate] = useState(null);
  const [showEconomySheet, setShowEconomySheet] = useState(false);
  const [showShiftSheet, setShowShiftSheet] = useState(false);
  const [showStartDatePicker, setShowStartDatePicker] = useState(false);
  const [showEndDatePicker, setShowEndDatePicker] = useState(false);
  const defaultShiftSchedule = createDefaultShiftSchedule();
  // The shift schedule is always on (default 07:00–16:00); the in-sheet toggle
  // was removed — the schedule is edited inline on the sheet.
  const [workDayStartTime, setWorkDayStartTime] = useState(() =>
    parseTimeStringToDate(defaultShiftSchedule.workDayStartTime),
  );
  const [workDayEndTime, setWorkDayEndTime] = useState(() =>
    parseTimeStringToDate(defaultShiftSchedule.workDayEndTime),
  );
  const [startGraceMinutes, setStartGraceMinutes] = useState(
    defaultShiftSchedule.startGraceMinutes,
  );
  const [endGraceMinutes, setEndGraceMinutes] = useState(
    defaultShiftSchedule.endGraceMinutes,
  );
  const [lunchMinutes, setLunchMinutes] = useState(
    defaultShiftSchedule.lunchMinutes,
  );

  const [users, setUsers] = useState([]);
  const [selectedManager, setSelectedManager] = useState(null);
  const [selectedClientCompany, setSelectedClientCompany] = useState(null);
  const [selectedWorkers, setSelectedWorkers] = useState([]);
  const [tools, setTools] = useState([]);
  const [selectedTools, setSelectedTools] = useState([]);

  const [showManagersModal, setShowManagersModal] = useState(false);
  const [showWorkersModal, setShowWorkersModal] = useState(false);
  const [showToolsModal, setShowToolsModal] = useState(false);
  const [pendingWorkers, setPendingWorkers] = useState([]);
  const [pendingTools, setPendingTools] = useState([]);
  const [selectedDocuments, setSelectedDocuments] = useState([]);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const projectNameLabelAnim = useRef(new Animated.Value(0)).current;
  const litteraLabelAnim = useRef(new Animated.Value(0)).current;
  const isLocationLoadingRef = useRef(false);
  const locationSearchInputRef = useRef(null);

  useEffect(() => {
    Animated.timing(projectNameLabelAnim, {
      toValue: isProjectNameFocused || !!projectName ? 1 : 0,
      duration: 180,
      useNativeDriver: false,
    }).start();
  }, [isProjectNameFocused, projectName, projectNameLabelAnim]);

  useEffect(() => {
    Animated.timing(litteraLabelAnim, {
      toValue: isLitteraFocused || !!littera ? 1 : 0,
      duration: 180,
      useNativeDriver: false,
    }).start();
  }, [isLitteraFocused, littera, litteraLabelAnim]);

  useEffect(() => {
    if (!tripOrder) return undefined;
    let active = true;
    isTripsRouteSupported().then((value) => {
      if (active) setRouteSupported(value);
    });
    return () => {
      active = false;
    };
  }, [tripOrder]);

  // A trip with «Till» is named «Från → Till».
  useEffect(() => {
    if (useLocationAsName) {
      setProjectName(
        routeFields && location && toLocation
          ? `${location} → ${toLocation}`
          : location,
      );
    }
  }, [useLocationAsName, location, toLocation, routeFields]);

  const handleProjectNameFocus = useCallback(() => {
    setIsProjectNameFocused(true);
    setUseLocationAsName(false);
    // Clear the auto-filled address when the user taps in to type their own
    // name — but only if it's still the auto value (don't wipe a custom name
    // on a later re-focus).
    setProjectName((current) => (current === location ? "" : current));
  }, [location]);

  const fetchUsersAndCompanies = useCallback(async () => {
    try {
      if (user?.role === "superadmin") {
        const [allCompanies, allUsers, toolsData] = await Promise.all([
          companyService.getAll(),
          userService.getAll(),
          toolService.getAll(),
        ]);
        setUsers(allUsers);
        setTools(Array.isArray(toolsData) ? toolsData : []);

        const initialCompanyId = allCompanies[0]?._id || null;
        setSelectedClientCompany(initialCompanyId);
      } else {
        // For companyAdmin / projectAdmin use their own company
        const myCompany = await companyService.getMyCompany();
        setSelectedClientCompany(myCompany._id);

        const [usersData, toolsData] = await Promise.all([
          userService.getMyCompanyUsers(),
          toolService.getAll(),
        ]);
        setUsers(usersData);
        setTools(Array.isArray(toolsData) ? toolsData : []);
      }

      setLoading(false);
    } catch (error) {
      console.error("Error fetching data:", error);
      Alert.alert(
        t("common.error"),
        t("createProject.loadDataError", { message: error.message }),
      );
      setLoading(false);
    }
  }, [user?.role, t]);

  useEffect(() => {
    fetchUsersAndCompanies();
  }, [fetchUsersAndCompanies]);

  const togglePendingWorkerSelection = (workerId) => {
    setPendingWorkers((prev) => {
      if (prev.includes(workerId)) {
        return prev.filter((id) => id !== workerId);
      }

      return [...prev, workerId];
    });
  };

  const openWorkersModal = () => {
    setPendingWorkers(selectedWorkers);
    setShowWorkersModal(true);
  };

  const closeWorkersModal = () => {
    setShowWorkersModal(false);
    setPendingWorkers([]);
  };

  const saveWorkersSelection = () => {
    setSelectedWorkers(pendingWorkers);
    closeWorkersModal();
  };

  const openToolsModal = () => {
    setPendingTools(selectedTools);
    setShowToolsModal(true);
  };

  const closeToolsModal = () => {
    setShowToolsModal(false);
    setPendingTools([]);
  };

  const togglePendingToolSelection = (toolId) => {
    setPendingTools((prev) => {
      if (prev.includes(toolId)) {
        return prev.filter((id) => id !== toolId);
      }

      return [...prev, toolId];
    });
  };

  const saveToolsSelection = () => {
    setSelectedTools(pendingTools);
    closeToolsModal();
  };

  const pickDocuments = async () => {
    try {
      const pickedAssets = await pickUploadAssets({
        fileNamePrefix: "project-document",
      });

      if (!pickedAssets.length) {
        return;
      }

      setSelectedDocuments((prev) => {
        const existingUris = new Set(prev.map((item) => item.uri));
        const nextDocuments = pickedAssets.filter(
          (item) => !existingUris.has(item.uri),
        );
        return [...prev, ...nextDocuments];
      });
    } catch (error) {
      console.error("Error picking documents:", error);
      Alert.alert(
        t("createTask.documentsErrorTitle"),
        t("createTask.documentsErrorMessage"),
      );
    }
  };

  const closeLocationPicker = () => {
    setIsLocationPickerVisible(false);
    setLocationSearch(pickerTargetRef.current === "to" ? toLocation : location);
    clearLocationSuggestions();
  };

  const confirmLocationPickerSelection = () => {
    const picked =
      pickerTargetRef.current === "to" ? toCoordinate : selectedCoordinate;
    if (!picked) {
      Alert.alert(
        t("createProject.locationRequiredTitle"),
        t("createProject.locationRequiredMessage"),
      );
      return;
    }

    closeLocationPicker();
  };

  const closeDatePickers = () => {
    setShowStartDatePicker(false);
    setShowEndDatePicker(false);
  };

  const setLocationLoadingState = (value) => {
    isLocationLoadingRef.current = value;
    setIsLocationLoading(value);
  };

  const applyResolvedLocation = async (
    latitude,
    longitude,
    resolvedAddressText,
  ) => {
    const toTarget = pickerTargetRef.current === "to";
    const setCoordinate = toTarget ? setToCoordinate : setSelectedCoordinate;
    const setAddress = toTarget ? setToLocation : setLocation;
    setCoordinate({ latitude, longitude });

    if (resolvedAddressText) {
      setAddress(resolvedAddressText);
      setLocationSearch(resolvedAddressText);
      cacheAddress(latitude, longitude, resolvedAddressText);
      return;
    }

    const resolvedAddress = await resolveAddress(latitude, longitude);
    if (resolvedAddress) {
      setAddress(resolvedAddress);
      setLocationSearch(resolvedAddress);
      return;
    }

    const fallbackAddress = `${latitude.toFixed(6)}, ${longitude.toFixed(6)}`;
    setAddress(fallbackAddress);
    setLocationSearch(fallbackAddress);
  };

  // Dragging the map pin (or tapping the map) sets the coordinate directly and
  // reverse-geocodes it into the address text. No full-screen loading state —
  // the reverse geocoder is throttled and the pin stays responsive.
  const handlePickMapCoordinate = async (latitude, longitude) => {
    await applyResolvedLocation(latitude, longitude);
  };

  const openLocationPicker = (target = "from") => {
    const which = target === "to" ? "to" : "from";
    pickerTargetRef.current = which;
    setPickerTarget(which);
    setLocationSearch(which === "to" ? toLocation : location);
    clearLocationSuggestions();
    setIsLocationPickerVisible(true);
  };

  const handleSelectLocationSuggestion = async (suggestion) => {
    if (isLocationLoadingRef.current) {
      return;
    }

    locationSearchInputRef.current?.blur();
    Keyboard.dismiss();

    setLocationLoadingState(true);
    try {
      await applyResolvedLocation(
        suggestion.latitude,
        suggestion.longitude,
        suggestion.label,
      );
    } finally {
      setLocationLoadingState(false);
    }
  };

  const createProject = async () => {
    if (!projectName) {
      Alert.alert(
        t("createProject.validationTitle"),
        t("createProject.nameRequired"),
      );
      return;
    }

    setSaving(true);

    try {
      const projectData = new FormData();

      // The Owner field was removed from the form — the creator is the owner.
      const ownerId = user?._id || user?.id;
      if (ownerId) {
        projectData.append("ownerId", ownerId);
      }

      if (selectedManager) {
        projectData.append("projectManagerId", selectedManager);
      }

      if (selectedClientCompany) {
        projectData.append("clientCompanyId", selectedClientCompany);
      }

      projectData.append("name", projectName);
      projectData.append("status", "planning");
      if (tripOrder) projectData.append("orderType", "trip");
      // Route control: the server computes the road Från → Till.
      if (routeFields && toCoordinate && selectedCoordinate) {
        projectData.append("tripToLocation", toLocation);
        projectData.append("tripToLatitude", String(toCoordinate.latitude));
        projectData.append("tripToLongitude", String(toCoordinate.longitude));
        projectData.append(
          "tripCorridorKm",
          String(corridorKm || "2").replace(",", "."),
        );
      }

      if (location) {
        projectData.append("location", location);
      }

      if (selectedCoordinate) {
        projectData.append(
          "locationLatitude",
          String(selectedCoordinate.latitude),
        );
        projectData.append(
          "locationLongitude",
          String(selectedCoordinate.longitude),
        );
      }

      projectData.append("locationRadiusMeters", String(locationRadiusMeters));

      projectData.append(
        "shiftSchedule",
        JSON.stringify(
          buildShiftSchedulePayload({
            enabled: true,
            workDayStartTime: parseTimeFromDate(workDayStartTime),
            workDayEndTime: parseTimeFromDate(workDayEndTime),
            startGraceMinutes,
            endGraceMinutes,
            lunchMinutes,
          }),
        ),
      );

      if (beginningDate) {
        projectData.append("beginningDate", beginningDate.toISOString());
      }

      if (endDate) {
        projectData.append("endDate", endDate.toISOString());
      }

      if (note) {
        projectData.append("description", note);
      }

      if (littera.trim()) {
        projectData.append("littera", littera.trim());
      }

      // Financial figures — only sent by users allowed to manage finance.
      if (canSeeFinance) {
        const appendAmount = (key, raw) => {
          const parsed = parseFloat(String(raw).replace(",", "."));
          if (!Number.isNaN(parsed)) {
            projectData.append(key, String(parsed));
          }
        };
        appendAmount("budget", budget);
        appendAmount("plannedHours", plannedHours);
        appendAmount("plannedMaterialsCost", plannedMaterialsCost);
        appendAmount("spentMaterialsCost", spentMaterialsCost);
        appendAmount("costRatePerHour", costRatePerHour);
        appendAmount("billRatePerHour", billRatePerHour);
      }

      if (selectedWorkers.length > 0) {
        projectData.append("workers", JSON.stringify(selectedWorkers));
      }

      selectedDocuments.forEach((item, index) => {
        projectData.append("documents", {
          uri: item.uri,
          name: item.name || `document-${index + 1}`,
          type: item.mimeType || "application/octet-stream",
        });
      });

      const result = await projectService.create(projectData);
      const projectId = result?._id || result?.id;

      if (selectedTools.length > 0 && projectId) {
        await toolService.attachToProject(String(projectId), selectedTools);
      }

      showSuccess({
        title: t("createProject.created"),
        message: t("createProject.createdMessage"),
      });

      navigation.goBack();
    } catch (error) {
      console.error("Error creating project:", error);
      Alert.alert(
        t("common.error"),
        error.message || t("createProject.createError"),
      );
    } finally {
      setSaving(false);
    }
  };

  // Only role=worker can be added to a project team — the backend rejects any
  // other role. Managers/admins are assigned through the admin panel.
  const availableWorkers = useMemo(
    () => users.filter((item) => item.role === "worker"),
    [users],
  );
  const selectedWorkersLabel =
    selectedWorkers.length > 0
      ? t("createProject.workerCount", { count: selectedWorkers.length })
      : "";

  const selectedToolsLabel =
    selectedTools.length > 0
      ? t("createProject.instrumentCount", { count: selectedTools.length })
      : "";

  if (loading) {
    return (
      <View style={styles.screen}>
        <View style={styles.pageContainer}>
          <ScreenHeader
            title={
              tripOrder ? t("korjournal.newTrip") : t("createProject.title")
            }
            onBack={() => navigation.goBack()}
          />

          <Loader />
        </View>
      </View>
    );
  }

  const fieldIconBadgeStyle = {
    backgroundColor: theme.colors.primaryIconBadge,
  };
  const locationSearchEmptyText =
    locationSearch.trim().length < 2
      ? t("createProject.searchHint")
      : t("createProject.noAddresses");
  const showLocationSearchHint =
    locationSearch.trim().length < 2 &&
    !isLocationLoading &&
    !isLocationSearchLoading &&
    !locationSuggestions.length;

  if (!allowedToCreate) {
    return (
      <View style={styles.accessDeniedContainer}>
        <EmptyState
          title={t("access.denied")}
          subtitle={t("access.onlyCompanyAdminsCreateProjects")}
        />
        <Button
          title={t("common.goBack")}
          onPress={() => navigation.goBack()}
        />
      </View>
    );
  }

  /* RENDER SCREEN */
  return (
    <View style={styles.screen}>
      <View style={styles.pageContainer}>
        {/* HEADER ======================================= */}
        <ScreenHeader
          title={tripOrder ? t("korjournal.newTrip") : t("createProject.title")}
          onBack={() => navigation.goBack()}
          onSave={createProject}
          saving={saving}
          saveLabel={t("common.save")}
        />

        <ScrollView
          style={styles.contentScroll}
          contentContainerStyle={styles.contentScrollContent}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.groupCard}>
            <TouchableOpacity
              style={[styles.locationField, styles.groupedField]}
              onPress={() => openLocationPicker("from")}
              activeOpacity={0.85}
            >
              <View style={styles.locationFieldContent}>
                <Text
                  numberOfLines={1}
                  style={[
                    styles.locationFieldText,
                    location
                      ? styles.locationFieldValue
                      : styles.locationFieldPlaceholder,
                  ]}
                >
                  {location ||
                    (routeFields
                      ? t("korjournal.routeFrom")
                      : t("createProject.location"))}
                </Text>
              </View>
              <Icon
                name="chevron-right"
                size={18}
                color={theme.content.textPrimary}
              />
            </TouchableOpacity>

            <View style={styles.rowSep} />

            {routeFields ? (
              <>
                <TouchableOpacity
                  style={[styles.locationField, styles.groupedField]}
                  onPress={() => openLocationPicker("to")}
                  activeOpacity={0.85}
                  testID="trip-route-to"
                >
                  <View style={styles.locationFieldContent}>
                    <Text
                      numberOfLines={1}
                      style={[
                        styles.locationFieldText,
                        toLocation
                          ? styles.locationFieldValue
                          : styles.locationFieldPlaceholder,
                      ]}
                    >
                      {toLocation || t("korjournal.routeTo")}
                    </Text>
                  </View>
                  <Icon
                    name="chevron-right"
                    size={18}
                    color={theme.content.textPrimary}
                  />
                </TouchableOpacity>

                <View style={styles.rowSep} />

                {toLocation ? (
                  <>
                    <View style={[styles.switchField, styles.groupedField]}>
                      <Text style={styles.switchLabel}>
                        {t("korjournal.routeCorridor")}
                      </Text>
                      <TextInput
                        style={styles.corridorInput}
                        value={corridorKm}
                        onChangeText={(value) =>
                          setCorridorKm(value.replace(/[^0-9.,]/g, ""))
                        }
                        keyboardType="decimal-pad"
                        selectTextOnFocus
                        maxLength={4}
                        testID="trip-route-corridor"
                      />
                      <Text style={styles.corridorUnit}>km</Text>
                    </View>

                    <View style={styles.rowSep} />
                  </>
                ) : null}
              </>
            ) : null}

            <View style={[styles.switchField, styles.groupedField]}>
              <Text style={styles.switchLabel}>
                {t("createProject.useLocationAsName")}
              </Text>
              <Toggle
                value={useLocationAsName}
                onValueChange={setUseLocationAsName}
                style={styles.switchControl}
              />
            </View>

            <View style={styles.rowSep} />

            <View style={[styles.projectNameField, styles.groupedField]}>
              <Animated.Text
                pointerEvents="none"
                style={[
                  styles.floatingLabel,
                  floatingLabelAnim(
                    projectNameLabelAnim,
                    theme.content,
                    isProjectNameFocused || !!projectName,
                  ),
                ]}
              >
                {t("createProject.projectNameLabel")}
              </Animated.Text>
              <TextInput
                style={styles.floatingInput}
                value={projectName}
                onChangeText={setProjectName}
                onFocus={handleProjectNameFocus}
                onBlur={() => setIsProjectNameFocused(false)}
              />
            </View>

            <View style={styles.rowSep} />

            {/* Order reference (littera) — a second line under the project name,
                same borderless card. Both carry into the invoice's Orderreferens. */}
            <View
              style={[
                styles.projectNameField,
                styles.groupedField,
                styles.groupRowLast,
              ]}
            >
              <Animated.Text
                pointerEvents="none"
                style={[
                  styles.floatingLabel,
                  floatingLabelAnim(
                    litteraLabelAnim,
                    theme.content,
                    isLitteraFocused || !!littera,
                  ),
                ]}
              >
                {t("createProject.orderReference", "Orderreferens")}
              </Animated.Text>
              <TextInput
                style={styles.floatingInput}
                value={littera}
                onChangeText={setLittera}
                onFocus={() => setIsLitteraFocused(true)}
                onBlur={() => setIsLitteraFocused(false)}
              />
            </View>
          </View>

          <View style={styles.noteGroup}>
            <TextInput
              multiline={true}
              placeholder={t("createProject.note")}
              placeholderTextColor={theme.content.placeholder}
              underlineColorAndroid="transparent"
              style={styles.noteInput}
              value={note}
              onChangeText={setNote}
            />
          </View>

          <View style={styles.groupCard}>
            <TouchableOpacity
              style={[styles.locationField, styles.groupedField]}
              onPress={openWorkersModal}
              activeOpacity={0.85}
            >
              <View style={styles.locationFieldContent}>
                <View
                  style={[
                    styles.locationFieldIconContainer,
                    fieldIconBadgeStyle,
                  ]}
                >
                  <FieldIcon name="users" size={14} color="#FFFFFF" />
                </View>
                <Text
                  numberOfLines={1}
                  style={[
                    styles.locationFieldText,
                    selectedWorkers.length
                      ? styles.locationFieldValue
                      : styles.locationFieldPlaceholder,
                  ]}
                >
                  {selectedWorkersLabel || t("createProject.projectTeam")}
                </Text>
              </View>
              <Icon
                name="chevron-right"
                size={18}
                color={theme.content.textPrimary}
              />
            </TouchableOpacity>

            <View style={styles.rowSepIcon} />

            <TouchableOpacity
              style={[
                styles.locationField,
                styles.groupedField,
                styles.groupRowLast,
              ]}
              onPress={() => setShowManagersModal(true)}
              activeOpacity={0.85}
            >
              <View style={styles.locationFieldContent}>
                <View
                  style={[
                    styles.locationFieldIconContainer,
                    fieldIconBadgeStyle,
                  ]}
                >
                  <FieldIcon name="briefcase" size={14} color="#FFFFFF" />
                </View>
                <Text
                  numberOfLines={1}
                  style={[
                    styles.locationFieldText,
                    selectedManager
                      ? styles.locationFieldValue
                      : styles.locationFieldPlaceholder,
                  ]}
                >
                  {users.find((u) => u._id === selectedManager)?.name ||
                    t("createProject.projectManager")}
                </Text>
              </View>
              <Icon
                name="chevron-right"
                size={18}
                color={theme.content.textPrimary}
              />
            </TouchableOpacity>
          </View>

          <View style={styles.groupCard}>
            <TouchableOpacity
              style={[styles.locationField, styles.groupedField]}
              onPress={openToolsModal}
              activeOpacity={0.85}
            >
              <View style={styles.locationFieldContent}>
                <View
                  style={[
                    styles.locationFieldIconContainer,
                    fieldIconBadgeStyle,
                  ]}
                >
                  <FieldIcon name="tool" size={14} color="#FFFFFF" />
                </View>
                <Text
                  numberOfLines={1}
                  style={[
                    styles.locationFieldText,
                    selectedTools.length
                      ? styles.locationFieldValue
                      : styles.locationFieldPlaceholder,
                  ]}
                >
                  {selectedToolsLabel || t("createProject.attachInstruments")}
                </Text>
              </View>
              <Icon
                name="chevron-right"
                size={18}
                color={theme.content.textPrimary}
              />
            </TouchableOpacity>

            <View style={styles.rowSepIcon} />

            <TouchableOpacity
              style={[
                styles.locationField,
                styles.groupedField,
                styles.groupRowLast,
              ]}
              onPress={pickDocuments}
              activeOpacity={0.85}
            >
              <View style={styles.locationFieldContent}>
                <View
                  style={[
                    styles.locationFieldIconContainer,
                    fieldIconBadgeStyle,
                  ]}
                >
                  <FieldIcon name="paperclip" size={14} color="#FFFFFF" />
                </View>
                <Text
                  numberOfLines={1}
                  style={[
                    styles.locationFieldText,
                    selectedDocuments.length
                      ? styles.locationFieldValue
                      : styles.locationFieldPlaceholder,
                  ]}
                >
                  {selectedDocuments.length
                    ? t("createProject.documentCount", {
                        count: selectedDocuments.length,
                      })
                    : t("project.tabs.documents")}
                </Text>
              </View>
              <Icon
                name="chevron-right"
                size={18}
                color={theme.content.textPrimary}
              />
            </TouchableOpacity>
          </View>

          {selectedDocuments.length ? (
            <View style={styles.documentsGrid}>
              {selectedDocuments.map((document, index) => {
                const typeMeta = getDocumentTypeMeta(document);
                const isImage = isImageDocument(document);

                return (
                  <View
                    key={`${document.uri}-${index}`}
                    style={styles.documentCard}
                  >
                    {isImage ? (
                      <Image
                        source={{ uri: document.uri }}
                        style={styles.documentImage}
                      />
                    ) : (
                      <View style={styles.documentFileContent}>
                        <Text numberOfLines={2} style={styles.documentName}>
                          {document.name}
                        </Text>
                        <View style={styles.documentMetaRow}>
                          <Icon
                            name={typeMeta.icon}
                            size={12}
                            color={theme.content.textPrimary}
                          />
                          <Text style={styles.documentMetaText}>
                            {typeMeta.label}
                          </Text>
                        </View>
                      </View>
                    )}
                  </View>
                );
              })}
            </View>
          ) : null}

          <View style={styles.groupCard}>
            <TouchableOpacity
              style={styles.groupedDateRow}
              onPress={() => setShowShiftSheet(true)}
              activeOpacity={0.85}
            >
              <View style={styles.locationFieldContent}>
                <View style={styles.locationFieldIconContainer}>
                  <FieldIcon name="clock" color="#007AFF" />
                </View>
                <View>
                  <Text style={styles.dateLabel}>
                    {t("createProject.workHoursShort", "Arbetspass")}
                  </Text>
                  <Text style={styles.dateValue}>
                    {`${parseTimeFromDate(workDayStartTime)}–${parseTimeFromDate(workDayEndTime)}`}
                  </Text>
                </View>
              </View>
              <Icon
                name="chevron-right"
                size={18}
                color={theme.content.textPrimary}
              />
            </TouchableOpacity>
          </View>

          <BottomSheet
            visible={showShiftSheet}
            onClose={() => setShowShiftSheet(false)}
            title={t("createProject.workHoursShort", "Arbetspass")}
          >
            <ScrollView keyboardShouldPersistTaps="handled">
              <View style={styles.groupCard}>
                <View style={styles.scheduleInlineRow}>
                  <Text style={styles.scheduleInlineLabel}>
                    {t("createProject.workDayStarts")}
                  </Text>
                  <DateTimePicker
                    value={workDayStartTime}
                    mode="time"
                    display="compact"
                    onChange={(_e, d) => d && setWorkDayStartTime(d)}
                  />
                </View>

                <View style={styles.rowSepIcon} />

                <View style={styles.scheduleInlineRow}>
                  <Text style={styles.scheduleInlineLabel}>
                    {t("createProject.workDayEnds")}
                  </Text>
                  <DateTimePicker
                    value={workDayEndTime}
                    mode="time"
                    display="compact"
                    onChange={(_e, d) => d && setWorkDayEndTime(d)}
                  />
                </View>

                <View style={styles.rowSepIcon} />

                <View style={styles.scheduleInlineColRow}>
                  <Text style={styles.scheduleInlineLabel}>
                    {t("createProject.lunchDeduction", "Lunchavdrag")}
                  </Text>
                  <PillRow
                    style={styles.gracePillsScroll}
                    value={lunchMinutes}
                    onChange={setLunchMinutes}
                    options={SHIFT_LUNCH_MINUTE_OPTIONS.map((m) => ({
                      value: m,
                      label: t("createProject.minutesShort", { minutes: m }),
                    }))}
                  />
                </View>

                <View style={styles.rowSepIcon} />

                <View style={styles.scheduleInlineColRow}>
                  <Text style={styles.scheduleInlineLabel}>
                    {t("createProject.startGrace")}
                  </Text>
                  <PillRow
                    style={styles.gracePillsScroll}
                    value={startGraceMinutes}
                    onChange={setStartGraceMinutes}
                    options={SHIFT_GRACE_MINUTE_OPTIONS.map((m) => ({
                      value: m,
                      label: t("createProject.minutesShort", { minutes: m }),
                    }))}
                  />
                </View>

                <View style={styles.rowSepIcon} />

                <View
                  style={[styles.scheduleInlineColRow, styles.groupRowLast]}
                >
                  <Text style={styles.scheduleInlineLabel}>
                    {t("createProject.endGrace")}
                  </Text>
                  <PillRow
                    style={styles.gracePillsScroll}
                    value={endGraceMinutes}
                    onChange={setEndGraceMinutes}
                    options={SHIFT_GRACE_MINUTE_OPTIONS.map((m) => ({
                      value: m,
                      label: t("createProject.minutesShort", { minutes: m }),
                    }))}
                  />
                </View>
              </View>
            </ScrollView>
          </BottomSheet>

          <View style={styles.groupCard}>
            <TouchableOpacity
              style={styles.groupedDateRow}
              onPress={() => setShowStartDatePicker(true)}
            >
              <View style={styles.locationFieldContent}>
                <View
                  style={[
                    styles.locationFieldIconContainer,
                    fieldIconBadgeStyle,
                  ]}
                >
                  <FieldIcon name="calendar" size={14} color="#FFFFFF" />
                </View>
                <View>
                  <Text style={styles.dateLabel}>
                    {t("createProject.startDate")}
                  </Text>
                  <Text style={styles.dateValue}>
                    {beginningDate
                      ? formatYmd(beginningDate)
                      : t("createTask.selectDate")}
                  </Text>
                </View>
              </View>
              <Icon
                name="chevron-right"
                size={18}
                color={theme.content.textPrimary}
              />
            </TouchableOpacity>

            <View style={styles.rowSepIcon} />

            <TouchableOpacity
              style={[styles.groupedDateRow, styles.groupRowLast]}
              onPress={() => setShowEndDatePicker(true)}
            >
              <View style={styles.locationFieldContent}>
                <View
                  style={[
                    styles.locationFieldIconContainer,
                    fieldIconBadgeStyle,
                  ]}
                >
                  <FieldIcon name="clock" size={14} color="#FFFFFF" />
                </View>
                <View>
                  <Text style={styles.dateLabel}>
                    {t("createProject.endDate")}
                  </Text>
                  <Text style={styles.dateValue}>
                    {endDate ? formatYmd(endDate) : t("createTask.selectDate")}
                  </Text>
                </View>
              </View>
              <Icon
                name="chevron-right"
                size={18}
                color={theme.content.textPrimary}
              />
            </TouchableOpacity>
          </View>

          {canSeeFinance ? (
            <View style={styles.groupCard}>
              <TouchableOpacity
                style={[
                  styles.locationField,
                  styles.groupedField,
                  styles.groupRowLast,
                ]}
                onPress={() => setShowEconomySheet(true)}
                activeOpacity={0.85}
              >
                <View style={styles.locationFieldContent}>
                  <View style={styles.locationFieldIconContainer}>
                    <FieldIcon name="dollar-sign" color="#007AFF" />
                  </View>
                  <Text
                    style={[
                      styles.locationFieldText,
                      styles.locationFieldPlaceholder,
                    ]}
                  >
                    {t("createProject.economySection")}
                  </Text>
                </View>
                <Icon
                  name="chevron-right"
                  size={18}
                  color={theme.content.textPrimary}
                />
              </TouchableOpacity>
            </View>
          ) : null}
        </ScrollView>
      </View>

      <BottomSheet
        visible={showEconomySheet}
        onClose={() => setShowEconomySheet(false)}
        title={t("createProject.economySection")}
      >
        <ScrollView keyboardShouldPersistTaps="handled">
          {canSeeFinance ? (
            <EconomySection
              budget={budget}
              setBudget={setBudget}
              plannedHours={plannedHours}
              setPlannedHours={setPlannedHours}
              plannedMaterialsCost={plannedMaterialsCost}
              setPlannedMaterialsCost={setPlannedMaterialsCost}
              spentMaterialsCost={spentMaterialsCost}
              setSpentMaterialsCost={setSpentMaterialsCost}
              costRatePerHour={costRatePerHour}
              setCostRatePerHour={setCostRatePerHour}
              billRatePerHour={billRatePerHour}
              setBillRatePerHour={setBillRatePerHour}
            />
          ) : null}
        </ScrollView>
      </BottomSheet>

      <DatePickerSheet
        visible={showStartDatePicker}
        title={t("createProject.startDate")}
        value={beginningDate}
        onChange={setBeginningDate}
        onClose={closeDatePickers}
      />
      <DatePickerSheet
        visible={showEndDatePicker}
        title={t("createProject.endDate")}
        value={endDate}
        onChange={setEndDate}
        onClose={closeDatePickers}
      />

      <PeoplePicker
        visible={showManagersModal}
        onClose={() => setShowManagersModal(false)}
        title={t("createProject.projectManager")}
        people={users}
        showStatus
        selectedId={selectedManager}
        onSelect={(person) => {
          setSelectedManager(person._id);
          setShowManagersModal(false);
        }}
      />

      <PeoplePicker
        visible={showWorkersModal}
        onClose={closeWorkersModal}
        onDone={saveWorkersSelection}
        title={t("createProject.projectTeamTitle")}
        people={availableWorkers}
        showStatus
        multiple
        selectedIds={pendingWorkers}
        onSelect={(person) => togglePendingWorkerSelection(person._id)}
      />

      <ToolPicker
        visible={showToolsModal}
        onClose={closeToolsModal}
        onDone={saveToolsSelection}
        title={t("createProject.attachToolsTitle")}
        tools={tools}
        selectedIds={pendingTools}
        onSelect={(tool) => togglePendingToolSelection(tool._id)}
      />

      <LocationPickerModal
        visible={isLocationPickerVisible}
        onClose={closeLocationPicker}
        searchInputRef={locationSearchInputRef}
        locationSearch={locationSearch}
        setLocationSearch={setLocationSearch}
        showSearchHint={showLocationSearchHint}
        searchEmptyText={locationSearchEmptyText}
        isLocationLoading={isLocationLoading}
        isSearchLoading={isLocationSearchLoading}
        suggestions={locationSuggestions}
        onSelectSuggestion={handleSelectLocationSuggestion}
        location={pickerTarget === "to" ? toLocation : location}
        radiusMeters={pickerTarget === "to" ? 0 : locationRadiusMeters}
        setRadiusMeters={pickerTarget === "to" ? null : setLocationRadiusMeters}
        selectedCoordinate={
          pickerTarget === "to" ? toCoordinate : selectedCoordinate
        }
        onPickCoordinate={handlePickMapCoordinate}
        onConfirm={confirmLocationPickerSelection}
      />

      {/* Bottom Navigation with Action Button */}

      <BottomBar
        onLeftPress={() => navigation.navigate("Main")}
        onRightPress={() => navigation.navigate("Menu")}
        showAddButton={false}
      />
    </View>
  );
}
