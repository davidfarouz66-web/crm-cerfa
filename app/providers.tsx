"use client";

import { InstallProvider } from "@/components/InstallApp";
import { SessionProvider } from "next-auth/react";

export default function Providers({ children }: { children: React.ReactNode }) {
  return <SessionProvider><InstallProvider>{children}</InstallProvider></SessionProvider>;
}
