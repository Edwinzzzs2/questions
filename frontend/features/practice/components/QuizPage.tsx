"use client";

import React, { useEffect, useState } from "react";
import { useQuiz } from "../hooks/useQuiz";
import { getQuestionTypeLabel } from "../utils";
import { Question } from "../api";
import { useRouter } from "next/navigation";
import { useUser } from "@/features/shared/contexts/UserContext";
import { addToReviewQueue } from "@/features/review-queue/api";

function parseOptionString(opt: string, index: number): { letter: string; text: string } {
  const defaultLetter = String.fromCharCode(65 + index);
  const match = opt.match(/^([A-Z])[\.\s、]+(.*)$/);
  if (match) {
    return { letter: match[1], text: match[2].trim() };
  }
  return { letter: defaultLetter, text: opt };
}

interface QuizPageProps {
  sessionId: string;
  isWrongBook?: boolean;
  isCustom?: boolean;
  initialIndex?: number;
}

export function QuizPage({ sessionId, isWrongBook = false, isCustom = false, initialIndex = 0 }: QuizPageProps) {
  const router = useRouter();
  const { user } = useUser();
  const [questions, setQuestions] = useState<Question[]>([]);
  const [loading, setLoading] = useState(true);
  const [timer, setTimer] = useState(0);
  const [queuedQuestionIds, setQueuedQuestionIds] = useState<Record<string, boolean>>({});
  const [savingQuestionId, setSavingQuestionId] = useState<string | null>(null);

  // Load questions from localStorage mechanism or API if we had one.
  // Wait, in this architecture, PracticeSetup redirects to /quiz?sessionId=...
  // but we need the questions. The API response for /practice/start returns the questions.
  // Let's pass the initial questions array from the page layer, or fetch it here.
  // Actually, /practice/start *is* the only place returning questions for random practice.
  // To avoid reloading issues, PracticeSetup should perhaps pass questions down or stash them.
  // Let's stash them in sessionStorage in PracticeSetup, then read here.
  useEffect(() => {
    try {
      const stored = sessionStorage.getItem(`quiz_${sessionId}`);
      if (stored) {
        setQuestions(JSON.parse(stored));
      } else {
        alert("找不到练习数据，请重新开始");
        router.push("/practice");
      }
    } catch {
      router.push("/practice");
    } finally {
      setLoading(false);
    }
  }, [sessionId, router]);

  useEffect(() => {
    const timerId = setInterval(() => setTimer((t) => t + 1), 1000);
    return () => clearInterval(timerId);
  }, []);

  const formatTime = (seconds: number) => {
    const m = Math.floor(seconds / 60).toString().padStart(2, "0");
    const s = (seconds % 60).toString().padStart(2, "0");
    return `${m}:${s}`;
  };

  const quiz = useQuiz(questions, sessionId, isWrongBook, initialIndex);

  if (loading) return <div className="p-4 text-center">加载中...</div>;
  if (questions.length === 0) return null;

  if (quiz.sessionFinished) {
    return (
      <div className="flex flex-col min-h-screen bg-[#f3f6f9]">
        <header className="flex items-center justify-between px-4 py-3 bg-white border-b border-gray-100">
          <button onClick={() => router.push("/")} className="text-gray-500 hover:text-gray-800">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
              <path d="M19 12H5M12 19l-7-7 7-7"/>
            </svg>
          </button>
          <div className="font-semibold text-lg">练习报告</div>
          <div className="w-8" />
        </header>
        <div className="p-6">
          <div className="bg-white rounded-2xl p-6 text-center shadow-sm">
            <div className="w-20 h-20 bg-green-50 text-success rounded-full flex items-center justify-center mx-auto mb-4">
               <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
                <polyline points="22 4 12 14.01 9 11.01" />
              </svg>
            </div>
            <h2 className="text-xl font-bold mb-2">练习完成</h2>
            <p className="text-gray-500 mb-6">本次用时 {formatTime(timer)}</p>
            
            <div className="grid grid-cols-2 gap-4 mb-8">
              <div className="bg-gray-50 p-4 rounded-xl">
                <div className="text-3xl font-bold text-gray-800">{quiz.summary.correct}</div>
                <div className="text-sm text-gray-500 mt-1">答对</div>
              </div>
              <div className="bg-gray-50 p-4 rounded-xl">
                <div className="text-3xl font-bold text-gray-800">{quiz.summary.wrong}</div>
                <div className="text-sm text-gray-500 mt-1">答错</div>
              </div>
            </div>

            <button
              onClick={() => router.push("/")}
              className="w-full bg-primary text-white font-medium py-3.5 rounded-xl hover:bg-primary-dark transition-colors"
            >
              返回首页
            </button>
          </div>
        </div>
      </div>
    );
  }

  const { currentQuestion: q, currentState: s } = quiz;
  if (!q) return null;

  const isShortAnswer = q.type === "short_answer";

  const handleAddToReviewQueue = async () => {
    if (!user || savingQuestionId === q.id) return;

    try {
      setSavingQuestionId(q.id);
      const result = await addToReviewQueue(user.id, q.id);
      setQueuedQuestionIds((prev) => ({ ...prev, [q.id]: true }));
      alert(result.already_exists ? "这道题已经在待整理区里了" : "已加入待整理区");
    } catch (err: any) {
      alert(err.message || "加入待整理区失败");
    } finally {
      setSavingQuestionId(null);
    }
  };

  const isQueued = Boolean(queuedQuestionIds[q.id]);

  const handleNextQuestion = () => {
    if (!s.submitted) {
      alert("当前题还没有确认答案，已为你跳过到下一题。");
    }
    quiz.goNext();
  };

  return (
    <div className="flex flex-col min-h-screen bg-[#f3f6f9] max-w-lg mx-auto relative">
      {/* Header */}
      <header className="sticky top-0 z-10 flex items-center justify-between px-4 py-3 bg-[#f3f6f9]">
        <button 
          onClick={() => {
            if (window.confirm("确定要退出当前练习吗？您的答题进度将会丢失。")) {
              router.push("/");
            }
          }} 
          className="text-gray-500 hover:text-gray-800"
        >
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
            <path d="M19 12H5M12 19l-7-7 7-7"/>
          </svg>
        </button>
        <div className="text-gray-600 font-medium">{formatTime(timer)}</div>
        <div className="font-semibold text-gray-800">
          <span className="text-xl">{quiz.currentIndex + 1}</span>
          <span className="text-gray-400 text-sm">/{questions.length}</span>
        </div>
      </header>

      {/* Progress Bar & Header */}
      <div className="px-4 mb-4">
        <div className="flex items-center justify-between mb-2">
          <span className="text-sm font-medium text-gray-700">
            {isWrongBook ? "错题练习" : isCustom ? "自定义" : "随机练习"}
          </span>
          <div className="flex items-center gap-2">
            <button
              onClick={handleAddToReviewQueue}
              disabled={!user || isQueued || savingQuestionId === q.id}
              className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold border transition-colors ${
                isQueued
                  ? "bg-amber-100 text-amber-700 border-amber-200"
                  : "bg-white text-gray-600 border-gray-200 hover:border-amber-300 hover:text-amber-600"
              } disabled:opacity-60`}
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill={isQueued ? "currentColor" : "none"} stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z" />
              </svg>
              {savingQuestionId === q.id ? "保存中..." : isQueued ? "已进待整理区" : "加入待整理区"}
            </button>
            <span className="px-2 py-0.5 bg-blue-50 text-primary text-[10px] font-bold rounded-sm border border-blue-100">
              {getQuestionTypeLabel(q.type)}
            </span>
          </div>
        </div>
        <div className="flex h-1.5 rounded-full overflow-hidden gap-0.5">
          {questions.map((_, idx) => {
            const state = quiz.answers[questions[idx].id];
            let bgColor = "bg-blue-100";
            if (state?.submitted) {
              bgColor = state.isCorrect ? "bg-success" : "bg-error";
            } else if (idx === quiz.currentIndex) {
              bgColor = "bg-primary";
            }
            return <div key={idx} className={`flex-1 ${bgColor}`} />;
          })}
        </div>
      </div>

      {/* Main Content Area */}
      <main className="flex-1 overflow-y-auto px-4 pb-36">
        {/* Question Content */}
        <div className="text-lg font-medium text-gray-800 leading-relaxed mb-8 mt-2 prose prose-blue">
          {q.content}
        </div>

        {/* Options / Input */}
        <div className="space-y-3">
          {isShortAnswer ? (
            <textarea
              value={s.userAnswer}
              onChange={(e) => quiz.setShortAnswer(e.target.value)}
              disabled={s.submitted}
              placeholder="请输入你的答案..."
              className="w-full min-h-[150px] p-4 rounded-xl border-2 border-transparent bg-white shadow-sm focus:border-primary focus:ring-0 outline-none resize-y transition-colors disabled:bg-gray-50 disabled:text-gray-500"
            />
          ) : (
            (q.options || []).map((opt, index) => {
              const { letter: displayLetter, text: displayText } = parseOptionString(opt, index);
              const isSelected = s.userAnswer.includes(displayLetter);
              
              let containerClass = "bg-white border-2 border-gray-100 hover:border-primary/40 hover:bg-blue-50/30 text-gray-700 shadow-sm";
              let letterClass = "bg-gray-100 text-gray-600 border border-gray-200 font-bold";
              let feedbackIcon: React.ReactNode = null;

              if (s.submitted) {
                const isCorrectOption = (s.correctAnswer || "").includes(displayLetter);
                if (isCorrectOption && isSelected) {
                  containerClass = "bg-green-50 border-2 border-green-300 text-green-900";
                  letterClass = "bg-success text-white border border-success font-bold";
                  feedbackIcon = (
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" className="text-success shrink-0"><path d="M20 6L9 17l-5-5"/></svg>
                  );
                } else if (isCorrectOption && !isSelected) {
                  containerClass = "bg-green-50 border-2 border-green-200 text-green-800";
                  letterClass = "bg-green-100 text-green-700 border border-green-300 font-bold";
                  feedbackIcon = (
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" className="text-success shrink-0"><path d="M20 6L9 17l-5-5"/></svg>
                  );
                } else if (isSelected && !isCorrectOption) {
                  containerClass = "bg-red-50 border-2 border-red-300 text-red-900";
                  letterClass = "bg-error text-white border border-error font-bold";
                  feedbackIcon = (
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" className="text-error shrink-0"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
                  );
                } else {
                  containerClass = "bg-gray-50 border-2 border-gray-100 text-gray-400";
                  letterClass = "bg-gray-100 text-gray-400 border border-gray-200 font-bold";
                }
              } else if (isSelected) {
                containerClass = "bg-primary/5 border-2 border-primary shadow-sm shadow-primary/10";
                letterClass = "bg-primary text-white border border-primary font-bold";
              }

              return (
                <button
                  key={`${displayLetter}-${index}`}
                  onClick={() => quiz.toggleOption(displayLetter)}
                  disabled={s.submitted}
                  className={`w-full flex items-center gap-3 p-4 rounded-xl text-left transition-all ${containerClass}`}
                >
                  <div className={`shrink-0 w-8 h-8 rounded-lg flex items-center justify-center text-sm transition-colors ${letterClass}`}>
                    {displayLetter}
                  </div>
                  <div className="flex-1 text-[15px] leading-snug text-gray-800">{displayText}</div>
                  {feedbackIcon}
                </button>
              );
            })
          )}
        </div>

        {/* Submit Button (if not submitted) */}
        {!s.submitted && (
          <button
            onClick={quiz.submitCurrent}
            disabled={s.userAnswer.length === 0}
            className={`w-full mt-8 py-3.5 font-bold rounded-xl transition-all ${
              s.userAnswer.length > 0
                ? "bg-primary text-white shadow-lg shadow-primary/30 hover:bg-primary-dark"
                : "bg-gray-100 text-gray-400 cursor-not-allowed"
            }`}
          >
            确认答案 {quiz.isMultiple && s.userAnswer.length > 0 ? `(${s.userAnswer.length} 项已选)` : ""}
          </button>
        )}

        {/* Feedback & Analysis */}
        {s.submitted && (
          <div className="mt-8 animate-fade-in pb-8">
            <div className={`flex items-center gap-2 font-bold text-lg mb-4 ${s.isCorrect ? "text-success" : "text-error"}`}>
              {s.isCorrect ? (
                <>
                  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
                    <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/>
                  </svg>
                  回答正确
                </>
              ) : (
                <>
                  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
                    <circle cx="12" cy="12" r="10"/><line x1="15" y1="9" x2="9" y2="15"/><line x1="9" y1="9" x2="15" y2="15"/>
                  </svg>
                  回答错误，正确答案：{s.correctAnswer}
                </>
              )}
            </div>
            
            <div className="bg-blue-50/50 rounded-2xl p-5 border border-blue-100">
              <h4 className="flex items-center gap-2 text-primary font-bold mb-3 text-sm">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
                  <path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/>
                </svg>
                解析
              </h4>
              <div className="text-gray-700 leading-relaxed text-sm whitespace-pre-wrap">
                {s.analysis || "暂无解析"}
              </div>
            </div>
          </div>
        )}
      </main>

      {/* Footer Navigation */}
      <footer className="fixed bottom-0 w-full max-w-lg bg-white/95 backdrop-blur-sm border-t border-gray-150 px-4 py-3.5 flex items-center justify-between z-20 shadow-[0_-4px_16px_rgba(0,0,0,0.06)] text-sm font-bold">
        <button
          onClick={quiz.goPrev}
          disabled={quiz.currentIndex === 0}
          className="flex items-center gap-1.5 text-gray-700 disabled:text-gray-300 disabled:opacity-50 hover:text-primary transition-colors py-2.5 px-4 rounded-xl hover:bg-gray-50"
        >
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><path d="M15 18l-6-6 6-6"/></svg>
          上一题
        </button>

        {quiz.currentIndex === questions.length - 1 ? (
          <button
            onClick={quiz.finish}
            disabled={quiz.isFinishing}
            className="flex items-center gap-2 bg-primary text-white py-2.5 px-6 rounded-full disabled:opacity-50 disabled:bg-gray-300 transition-all hover:bg-primary-dark shadow-md"
          >
            交卷
          </button>
        ) : (
          <button
            onClick={handleNextQuestion}
            className="flex items-center gap-1.5 text-primary hover:text-primary-dark transition-colors py-2.5 px-4 rounded-xl hover:bg-blue-50"
          >
            下一题
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><path d="M9 18l6-6-6-6"/></svg>
          </button>
        )}
      </footer>
    </div>
  );
}
