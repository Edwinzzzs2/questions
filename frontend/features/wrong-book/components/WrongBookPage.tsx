"use client";

import React, { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { PageLayout } from "@/features/shared/components/PageLayout";
import { useUser } from "@/features/shared/contexts/UserContext";
import { MemoryMode } from "./MemoryMode";
import { FilterTabs } from "./FilterTabs";
import {
  fetchWrongBook,
  getProgress,
  startWrongPractice,
} from "../api";
import { getQuestionTypeLabel } from "@/features/practice/utils";

const COUNT_OPTIONS = [5, 10, 15, 20];

export function WrongBookPage() {
  const { user } = useUser();
  const router = useRouter();
  const [items, setItems] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterType, setFilterType] = useState<"all" | "single_choice" | "multiple_choice" | "true_false">("all");

  const [mode, setMode] = useState<"list" | "memory" | "practice">("list");
  const [memoryInitialIndex, setMemoryInitialIndex] = useState(0);
  const [practiceInitialIndex, setPracticeInitialIndex] = useState(0);
  const [showPracticePicker, setShowPracticePicker] = useState(false);
  const [selectedPracticeCount, setSelectedPracticeCount] = useState<number>(10);
  const [practiceStarting, setPracticeStarting] = useState(false);
  const [memoryChecking, setMemoryChecking] = useState(false);

  const [resumePrompt, setResumePrompt] = useState<{
    show: boolean;
    type: "memory" | "practice";
    index: number;
  }>({
    show: false,
    type: "memory",
    index: 0,
  });

  async function loadItems(type = filterType) {
    if (!user) return;
    setLoading(true);
    try {
      const data = await fetchWrongBook(user.id, type === "all" ? undefined : type);
      setItems(data.items || []);
    } catch (err) {
      console.error(err);
      setItems([]);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (!user) return;
    loadItems(filterType);
  }, [user, filterType]);

  const countsObj = useMemo(() => {
    const defaultCounts = {
      all: 0,
      single_choice: 0,
      multiple_choice: 0,
      true_false: 0,
    };
    if (filterType === "all") {
      const c = { ...defaultCounts };
      items.forEach((item) => {
        c.all += 1;
        if (item.type === "single_choice") c.single_choice += 1;
        if (item.type === "multiple_choice") c.multiple_choice += 1;
        if (item.type === "true_false") c.true_false += 1;
      });
      return c;
    }
    return defaultCounts;
  }, [items, filterType]);

  const startMemoryMode = (index = 0) => {
    setMemoryInitialIndex(index);
    setMode("memory");
  };

  const closeResumePrompt = () => {
    setResumePrompt((prev) => ({ ...prev, show: false }));
  };

  const handleMemoryButtonClick = async () => {
    if (!user) return;
    try {
      setMemoryChecking(true);
      const memProg = await getProgress(user.id, "wrong_book_memory");
      if (memProg.has_progress && memProg.current_index !== undefined && memProg.current_index > 0) {
        setResumePrompt({ show: true, type: "memory", index: memProg.current_index });
      } else {
        startMemoryMode(0);
      }
    } catch (err) {
      console.error(err);
      startMemoryMode(0);
    } finally {
      setMemoryChecking(false);
    }
  };

  const openPracticePicker = (index = 0) => {
    setPracticeInitialIndex(index);
    setSelectedPracticeCount(10);
    setShowPracticePicker(true);
  };

  const handleConfirmPractice = async () => {
    if (!user) return;
    try {
      setPracticeStarting(true);
      const res = await startWrongPractice(user.id, filterType, selectedPracticeCount);
      sessionStorage.setItem(`quiz_${res.session_id}`, JSON.stringify(res.questions));
      setShowPracticePicker(false);
      router.push(
        `/quiz?sessionId=${res.session_id}&isWrongBook=1&initialIndex=${practiceInitialIndex}`
      );
    } catch (err: any) {
      alert("启动练习失败: " + err.message);
    } finally {
      setPracticeStarting(false);
    }
  };

  const EmptyState = () => (
    <div className="flex flex-col items-center justify-center p-12 text-center bg-white rounded-2xl shadow-sm border border-gray-100 mt-4">
      <div className="w-24 h-24 bg-green-50 text-success rounded-full flex flex-col items-center justify-center mb-4 text-3xl shadow-inner">
        <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
          <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
          <polyline points="22 4 12 14.01 9 11.01" />
        </svg>
      </div>
      <h3 className="text-xl font-bold text-gray-800 mb-2">太棒了！</h3>
      <p className="text-gray-500 text-sm">错题本空空如也，继续保持</p>
    </div>
  );

  return (
    <PageLayout title="错题本" showBack onBack={() => router.push("/")}>
      {resumePrompt.show && mode === "list" && resumePrompt.type === "memory" && (
        <div
          className="fixed inset-0 z-50 bg-black/40 backdrop-blur-sm flex items-center justify-center p-5"
          onClick={closeResumePrompt}
        >
          <div
            className="bg-white rounded-[24px] p-6 w-full max-w-sm shadow-2xl animate-scale-up relative"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              onClick={closeResumePrompt}
              className="absolute top-4 right-4 w-8 h-8 rounded-full flex items-center justify-center text-gray-400 hover:text-gray-700 hover:bg-gray-100 transition-colors"
              aria-label="关闭弹窗"
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
                <path d="M18 6L6 18" />
                <path d="M6 6l12 12" />
              </svg>
            </button>

            <h3 className="font-bold text-xl mb-2 pr-10 text-gray-800">继续上次的进度？</h3>
            <p className="text-gray-500 mb-8 text-[15px] leading-relaxed">
              你上次在 <span className="font-bold text-primary px-1">提取记忆模式</span> 看到了第 {resumePrompt.index + 1} 题，是否跳转回去继续？
            </p>
            <div className="flex gap-3">
              <button
                onClick={() => {
                  closeResumePrompt();
                  startMemoryMode(0);
                }}
                className="flex-1 py-3.5 bg-gray-100/80 text-gray-600 font-bold rounded-xl hover:bg-gray-200 transition-colors"
              >
                重新开始
              </button>
              <button
                onClick={() => {
                  closeResumePrompt();
                  startMemoryMode(resumePrompt.index);
                }}
                className="flex-1 py-3.5 bg-primary text-white font-bold rounded-xl shadow-lg shadow-primary/30 hover:bg-primary-dark transition-colors"
              >
                继续上次
              </button>
            </div>
          </div>
        </div>
      )}

      {showPracticePicker && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-sm flex items-center justify-center p-5">
          <div className="bg-white rounded-[24px] p-6 w-full max-w-sm shadow-2xl animate-scale-up">
            <h3 className="font-bold text-xl mb-2 text-gray-800">选择练习题量</h3>
            <p className="text-gray-500 mb-5 text-[14px] leading-relaxed">
              可选 5 / 10 / 15 / 20 题，系统会从当前筛选下的错题中随机抽取；如果数量不足，则返回全部可用错题。
            </p>

            <div className="grid grid-cols-2 gap-3 mb-6">
              {COUNT_OPTIONS.map((count) => (
                <button
                  key={count}
                  onClick={() => setSelectedPracticeCount(count)}
                  className={`py-4 rounded-xl border-2 transition-all font-semibold ${
                    selectedPracticeCount === count
                      ? "border-primary bg-primary-50 text-primary scale-[1.02]"
                      : "border-gray-100 text-gray-600 hover:border-primary/30 hover:bg-gray-50 bg-white"
                  }`}
                >
                  <span className="text-2xl mr-1">{count}</span> 题
                </button>
              ))}
            </div>

            <div className="flex gap-3">
              <button
                onClick={() => setShowPracticePicker(false)}
                disabled={practiceStarting}
                className="flex-1 py-3.5 bg-gray-100/80 text-gray-600 font-bold rounded-xl hover:bg-gray-200 transition-colors disabled:opacity-50"
              >
                取消
              </button>
              <button
                onClick={handleConfirmPractice}
                disabled={practiceStarting}
                className="flex-1 py-3.5 bg-primary text-white font-bold rounded-xl shadow-lg shadow-primary/30 hover:bg-primary-dark transition-colors disabled:opacity-50"
              >
                {practiceStarting ? "启动中..." : "开始练习"}
              </button>
            </div>
          </div>
        </div>
      )}

      {mode === "memory" ? (
        <MemoryMode
          userId={user?.id || ""}
          items={items}
          initialIndex={memoryInitialIndex}
          filterType={filterType}
          onExit={() => {
            setMode("list");
          }}
          onRefresh={() => loadItems(filterType)}
        />
      ) : (
        <div className="flex flex-col h-full -mx-4 px-4 pb-28">
          <div className="sticky top-0 z-10 bg-[var(--bg-gradient)] pt-2 pb-2">
            <FilterTabs
              activeType={filterType}
              onChange={(type) => setFilterType(type as "all" | "single_choice" | "multiple_choice" | "true_false")}
              counts={filterType === "all" ? countsObj : undefined}
            />
          </div>

          {loading ? null : items.length === 0 ? (
            <EmptyState />
          ) : (
            <>
              <div className="flex gap-3 my-5">
                <button
                  onClick={handleMemoryButtonClick}
                  disabled={loading || items.length === 0 || memoryChecking}
                  className="flex-1 bg-[#EEF5FF] border border-[#D6E6FF] text-[#0055FF] py-3.5 rounded-2xl font-bold shadow-sm hover:bg-[#E0EEFF] transition-all disabled:opacity-50 flex flex-col items-center justify-center gap-1"
                >
                  <div className="flex items-center gap-1.5 text-[15px]">
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
                      <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" /><circle cx="12" cy="12" r="3" />
                    </svg>
                    记忆模式背题
                  </div>
                  <span className="text-[11px] font-medium opacity-70">{memoryChecking ? "检查上次进度..." : "一题一析直接看"}</span>
                </button>
                <button
                  onClick={() => openPracticePicker(0)}
                  disabled={loading || items.length === 0}
                  className="flex-1 bg-[#F5F3FF] border border-[#E9D5FF] text-[#7C3AED] py-3.5 rounded-2xl font-bold shadow-sm hover:bg-[#EDE9FE] transition-all disabled:opacity-50 flex flex-col items-center justify-center gap-1"
                >
                  <div className="flex items-center gap-1.5 text-[15px]">
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
                      <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" /><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
                    </svg>
                    错题提取练
                  </div>
                  <span className="text-[11px] font-medium opacity-70">选择题量后随机抽题练习</span>
                </button>
              </div>

              <div className="space-y-3">
                {items.map((item, index) => (
                  <div
                    key={item.id}
                    className="bg-white rounded-2xl p-4 shadow-sm border border-gray-100 hover:border-primary/30 hover:shadow-md transition-all cursor-pointer group"
                    onClick={() => startMemoryMode(index)}
                  >
                    <div className="flex justify-between items-start mb-2.5">
                      <span className="text-[11px] font-bold text-primary bg-blue-50 border border-blue-100 px-2 py-0.5 rounded-md">
                        {getQuestionTypeLabel(item.type)}
                      </span>
                      <div className="flex items-center gap-1 text-[11px] text-error font-bold bg-red-50 px-2 py-0.5 rounded-md border border-red-100">
                        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z" /></svg>
                        错了 {item.wrong_count} 次
                      </div>
                    </div>
                    <div className="text-gray-800 font-medium line-clamp-2 text-[15px] leading-relaxed group-hover:text-primary transition-colors duration-200">
                      {item.content}
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      )}
    </PageLayout>
  );
}
