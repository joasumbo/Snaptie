"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";
import type { Lingua } from "@/lib/mirrory/tipos";
import { T } from "@/lib/mirrory/textos";
import { EASE } from "./animacoes";
import { LogoIcone } from "./logo";
import { RadarMini } from "./radar-mini";

// Pré-visualização real do produto no hero: o ecrã de uma pergunta (com uma
// resposta a ser escolhida em ciclo) e, por trás, um cartão de resultado.
const FRASES: Record<Lingua, string[]> = {
  pt: ["Num grupo, deixo espaço para os outros falarem.", "Lembro-me dos detalhes que os amigos me contam.", "Cedo facilmente para que os outros fiquem bem."],
  en: ["In a group, I leave room for others to speak.", "I remember the details friends tell me.", "I easily give way so that others are happy."],
  es: ["En un grupo, dejo espacio para que hablen los demás.", "Recuerdo los detalles que me cuentan mis amigos.", "Cedo con facilidad para que los demás estén bien."],
  fr: ["En groupe, je laisse de la place aux autres pour parler.", "Je me souviens des détails que mes amis me racontent.", "Je cède facilement pour que les autres soient bien."],
};
const ESCOLHAS = [3, 4, 2];
const EU = [72, 48, 55, 80, 66, 40, 85, 70, 78, 52];
const AMIGOS = [84, 76, 70, 74, 58, 62, 90, 64, 72, 80];

export function Previa({ lingua }: { lingua: Lingua }) {
  const t = T[lingua];
  const reduzir = useReducedMotion();
  const [k, setK] = useState(0);
  const [sel, setSel] = useState<number | null>(null);

  useEffect(() => {
    if (reduzir) return;
    const a = window.setTimeout(() => setSel(ESCOLHAS[k]), 1600);
    const b = window.setTimeout(() => {
      setSel(null);
      setK((x) => (x + 1) % FRASES[lingua].length);
    }, 2600);
    return () => {
      window.clearTimeout(a);
      window.clearTimeout(b);
    };
  }, [k, lingua, reduzir]);

  return (
    <div className="relative mx-auto w-full max-w-[460px] pb-16 sm:pb-10" aria-hidden>
      {/* cartão de resultado, por trás */}
      <div className="absolute right-0 bottom-0 w-[62%] rounded-2xl border border-[#0F1222]/[0.08] bg-white p-4 shadow-[0_24px_60px_-30px_rgb(15_18_34/0.35)] sm:-right-6">
        <div className="flex items-center gap-3">
          <RadarMini eu={EU} amigos={AMIGOS} tamanho={64} />
          <div className="text-[12px] leading-tight">
            <p className="flex items-center gap-1.5 text-[#0F1222]/55">
              <span className="size-1.5 rounded-full bg-[#1F5BFF]" /> {t.hero.demoEu}
              <span className="ml-auto pl-2 text-[15px] font-semibold text-[#1F5BFF]">72</span>
            </p>
            <p className="mt-1.5 flex items-center gap-1.5 text-[#0F1222]/55">
              <span className="size-1.5 rounded-full bg-[#EC4899]" /> {t.hero.demoAmigos}
              <span className="ml-auto pl-2 text-[15px] font-semibold text-[#db2777]">84</span>
            </p>
          </div>
        </div>
      </div>

      {/* ecrã de pergunta */}
      <div className="relative w-[92%] overflow-hidden rounded-2xl border border-[#0F1222]/[0.08] bg-[#FAFAF7] shadow-[0_30px_70px_-35px_rgb(15_18_34/0.45)]">
        <div className="h-[3px] bg-[#0F1222]/[0.06]">
          <motion.div className="h-full bg-[#1F5BFF]" animate={{ width: `${((k + 5) / 20) * 100}%` }} transition={{ duration: 0.4, ease: EASE }} />
        </div>
        <div className="flex items-center justify-between px-4 py-3">
          <LogoIcone className="h-4" />
          <span className="flex items-center gap-2 text-[11px] text-[#0F1222]/40 tabular-nums">
            {k + 5} / 20 <X className="size-3.5" />
          </span>
        </div>
        <div className="px-5 pt-3 pb-6 sm:px-6">
          <AnimatePresence mode="wait">
            <motion.div key={k} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -16 }} transition={{ duration: 0.3, ease: EASE }}>
              <p className="text-[12px] font-medium text-[#1F5BFF] tabular-nums">{k + 5} {"\u2192"}</p>
              <p className="mr-display mt-1.5 text-[19px] leading-snug font-medium">{FRASES[lingua][k]}</p>
            </motion.div>
          </AnimatePresence>
          <div className="mt-4 flex flex-col gap-1.5">
            {t.corredor.escala.map((r, i) => {
              const on = sel === i + 1;
              return (
                <div
                  key={i}
                  className={cn(
                    "flex h-9 items-center gap-2.5 rounded-lg border px-2.5 text-[13px] transition-colors duration-150",
                    on ? "mr-piscar border-[#0F1222] bg-[#0F1222] text-white" : "border-[#0F1222]/10 bg-white text-[#0F1222]/80",
                  )}
                >
                  <span className={cn("grid size-5 place-items-center rounded border text-[10px] font-semibold", on ? "border-white/30" : "border-[#0F1222]/15 text-[#0F1222]/50")}>{i + 1}</span>
                  {r}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
