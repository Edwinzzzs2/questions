"use client";

import React, { useEffect, useMemo, useState } from "react";
import { useRouter, usePathname } from "next/navigation";
import { UserSwitcher } from "./UserSwitcher";
import { useUser } from "@/features/shared/contexts/UserContext";

interface SidebarProps {
  open: boolean;
  onClose: () => void;
}

const NAV_ITEMS = [
  { path: "/", label: "首页", icon: "🏠" },
  { path: "/practice", label: "开始练习", icon: "📖" },
  { path: "/question-banks", label: "题库", icon: "📚" },
  { path: "/wrong-book", label: "错题本", icon: "📝" },
  { path: "/review-queue", label: "待整理区", icon: "🗂️" },
  { path: "/settings/mcp", label: "MCP 设置", icon: "⚙️" },
];

const FONT_SCALE_KEY = "app_font_scale";
const FONT_SCALE_STEP = 0.1;
const MIN_FONT_SCALE = 0.9;
const MAX_FONT_SCALE = 1.3;
const DEFAULT_FONT_SCALE = 1;

export function Sidebar({ open, onClose }: SidebarProps) {
  const router = useRouter();
  const pathname = usePathname();
  const { user } = useUser();
  const [showSwitcher, setShowSwitcher] = useState(false);
  const [fontScale, setFontScale] = useState(DEFAULT_FONT_SCALE);

  useEffect(() => {
    if (open) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "";
    }
    return () => {
      document.body.style.overflow = "";
    };
  }, [open]);

  useEffect(() => {
    if (typeof window === "undefined") return;

    const saved = window.localStorage.getItem(FONT_SCALE_KEY);
    const parsed = saved ? Number(saved) : DEFAULT_FONT_SCALE;
    const normalized = Number.isFinite(parsed)
      ? Math.min(MAX_FONT_SCALE, Math.max(MIN_FONT_SCALE, Number(parsed.toFixed(1))))
      : DEFAULT_FONT_SCALE;

    setFontScale(normalized);
    document.documentElement.style.setProperty("--app-font-scale", String(normalized));
  }, []);

  const handleNav = (path: string) => {
    router.push(path);
    onClose();
  };

  const applyFontScale = (nextScale: number) => {
    const normalized = Math.min(
      MAX_FONT_SCALE,
      Math.max(MIN_FONT_SCALE, Number(nextScale.toFixed(1)))
    );

    setFontScale(normalized);

    if (typeof window !== "undefined") {
      window.localStorage.setItem(FONT_SCALE_KEY, String(normalized));
    }

    document.documentElement.style.setProperty("--app-font-scale", String(normalized));
  };

  const canDecrease = fontScale > MIN_FONT_SCALE;
  const canIncrease = fontScale < MAX_FONT_SCALE;

  const progressPercent = useMemo(() => {
    return ((fontScale - MIN_FONT_SCALE) / (MAX_FONT_SCALE - MIN_FONT_SCALE)) * 100;
  }, [fontScale]);

  const fontHint = useMemo(() => {
    if (fontScale <= MIN_FONT_SCALE) return "已到最小值";
    if (fontScale >= MAX_FONT_SCALE) return "已到最大值";
    return `${Math.round(MIN_FONT_SCALE * 100)}% - ${Math.round(MAX_FONT_SCALE * 100)}%`;
  }, [fontScale]);

  return (
    <>
      {open && (
        <div
          className="fixed inset-0 z-40 bg-black/30 backdrop-blur-sm transition-opacity"
          onClick={onClose}
        />
      )}

      <div
        className={`fixed top-0 right-0 z-50 h-full w-72 bg-white shadow-2xl transform transition-transform duration-300 ease-in-out flex flex-col ${
          open ? "translate-x-0" : "translate-x-full"
        }`}
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-full bg-primary flex items-center justify-center text-white font-bold text-sm">
              Q
            </div>
            <span className="text-lg font-semibold">QuizMaster</span>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 flex items-center justify-center rounded-full hover:bg-gray-100 transition-colors"
            aria-label="关闭"
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
              <line x1="18" y1="6" x2="6" y2="18" />
              <line x1="6" y1="6" x2="18" y2="18" />
            </svg>
          </button>
        </div>

        <nav className="flex-1 py-3 overflow-y-auto">
          {NAV_ITEMS.map((item) => {
            const isActive = pathname === item.path;
            return (
              <button
                key={item.path}
                onClick={() => handleNav(item.path)}
                className={`w-full flex items-center gap-3 px-5 py-3.5 text-left text-base transition-colors ${
                  isActive
                    ? "bg-primary text-white font-medium"
                    : "text-gray-700 hover:bg-gray-50"
                }`}
              >
                <span className="text-xl">{item.icon}</span>
                <span>{item.label}</span>
              </button>
            );
          })}

          <div className="px-4 pt-3 pb-2">
            <div className="rounded-2xl border border-gray-100 bg-gray-50/80 px-4 py-3 shadow-sm">
              <div className="flex items-center justify-between gap-3 mb-2">
                <div>
                  <div className="text-sm font-semibold text-gray-800">字体大小</div>
                  <div className="text-[11px] text-gray-500 mt-0.5">阅读更舒服一点</div>
                </div>
                <div className="shrink-0 px-2.5 py-1 rounded-full bg-white border border-blue-100 text-primary text-xs font-bold">
                  {Math.round(fontScale * 100)}%
                </div>
              </div>

              <div className="flex items-center gap-2.5">
                <button
                  onClick={() => applyFontScale(fontScale - FONT_SCALE_STEP)}
                  disabled={!canDecrease}
                  aria-label="缩小字体"
                  className="w-9 h-9 shrink-0 rounded-xl border border-gray-200 bg-white flex items-center justify-center text-gray-700 font-semibold hover:border-primary/30 hover:text-primary hover:bg-blue-50 disabled:opacity-40 disabled:hover:bg-white disabled:hover:text-gray-700 transition-all"
                >
                  A-
                </button>

                <div className="flex-1">
                  <div className="h-1.5 rounded-full bg-white border border-blue-100 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-blue-400 to-primary transition-all duration-200"
                      style={{ width: `${progressPercent}%` }}
                    />
                  </div>
                  <div className="mt-1.5 text-[11px] text-gray-400 font-medium text-center">
                    {fontHint}
                  </div>
                </div>

                <button
                  onClick={() => applyFontScale(fontScale + FONT_SCALE_STEP)}
                  disabled={!canIncrease}
                  aria-label="放大字体"
                  className="w-9 h-9 shrink-0 rounded-xl border border-blue-200 bg-white flex items-center justify-center text-primary font-semibold hover:bg-blue-50 hover:border-primary/40 disabled:opacity-40 disabled:hover:bg-white transition-all"
                >
                  A+
                </button>
              </div>
            </div>
          </div>
        </nav>

        <div className="border-t border-gray-100 px-5 py-4">
          <button
            onClick={() => setShowSwitcher(true)}
            className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl bg-gray-50 hover:bg-gray-100 transition-colors text-sm"
          >
            <div className="w-8 h-8 rounded-full bg-primary-light flex items-center justify-center text-white text-xs font-bold">
              {user?.nickname?.charAt(0) || "U"}
            </div>
            <div className="flex-1 text-left">
              <div className="font-medium text-gray-800">{user?.nickname || "加载中..."}</div>
              <div className="text-xs text-gray-400">点击切换用户</div>
            </div>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
              <path d="M9 18l6-6-6-6" />
            </svg>
          </button>
        </div>
      </div>

      <UserSwitcher open={showSwitcher} onClose={() => setShowSwitcher(false)} />
    </>
  );
}
