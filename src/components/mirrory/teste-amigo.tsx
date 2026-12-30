"use client";

import { useState } from "react";
import Link from "next/link";
import { motion } from "motion/react";
import { ArrowRight, Check } from "lucide-react";
import { cn } from "@/lib/utils";
import { responderAmigo } from "@/lib/mirrory/acoes";
import type { Lingua } from "@/lib/mirrory/tipos";
import { T, f } from "@/lib/mirrory/textos";
import { Corredor } from "./corredor";
import { msgErro } from "./erro";
import { BTN } from "./estilos";
import { EASE } from "./animacoes";
import { RadarDemo } from "./radar-demo";

export function TesteAmigo({
  lingua,
  codigo,
  nome,
  perguntas,
  intro,
}: {
  lingua: Lingua;
  codigo: string;
  nome: string;
  perguntas: string[];
  intro: React.ReactNode;
}) {
  const [feito, setFeito] = useState(false);
  const t = T[lingua].amigo;

  if (feito) {
    return (
      <div className="mx-auto w-full max-w-5xl px-5 py-14 sm:py-20">
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, ease: EASE }} className="flex items-center gap-3">
          <span className="grid size-9 place-items-center rounded-full bg-[#0F1222] text-white">
            <Check className="size-4.5" strokeWidth={2.5} />
          </span>
          <p className="text-[15px] text-[#0F1222]/70">
            <span className="font-semibold text-[#0F1222]">{t.obrigado}</span> {f(t.obrigadoSub, { nome })}
          </p>
        </motion.div>

        <div className="mt-12 grid items-center gap-10 border-t border-[#0F1222]/[0.08] pt-12 lg:grid-cols-[1.1fr_1fr]">
          <motion.div initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.15, duration: 0.6, ease: EASE }}>
            <h1 className="mr-display text-[2.4rem] leading-[1.05] font-semibold sm:text-6xl">{t.viralTitulo}</h1>
            <p className="mt-5 max-w-md text-lg leading-relaxed text-[#0F1222]/60">{t.viralSub}</p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center">
              <Link href="/mirrory/registar" className={cn(BTN, "h-13 px-7 text-base")}>
                {t.viralBotao}
                <ArrowRight />
              </Link>
              <Link href="/mirrory/entrar" className="mr-foco rounded-lg px-3 py-2 text-[15px] font-medium text-[#0F1222]/60 hover:text-[#0F1222]">
                {t.jaTenhoConta}
              </Link>
            </div>
          </motion.div>
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.3, duration: 0.6, ease: EASE }}
            className="rounded-2xl border border-[#0F1222]/[0.08] bg-white p-4 shadow-[0_24px_60px_-36px_rgb(15_18_34/0.35)] sm:p-6"
          >
            <RadarDemo lingua={lingua} />
          </motion.div>
        </div>
      </div>
    );
  }

  return (
    <Corredor
      lingua={lingua}
      perguntas={perguntas}
      intro={intro}
      modo="amigo"
      sairHref="/mirrory"
      onConcluir={async (respostas) => {
        try {
          const r = await responderAmigo({ codigo, respostas });
          if (r.erro) return msgErro(r.erro, lingua);
          setFeito(true);
          window.scrollTo({ top: 0 });
          return null;
        } catch {
          return msgErro("interno", lingua);
        }
      }}
    />
  );
}
