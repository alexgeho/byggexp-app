import React, { useCallback, useContext, useMemo, useState } from "react";
import { formatYmdTime } from "../../utils/dateLocale";
import {
  ActivityIndicator,
  Alert,
  Image,
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import {
  useFocusEffect,
  useNavigation,
  useRoute,
} from "@react-navigation/native";
import { useTranslation } from "react-i18next";
import Icon from "react-native-vector-icons/Feather";
import { ScreenHeader } from "../../components/common/ScreenHeader/ScreenHeader";
import { Button, EmptyState, Loader } from "../../components/common/ui";
import { BottomBar } from "../../components/common/BottomBar/BottomBar";
import { ProjectListCard } from "../../components/common/ProjectListCard/ProjectListCard";
import { ToolListCard } from "../../components/common/ToolListCard/ToolListCard";
import { FieldCard, FieldRow } from "../../components/common/FieldRow/FieldRow";
import AuthContext from "../../contexts/AuthContext";
import { useFeedback } from "../../contexts/FeedbackContext";
import { chatService, userService } from "../../services";
import { createStyles } from "./EmployeeProfileScreen.styles";
import { useTheme } from "../../theme/ThemeContext";
import { onDark } from "../../theme/colorUtils";
import { getRoleLabel } from "../../utils/userRoles";
import { resolveUploadUrl } from "../../utils/shifts";

const formatPhone = (areaCode, phoneNumber, t) => {
  if (!areaCode || !phoneNumber) {
    return t("employeeProfile.noPhone");
  }

  return `+${areaCode} ${phoneNumber}`;
};

const getWorkStatusLabel = (workPresence, t) => {
  if (!workPresence?.status) {
    return t("employeeProfile.offDuty");
  }

  if (workPresence.status === "working") {
    return workPresence.projectName
      ? t("employeeProfile.atWorkOn", { project: workPresence.projectName })
      : t("employeeProfile.atWork");
  }

  if (workPresence.status === "outside_project_area") {
    return t("employeeProfile.outsideArea");
  }

  return t("employeeProfile.offDuty");
};

// The profile's actions are the shared Button (outline; delete = danger).
// `iconOnly` (owner 05.12): the three profile actions show just the icon; the
// label stays as the accessibility name.
function ActionButton({
  icon,
  label,
  onPress,
  tone = "primary",
  disabled = false,
  loading = false,
  iconOnly = false,
  styles,
}) {
  return (
    <Button
      variant={tone === "danger" ? "danger" : "outline"}
      icon={icon}
      title={iconOnly ? undefined : label}
      accessibilityLabel={label}
      onPress={onPress}
      disabled={disabled}
      loading={loading}
      style={styles.actionButton}
    />
  );
}

export default function EmployeeProfileScreen() {
  const navigation = useNavigation();
  const route = useRoute();
  const { t } = useTranslation();
  const { theme } = useTheme();
  const styles = useMemo(() => createStyles(theme.content), [theme.content]);
  const { userId } = useContext(AuthContext);
  const { showSuccess } = useFeedback();
  const employeeId =
    route.params?.employeeId || route.params?.workerId || userId;

  const [employee, setEmployee] = useState(null);
  const [notes, setNotes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [newNote, setNewNote] = useState("");
  const [savingNote, setSavingNote] = useState(false);
  const [chatLoading, setChatLoading] = useState(false);
  const [deleteLoading, setDeleteLoading] = useState(false);

  const canEdit = Boolean(employee?.permissions?.canEdit);
  const canDelete = Boolean(employee?.permissions?.canDelete);
  const canComment = Boolean(employee?.permissions?.canComment);
  const canMessage = Boolean(
    employeeId && userId && String(employeeId) !== String(userId),
  );
  const employeeName = employee?.name || employee?.email || t("roles.user");

  const avatarSource = useMemo(() => {
    if (employee?.avatarUrl) {
      return { uri: resolveUploadUrl(employee.avatarUrl) };
    }

    return require("../../assets/TasksAva.png");
  }, [employee?.avatarUrl]);

  const loadProfile = useCallback(async () => {
    if (!employeeId) {
      setError(t("employeeProfile.idMissing"));
      setLoading(false);
      return;
    }

    try {
      setLoading(true);
      setError("");
      const [detail, workerNotes] = await Promise.all([
        userService.getDetail(employeeId),
        userService.getNotes(employeeId),
      ]);
      setEmployee(detail || null);
      setNotes(Array.isArray(workerNotes) ? workerNotes : []);
    } catch (loadError) {
      console.error("Failed to load employee profile:", loadError);
      const message =
        loadError?.response?.data?.message ||
        loadError?.message ||
        t("employeeProfile.loadError");
      setError(Array.isArray(message) ? message.join(", ") : message);
      setEmployee(null);
      setNotes([]);
    } finally {
      setLoading(false);
    }
  }, [employeeId, t]);

  useFocusEffect(
    useCallback(() => {
      loadProfile();
    }, [loadProfile]),
  );

  const handleMessage = async () => {
    if (!employeeId) {
      return;
    }

    try {
      setChatLoading(true);
      const chat = await chatService.getOrCreateDirect(employeeId);
      navigation.navigate("SingleChat", {
        chatId: chat._id,
        initialChat: chat,
      });
    } catch (chatError) {
      console.error("Failed to open direct chat:", chatError);
      Alert.alert(
        t("employeeProfile.chatErrorTitle"),
        chatError?.response?.data?.message ||
          chatError?.message ||
          t("project.openErrorMessage"),
      );
    } finally {
      setChatLoading(false);
    }
  };

  const handleDelete = () => {
    if (!employeeId || deleteLoading) {
      return;
    }

    Alert.alert(
      t("employeeProfile.deleteTitle"),
      t("employeeProfile.deleteConfirm", { name: employeeName }),
      [
        { text: t("common.cancel"), style: "cancel" },
        {
          text: t("employeeProfile.delete"),
          style: "destructive",
          onPress: async () => {
            try {
              setDeleteLoading(true);
              await userService.delete(employeeId);
              showSuccess({
                title: t("employeeProfile.deleted"),
                message: t("employeeProfile.deletedMessage", {
                  name: employeeName,
                }),
              });
              navigation.goBack();
            } catch (deleteError) {
              console.error("Failed to delete employee:", deleteError);
              Alert.alert(
                t("employeeProfile.deleteErrorTitle"),
                deleteError?.response?.data?.message ||
                  deleteError?.message ||
                  t("project.openErrorMessage"),
              );
            } finally {
              setDeleteLoading(false);
            }
          },
        },
      ],
    );
  };

  const handleSaveNote = async () => {
    const text = newNote.trim();
    if (!text || !employeeId) {
      return;
    }

    try {
      setSavingNote(true);
      const note = await userService.createNote(employeeId, text);
      setNotes((previous) => [note, ...previous]);
      setNewNote("");
    } catch (noteError) {
      console.error("Failed to save worker note:", noteError);
      Alert.alert(
        t("employeeProfile.saveCommentError"),
        noteError?.response?.data?.message ||
          noteError?.message ||
          t("project.openErrorMessage"),
      );
    } finally {
      setSavingNote(false);
    }
  };

  const handleDeleteNote = (noteId) => {
    if (!employeeId || !noteId) {
      return;
    }

    Alert.alert(
      t("employeeProfile.deleteCommentTitle"),
      t("employeeProfile.deleteCommentConfirm"),
      [
        { text: t("common.cancel"), style: "cancel" },
        {
          text: t("employeeProfile.delete"),
          style: "destructive",
          onPress: async () => {
            try {
              await userService.deleteNote(employeeId, noteId);
              setNotes((previous) =>
                previous.filter((item) => item.id !== noteId),
              );
            } catch (noteError) {
              console.error("Failed to delete worker note:", noteError);
              Alert.alert(
                t("employeeProfile.deleteCommentError"),
                noteError?.response?.data?.message ||
                  noteError?.message ||
                  t("project.openErrorMessage"),
              );
            }
          },
        },
      ],
    );
  };

  if (loading) {
    return (
      <View style={styles.screen}>
        <View style={styles.pageContainer}>
          <ScreenHeader
            title={t("roles.worker")}
            onBack={() => navigation.goBack()}
          />
          <Loader />
        </View>
      </View>
    );
  }

  if (error || !employee) {
    return (
      <View style={styles.screen}>
        <View style={styles.pageContainer}>
          <ScreenHeader
            title={t("roles.worker")}
            onBack={() => navigation.goBack()}
          />
          <View style={styles.emptyState}>
            <EmptyState
              title={t("employeeProfile.loadWorkerErrorTitle")}
              subtitle={error || t("project.openErrorMessage")}
            />
            <ActionButton
              styles={styles}
              icon="refresh-cw"
              label={t("employeeProfile.retry")}
              onPress={loadProfile}
            />
          </View>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.screen}>
      <View style={styles.pageContainer}>
        <ScreenHeader title={employeeName} onBack={() => navigation.goBack()} />

        <ScrollView
          style={styles.contentScroll}
          contentContainerStyle={styles.contentContent}
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.heroCard}>
            <Image source={avatarSource} style={styles.avatar} />
            <Text style={styles.heroTitle}>{employeeName}</Text>
            <Text style={styles.heroSubtitle}>
              {employee.profession ||
                t(`roles.${employee.role}`, getRoleLabel(employee.role))}
            </Text>
            <Text style={styles.heroMeta}>
              {getWorkStatusLabel(employee.workPresence, t)}
            </Text>
          </View>

          <View style={styles.actionRow}>
            {canMessage ? (
              <ActionButton
                styles={styles}
                icon="message-circle"
                iconOnly
                label={t("employeeProfile.message")}
                onPress={handleMessage}
                loading={chatLoading}
              />
            ) : null}
            {canEdit ? (
              <ActionButton
                styles={styles}
                icon="edit-2"
                iconOnly
                label={t("employeeProfile.edit")}
                onPress={() =>
                  navigation.navigate("CreateEmployee", {
                    employeeId,
                  })
                }
              />
            ) : null}
            {canDelete ? (
              <ActionButton
                styles={styles}
                icon="trash-2"
                iconOnly
                label={t("employeeProfile.delete")}
                onPress={handleDelete}
                loading={deleteLoading}
                tone="danger"
              />
            ) : null}
          </View>

          <FieldCard>
            <FieldRow
              icon="mail"
              label={t("myAccount.emailLabel")}
              value={employee.email}
            />
            <FieldRow
              icon="flag"
              label={t("myAccount.roleLabel")}
              value={t(`roles.${employee.role}`, getRoleLabel(employee.role))}
            />
            <FieldRow
              icon="briefcase"
              label={t("myAccount.professionLabel")}
              value={employee.profession || t("employees.noProfession")}
            />
            <FieldRow
              icon="phone"
              label={t("myAccount.phone")}
              value={formatPhone(
                employee.phoneAreaCode,
                employee.phoneNumber,
                t,
              )}
            />
            <FieldRow
              icon="home"
              label={t("employeeProfile.company")}
              value={employee.company?.name || t("employeeProfile.noCompany")}
              isLast
            />
          </FieldCard>

          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>{t("menu.projects")}</Text>
            <Text style={styles.sectionCount}>
              {employee.projects?.length || 0}
            </Text>
          </View>
          {Array.isArray(employee.projects) && employee.projects.length > 0 ? (
            employee.projects.map((project) => (
              <ProjectListCard
                key={project.id}
                project={project}
                title={project.name || t("createTask.untitledProject")}
                onPress={() =>
                  navigation.navigate("Project", {
                    id: project.id,
                  })
                }
              />
            ))
          ) : (
            <EmptyState title={t("employeeProfile.noProjects")} />
          )}

          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>{t("menu.instruments")}</Text>
            <Text style={styles.sectionCount}>
              {employee.tools?.length || 0}
            </Text>
          </View>
          {Array.isArray(employee.tools) && employee.tools.length > 0 ? (
            employee.tools.map((tool) => (
              // The profile lists the tools this person holds.
              <ToolListCard
                key={tool.id}
                tool={{
                  ...tool,
                  name: tool.name || t("createProject.unnamedInstrument"),
                  currentHolderId: tool.currentHolderId || employeeId,
                }}
              />
            ))
          ) : (
            <EmptyState title={t("employeeProfile.noInstruments")} />
          )}

          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>
              {t("employeeProfile.comments")}
            </Text>
            <Text style={styles.sectionCount}>{notes.length}</Text>
          </View>
          {canComment ? (
            <View style={styles.noteComposer}>
              <TextInput
                value={newNote}
                onChangeText={setNewNote}
                placeholder={t("employeeProfile.commentPlaceholder")}
                placeholderTextColor={theme.content.placeholder}
                multiline
                style={styles.noteInput}
              />
              <TouchableOpacity
                style={[
                  styles.noteSendButton,
                  (!newNote.trim() || savingNote) &&
                    styles.actionButtonDisabled,
                ]}
                onPress={handleSaveNote}
                disabled={!newNote.trim() || savingNote}
                activeOpacity={0.85}
              >
                {savingNote ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <Icon name="send" size={18} color="#FFFFFF" />
                )}
              </TouchableOpacity>
            </View>
          ) : null}

          {notes.length > 0 ? (
            notes.map((note) => (
              <View key={note.id} style={styles.noteCard}>
                <View style={styles.noteHeader}>
                  <View style={styles.noteMeta}>
                    <Text style={styles.noteAuthor}>
                      {note.authorName || t("roles.user")}
                    </Text>
                    <Text style={styles.noteSubtitle}>
                      {t(
                        `roles.${note.authorRole}`,
                        getRoleLabel(note.authorRole),
                      )}
                      {formatYmdTime(note.createdAt)
                        ? `  ${formatYmdTime(note.createdAt)}`
                        : ""}
                    </Text>
                  </View>
                  {canComment ? (
                    <TouchableOpacity onPress={() => handleDeleteNote(note.id)}>
                      <Icon
                        name="trash-2"
                        size={16}
                        color={onDark(
                          theme.content,
                          theme.content.danger,
                          "#C62828",
                        )}
                      />
                    </TouchableOpacity>
                  ) : null}
                </View>
                <Text style={styles.noteText}>{note.text}</Text>
              </View>
            ))
          ) : (
            <EmptyState title={t("employeeProfile.noComments")} />
          )}
        </ScrollView>

        <BottomBar
          onLeftPress={() => navigation.navigate("Main")}
          onRightPress={() => navigation.navigate("Menu")}
          showAddButton={false}
        />
      </View>
    </View>
  );
}
