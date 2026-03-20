"use client";

import { UserProvider } from "@/features/shared/contexts/UserContext";

export function Providers({ children }: { children: React.ReactNode }) {
  return <UserProvider>{children}</UserProvider>;
}
