"use client";

import React, { useCallback, useEffect, useState } from "react";
import { useUser } from "@/features/shared/contexts/UserContext";
import { apiFetch } from "@/features/shared/api";

interface UserSwitcherProps {
  open: boolean;
  onClose: () => void;
}

interface UserItem {
  id: string;
  nickname: string;
  created_at: string;
}

export function UserSwitcher({ open, onClose }: UserSwitcherProps) {
  const { user, switchUser } = useUser();
  const [users, setUsers] = useState<UserItem[]>([]);
  const [loading, setLoading] = useState(false);

  const fetchUsers = useCallback(async () => {
    setLoading(true);
    try {
      const data = await apiFetch<{ users: UserItem[] }>("/users");
      setUsers(data.users);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (open) fetchUsers();
  }, [open, fetchUsers]);

  const handleSelect = async (userId: string) => {
    await switchUser(userId);
    onClose();
  };

  const handleCreate = async () => {
    try {
      const data = await apiFetch<{ id: string }>("/users", { method: "POST" });
      await switchUser(data.id);
      onClose();
    } catch (err) {
      console.error(err);
    }
  };

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[60] flex items-end justify-center">
      <div className="absolute inset-0 bg-black/30" onClick={onClose} />
      <div className="relative z-10 w-full max-w-md bg-white rounded-t-2xl shadow-2xl max-h-[70vh] flex flex-col animate-slide-up">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100">
          <h3 className="text-base font-semibold">切换用户</h3>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
              <line x1="18" y1="6" x2="6" y2="18" />
              <line x1="6" y1="6" x2="18" y2="18" />
            </svg>
          </button>
        </div>

        {/* User list */}
        <div className="flex-1 overflow-y-auto px-4 py-3">
          {loading ? (
            <p className="text-center text-gray-400 py-8">加载中...</p>
          ) : (
            users.map((u) => (
              <button
                key={u.id}
                onClick={() => handleSelect(u.id)}
                className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl mb-2 transition-colors ${
                  user?.id === u.id
                    ? "bg-primary-100 border border-primary"
                    : "bg-gray-50 hover:bg-gray-100"
                }`}
              >
                <div className="w-10 h-10 rounded-full bg-primary flex items-center justify-center text-white font-bold">
                  {u.nickname.charAt(0)}
                </div>
                <div className="flex-1 text-left">
                  <div className="font-medium">{u.nickname}</div>
                  <div className="text-xs text-gray-400">
                    {u.created_at ? new Date(u.created_at).toLocaleDateString("zh-CN") : ""}
                  </div>
                </div>
                {user?.id === u.id && (
                  <span className="text-xs text-primary font-medium bg-primary-50 px-2 py-1 rounded-full">
                    当前
                  </span>
                )}
              </button>
            ))
          )}
        </div>

        {/* Create new */}
        <div className="px-4 py-3 border-t border-gray-100">
          <button
            onClick={handleCreate}
            className="w-full py-3 bg-primary text-white rounded-xl font-medium hover:bg-primary-dark transition-colors"
          >
            + 创建新用户
          </button>
        </div>
      </div>
    </div>
  );
}
