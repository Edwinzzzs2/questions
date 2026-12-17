"use client";

import React, { useEffect, useState } from "react";
import { PageLayout } from "@/features/shared/components/PageLayout";
import { useUser } from "@/features/shared/contexts/UserContext";
import { fetchStatsOverview, StatsOverview } from "../api";
import { useRouter } from "next/navigation";

export function HomePage() {
  const { user, loading: userLoading } = useUser();
  const router = useRouter();
  const [stats, setStats] = useState<StatsOverview | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (user?.id) {
      setLoading(true);
      fetchStatsOverview(user.id)
        .then(setStats)
        .catch(console.error)
        .finally(() => setLoading(false));
    }
  }, [user?.id]);

  if (userLoading) {
    return (
      <PageLayout showHeader={false}>
        <div className="flex items-center justify-center min-h-[50vh]">
          <div className="text-gray-400">正在生成用户信息...</div>
        </div>
      </PageLayout>
    );
  }

  return (
    <PageLayout showHeader={true}>
      <div className="space-y-6 pb-8">
        {/* Hero Card */}
        <div className="bg-primary rounded-2xl p-6 text-white shadow-lg relative overflow-hidden">
          <div className="relative z-10">
            <h1 className="text-2xl font-bold mb-2">{user?.nickname || "QuizMaster"}</h1>
            {loading ? (
              <div className="h-5 w-48 bg-white/20 rounded mt-2 mb-6 animate-pulse" />
            ) : (
              <div className="flex items-center gap-3 text-primary-100 text-[13px] mb-6 font-medium">
                <span className="flex items-center gap-1.5 bg-primary-dark/30 px-2.5 py-1 rounded-md border border-white/10 shadow-sm backdrop-blur-sm">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1 0-5H20" /></svg>
                  {stats?.bank_count || 0} 个题库
                </span>
                <span className="flex items-center gap-1.5 bg-primary-dark/30 px-2.5 py-1 rounded-md border border-white/10 shadow-sm backdrop-blur-sm">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" /><polyline points="14 2 14 8 20 8" /><line x1="16" y1="13" x2="8" y2="13" /><line x1="16" y1="17" x2="8" y2="17" /><polyline points="10 9 9 9 8 9" /></svg>
                  {stats?.total_questions || 0} 道题目
                </span>
              </div>
            )}
            <button
              onClick={() => router.push("/practice")}
              className="bg-white text-primary font-medium px-5 py-2.5 rounded-xl flex items-center gap-2 hover:bg-gray-50 transition-colors active:scale-95"
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
                <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
              </svg>
              开始练习
            </button>
          </div>
          {/* Decorative shapes */}
          <div className="absolute -right-8 -top-8 w-40 h-40 bg-white/10 rounded-full blur-2xl" />
          <div className="absolute right-12 -bottom-12 w-32 h-32 bg-white/10 rounded-full blur-xl" />
        </div>

        {/* Stats Row */}
        <div className="bg-white rounded-2xl p-5 shadow-sm border border-gray-100 grid grid-cols-4 divide-x divide-gray-100">
          <button
            type="button"
            onClick={() => router.push("/question-banks")}
            className="rounded-lg px-1 text-center hover:bg-blue-50"
          >
            <div className="text-primary mb-1 flex justify-center">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="12" cy="12" r="10" />
                <circle cx="12" cy="12" r="6" />
                <circle cx="12" cy="12" r="2" />
              </svg>
            </div>
            <div className="font-bold text-lg text-gray-800">
              {loading ? "-" : stats?.bank_count || 0}
            </div>
            <div className="text-[11px] text-gray-500 mt-0.5">题库</div>
          </button>
          <div className="text-center px-1">
            <div className="text-blue-500 mb-1 flex justify-center">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <polyline points="22 7 13.5 15.5 8.5 10.5 2 17" />
                <polyline points="16 7 22 7 22 13" />
              </svg>
            </div>
            <div className="font-bold text-lg text-gray-800">
              {loading ? "-" : stats?.answered_count || 0}
            </div>
            <div className="text-[11px] text-gray-500 mt-0.5">已答</div>
          </div>
          <div className="text-center px-1">
            <div className="text-success mb-1 flex justify-center">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6" />
                <path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18" />
                <path d="M4 22h16" />
                <path d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22" />
                <path d="M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22" />
                <path d="M18 2H6v7a6 6 0 0 0 12 0V2Z" />
              </svg>
            </div>
            <div className="font-bold text-lg text-gray-800">
              {loading ? "-" : `${stats?.accuracy || 0}%`}
            </div>
            <div className="text-[11px] text-gray-500 mt-0.5">正确率</div>
          </div>
          <div className="text-center px-1">
            <div className="text-warning mb-1 flex justify-center">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z" />
              </svg>
            </div>
            <div className="font-bold text-lg text-gray-800">
              {loading ? "-" : stats?.streak_days || 0}
              <span className="text-xs font-normal text-gray-500 ml-0.5">天</span>
            </div>
            <div className="text-[11px] text-gray-500 mt-0.5">连续</div>
          </div>
        </div>

        {/* Quick Actions */}
        <div>
          <h2 className="text-lg font-bold text-gray-800 mb-3 px-1">快速开始</h2>
          <div className="space-y-3">
            <button
              onClick={() => router.push("/practice")}
              className="w-full bg-white rounded-2xl p-4 shadow-sm border border-gray-100 flex items-center justify-between hover:bg-gray-50 transition-colors group"
            >
              <div className="flex items-center gap-4">
                <div className="w-10 h-10 rounded-xl bg-blue-50 text-primary flex items-center justify-center">
                  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
                    <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
                  </svg>
                </div>
                <div className="text-left">
                  <div className="text-base font-semibold text-gray-800">开始练习</div>
                  <div className="text-xs text-gray-500 mt-0.5">随机抽题，即时解析</div>
                </div>
              </div>
              <div className="text-gray-300 group-hover:text-primary transition-colors">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                  <polyline points="9 18 15 12 9 6" />
                </svg>
              </div>
            </button>

            <button
              onClick={() => router.push("/wrong-book")}
              className="w-full bg-white rounded-2xl p-4 shadow-sm border border-gray-100 flex items-center justify-between hover:bg-gray-50 transition-colors group"
            >
              <div className="flex items-center gap-4">
                <div className="w-10 h-10 rounded-xl bg-red-50 text-error flex items-center justify-center relative">
                  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
                    <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
                  </svg>
                  <div className="absolute inset-0 flex items-center justify-center pb-0.5">
                    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
                      <line x1="18" y1="6" x2="6" y2="18" />
                      <line x1="6" y1="6" x2="18" y2="18" />
                    </svg>
                  </div>
                </div>
                <div className="text-left">
                  <div className="text-base font-semibold text-gray-800">错题复习</div>
                  <div className="text-xs text-gray-500 mt-0.5">
                    巩固薄弱知识点，存有 <span className="text-error font-medium">{stats?.wrong_count || 0}</span> 题
                  </div>
                </div>
              </div>
              <div className="text-gray-300 group-hover:text-error transition-colors">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                  <polyline points="9 18 15 12 9 6" />
                </svg>
              </div>
            </button>

            <button
              onClick={() => router.push("/review-queue")}
              className="w-full bg-white rounded-2xl p-4 shadow-sm border border-gray-100 flex items-center justify-between hover:bg-gray-50 transition-colors group"
            >
              <div className="flex items-center gap-4">
                <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
                  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M3 7a2 2 0 0 1 2-2h5l2 2h7a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7z" />
                    <path d="M8 12h8" />
                  </svg>
                </div>
                <div className="text-left">
                  <div className="text-base font-semibold text-gray-800">待整理区</div>
                  <div className="text-xs text-gray-500 mt-0.5">
                    识别有问题的题先放这里，当前 <span className="text-amber-600 font-medium">{stats?.review_queue_count || 0}</span> 题
                  </div>
                </div>
              </div>
              <div className="text-gray-300 group-hover:text-amber-600 transition-colors">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                  <polyline points="9 18 15 12 9 6" />
                </svg>
              </div>
            </button>

            <button
              onClick={() => router.push("/short-answers")}
              className="w-full bg-white rounded-2xl p-4 shadow-sm border border-gray-100 flex items-center justify-between hover:bg-gray-50 transition-colors group"
            >
              <div className="flex items-center gap-4">
                <div className="w-10 h-10 rounded-xl bg-orange-50 text-orange-500 flex items-center justify-center">
                   <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" /><polyline points="14 2 14 8 20 8" /><line x1="16" y1="13" x2="8" y2="13" /><line x1="16" y1="17" x2="8" y2="17" /><polyline points="10 9 9 9 8 9" /></svg>
                </div>
                <div className="text-left">
                  <div className="text-base font-semibold text-gray-800">简答速记</div>
                  <div className="text-xs text-gray-500 mt-0.5">快速查阅所有简答题答案与解析</div>
                </div>
              </div>
              <div className="text-gray-300 group-hover:text-orange-500 transition-colors">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                  <polyline points="9 18 15 12 9 6" />
                </svg>
              </div>
            </button>

            <button
              onClick={() => router.push("/import")}
              className="w-full bg-white rounded-2xl p-4 shadow-sm border border-gray-100 flex items-center justify-between hover:bg-gray-50 transition-colors group"
            >
              <div className="flex items-center gap-4">
                <div className="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
                  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <line x1="12" y1="5" x2="12" y2="19"></line>
                    <line x1="5" y1="12" x2="19" y2="12"></line>
                  </svg>
                </div>
                <div className="text-left">
                  <div className="text-base font-semibold text-gray-800">导入题库</div>
                  <div className="text-xs text-gray-500 mt-0.5">上传 PDF，AI 一键生成</div>
                </div>
              </div>
              <div className="text-gray-300 group-hover:text-indigo-600 transition-colors">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                  <polyline points="9 18 15 12 9 6" />
                </svg>
              </div>
            </button>
          </div>
        </div>
      </div>
    </PageLayout>
  );
}
