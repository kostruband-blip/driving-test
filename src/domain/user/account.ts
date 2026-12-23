/**
 * Extension points for the future personal account. There is no server yet, so the
 * only implementations say "not available" and the UI shows honest placeholders.
 */
export interface User {
  id: string;
  email: string;
}

export interface AuthService {
  isAvailable(): boolean;
  getCurrentUser(): Promise<User | null>;
}

export interface SyncService {
  isAvailable(): boolean;
  sync(): Promise<{ status: "unavailable" | "synced" }>;
}

export const unavailableAuth: AuthService = {
  isAvailable: () => false,
  getCurrentUser: async () => null,
};

export const unavailableSync: SyncService = {
  isAvailable: () => false,
  sync: async () => ({ status: "unavailable" }),
};
