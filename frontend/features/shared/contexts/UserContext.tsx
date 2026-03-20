"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";
import { apiFetch } from "@/features/shared/api";

interface UserInfo {
  id: string;
  nickname: string;
}

interface UserContextValue {
  user: UserInfo | null;
  loading: boolean;
  switchUser: (userId: string) => Promise<void>;
  refreshUser: () => Promise<void>;
}

const UserContext = createContext<UserContextValue>({
  user: null,
  loading: true,
  switchUser: async () => {},
  refreshUser: async () => {},
});

export function useUser() {
  return useContext(UserContext);
}

const STORAGE_KEY = "quizmaster_user_id";

export function UserProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<UserInfo | null>(null);
  const [loading, setLoading] = useState(true);

  const createNewUser = useCallback(async (): Promise<UserInfo> => {
    const data = await apiFetch<{ id: string; nickname: string }>(
      "/users",
      { method: "POST" }
    );
    localStorage.setItem(STORAGE_KEY, data.id);
    return { id: data.id, nickname: data.nickname };
  }, []);

  const loadUser = useCallback(async () => {
    setLoading(true);
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (stored) {
        try {
          const data = await apiFetch<{ id: string; nickname: string }>(
            `/users/${stored}`
          );
          setUser({ id: data.id, nickname: data.nickname });
        } catch {
          // User does not exist, create new one
          const newUser = await createNewUser();
          setUser(newUser);
        }
      } else {
        const newUser = await createNewUser();
        setUser(newUser);
      }
    } catch (err) {
      console.error("Failed to init user:", err);
    } finally {
      setLoading(false);
    }
  }, [createNewUser]);

  useEffect(() => {
    loadUser();
  }, [loadUser]);

  const switchUser = useCallback(async (userId: string) => {
    try {
      const data = await apiFetch<{ id: string; nickname: string }>(
        `/users/${userId}`
      );
      localStorage.setItem(STORAGE_KEY, data.id);
      setUser({ id: data.id, nickname: data.nickname });
    } catch (err) {
      console.error("Switch user failed:", err);
    }
  }, []);

  return (
    <UserContext.Provider
      value={{ user, loading, switchUser, refreshUser: loadUser }}
    >
      {children}
    </UserContext.Provider>
  );
}
