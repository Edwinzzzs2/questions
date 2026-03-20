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
  const [currentIndex, setCurrentIndex] = useState(initialIndex);
  const [removingId, setRemovingId] = useState<string | null>(null);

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
          <div className="text-xs text-error bg-red-50 px-2 py-1 rounded-md font-medium">
            做错 {currentItem.wrong_count} 次
          </div>
        </div>

        <div className="prose prose-blue prose-p:my-1 text-gray-800 font-medium text-lg leading-relaxed mb-6">
          {currentItem.content}
        </div>

        {currentItem.type !== "short_answer" && (
          <div className="space-y-3 mb-8">
            {currentItem.options.map((opt, index) => {
              const { letter: displayLetter, text } = parseOptionString(opt, index);
              const isCorrect = (currentItem.answer || "").includes(displayLetter);

              let containerClass = "bg-gray-50 border border-transparent opacity-70";
              let letterClass = "bg-white text-gray-400";

              if (isCorrect) {
                containerClass = "bg-green-50 border border-green-200 text-green-800 opacity-100";
                letterClass = "bg-success text-white ring-2 ring-green-100";
              }

              return (
                <div
                  key={`${displayLetter}-${index}`}
                  className={`w-full flex items-start gap-3 p-3.5 rounded-xl text-left transition-all ${containerClass}`}
                >
                  <div
                    className={`shrink-0 w-7 h-7 rounded-full flex items-center justify-center font-bold text-xs ${letterClass}`}
                  >
                    {displayLetter}
                  </div>
                  <div className="pt-1 text-sm">{text || opt}</div>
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
              <span className="text-gray-800 font-semibold bg-white px-2 py-0.5 rounded shadow-sm">
                正确答案：{currentItem.answer}
              </span>
            )}
          </h4>
          <div className="text-gray-700 leading-relaxed text-sm whitespace-pre-wrap">
            {currentItem.analysis || "暂无解析"}
          </div>
        </div>
      </div>

      {/* Footer Nav */}
      <footer className="w-full bg-white border-t border-gray-100 px-4 py-3 flex items-center justify-between shadow-[0_-4px_12px_rgba(0,0,0,0.02)]">
        <button
          onClick={goPrev}
          disabled={currentIndex === 0}
          className="flex items-center gap-1 text-gray-500 disabled:text-gray-300 disabled:opacity-50 hover:text-gray-800 transition-colors p-2 rounded hover:bg-gray-50"
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M15 18l-6-6 6-6"/></svg>
        </button>

        <button
          onClick={() => handleMaster(currentItem.id)}
          className="text-success hover:text-green-700 font-medium px-4 py-2 rounded-full hover:bg-green-50 transition-colors border border-green-200"
        >
          标记已掌握
        </button>

        <button
          onClick={goNext}
          disabled={currentIndex === items.length - 1}
          className="flex items-center gap-1 text-primary disabled:text-gray-300 disabled:opacity-50 hover:text-primary-dark transition-colors p-2 rounded hover:bg-blue-50"
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M9 18l6-6-6-6"/></svg>
        </button>
      </footer>
    </div>
  );
}
