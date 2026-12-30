"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Plus } from "lucide-react";
import { cn } from "@/lib/utils";

export function Faq({ itens }: { itens: { q: string; a: string }[] }) {
  const [aberto, setAberto] = useState<number | null>(0);
  return (
    <div className="divide-y divide-[#0F1222]/[0.07] rounded-2xl border border-[#0F1222]/[0.08] bg-white">
      {itens.map((it, i) => {
        const on = aberto === i;
        return (
          <div key={i}>
            <button
              type="button"
              onClick={() => setAberto(on ? null : i)}
              aria-expanded={on}
              className="mr-foco flex w-full items-center justify-between gap-4 rounded-2xl px-5 py-5 text-left sm:px-7"
            >
              <span className="text-[16px] font-medium">{it.q}</span>
              <span
                className={cn(
                  "grid size-8 shrink-0 place-items-center rounded-full transition-all duration-300",
                  on ? "rotate-45 bg-[#0F1222] text-white" : "bg-[#0F1222]/5 text-[#0F1222]/60",
                )}
              >
                <Plus className="size-4" />
              </span>
            </button>
            <AnimatePresence initial={false}>
              {on ? (
                <motion.div
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: "auto", opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
                  className="overflow-hidden"
                >
                  <p className="px-5 pb-6 text-[15px] leading-relaxed text-[#0F1222]/65 sm:px-7">{it.a}</p>
                </motion.div>
              ) : null}
            </AnimatePresence>
          </div>
        );
      })}
    </div>
  );
}
