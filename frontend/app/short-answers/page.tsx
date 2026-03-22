"use client";

import React, { useEffect, useState } from "react";
import { PageLayout } from "@/features/shared/components/PageLayout";
import { ShortAnswerReview } from "@/features/short-answers/components/ShortAnswerReview";
import { fetchShortAnswers } from "@/features/short-answers/api";
import { Question } from "@/features/practice/api";
import { useRouter } from "next/navigation";
import { useUser } from "@/features/shared/contexts/UserContext";
import { getProgress } from "@/features/wrong-book/api";

export default function ShortAnswersPage() {
  const router = useRouter();
  const { user, loading: userLoading } = useUser();
  const [questions, setQuestions] = useState<Question[]>([]);
  const [initialIndex, setInitialIndex] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  useEffect(() => {
    if (userLoading) return;
    if (!user) {
      router.push("/");
      return;
    }

    setLoading(true);
    setError(false);
    
    Promise.all([
      fetchShortAnswers(),
      getProgress(user.id, "short_answer_review")
    ])
      .then(([qRes, pRes]) => {
        setQuestions(qRes);
        if (pRes.has_progress && pRes.current_index !== undefined) {
          setInitialIndex(Math.min(pRes.current_index, Math.max(0, qRes.length - 1)));
        }
      })
      .catch((err) => {
        console.error("加载简答题失败:", err);
        setError(true);
      })
      .finally(() => setLoading(false));
  }, [user, userLoading, router]);

  if (loading || userLoading) {
    return (
      <PageLayout title="简答速记" showBack onBack={() => router.push("/")}>
        <div className="flex items-center justify-center min-h-[50vh]">
          <div className="text-gray-400">正在加载简答题...</div>
        </div>
      </PageLayout>
    );
  }

  if (error) {
    return (
      <PageLayout title="简答速记" showBack onBack={() => router.push("/")}>
        <div className="flex flex-col items-center justify-center min-h-[50vh] text-center px-4">
          <div className="w-16 h-16 bg-red-50 text-error rounded-full flex items-center justify-center mb-4">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>
          </div>
          <h3 className="text-lg font-bold text-gray-800 mb-2">加载失败</h3>
          <p className="text-gray-500 mb-6 max-w-sm">
            无法获取简答题数据，请检查网络连接或确保后端服务已重启（由于新增了接口）。
          </p>
          <button onClick={() => window.location.reload()} className="px-6 py-2.5 bg-primary text-white font-medium rounded-xl hover:bg-primary-dark transition-colors">
            重试
          </button>
        </div>
      </PageLayout>
    );
  }

  return (
    <PageLayout title="简答速记" showBack onBack={() => router.push("/")}>
      <ShortAnswerReview 
        userId={user!.id}
        questions={questions} 
        initialIndex={initialIndex}
        onExit={() => router.push("/")} 
      />
    </PageLayout>
  );
}
