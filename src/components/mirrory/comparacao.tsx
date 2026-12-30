"use client";

import { motion } from "motion/react";
import { Lock } from "lucide-react";
import { cn } from "@/lib/utils";
import { MIN_AMIGOS, type Lingua } from "@/lib/mirrory/tipos";
import { T, f } from "@/lib/mirrory/textos";
import { EASE } from "./animacoes";

// Afirmação a afirmação: barra azul (tu, 1..5) e barra rosa (média dos amigos).
export function Comparacao({
  lingua,
  linhas,
  desbloqueado,
}: {
  lingua: Lingua;
  linhas: { texto: string; eu: number | null; amigos: number | null }[];
  desbloqueado: boolean;
}) {
  const t = T[lingua].resultado;
  const largura = (v: number | null) => (v == null ? 0 : ((v - 1) / 4) * 100);

  if (!desbloqueado) {
    return (
      <div className="relative overflow-hidden rounded-2xl border border-[#0F1222]/[0.08] bg-white p-6">
        <div className="space-y-5 blur-[6px] select-none" aria-hidden>
          {[70, 45, 85, 30].map((w, i) => (
            <div key={i}>
              <div className="h-3 w-3/4 rounded-full bg-[#0F1222]/10" />
              <div className="mt-2.5 h-1.5 rounded-full bg-[#1F5BFF]/30" style={{ width: `${w}%` }} />
              <div className="mt-1.5 h-1.5 rounded-full bg-[#EC4899]/30" style={{ width: `${100 - w}%` }} />
            </div>
          ))}
        </div>
        <div className="absolute inset-0 grid place-items-center bg-white/70 p-6 text-center">
          <div>
            <span className="mx-auto grid size-10 place-items-center rounded-full border border-[#0F1222]/12 bg-white text-[#0F1222]/60">
              <Lock className="size-4" />
            </span>
            <p className="mt-3 max-w-xs text-[15px] font-medium">{f(t.comparacaoBloqueada, { min: MIN_AMIGOS })}</p>
            <a href="#convidar" className="mt-2 inline-block text-sm font-medium underline underline-offset-4 hover:text-[#db2777]">
              {t.lembrar}
            </a>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-2xl border border-[#0F1222]/[0.08] bg-white p-5 sm:p-7">
      <div className="mb-5 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs font-medium text-[#0F1222]/55">
        <span className="flex items-center gap-2">
          <span className="h-2.5 w-5 rounded-full bg-[#1F5BFF]" /> {t.tuDisseste}
        </span>
        <span className="flex items-center gap-2">
          <span className="h-2.5 w-5 rounded-full bg-[#EC4899]" /> {t.mediaAmigos}
        </span>
        <span className="ml-auto hidden gap-3 text-[11px] text-[#0F1222]/40 sm:flex">
          <span>1 {t.escalaCurta[0]}</span>
          <span>5 {t.escalaCurta[4]}</span>
        </span>
      </div>
      <ol className="space-y-5">
        {linhas.map((l, i) => {
          const dif = l.eu != null && l.amigos != null ? Math.abs(l.eu - l.amigos) : 0;
          return (
            <motion.li
              key={i}
              initial={{ opacity: 0, y: 10 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: "-30px" }}
              transition={{ duration: 0.4, ease: EASE }}
            >
              <div className="flex items-start gap-3">
                <span className="mt-0.5 w-6 shrink-0 text-xs font-bold text-[#0F1222]/30 tabular-nums">{String(i + 1).padStart(2, "0")}</span>
                <div className="min-w-0 flex-1">
                  <p className={cn("text-[15px] leading-snug", dif >= 1.5 ? "font-medium text-[#0F1222]" : "text-[#0F1222]/75")}>
                    {l.texto}
                    {dif >= 1.5 ? <span className="ml-2 inline-block size-1.5 rounded-full bg-[#0F1222] align-middle" /> : null}
                  </p>
                  <Barra cor="#1F5BFF" largura={largura(l.eu)} valor={l.eu} vazio={t.naoRespondida} />
                  <Barra cor="#EC4899" largura={largura(l.amigos)} valor={l.amigos} vazio="-" atraso={0.12} />
                </div>
              </div>
            </motion.li>
          );
        })}
      </ol>
    </div>
  );
}

function Barra({ cor, largura, valor, vazio, atraso = 0 }: { cor: string; largura: number; valor: number | null; vazio: string; atraso?: number }) {
  return (
    <div className="mt-2 flex items-center gap-2.5">
      <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-[#0F1222]/[0.05]">
        <motion.div
          className="h-full rounded-full"
          style={{ background: cor }}
          initial={{ width: 0 }}
          whileInView={{ width: `${Math.max(valor == null ? 0 : 4, largura)}%` }}
          viewport={{ once: true }}
          transition={{ duration: 0.8, delay: atraso, ease: EASE }}
        />
      </div>
      <span className="w-14 shrink-0 text-right text-xs font-medium text-[#0F1222]/55 tabular-nums">{valor == null ? vazio : valor.toFixed(valor % 1 ? 1 : 0)}</span>
    </div>
  );
}
