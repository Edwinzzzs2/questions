"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { PageLayout } from "@/features/shared/components/PageLayout";
import { useUser } from "@/features/shared/contexts/UserContext";
import { startPractice } from "@/features/practice/api";
import { startWrongPractice } from "@/features/wrong-book/api";

const COUNT_OPTIONS = [5, 10, 15, 20];
type PracticeMode = "random" | "wrong";

export default function PracticeSetupPage() {
  const [selectedCount, setSelectedCount] = useState<number>(10);
  const [mode, setMode] = useState<PracticeMode>("random");
  const [loading, setLoading] = useState(false);
  const router = useRouter();
  const { user } = useUser();

  const handleStart = async () => {
    if (!user) return;
    setLoading(true);
    try {
      const res =
        mode === "wrong"
          ? await startWrongPractice(user.id, undefined, selectedCount)
          : await startPractice(user.id, selectedCount);
      if (res.total === 0) {
        alert(mode === "wrong" ? "错题本中没有可用题目" : "题库中没有可用题目");
      } else {
        sessionStorage.setItem(`quiz_${res.session_id}`, JSON.stringify(res.questions));
        const query = mode === "wrong" ? `&isWrongBook=1` : "";
        router.push(`/quiz?sessionId=${res.session_id}${query}`);
      }
    } catch (err: any) {
      alert(err.message || "无法开始练习");
    } finally {
      setLoading(false);
    }
  };

  return (
    <PageLayout
      title="开始练习"
      showBack
      onBack={() => router.push("/")}
    >
      <div className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100 flex flex-col min-h-[50vh]">
        <h2 className="text-xl font-bold text-gray-800 mb-4 text-center">开始练习</h2>

        <div className="grid grid-cols-2 gap-3 mb-6">
          <button
            onClick={() => setMode("random")}
            className={`py-3 rounded-xl border-2 transition-all font-semibold ${
              mode === "random"
                ? "border-primary bg-primary-50 text-primary"
                : "border-gray-100 text-gray-600 hover:border-primary/30 hover:bg-gray-50"
            }`}
          >
            随机练习
          </button>
          <button
            onClick={() => setMode("wrong")}
            className={`py-3 rounded-xl border-2 transition-all font-semibold ${
              mode === "wrong"
                ? "border-primary bg-primary-50 text-primary"
                : "border-gray-100 text-gray-600 hover:border-primary/30 hover:bg-gray-50"
            }`}
          >
            错题练习
          </button>
        </div>

        <h3 className="text-base font-semibold text-gray-700 mb-4 text-center">
          {mode === "random" ? "选择练习数量" : "选择错题练习数量（不足则返回全部错题）"}
        </h3>

        <div className="grid grid-cols-2 gap-4 mb-auto">
          {COUNT_OPTIONS.map((count) => (
            <button
              key={count}
              onClick={() => setSelectedCount(count)}
              className={`py-4 rounded-xl border-2 transition-all font-semibold ${
                selectedCount === count
                  ? "border-primary bg-primary-50 text-primary scale-[1.02]"
                  : "border-gray-100 text-gray-600 hover:border-primary/30 hover:bg-gray-50 bg-white"
              }`}
            >
              <span className="text-2xl mr-1">{count}</span> 题
            </button>
          ))}
        </div>

        <button
          onClick={handleStart}
          disabled={loading || !user}
          className="w-full bg-primary text-white font-bold py-4 rounded-xl mt-8 shadow-md hover:bg-primary-dark transition-colors disabled:opacity-50 active:scale-[0.98]"
        >
          {loading ? "加载中..." : mode === "wrong" ? "开始错题练习" : "开始随机练习"}
        </button>
      </div>
    </PageLayout>
  );
}
