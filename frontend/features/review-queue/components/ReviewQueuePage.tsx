"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { PageLayout } from "@/features/shared/components/PageLayout";
import { useUser } from "@/features/shared/contexts/UserContext";
import { getQuestionTypeLabel } from "@/features/practice/utils";
import {
  deleteAllReviewQueueQuestions,
  fetchReviewQueue,
  removeFromReviewQueue,
  ReviewQueueItem,
} from "../api";

export function ReviewQueuePage() {
  const { user, loading: userLoading } = useUser();
  const router = useRouter();
  const [items, setItems] = useState<ReviewQueueItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [removingQuestionId, setRemovingQuestionId] = useState<string | null>(null);
  const [deletingAll, setDeletingAll] = useState(false);

  const loadItems = async () => {
    if (!user) return;

    setLoading(true);
    try {
      const data = await fetchReviewQueue(user.id);
      setItems(data.items || []);
    } catch (error) {
      console.error(error);
      setItems([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (userLoading) return;
    if (!user) {
      router.push("/");
      return;
    }
    loadItems();
  }, [user, userLoading, router]);

  const handleRemove = async (questionId: string) => {
    if (!user) return;

    try {
      setRemovingQuestionId(questionId);
      await removeFromReviewQueue(user.id, questionId);
      setItems((prev) => prev.filter((item) => item.question_id !== questionId));
    } catch (error: any) {
      alert(error.message || "移出待整理区失败");
    } finally {
      setRemovingQuestionId(null);
    }
  };

  const handleDeleteAll = async () => {
    if (!user || items.length === 0) return;

    const confirmed = window.confirm(
      `确认彻底删除待整理区里的 ${items.length} 道原题吗？这会同时从题库、错题本和相关记录中移除，且无法恢复。`
    );
    if (!confirmed) return;

    try {
      setDeletingAll(true);
      const result = await deleteAllReviewQueueQuestions(user.id);
      alert(`已彻底删除 ${result.deleted_count} 道题目。`);
      setItems([]);
    } catch (error: any) {
      alert(error.message || "批量删除失败");
    } finally {
      setDeletingAll(false);
    }
  };

  const EmptyState = () => (
    <div className="flex flex-col items-center justify-center p-12 text-center bg-white rounded-2xl shadow-sm border border-gray-100 mt-4">
      <div className="w-24 h-24 bg-amber-50 text-amber-500 rounded-full flex items-center justify-center mb-4 shadow-inner">
        <svg width="38" height="38" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
          <path d="M8 9h8" />
          <path d="M8 13h5" />
        </svg>
      </div>
      <h3 className="text-xl font-bold text-gray-800 mb-2">还没有待整理题目</h3>
      <p className="text-gray-500 text-sm">练习时点一下收藏图标，识别有问题的题目就会进到这里</p>
    </div>
  );

  return (
    <PageLayout title="待整理区" showBack onBack={() => router.push("/")}>
      {loading || userLoading ? (
        <div className="flex items-center justify-center min-h-[50vh] text-gray-400">
          正在加载待整理题目...
        </div>
      ) : items.length === 0 ? (
        <EmptyState />
      ) : (
        <div className="space-y-4 pb-24">
          <div className="bg-gradient-to-br from-amber-50 via-white to-red-50 rounded-3xl border border-amber-100 p-5 shadow-sm">
            <div className="flex items-start justify-between gap-4">
              <div>
                <div className="text-sm font-semibold text-amber-700 mb-1">待整理清单</div>
                <div className="text-3xl font-bold text-gray-900">{items.length}</div>
                <div className="text-sm text-gray-500 mt-1">
                  这里的题目可以继续人工确认，确认有误后再统一彻底删除
                </div>
              </div>
              <button
                onClick={handleDeleteAll}
                disabled={deletingAll}
                className="shrink-0 px-4 py-3 rounded-2xl bg-red-500 text-white font-bold shadow-lg shadow-red-200 hover:bg-red-600 transition-colors disabled:opacity-50"
              >
                {deletingAll ? "删除中..." : "一键删除全部原题"}
              </button>
            </div>
          </div>

          <div className="space-y-3">
            {items.map((item) => (
              <div
                key={item.id}
                className="bg-white rounded-2xl p-4 shadow-sm border border-gray-100"
              >
                <div className="flex items-start justify-between gap-3 mb-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[11px] font-bold text-primary bg-blue-50 border border-blue-100 px-2 py-0.5 rounded-md">
                      {getQuestionTypeLabel(item.type)}
                    </span>
                    {item.in_wrong_book && (
                      <span className="text-[11px] font-bold text-error bg-red-50 border border-red-100 px-2 py-0.5 rounded-md">
                        错题本中 {item.wrong_count} 次
                      </span>
                    )}
                  </div>
                  <button
                    onClick={() => handleRemove(item.question_id)}
                    disabled={removingQuestionId === item.question_id}
                    className="text-sm text-gray-500 hover:text-gray-800 transition-colors disabled:opacity-50"
                  >
                    {removingQuestionId === item.question_id ? "移出中..." : "移出待整理"}
                  </button>
                </div>

                <div className="text-gray-800 font-medium text-[15px] leading-relaxed whitespace-pre-wrap mb-4">
                  {item.content}
                </div>

                <div className="bg-gray-50 rounded-2xl border border-gray-100 p-4 space-y-3">
                  <div>
                    <div className="text-xs font-bold text-gray-500 mb-1">答案</div>
                    <div className="text-sm text-gray-800 whitespace-pre-wrap">
                      {item.answer || "暂无答案"}
                    </div>
                  </div>
                  <div>
                    <div className="text-xs font-bold text-gray-500 mb-1">解析</div>
                    <div className="text-sm text-gray-700 whitespace-pre-wrap">
                      {item.analysis || "暂无解析"}
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </PageLayout>
  );
}
