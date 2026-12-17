"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { getQuestionTypeLabel } from "@/features/practice/utils";
import {
  BankQuestion,
  deleteBankQuestion,
  fetchBankQuestions,
  fetchQuestionBanks,
  QuestionBank,
} from "@/features/question-banks/api";
import { PageLayout } from "@/features/shared/components/PageLayout";

export default function QuestionBanksPage() {
  const router = useRouter();
  const [banks, setBanks] = useState<QuestionBank[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [questions, setQuestions] = useState<BankQuestion[]>([]);
  const [loading, setLoading] = useState(true);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [revision, setRevision] = useState(0);
  const selected = banks.find((bank) => bank.id === selectedId);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");
    const request = selectedId
      ? fetchBankQuestions(selectedId).then((items) => {
          if (active) setQuestions(items);
        })
      : fetchQuestionBanks().then((items) => {
          if (active) setBanks(items);
        });

    request
      .catch((err: Error) => {
        if (active) setError(err.message || "加载失败");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [selectedId, revision]);

  function selectBank(id: string | null) {
    setQuestions([]);
    setError("");
    setLoading(true);
    setSelectedId(id);
  }

  async function removeQuestion(question: BankQuestion) {
    if (!selectedId || deletingId) return;
    const excerpt = question.content.slice(0, 60);
    if (!window.confirm(`确定删除这道题吗？\n\n${excerpt}\n\n相关答题、错题和待整理记录也会删除，此操作无法撤销。`)) {
      return;
    }

    setDeletingId(question.id);
    setError("");
    try {
      await deleteBankQuestion(selectedId, question.id);
      setQuestions((items) => items.filter((item) => item.id !== question.id));
    } catch (err) {
      setError(err instanceof Error ? err.message : "删除失败");
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <PageLayout
      title={selectedId ? "查看试卷" : "题库"}
      showBack
      onBack={() => {
        if (deletingId) return;
        if (selectedId) selectBank(null);
        else router.push("/");
      }}
    >
      <section className="space-y-3">
        <div className="rounded-2xl border border-gray-100 bg-white p-4 shadow-sm">
          <h2 className="break-words font-semibold text-slate-900">{selected?.name ?? "按试卷查看"}</h2>
          {selected && !loading && !error && (
            <p className="mt-1 text-sm text-slate-500">共 {questions.length} 题</p>
          )}
        </div>

        {loading && <p role="status" className="px-2 py-3 text-sm text-slate-500">加载中…</p>}
        {error && (
          <div role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-700">
            <p>{error}</p>
            <button className="mt-2 font-semibold underline" onClick={() => setRevision((value) => value + 1)}>
              重新加载
            </button>
          </div>
        )}

        {!loading && !selectedId && (
          banks.length ? (
            <ul className="space-y-2">
              {banks.map((bank) => (
                <li key={bank.id}>
                  <button
                    onClick={() => selectBank(bank.id)}
                    className="flex w-full items-center justify-between gap-3 rounded-xl border border-slate-100 bg-white p-4 text-left shadow-sm hover:border-primary/40"
                  >
                    <span className="min-w-0">
                      <span className="block break-words font-medium text-slate-800">{bank.name}</span>
                      {bank.updated_at && (
                        <time dateTime={bank.updated_at} className="mt-1 block text-xs text-slate-500">
                          更新于 {new Date(bank.updated_at).toLocaleString("zh-CN", { hour12: false })}
                        </time>
                      )}
                    </span>
                    <span className="shrink-0 text-sm text-slate-500">{bank.total_questions} 题 ›</span>
                  </button>
                </li>
              ))}
            </ul>
          ) : !error && <p className="px-2 py-3 text-sm text-slate-500">还没有导入试卷。</p>
        )}

        {!loading && selectedId && (
          questions.length ? (
            <ol className="space-y-3">
              {questions.map((question, index) => (
                <li key={question.id} className="rounded-2xl border border-slate-100 bg-white p-4 shadow-sm">
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-xs font-semibold text-primary">
                      第 {index + 1} 题 · {getQuestionTypeLabel(question.type)}
                    </span>
                    <button
                      disabled={deletingId !== null}
                      onClick={() => removeQuestion(question)}
                      className="rounded-lg px-2 py-2 text-sm font-medium text-red-700 hover:bg-red-50 disabled:opacity-50"
                      aria-label={deletingId === question.id ? `正在删除第 ${index + 1} 题` : `删除第 ${index + 1} 题`}
                    >
                      {deletingId === question.id ? "删除中…" : "删除"}
                    </button>
                  </div>
                  <p className="mt-1 whitespace-pre-wrap break-words font-medium text-slate-900">{question.content}</p>
                  {question.options.length > 0 && (
                    <ul className="mt-3 space-y-1 text-sm text-slate-700">
                      {question.options.map((option, optionIndex) => (
                        <li key={optionIndex} className="break-words">{option}</li>
                      ))}
                    </ul>
                  )}
                  <details className="mt-3 rounded-lg bg-slate-50 px-3 py-2 text-sm">
                    <summary className="cursor-pointer font-medium text-slate-700">查看答案与解析</summary>
                    <p className="mt-2 whitespace-pre-wrap break-words text-slate-800">{question.answer || "暂无答案"}</p>
                    {question.analysis && <p className="mt-2 whitespace-pre-wrap break-words text-slate-600">{question.analysis}</p>}
                  </details>
                </li>
              ))}
            </ol>
          ) : !error && <p className="px-2 py-3 text-sm text-slate-500">这份试卷暂无题目。</p>
        )}
      </section>
    </PageLayout>
  );
}
