"use client";

import React from "react";

interface FilterTabsProps {
  activeType: string;
  onChange: (type: string) => void;
  counts?: Record<string, number>;
}

const TABS = [
  { id: "all", label: "全部" },
  { id: "single_choice", label: "单选题" },
  { id: "multiple_choice", label: "多选题" },
  { id: "true_false", label: "判断题" },
];

export function FilterTabs({ activeType, onChange, counts }: FilterTabsProps) {
  return (
    <div className="flex overflow-x-auto gap-2 pb-2 no-scrollbar">
      {TABS.map((tab) => {
        const isActive = activeType === tab.id;
        const count = counts ? counts[tab.id] || 0 : undefined;
        return (
          <button
            key={tab.id}
            onClick={() => onChange(tab.id)}
            className={`whitespace-nowrap px-4 py-2 rounded-full text-sm font-medium transition-colors ${
              isActive
                ? "bg-primary text-white shadow-md shadow-primary/20"
                : "bg-white text-gray-600 border border-gray-100 hover:bg-gray-50 bg-opacity-80 backdrop-blur"
            }`}
          >
            {tab.label} {count !== undefined && count > 0 && `(${count})`}
          </button>
        );
      })}
    </div>
  );
}
