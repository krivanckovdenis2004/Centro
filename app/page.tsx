"use client";

import { onAuthStateChanged } from "firebase/auth";
import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { auth } from "@/lib/firebase/client";

export default function HomePage() {
  const router = useRouter();
  useEffect(() => {
    if (!auth) { router.replace("/auth"); return; }
    return onAuthStateChanged(auth, (user) => {
      router.replace(user?.emailVerified ? "/profile" : "/auth");
    });
  }, [router]);
  return <main className="workspace-page"><div className="workspace-loading">Открываем CENTRO…</div></main>;
}
