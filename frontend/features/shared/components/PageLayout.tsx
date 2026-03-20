"use client";

import React from "react";
import { AppHeader } from "./AppHeader";

interface PageLayoutProps {
  children: React.ReactNode;
  title?: string;
  showBack?: boolean;
  onBack?: () => void;
  showHeader?: boolean;
}

export function PageLayout({
  children,
  title,
  showBack,
  onBack,
  showHeader = true,
}: PageLayoutProps) {
  return (
    <div className="min-h-screen flex flex-col max-w-lg mx-auto">
      {showHeader && (
        <AppHeader title={title} showBack={showBack} onBack={onBack} />
      )}
      <main className="flex-1 px-4 py-4">{children}</main>
    </div>
  );
}
