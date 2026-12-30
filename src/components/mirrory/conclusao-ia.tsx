"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { RefreshCw } from "lucide-react";
import { pedirConclusao } from "@/lib/mirrory/acoes";
import type { Conclusao, Lingua } from "@/lib/mirrory/tipos";
import { T } from "@/lib/mirrory/textos";
import { EASE } from "./animacoes";
import { msgErro } from "./erro";

// Conclusão da IA como texto corrido. Se a guardada não estiver atual, pede-a
// depois de a página aparecer (pode demorar até ~90 s).
export function ConclusaoIa({
  lingua,
  avaliacaoId,
  inicial,
  atual,
}: {
  lingua: Lingua;
  avaliacaoId: string;
  inicial: Conclusao | null;
  atual: boolean;
}) {
  const t = T[lingua].resultado;
  const [c, setC] = useState<Conclusao | null>(atual ? inicial : null);
  const [aAnalisar, setAAnalisar] = useState(!atual);
  const [erro, setErro] = useState<string | null>(null);
  const pedido = useRef(false);

  const pedir = useCallback(async () => {
    setErro(null);
    setAAnalisar(true);
    try {
      const r = await pedirConclusao(avaliacaoId);
      if (r.conclusao) setC(r.conclusao);
      else setErro(msgErro(r.erro, lingua) ?? t.iaErro);
    } catch {
      setErro(t.iaErro);
    } finally {
      setAAnalisar(false);
    }
  }, [avaliacaoId, lingua, t.iaErro]);

  useEffect(() => {
    if (atual || pedido.current) return;
    pedido.current = true;
    void pedir();
  }, [atual, pedir]);

  return (
    <section>
      <h2 className="mr-display text-2xl font-semibold sm:text-[1.75rem]">{t.iaTitulo}</h2>
      <p className="mt-1 text-sm text-[#0F1222]/45">{t.iaSub}</p>

      <div className="mt-6">
        <AnimatePresence mode="wait">
          {aAnalisar && !c ? (
            <motion.div key="a" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
              <AAnalisar lingua={lingua} />
            </motion.div>
          ) : erro && !c ? (
            <motion.div key="e" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="flex flex-wrap items-center gap-3 text-[15px]">
              <span className="text-rose-700">{erro}</span>
              <button type="button" onClick={pedir} className="mr-foco inline-flex items-center gap-1.5 rounded-md font-medium underline underline-offset-4">
                <RefreshCw className="size-3.5" /> {t.tentar}
              </button>
            </motion.div>
          ) : c ? (
            <motion.article
              key="c"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, ease: EASE }}
              className="max-w-2xl space-y-7 text-[17px] leading-[1.7] text-[#0F1222]/80"
            >
              <p className="text-[19px] leading-[1.6] text-[#0F1222]">{c.resumo}</p>
              {c.diferencas ? (
                <div>
                  <h3 className="text-[13px] font-medium text-[#0F1222]/50">{t.diferencas}</h3>
                  <p className="mt-1.5">{c.diferencas}</p>
                </div>
              ) : null}
              <div className="grid gap-7 sm:grid-cols-2">
                <div>
                  <h3 className="flex items-center gap-2 text-[13px] font-medium text-[#0F1222]/50">
                    <span className="size-1.5 rounded-full bg-[#1F5BFF]" /> {t.fortes}
                  </h3>
                  <ul className="mt-2 space-y-2 text-[16px] leading-relaxed">
                    {c.fortes.map((x, i) => (
                      <li key={i}>{x}</li>
                    ))}
                  </ul>
                </div>
                <div>
                  <h3 className="flex items-center gap-2 text-[13px] font-medium text-[#0F1222]/50">
                    <span className="size-1.5 rounded-full bg-[#EC4899]" /> {t.melhorar}
                  </h3>
                  <ul className="mt-2 space-y-2 text-[16px] leading-relaxed">
                    {c.melhorar.map((x, i) => (
                      <li key={i}>{x}</li>
                    ))}
                  </ul>
                </div>
              </div>
              <blockquote className="border-l-2 border-[#0F1222] pl-5">
                <h3 className="text-[13px] font-medium text-[#0F1222]/50">{t.conselho}</h3>
                <p className="mt-1.5 text-[#0F1222]">{c.conselho}</p>
              </blockquote>
            </motion.article>
          ) : null}
        </AnimatePresence>
      </div>
    </section>
  );
}

function AAnalisar({ lingua }: { lingua: Lingua }) {
  const t = T[lingua].resultado;
  const [passo, setPasso] = useState(0);
  useEffect(() => {
    const id = window.setInterval(() => setPasso((p) => Math.min(p + 1, t.iaPassos.length - 1)), 6000);
    return () => window.clearInterval(id);
  }, [t.iaPassos.length]);
  return (
    <div role="status" aria-live="polite" className="max-w-2xl">
      <div className="flex items-center gap-3">
        <span className="relative flex size-2.5">
          <span className="absolute inline-flex size-full animate-ping rounded-full bg-[#1F5BFF] opacity-50 motion-reduce:hidden" />
          <span className="relative inline-flex size-2.5 rounded-full bg-[#1F5BFF]" />
        </span>
        <AnimatePresence mode="wait">
          <motion.span key={passo} initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -4 }} className="text-[16px] text-[#0F1222]/75">
            {t.iaPassos[passo]}
          </motion.span>
        </AnimatePresence>
      </div>
      <div className="mt-5 space-y-3" aria-hidden>
        <div className="mr-skeleton h-4 w-full" />
        <div className="mr-skeleton h-4 w-11/12" />
        <div className="mr-skeleton h-4 w-3/4" />
      </div>
      <p className="mt-4 text-[13px] text-[#0F1222]/40">{t.iaDemora}</p>
    </div>
  );
}
