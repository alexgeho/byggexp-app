import React, {
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
} from "react";
import { Alert, StyleSheet } from "react-native";
import { useFocusEffect, useNavigation } from "@react-navigation/native";
import { useTranslation } from "react-i18next";
import AuthContext from "../../contexts/AuthContext";
import { useTheme } from "../../theme/ThemeContext";
import { projectService, shiftService, userService } from "../../services";
import { EntityListScreen } from "../../components/common/EntityListScreen/EntityListScreen";
import { PersonListItem } from "../../components/common/PersonListItem/PersonListItem";
import { ProjectFilterSelector } from "../../components/common/ProjectFilterSelector/ProjectFilterSelector";
import {
  canManageEmployees,
  getPersonWorkStatus,
  USER_ROLES,
} from "../../utils/userRoles";
import { statusBadgeFor } from "../../utils/workerStatusBadge";
import { getEntityId } from "../../utils/entityId";
import {
  buildProjectNameById,
  getPersonProjectLabel,
} from "../../utils/personProjectLabel";
import { getApiErrorMessage } from "../../utils/apiError";

const getUserId = (employee) => employee?._id || employee?.id;

const getTodayDateKey = () => {
  const date = new Date();
  const month = `${date.getMonth() + 1}`.padStart(2, "0");
  const day = `${date.getDate()}`.padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
};

// Surface who needs attention first: not-yet-confirmed, then absent all day,
// then off duty (worked earlier), then those currently at work.
const STATUS_SORT_PRIORITY = {
  waiting: 0,
  not_at_work: 1,
  off_duty: 2,
  at_work: 3,
};

export default function EmployeesScreen() {
  const navigation = useNavigation();
  const { t } = useTranslation();
  const { theme } = useTheme();
  const { user, selectedProject } = useContext(AuthContext);

  const [employees, setEmployees] = useState([]);
  const [projects, setProjects] = useState([]);
  const [workedTodayIds, setWorkedTodayIds] = useState(() => new Set());
  const [loading, setLoading] = useState(true);
  const [selectedProjectId, setSelectedProjectId] = useState(
    () => selectedProject?._id || selectedProject?.id || null,
  );

  const projectNameById = useMemo(
    () => buildProjectNameById(projects),
    [projects],
  );

  // Which project filter the rows on screen belong to. Coming back to the
  // list reloads it quietly behind the rows already shown; picking another
  // project drops the old rows so the spinner shows instead of the previous
  // project's people.
  const loadedFilterRef = useRef(undefined);

  const loadEmployees = useCallback(async () => {
    try {
      if (loadedFilterRef.current !== selectedProjectId) {
        setEmployees([]);
      }
      setLoading(true);

      const today = getTodayDateKey();
      const [employeesData, projectsData, todayShifts] = await Promise.all([
        selectedProjectId
          ? userService.getByProject(selectedProjectId)
          : userService.getMyCompanyUsers(),
        user?.role === "superadmin"
          ? projectService.getAll()
          : projectService.getMyProjects(),
        // Same call the admin uses: today's shifts to tell "off duty" (worked
        // earlier today) from "not at work" (no shift today).
        shiftService.list({ dates: today }).catch(() => null),
      ]);

      setEmployees(Array.isArray(employeesData) ? employeesData : []);
      loadedFilterRef.current = selectedProjectId;
      setProjects(Array.isArray(projectsData) ? projectsData : []);
      // /shifts/list responds with { items: [...] }, not a bare array.
      const shiftItems = Array.isArray(todayShifts?.items)
        ? todayShifts.items
        : Array.isArray(todayShifts)
          ? todayShifts
          : [];
      setWorkedTodayIds(
        new Set(
          shiftItems
            .map((shift) => getEntityId({ id: shift?.workerId }))
            .filter(Boolean),
        ),
      );
    } catch (error) {
      console.error("Failed to load employees:", error);
      Alert.alert(
        t("common.error"),
        getApiErrorMessage(error, t("employees.loadError")),
      );
    } finally {
      setLoading(false);
    }
  }, [selectedProjectId, user?.role, t]);

  const filteredEmployees = useMemo(() => {
    const getSortPriority = (employee) =>
      STATUS_SORT_PRIORITY[
        getPersonWorkStatus(employee, selectedProjectId, workedTodayIds)
      ] ?? 99;

    // The company/owner account (companyAdmin) and platform superadmin are not
    // employees, so keep them out of the list.
    const nonStaffRoles = [USER_ROLES.COMPANY_ADMIN, USER_ROLES.SUPERADMIN];

    return [...employees]
      .filter((employee) => !nonStaffRoles.includes(employee?.role))
      .sort((left, right) => getSortPriority(left) - getSortPriority(right));
  }, [employees, selectedProjectId, workedTodayIds]);

  useFocusEffect(
    useCallback(() => {
      if (canManageEmployees(user?.role)) {
        loadEmployees();
      }
    }, [loadEmployees, user?.role]),
  );

  // Swipe left to remove someone, like every other list in the app. A person
  // carries history (shifts, hours, notes), so unlike a tool or an article the
  // swipe asks once before it deletes.
  const currentUserId = getUserId(user);

  const confirmDeleteEmployee = useCallback(
    (employee) => {
      const employeeId = getUserId(employee);
      Alert.alert(
        t("employees.deleteTitle"),
        t("employees.deleteMessage", {
          name: employee.name || employee.email || "",
        }),
        [
          { text: t("common.cancel"), style: "cancel" },
          {
            text: t("common.delete"),
            style: "destructive",
            onPress: async () => {
              try {
                await userService.delete(employeeId);
                setEmployees((previous) =>
                  previous.filter(
                    (item) => String(getUserId(item)) !== String(employeeId),
                  ),
                );
              } catch (error) {
                Alert.alert(
                  t("common.error"),
                  getApiErrorMessage(error, t("employees.deleteFailed")),
                );
              }
            },
          },
        ],
      );
    },
    [t],
  );

  // Nobody deletes themselves from a list row.
  const canDeleteEmployee = useCallback(
    (employee) => String(getUserId(employee)) !== String(currentUserId),
    [currentUserId],
  );

  const keyExtractor = useCallback((employee) => getUserId(employee), []);

  const renderEmployee = useCallback(
    (employee) => {
      const employeeId = getUserId(employee);
      const projectLabel = getPersonProjectLabel(
        employee,
        projectNameById,
        projects,
      );
      const statusKind = getPersonWorkStatus(
        employee,
        selectedProjectId,
        workedTodayIds,
      );

      return (
        <PersonListItem
          person={employee}
          subtitle={employee.profession || t("employees.noProfession")}
          meta={projectLabel || t("employees.noProjectAssigned")}
          statusBadge={statusBadgeFor(statusKind, t, theme.content)}
          onPress={() => navigation.navigate("Employee", { employeeId })}
          style={styles.rowInList}
        />
      );
    },
    [
      projectNameById,
      projects,
      selectedProjectId,
      workedTodayIds,
      t,
      theme.content,
      navigation,
    ],
  );

  if (!canManageEmployees(user?.role)) {
    return (
      <EntityListScreen
        title={t("employees.title")}
        data={[]}
        keyExtractor={keyExtractor}
        renderCard={renderEmployee}
        emptyText={t("access.denied")}
        emptySubtitle={t("employees.accessDenied")}
      />
    );
  }

  return (
    <EntityListScreen
      title={t("employees.title")}
      data={filteredEmployees}
      loading={loading}
      keyExtractor={keyExtractor}
      renderCard={renderEmployee}
      onDelete={confirmDeleteEmployee}
      canDelete={canDeleteEmployee}
      emptyText={t("employees.emptyTitle")}
      emptySubtitle={
        selectedProjectId
          ? t("employees.emptyProjectFiltered")
          : t("employees.emptyCanCreate")
      }
      beforeList={
        <ProjectFilterSelector
          projects={projects}
          selectedProjectId={selectedProjectId}
          onSelect={setSelectedProjectId}
        />
      }
      addScreen="CreateEmployee"
      addIcon="user-plus"
    />
  );
}

// EntityListScreen owns the gap between rows, so the row drops its own.
const styles = StyleSheet.create({
  rowInList: {
    marginBottom: 0,
  },
});
