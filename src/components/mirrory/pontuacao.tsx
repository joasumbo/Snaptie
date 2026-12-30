"use client";

import { motion } from "motion/react";
import { MIN_AMIGOS, type Lingua } from "@/lib/mirrory/tipos";
import { T, f, nivel } from "@/lib/mirrory/textos";
import { ContaNumero, EASE } from "./animacoes";

// Bloco do resultado: número grande azul (tu), rosa (amigos) ou o lugar vazio
// à espera deles, uma frase de leitura e duas barras 0..100.
export function Pontuacao({
  lingua,
  pontuacao,
  mediaAmigos,
  faltam,
  positivo,
}: {
  lingua: Lingua;
  pontuacao: number;
  mediaAmigos: number | null;
  faltam: number;
  positivo: boolean | null;
}) {
  const t = T[lingua].resultado;
  const tom = positivo === true ? "bom" : positivo === false ? "mau" : "neutro";
  const leitura = t.niveis[tom][nivel(pontuacao)];
  const dif = mediaAmigos != null ? mediaAmigos - pontuacao : null;

  return (
    <div>
      <div className="grid grid-cols-2 gap-6 border-y border-[#0F1222]/[0.08] py-8">
        <div>
          <p className="flex items-center gap-2 text-[13px] font-medium text-[#0F1222]/55">
            <span className="size-2 rounded-full bg-[#1F5BFF]" />
            {t.teuResultado}
          </p>
          <p className="mr-display mt-2 text-[4.5rem] leading-none font-semibold text-[#1F5BFF] sm:text-[6rem]">
            <ContaNumero valor={pontuacao} />
            <span className="ml-1 text-xl font-normal text-[#0F1222]/30">/100</span>
          </p>
        </div>
        <div className="border-l border-[#0F1222]/[0.08] pl-6">
          <p className="flex items-center gap-2 text-[13px] font-medium text-[#0F1222]/55">
            <span className="size-2 rounded-full bg-[#EC4899]" />
            {t.deles}
          </p>
          {mediaAmigos != null ? (
            <p className="mr-display mt-2 text-[4.5rem] leading-none font-semibold text-[#db2777] sm:text-[6rem]">
              <ContaNumero valor={mediaAmigos} atraso={0.2} />
              <span className="ml-1 text-xl font-normal text-[#0F1222]/30">/100</span>
            </p>
          ) : (
            <div className="mt-2">
              <p className="mr-display text-[4.5rem] leading-none font-semibold text-[#0F1222]/12 sm:text-[6rem]">?</p>
              <p className="mt-2 text-[13px] text-[#0F1222]/50">{faltam === 1 ? t.faltam1 : f(t.faltam, { n: faltam })}</p>
            </div>
          )}
        </div>
      </div>

      <p className="mr-display mt-8 text-2xl font-medium sm:text-[1.7rem]">{leitura}.</p>
      {dif != null ? (
        <p className="mt-2 text-[16px] text-[#0F1222]/60">
          {Math.abs(dif) < 8 ? t.alinhados : dif < 0 ? t.vesTeMais : t.vesTeMenos}
          {Math.abs(dif) >= 8 ? ` (${f(t.diferenca, { n: Math.abs(dif) })})` : ""}.
        </p>
      ) : null}

      <div className="mt-6 space-y-2.5">
        <Barra valor={pontuacao} cor="#1F5BFF" />
        <Barra valor={mediaAmigos} cor="#EC4899" vazioTexto={f(t.progressoAmigos, { n: MIN_AMIGOS - faltam, min: MIN_AMIGOS })} />
      </div>
    </div>
  );
}

function Barra({ valor, cor, vazioTexto }: { valor: number | null; cor: string; vazioTexto?: string }) {
  return (
    <div className="flex items-center gap-3">
      <div className="relative h-2 flex-1 overflow-hidden rounded-full bg-[#0F1222]/[0.06]">
        {valor != null ? (
          <motion.div className="h-full rounded-full" style={{ background: cor }} initial={{ width: 0 }} animate={{ width: `${valor}%` }} transition={{ duration: 0.9, ease: EASE, delay: 0.15 }} />
        ) : null}
      </div>
      <span className="w-20 shrink-0 text-right text-[12px] text-[#0F1222]/45 tabular-nums">{valor != null ? valor : vazioTexto}</span>
    </div>
  );
}
