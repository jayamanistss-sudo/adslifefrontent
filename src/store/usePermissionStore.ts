import { create } from "zustand";
import { api, endpoints } from "../utils/api";

interface PermissionState {
  isSuperAdmin: boolean;
  permissions: Set<string>;
  // False until GET /admin/my-permissions resolves — sidebar/ProtectedRoute
  // must wait for this instead of assuming "no permissions" during the
  // brief window right after login, same reasoning as useUserStore's
  // authChecked flag.
  loaded: boolean;
  fetchPermissions: () => Promise<void>;
  can: (module: string, action: string) => boolean;
  reset: () => void;
}

export const usePermissionStore = create<PermissionState>((set, get) => ({
  isSuperAdmin: false,
  permissions: new Set(),
  loaded: false,

  fetchPermissions: async () => {
    try {
      const res = await api.get(endpoints.myPermissions);
      if (res.data.success) {
        const { isSuperAdmin, permissions } = res.data.data;
        set({ isSuperAdmin, permissions: new Set(permissions), loaded: true });
        return;
      }
    } catch {
      // ignore — fall through to a safe "no permissions" state
    }
    set({ isSuperAdmin: false, permissions: new Set(), loaded: true });
  },

  can: (module, action) => {
    const { isSuperAdmin, permissions } = get();
    return isSuperAdmin || permissions.has(`${module}:${action}`);
  },

  reset: () => set({ isSuperAdmin: false, permissions: new Set(), loaded: false }),
}));
