"use client";

import React, { useEffect, useState, useMemo } from "react";
import { PageLayout } from "@/features/shared/components/PageLayout";
import { FilterTabs } from "./FilterTabs";
import { MemoryMode } from "./MemoryMode";
import { useUser } from "@/features/shared/contexts/UserContext";
import { useRouter } from "next/navigation";
import {
  WrongBookItem,
  fetchWrongBook,
  getProgress,
  startWrongPractice,
  markMastered,
} from "../api";
import { getQuestionTypeLabel } from "@/features/practice/utils";

export function WrongBookPage() {
  const { user } = useUser();
  const router = useRouter();

  const [items, setItems] = useState<WrongBookItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterType, setFilterType] = useState("all");

  const [mode, setMode] = useState<"list" | "memory" | "practice">("list");
  const [memoryInitialIndex, setMemoryInitialIndex] = useState(0);

  const [resumePrompt, setResumePrompt] = useState<{
    show: boolean;
    type: "memory" | "practice";
    index: number;
  }>({ show: false, type: "memory", index: 0 });

  const loadItems = async (type: string) => {
    if (!user) return;
    setLoading(true);
    try {
      const res = await fetchWrongBook(user.id, type);
      setItems(res.items);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadItems(filterType);
  }, [user, filterType]);

  // Check progress on mount
  useEffect(() => {
    if (!user) return;
    async function checkResume() {
      if (!user) return;
      try {
        const memProg = await getProgress(user.id, "wrong_book_memory");
        if (memProg.has_progress && memProg.current_index && memProg.current_index > 0) {
          setResumePrompt({ show: true, type: "memory", index: memProg.current_index });
          return; // Show memory prompt first if both exist
        }
        const pracProg = await getProgress(user.id, "wrong_book_practice");
        if (pracProg.has_progress && pracProg.current_index && pracProg.current_index > 0) {
          setResumePrompt({ show: true, type: "practice", index: pracProg.current_index });
        }
      } catch (err) {
        console.error(err);
      }
    }
    checkResume();
  }, [user]);

  const countsObj = useMemo(() => {
    const defaultCounts = {
      all: 0,
      single_choice: 0,
      multiple_choice: 0,
      true_false: 0,
    };
    // If not filtered (all), we know total counts of everything from items array
    if (filterType === "all") {
      const c = { ...defaultCounts };
      items.forEach((item) => {
        c.all++;
        if (c[item.type as keyof typeof c] !== undefined) {
          (c as any)[item.type]++;
        }
      });
      return c;
    }
    return defaultCounts; // If filtered, the tabs might not show correct grand totals unless we fetch them separately, acceptable tradeoff
  }, [items, filterType]);

  const handleStartMemory = (index = 0) => {
    setMemoryInitialIndex(index);
    setMode("memory");
  };

  const handleStartPractice = async (index = 0) => {
    if (!user) return;
    try {
      const res = await startWrongPractice(user.id, filterType);
      sessionStorage.setItem(`quiz_${res.session_id}`, JSON.stringify(res.questions));
      router.push(`/quiz?sessionId=${res.session_id}&isWrongBook=1&initialIndex=${index}`);
    } catch (err: any) {
      alert("启动练习失败: " + err.message);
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
      {/* Resume Prompt Modal */}
      {resumePrompt.show && mode === "list" && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl p-6 w-full max-w-sm shadow-xl animate-scale-up">
            <h3 className="font-bold text-lg mb-2">继续上次的进度？</h3>
            <p className="text-gray-600 mb-6 text-sm">
              你上次在{resumePrompt.type === "memory" ? "提取记忆模式" : "错题提取练"}看到了第 {resumePrompt.index + 1} 题，是否跳转回去继续？
            </p>
            <div className="flex gap-3">
              <button
                onClick={() => setResumePrompt({ ...resumePrompt, show: false })}
                className="flex-1 py-2.5 bg-gray-100 text-gray-700 font-medium rounded-xl hover:bg-gray-200 transition-colors"
              >
                重新开始
              </button>
              <button
                onClick={() => {
                  setResumePrompt({ ...resumePrompt, show: false });
                  if (resumePrompt.type === "memory") {
                    handleStartMemory(resumePrompt.index);
                  } else {
                    handleStartPractice(resumePrompt.index);
                  }
                }}
                className="flex-1 py-2.5 bg-primary text-white font-medium rounded-xl hover:bg-primary-dark transition-colors"
              >
                跳转继续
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
          onExit={() => setMode("list")}
          onRefresh={() => loadItems(filterType)}
        />
      ) : (
        <div className="flex flex-col h-full -mx-4 px-4 pb-20">
          <div className="sticky top-0 z-10 bg-[var(--bg-gradient)] pt-2 pb-2">
             <FilterTabs
              activeType={filterType}
              onChange={setFilterType}
              counts={filterType === "all" ? countsObj : undefined}
            />
          </div>

          {!loading && items.length === 0 ? (
            <EmptyState />
          ) : (
            <>
              {/* Action Buttons */}
              <div className="flex gap-3 my-4">
                <button
                  onClick={() => handleStartMemory(0)}
                  disabled={loading || items.length === 0}
                  className="flex-1 bg-white border border-primary text-primary py-3 rounded-xl font-semibold hover:bg-primary-50 transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
                >
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                    <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/>
                  </svg>
                  记忆模式背题
                </button>
                <button
                  onClick={() => handleStartPractice(0)}
                  disabled={loading || items.length === 0}
                  className="flex-1 bg-primary text-white py-3 rounded-xl font-semibold shadow hover:bg-primary-dark transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
                >
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                    <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/>
                  </svg>
                  错题提取练
                </button>
              </div>

              {/* List */}
              <div className="space-y-3">
                {items.map((item, index) => (
                  <div
                    key={item.id}
                    className="bg-white rounded-xl p-4 shadow-sm border border-gray-100 hover:border-primary/20 transition-colors cursor-pointer"
                    onClick={() => handleStartMemory(index)}
                  >
                    <div className="flex justify-between items-start mb-2">
                       <span className="text-xs font-semibold text-gray-500 bg-gray-100 px-2 py-0.5 rounded">
                          {getQuestionTypeLabel(item.type)}
                       </span>
                       <span className="text-[11px] text-error font-medium">错了 {item.wrong_count} 次</span>
                    </div>
                    <div className="text-gray-800 font-medium line-clamp-2 text-sm">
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
