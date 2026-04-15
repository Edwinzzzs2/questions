"use client";

import React, { useEffect, useState, useCallback } from "react";
import { WrongBookItem, markMastered, saveProgress } from "../api";
import { getQuestionTypeLabel } from "@/features/practice/utils";

interface MemoryModeProps {
  userId: string;
  items: WrongBookItem[];
  initialIndex: number;
  filterType: string;
  onExit: () => void;
  onRefresh: () => void;
}

function parseOptionString(opt: string, index: number): { letter: string; text: string } {
  const defaultLetter = String.fromCharCode(65 + index);
  const match = opt.match(/^([A-Z])[\.\s、]+(.*)$/);
  if (match) {
    return { letter: match[1], text: match[2].trim() };
  }
  return { letter: defaultLetter, text: opt };
}

export function MemoryMode({
  userId,
  items,
  initialIndex,
  filterType,
  onExit,
  onRefresh,
}: MemoryModeProps) {
  const [currentIndex, setCurrentIndex] = useState(
    Math.min(initialIndex, Math.max(0, items.length - 1))
  );
  const [removingId, setRemovingId] = useState<string | null>(null);

  useEffect(() => {
    setCurrentIndex(Math.min(initialIndex, Math.max(0, items.length - 1)));
  }, [initialIndex, items.length]);

  // Auto-save progress on index change
  useEffect(() => {
    saveProgress(userId, "wrong_book_memory", currentIndex, undefined, filterType).catch(
      console.error
    );
  }, [userId, currentIndex, filterType]);

  const goNext = () => {
    if (currentIndex < items.length - 1) setCurrentIndex((i) => i + 1);
  };

  const goPrev = () => {
    if (currentIndex > 0) setCurrentIndex((i) => i - 1);
  };

  const handleMaster = async (questionId: string) => {
    if (!window.confirm("确认已完全掌握并从错题本中移除该题？")) return;
    try {
      setRemovingId(questionId);
      await markMastered(userId, questionId);
      // Wait for animation
      setTimeout(() => {
        setRemovingId(null);
        onRefresh();
        if (currentIndex >= items.length - 1 && currentIndex > 0) {
          setCurrentIndex((i) => i - 1);
        }
      }, 300);
    } catch (err) {
      alert("操作失败");
      setRemovingId(null);
    }
  };

  if (items.length === 0) return null;

  const currentItem = items[currentIndex];

  return (
    <div className="flex flex-col h-[calc(100vh-130px)] max-w-lg mx-auto bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden relative">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-gray-50 bg-gray-50/50">
        <button onClick={onExit} className="text-gray-500 hover:text-gray-800 text-sm font-medium">
          退回列表
        </button>
        <div className="font-semibold text-gray-800">
          <span className="text-lg">{currentIndex + 1}</span>
          <span className="text-gray-400 text-sm">/{items.length}</span>
        </div>
      </div>

      <div
        className={`flex-1 overflow-y-auto px-5 py-6 transition-opacity duration-300 ${
          removingId === currentItem.id ? "opacity-0 scale-95" : "opacity-100"
        }`}
      >
        <div className="flex justify-between items-start mb-4">
          <div className="px-3 py-1 bg-blue-50 text-primary text-xs font-semibold rounded-md border border-blue-100">
            {getQuestionTypeLabel(currentItem.type)}
          </div>
          <div className="flex items-center gap-1 text-[11px] text-error bg-red-50 px-2 py-0.5 rounded-md font-bold border border-red-100">
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z"/></svg>
            做错 {currentItem.wrong_count} 次
          </div>
        </div>

        <div className="prose prose-blue prose-p:my-1 text-gray-800 font-medium text-[16px] leading-relaxed mb-6">
          {currentItem.content}
        </div>

        {currentItem.type !== "short_answer" && (
          <div className="space-y-3 mb-8">
            {currentItem.options.map((opt, index) => {
              const { letter: displayLetter, text } = parseOptionString(opt, index);
              const isCorrect = (currentItem.answer || "").includes(displayLetter);

              let containerClass = "bg-gray-50 border-2 border-gray-100 text-gray-400";
              let letterClass = "bg-gray-100 text-gray-400 border border-gray-200 font-bold";
              let feedbackIcon: React.ReactNode = null;

              if (isCorrect) {
                containerClass = "bg-green-50 border-2 border-green-300 text-green-900";
                letterClass = "bg-success text-white border border-success font-bold";
                feedbackIcon = (
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" className="text-success shrink-0"><path d="M20 6L9 17l-5-5"/></svg>
                );
              }

              return (
                <div
                  key={`${displayLetter}-${index}`}
                  className={`w-full flex items-center gap-3 p-4 rounded-xl text-left transition-all ${containerClass}`}
                >
                  <div
                    className={`shrink-0 w-8 h-8 rounded-lg flex items-center justify-center text-sm transition-colors ${letterClass}`}
                  >
                    {displayLetter}
                  </div>
                  <div className="flex-1 text-[15px] leading-snug">{text || opt}</div>
                  {feedbackIcon}
                </div>
              );
            })}
          </div>
        )}

        <div className="bg-blue-50/50 rounded-2xl p-5 border border-blue-100 mb-6">
          <h4 className="flex items-center justify-between text-primary font-bold mb-3 text-sm">
            <span className="flex items-center gap-2">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
                <path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/>
              </svg>
              答案与解析
            </span>
            {currentItem.type === "short_answer" && (
              <span className="text-gray-800 font-semibold bg-white px-2 py-0.5 rounded shadow-sm border border-gray-100">
                正确答案：{currentItem.answer}
              </span>
            )}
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
          className="flex flex-col items-center justify-center text-gray-500 disabled:text-gray-300 disabled:opacity-50 hover:text-gray-800 transition-colors p-2 rounded-xl hover:bg-gray-50 min-w-[64px]"
        >
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M15 18l-6-6 6-6"/></svg>
        </button>

        <button
          onClick={() => handleMaster(currentItem.id)}
          className="flex flex-1 mx-4 max-w-[200px] items-center justify-center gap-2 text-success hover:text-white font-bold px-4 py-3 rounded-xl bg-green-50 hover:bg-success transition-all border border-green-200 hover:border-success shadow-sm"
        >
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>
          已掌握，移出
        </button>

        <button
          onClick={goNext}
          disabled={currentIndex === items.length - 1}
          className="flex flex-col items-center justify-center text-primary disabled:text-gray-300 disabled:opacity-50 hover:text-primary-dark transition-colors p-2 rounded-xl hover:bg-blue-50 min-w-[64px]"
        >
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M9 18l6-6-6-6"/></svg>
        </button>
      </footer>
    </div>
  );
}
