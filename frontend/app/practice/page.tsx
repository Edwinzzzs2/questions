"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { PageLayout } from "@/features/shared/components/PageLayout";
import { useUser } from "@/features/shared/contexts/UserContext";
import { startPractice } from "@/features/practice/api";
import { startWrongPractice } from "@/features/wrong-book/api";

const COUNT_OPTIONS = [5, 10, 15, 20];
const MODES = [
  { id: "random", label: "随机练习" },
  { id: "wrong", label: "错题练习" },
  { id: "custom", label: "自定义" },
] as const;
const RATIO_FIELDS = [
  { type: "single_choice", label: "单选题" },
  { type: "multiple_choice", label: "多选题" },
  { type: "short_answer", label: "问答题" },
] as const;
type PracticeMode = (typeof MODES)[number]["id"];

function allocateQuestions(count: number, ratios: string[]) {
  const weights = ratios.map(Number);
  const sum = weights.reduce((total, weight) => total + weight, 0);
  if (sum === 0 || weights.some((weight, index) =>
    ratios[index] === "" || !Number.isInteger(weight) || weight < 0 || weight > 100
  )) return null;

  const shares = weights.map((weight, index) => {
    const numerator = weight * count;
    return { index, count: Math.floor(numerator / sum), remainder: numerator % sum };
  });
  const remaining = count - shares.reduce((total, share) => total + share.count, 0);
  for (const share of [...shares].sort((a, b) => b.remainder - a.remainder).slice(0, remaining)) {
    share.count += 1;
  }
  return shares.map((share) => share.count);
}

export default function PracticeSetupPage() {
  const [selectedCount, setSelectedCount] = useState<number>(10);
  const [mode, setMode] = useState<PracticeMode>("random");
  const [ratios, setRatios] = useState(["7", "2", "1"]);
  const [loading, setLoading] = useState(false);
  const router = useRouter();
  const { user } = useUser();
  const allocation = allocateQuestions(selectedCount, ratios);

  const handleStart = async () => {
    if (!user || (mode === "custom" && !allocation)) return;
    const questionCounts = mode === "custom" && allocation ? {
      single_choice: allocation[0],
      multiple_choice: allocation[1],
      short_answer: allocation[2],
    } : undefined;
    setLoading(true);
    try {
      const res =
        mode === "wrong"
          ? await startWrongPractice(user.id, undefined, selectedCount)
          : await startPractice(user.id, selectedCount, questionCounts);
      if (res.total === 0) {
        alert(mode === "wrong" ? "错题本中没有可用题目" : "题库中没有可用题目");
      } else {
        sessionStorage.setItem(`quiz_${res.session_id}`, JSON.stringify(res.questions));
        const query = mode === "wrong" ? "&isWrongBook=1" : mode === "custom" ? "&mode=custom" : "";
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
      <div className="min-w-0 rounded-2xl border border-gray-100 bg-white p-4 shadow-sm sm:p-6">
        <div className="mb-6 grid grid-cols-3 gap-1 rounded-xl bg-slate-100 p-1" role="group" aria-label="练习模式">
          {MODES.map((option) => (
            <button
              key={option.id}
              onClick={() => setMode(option.id)}
              aria-pressed={mode === option.id}
              className={`min-h-10 rounded-lg px-1 text-sm font-medium transition-colors ${
                mode === option.id
                  ? "bg-white font-semibold text-primary shadow-sm"
                  : "text-slate-600 hover:bg-white/60"
              }`}
            >
              {option.label}
            </button>
          ))}
        </div>

        <h2 className="mb-3 text-sm font-semibold text-slate-800">
          {mode === "wrong" ? "选择错题练习数量（不足则返回全部错题）" : "选择练习数量"}
        </h2>

        <div className="grid grid-cols-4 gap-2" role="group" aria-label="题目数量">
          {COUNT_OPTIONS.map((count) => (
            <button
              key={count}
              onClick={() => setSelectedCount(count)}
              aria-pressed={selectedCount === count}
              className={`rounded-xl border py-2.5 text-slate-600 transition-colors ${
                selectedCount === count
                  ? "border-primary bg-blue-50 text-primary"
                  : "border-slate-200 hover:border-primary/40 hover:bg-slate-50"
              }`}
            >
              <span className="text-lg font-semibold tabular-nums">{count}</span>
              <span className="ml-0.5 text-xs">题</span>
            </button>
          ))}
        </div>

        {mode === "custom" && (
          <fieldset className="mt-6 min-w-0">
            <legend className="mb-3 text-sm font-semibold text-slate-800">题型比例</legend>
            <div className="grid grid-cols-3 gap-2 rounded-xl bg-slate-50 p-2.5">
              {RATIO_FIELDS.map(({ type, label }, index) => (
                <label key={type} className="min-w-0 text-center text-xs font-medium text-slate-700">
                  {label}
                  <input
                    className="mt-2 w-full rounded-lg border border-slate-200 bg-white px-1 py-2 text-center text-base font-semibold tabular-nums focus:border-primary"
                    type="number"
                    inputMode="numeric"
                    min={0}
                    max={100}
                    step={1}
                    value={ratios[index]}
                    onChange={(event) => {
                      const value = event.currentTarget.value;
                      setRatios((current) => current.map((ratio, i) => i === index ? value : ratio));
                    }}
                  />
                  <span className="mt-1.5 block font-normal text-slate-500" aria-live="polite">
                    {allocation ? `抽 ${allocation[index]} 题` : "—"}
                  </span>
                </label>
              ))}
            </div>
            {!allocation && (
              <p className="mt-2 text-sm text-error">请输入 0 到 100 的整数，至少一项大于 0。</p>
            )}
          </fieldset>
        )}

        <button
          onClick={handleStart}
          disabled={loading || !user || (mode === "custom" && !allocation)}
          className="mt-6 w-full rounded-xl bg-primary py-3.5 font-semibold text-white transition-colors hover:bg-primary-dark disabled:opacity-50"
        >
          {loading ? "加载中..." : "开启答题"}
        </button>
      </div>
    </PageLayout>
  );
}
