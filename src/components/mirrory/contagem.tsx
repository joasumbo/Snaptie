"use client";

import { useEffect, useState } from "react";

// Contagem decrescente HH:MM:SS (até à meia-noite de Lisboa).
export function Contagem({ segundos, className }: { segundos: number; className?: string }) {
  const [s, setS] = useState(segundos);
  useEffect(() => {
    const id = window.setInterval(() => setS((x) => Math.max(0, x - 1)), 1000);
    return () => window.clearInterval(id);
  }, []);
  const p = (x: number) => String(x).padStart(2, "0");
  return (
    <span className={className} suppressHydrationWarning>
      {p(Math.floor(s / 3600))}:{p(Math.floor((s % 3600) / 60))}:{p(s % 60)}
    </span>
  );
}
