"use client";

import React, { useState, useEffect } from "react";
import { Question } from "@/features/practice/api";
import { saveProgress } from "@/features/wrong-book/api";

interface ShortAnswerReviewProps {
  userId: string;
  questions: Question[];
  initialIndex?: number;
  onExit: () => void;
}

export function ShortAnswerReview({ userId, questions, initialIndex = 0, onExit }: ShortAnswerReviewProps) {
  const [currentIndex, setCurrentIndex] = useState(initialIndex);

  useEffect(() => {
    saveProgress(userId, "short_answer_review", currentIndex).catch(console.error);
  }, [userId, currentIndex]);

  if (questions.length === 0) {
    return (
      <div className="flex flex-col h-[calc(100vh-130px)] max-w-lg mx-auto bg-white rounded-2xl shadow-sm border border-gray-100 items-center justify-center p-6 text-gray-500">
        没有找到简答题。
      </div>
    );
  }

  const currentItem = questions[currentIndex];

  const goNext = () => {
    if (currentIndex < questions.length - 1) setCurrentIndex((i) => i + 1);
  };

  const goPrev = () => {
    if (currentIndex > 0) setCurrentIndex((i) => i - 1);
  };

  return (
    <div className="flex flex-col h-[calc(100vh-130px)] max-w-lg mx-auto bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden relative">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-gray-50 bg-gray-50/50">
        <button onClick={onExit} className="text-gray-500 hover:text-gray-800 text-sm font-medium">
          返回首页
        </button>
        <div className="font-semibold text-gray-800">
          <span className="text-lg">{currentIndex + 1}</span>
          <span className="text-gray-400 text-sm">/{questions.length}</span>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto px-5 py-6">
        <div className="flex justify-between items-start mb-4">
          <div className="px-3 py-1 bg-blue-50 text-primary text-xs font-semibold rounded-md border border-blue-100">
            简答题
          </div>
        </div>

        <div className="prose prose-blue prose-p:my-1 text-gray-800 font-medium text-[16px] leading-relaxed mb-8">
          {currentItem.content}
        </div>

        <div className="bg-blue-50/50 rounded-2xl p-5 border border-blue-100 mb-6">
          <h4 className="flex items-center justify-between text-primary font-bold mb-3 text-sm">
            <span className="flex items-center gap-2">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
                <path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/>
              </svg>
              标准答案
            </span>
          </h4>
          <div className="text-gray-900 font-medium leading-relaxed text-[15px] whitespace-pre-wrap mb-4 bg-white p-3 rounded-xl border border-blue-50">
            {currentItem.answer || "暂无答案"}
          </div>

          <h4 className="flex items-center text-primary font-bold mb-3 text-sm mt-6">
            <span className="flex items-center gap-2">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
                <circle cx="12" cy="12" r="10"/><path d="M12 16v-4"/><path d="M12 8h.01"/>
              </svg>
              解析
            </span>
          </h4>
          <div className="text-gray-700 leading-relaxed text-[14px] whitespace-pre-wrap">
            {currentItem.analysis || "暂无解析"}
          </div>
        </div>
      </div>

      {/* Footer Nav */}
      <footer className="w-full bg-white border-t border-gray-100 px-4 py-3 flex items-center justify-between shadow-[0_-4px_12px_rgba(0,0,0,0.02)]">
        <button
          onClick={goPrev}
          disabled={currentIndex === 0}
          className="flex flex-col items-center justify-center text-gray-500 disabled:text-gray-300 disabled:opacity-50 hover:text-primary transition-colors p-2 rounded-xl hover:bg-gray-50 font-bold px-4"
        >
          <div className="flex items-center gap-1.5">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><path d="M15 18l-6-6 6-6"/></svg>
            上一题
          </div>
        </button>

        <button
          onClick={goNext}
          disabled={currentIndex === questions.length - 1}
          className="flex flex-col items-center justify-center text-primary disabled:text-gray-300 disabled:opacity-50 hover:text-primary-dark transition-colors p-2 rounded-xl hover:bg-blue-50 font-bold px-4"
        >
          <div className="flex items-center gap-1.5">
            下一题
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><path d="M9 18l6-6-6-6"/></svg>
          </div>
        </button>
      </footer>
    </div>
  );
}
