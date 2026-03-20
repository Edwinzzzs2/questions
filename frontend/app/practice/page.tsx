"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { PageLayout } from "@/features/shared/components/PageLayout";
import { apiFetch } from "@/features/shared/api";
import { useUser } from "@/features/shared/contexts/UserContext";

const COUNT_OPTIONS = [5, 10, 15, 20];

export default function PracticeSetupPage() {
  const [selectedCount, setSelectedCount] = useState<number>(10);
  const [loading, setLoading] = useState(false);
  const router = useRouter();
  const { user } = useUser();

  const handleStart = async () => {
    if (!user) return;
    setLoading(true);
    try {
      const res = await apiFetch<{ session_id: string; total: number; questions: any[] }>(
        "/practice/start",
        {
          method: "POST",
          body: JSON.stringify({ user_id: user.id, count: selectedCount }),
        }
      );
      if (res.total === 0) {
        alert("题库中没有可用题目");
      } else {
        sessionStorage.setItem(`quiz_${res.session_id}`, JSON.stringify(res.questions));
        router.push(`/quiz?sessionId=${res.session_id}`);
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
        <h2 className="text-xl font-bold text-gray-800 mb-6 text-center">
          选择练习数量
        </h2>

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
          {loading ? "加载中..." : "开始答题"}
        </button>
      </div>
    </PageLayout>
  );
}
