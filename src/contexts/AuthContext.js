import React, { createContext, useState, useEffect, useRef } from "react";
import {
  saveToken,
  saveUser,
  getUser,
  removeToken,
  removeUser,
  saveRefreshToken,
  removeRefreshToken,
  saveSelectedProject,
  getSelectedProject,
  removeSelectedProject,
} from "../utils/storage";
import {
  canManageEmployees as checkCanManageEmployees,
  canCreateProjects as checkCanCreateProjects,
  canManageProjects as checkCanManageProjects,
  canCreateTasks as checkCanCreateTasks,
  canManageTasks as checkCanManageTasks,
  canReopenTasks as checkCanReopenTasks,
  canCompleteTasks as checkCanCompleteTasks,
  canManageTools as checkCanManageTools,
  canManageWorkers as checkCanManageWorkers,
  canManageDocuments as checkCanManageDocuments,
} from "../utils/userRoles";
// Import the three services this provider actually uses directly, not via the
// services/index barrel — AuthProvider mounts at the top of the tree, so the
// barrel would pull all ~19 service modules (+ axios) into the cold-start graph.
import { authService } from "../services/auth.service";
import { userService } from "../services/user.service";
import { clearTripsOnLogout } from "../utils/tripGpsState";
import { logUserActivity } from "../services/user-activity.service";
import { jwtDecode } from "jwt-decode";
import { unregisterPushToken } from "../services/notifications.service";
import { setUnauthorizedHandler } from "../services/api";
import { getApiErrorMessage } from "../utils/apiError";
import { applyServerLanguage } from "../i18n";
import { resetOnboardingForNewUser } from "../utils/onboardingStorage";

const AuthContext = createContext();

export const AuthProvider = ({ children }) => {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [userId, setUserId] = useState(null);
  const [user, setUser] = useState(null);
  const [selectedProject, setSelectedProject] = useState(null);
  // Guards the persist effect so it doesn't wipe storage before hydration.
  const projectHydratedRef = useRef(false);

  useEffect(() => {
    const loadTokenAndUser = async () => {
      // Read the stored user and selected project together — they're
      // independent AsyncStorage entries, and the navigator waits on this whole
      // step, so serial reads needlessly delayed the first authed screen.
      const [storedUser, storedProject] = await Promise.all([
        getUser(),
        getSelectedProject(),
      ]);

      if (storedUser) {
        setUser(storedUser);
        setIsAuthenticated(true);
        if (storedUser._id || storedUser.id) {
          setUserId(storedUser._id || storedUser.id);
        }

        // Restore the last selected project (an active shift may still override it).
        if (storedProject) {
          setSelectedProject(storedProject);
        }
      }

      projectHydratedRef.current = true;
      setIsLoading(false);
    };
    loadTokenAndUser();
  }, []);

  // Apply the admin-assigned language for this user (server `user.language`)
  // on every path that sets the user — hydration, login, code-login, refresh.
  // A no-op if the user has made their own in-app choice (that always wins) or
  // the locale isn't bundled yet.
  useEffect(() => {
    if (user?.language) {
      applyServerLanguage(user.language);
    }
  }, [user]);

  // Persist the selected project so it survives app restarts.
  useEffect(() => {
    if (!projectHydratedRef.current) {
      return;
    }

    if (selectedProject) {
      saveSelectedProject(selectedProject);
    } else {
      removeSelectedProject();
    }
  }, [selectedProject]);

  useEffect(() => {
    setUnauthorizedHandler(async () => {
      await removeToken();
      await removeRefreshToken();
      await removeUser();
      setIsAuthenticated(false);
      setIsLoading(false);
      setUserId(null);
      setUser(null);
      setSelectedProject(null);
    });

    return () => {
      setUnauthorizedHandler(null);
    };
  }, []);

  const updateStoredUser = async (userData) => {
    setUser(userData);
    await saveUser(userData);

    if (userData?._id || userData?.id) {
      setUserId(userData._id || userData.id);
    }
  };

  const fetchUserInfo = async (id) => {
    try {
      const userData = await userService.getInfo(id);
      await updateStoredUser(userData);
      setIsAuthenticated(true);
    } catch (error) {
      console.error("AuthContext: Failed to fetch user info:", error);
      await removeToken();
      await removeUser();
      setIsAuthenticated(false);
    }
  };

  const applyAuthSession = async ({
    access_token,
    refresh_token,
    user: userData,
  }) => {
    await saveToken(access_token);
    if (refresh_token) {
      await saveRefreshToken(refresh_token);
    }
    await saveUser(userData);

    const decodedToken = jwtDecode(access_token);
    // If a different user is signing in on this install, give them their own
    // onboarding (value tour + Kom igång) instead of inheriting the previous
    // user's "already seen" flags. No-op when the same user signs in again.
    await resetOnboardingForNewUser(decodedToken.sub || userData?.id);
    setUserId(decodedToken.sub);
    setUser(userData);
    setIsAuthenticated(true);
  };

  const login = async (email, password) => {
    try {
      setIsLoading(true);
      const data = await authService.login(email, password);
      await applyAuthSession(data);
      setIsLoading(false);
      return true;
    } catch (error) {
      console.error("AuthContext: Login failed:", error);
      setIsLoading(false);
      return false;
    }
  };

  // DEV only: `xcrun simctl openurl booted "byggexp://dev-login?json=<{email,
  // password}>"` signs the simulator in with seed credentials, so a session
  // lost to a token rotation doesn't need typing. Never in release builds.
  const loginRef = useRef(login);
  loginRef.current = login;
  useEffect(() => {
    if (!__DEV__) return undefined;
    const { Linking } = require("react-native");
    const subscription = Linking.addEventListener("url", ({ url }) => {
      const m = /dev-login\?json=(.*)$/.exec(url || "");
      if (!m) return;
      try {
        const { email, password } = JSON.parse(decodeURIComponent(m[1]));
        loginRef.current(email, password);
      } catch {
        /* malformed dev link */
      }
    });
    return () => subscription.remove();
  }, []);

  const magicLogin = async (code) => {
    try {
      setIsLoading(true);
      const data = await authService.magicLogin(code);
      await applyAuthSession(data);
      setIsLoading(false);
      return true;
    } catch (error) {
      console.error("AuthContext: Magic login failed:", error);
      setIsLoading(false);
      return false;
    }
  };

  // Ask the backend to email a fresh 6-digit sign-in code. Resolves true even
  // when the email isn't registered (the API never reveals that).
  const requestLoginCode = async (email) => {
    try {
      await authService.requestCode(email);
      return true;
    } catch (error) {
      console.error("AuthContext: Request login code failed:", error);
      return false;
    }
  };

  // Exchange the emailed 6-digit code for a session.
  const loginWithCode = async (email, code) => {
    try {
      setIsLoading(true);
      const data = await authService.codeLogin(email, code);
      await applyAuthSession(data);
      setIsLoading(false);
      return { success: true };
    } catch (error) {
      console.error("AuthContext: Code login failed:", error);
      setIsLoading(false);
      return {
        success: false,
        message: getApiErrorMessage(error, "Invalid or expired code"),
      };
    }
  };

  // Step 1: minimal sign-up (name/company + email). Does NOT sign in — the
  // account is created only after the user confirms and sets a password.
  const registerCompany = async ({ companyName, email }) => {
    try {
      setIsLoading(true);
      const data = await authService.registerCompany({ companyName, email });
      setIsLoading(false);
      return {
        success: true,
        email: data?.email || email,
        alreadyPending: !!data?.alreadyPending,
      };
    } catch (error) {
      console.error("AuthContext: Registration failed:", error);
      setIsLoading(false);
      return {
        success: false,
        message: getApiErrorMessage(error, "Registration failed"),
      };
    }
  };

  // "Forgot password": ask the backend to email a reset link. Resolves true even
  // when the email isn't registered (the API never reveals that).
  const requestPasswordReset = async (email) => {
    try {
      await authService.requestPasswordReset(email);
      return true;
    } catch (error) {
      console.error("AuthContext: Request password reset failed:", error);
      return false;
    }
  };

  const resendRegistrationCode = async (email) => {
    try {
      await authService.resendRegistration(email);
      return true;
    } catch (error) {
      console.error("AuthContext: Resend registration code failed:", error);
      return false;
    }
  };

  const logout = async () => {
    await authService.logout();
    await logUserActivity({
      category: "auth",
      type: "logout_requested",
      level: "info",
      message: "User logged out from the mobile app.",
      details: {
        userId,
      },
    }).catch((error) => {
      console.error("AuthContext: Failed to log logout activity:", error);
    });
    await unregisterPushToken().catch((error) => {
      console.error("AuthContext: Failed to unregister push token:", error);
    });
    // A running GPS trip and unsaved ended trips are this user's: stop and
    // forget them.
    await clearTripsOnLogout();
    await removeToken();
    await removeRefreshToken();
    await removeUser();
    setIsAuthenticated(false);
    setUserId(null);
    setUser(null);
    setSelectedProject(null);
  };

  // Role-check helpers (kept in sync with backend @Roles)
  const isWorker = () => user?.role === "worker";
  const isSuperAdmin = () => user?.role === "superadmin";
  const isProjectAdmin = () => user?.role === "projectAdmin";
  const isCompanyAdmin = () => user?.role === "companyAdmin";
  const canCreateProjects = () => checkCanCreateProjects(user?.role);
  const canManageProjects = () => checkCanManageProjects(user?.role);
  const canCreateTasks = () => checkCanCreateTasks(user?.role);
  const canManageTasks = () => checkCanManageTasks(user?.role);
  const canReopenTasks = () => checkCanReopenTasks(user?.role);
  const canCompleteTasks = () => checkCanCompleteTasks(user?.role);
  const canManageTools = () => checkCanManageTools(user?.role);
  const canManageWorkers = () => checkCanManageWorkers(user?.role);
  const canManageEmployees = () => checkCanManageEmployees(user?.role);
  const canManageDocuments = () => checkCanManageDocuments(user?.role);

  // Capability check against the effective permissions the backend attaches to
  // the user (role defaults ∪ granted − revoked). Falls back to role defaults
  // for sessions cached before the server started sending effectivePermissions.
  const hasPermission = (permission) => {
    if (user?.role === "superadmin" || user?.role === "companyAdmin")
      return true;
    const list = user?.effectivePermissions;
    if (Array.isArray(list)) return list.includes(permission);
    return false;
  };

  return (
    <AuthContext.Provider
      value={{
        isAuthenticated,
        isLoading,
        login,
        magicLogin,
        requestLoginCode,
        loginWithCode,
        registerCompany,
        resendRegistrationCode,
        requestPasswordReset,
        logout,
        userId,
        user,
        selectedProject,
        setSelectedProject,
        setIsAuthenticated,
        updateStoredUser,
        fetchUserInfo,
        isWorker,
        isSuperAdmin,
        isProjectAdmin,
        isCompanyAdmin,
        canCreateProjects,
        canManageProjects,
        canCreateTasks,
        canManageTasks,
        canReopenTasks,
        canCompleteTasks,
        canManageTools,
        canManageWorkers,
        canManageEmployees,
        canManageDocuments,
        hasPermission,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export default AuthContext;
