"use client";

import { useId, useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import { cn } from "@/lib/utils";

// Radar (teia) de um grupo: um eixo por teste, 0..100. Azul = eu, rosa =
// média dos amigos. Um valor null fica no centro e o rótulo esbate-se.

// `curto` é o que aparece à volta da teia (ex. "7"); `rotulo` fica para o
// toque. `tipEu`/`tipAmigos` trocam o número mostrado no toque (ex. "4/5").
export type EixoRadar = {
  rotulo: string;
  curto?: string;
  eu: number | null;
  amigos: number | null;
  tipEu?: string;
  tipAmigos?: string;
};

const AZUL = "#1F5BFF";
const ROSA = "#EC4899";
const W = 480;
const H = 410;
const CX = W / 2;
const CY = H / 2;
const R = 128;
const ANEIS = [20, 40, 60, 80, 100];

function ponto(i: number, n: number, v: number) {
  const a = -Math.PI / 2 + (i * 2 * Math.PI) / n;
  const r = (Math.max(0, Math.min(100, v)) / 100) * R;
  return { x: CX + r * Math.cos(a), y: CY + r * Math.sin(a) };
}

function caminho(valores: (number | null)[]) {
  const n = valores.length;
  return (
    valores
      .map((v, i) => {
        const p = ponto(i, n, v ?? 0);
        return `${i === 0 ? "M" : "L"}${p.x.toFixed(2)} ${p.y.toFixed(2)}`;
      })
      .join(" ") + " Z"
  );
}

function partirRotulo(s: string, max = 13): string[] {
  const palavras = s.split(/\s+/);
  const linhas: string[] = [];
  let atual = "";
  for (const p of palavras) {
    if (!atual) atual = p;
    else if ((atual + " " + p).length <= max) atual += " " + p;
    else {
      linhas.push(atual);
      atual = p;
    }
  }
  if (atual) linhas.push(atual);
  return linhas.slice(0, 3);
}

export function Radar({
  eixos,
  rotuloEu,
  rotuloAmigos,
  mostrarAmigos = true,
  legenda = true,
  className,
  atraso = 0,
}: {
  eixos: EixoRadar[];
  rotuloEu: string;
  rotuloAmigos: string;
  mostrarAmigos?: boolean;
  legenda?: boolean;
  className?: string;
  atraso?: number;
}) {
  const id = `mr-radar-${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
  const reduzir = useReducedMotion();
  const [ativo, setAtivo] = useState<number | null>(null);
  const n = eixos.length;
  if (n < 3) return null;

  const eu = eixos.map((e) => e.eu);
  const amigos = eixos.map((e) => e.amigos);
  const temEu = eu.some((v) => v != null);
  const temAmigos = mostrarAmigos && amigos.some((v) => v != null);
  const centro = caminho(eixos.map(() => 0));
  const trans = (d = 0) => (reduzir ? { duration: 0 } : { duration: 1.1, delay: atraso + d, ease: [0.22, 1, 0.36, 1] as const });

  const anel = (v: number) => caminho(eixos.map(() => v));

  const tip = ativo != null ? eixos[ativo] : null;
  const tipPos = ativo != null ? ponto(ativo, n, 112) : null;

  return (
    <div className={cn("relative w-full", className)}>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="h-auto w-full overflow-visible"
        role="img"
        aria-labelledby={`${id}-t`}
        onMouseLeave={() => setAtivo(null)}
      >
        <title id={`${id}-t`}>{`${rotuloEu} / ${rotuloAmigos}`}</title>

        {/* grelha */}
        <path d={anel(100)} fill="#ffffff" />
        {ANEIS.map((v) => (
          <path key={v} d={anel(v)} fill="none" stroke="#0F1222" strokeOpacity={v === 100 ? 0.14 : 0.07} strokeWidth={1} />
        ))}
        {eixos.map((_, i) => {
          const p = ponto(i, n, 100);
          return (
            <line
              key={i}
              x1={CX}
              y1={CY}
              x2={p.x}
              y2={p.y}
              stroke="#0F1222"
              strokeOpacity={ativo === i ? 0.35 : 0.07}
              strokeWidth={ativo === i ? 1.5 : 1}
            />
          );
        })}
        {[20, 60, 100].map((v) => (
          <text key={v} x={CX + 3} y={CY - (v / 100) * R - 3} fontSize={9} fill="#0F1222" fillOpacity={0.35}>
            {v}
          </text>
        ))}

        {/* séries */}
        {temAmigos ? (
          <motion.path
            initial={{ d: centro, opacity: 0 }}
            animate={{ d: caminho(amigos), opacity: 1 }}
            transition={trans(0.25)}
            fill={ROSA}
            fillOpacity={0.12}
            stroke={ROSA}
            strokeWidth={2}
            strokeLinejoin="round"
          />
        ) : null}
        {temEu ? (
          <motion.path
            initial={{ d: centro, opacity: 0 }}
            animate={{ d: caminho(eu), opacity: 1 }}
            transition={trans(0)}
            fill={AZUL}
            fillOpacity={0.1}
            stroke={AZUL}
            strokeWidth={2}
            strokeLinejoin="round"
          />
        ) : null}
        {temAmigos
          ? amigos.map((v, i) => {
              const p = ponto(i, n, v ?? 0);
              return v == null ? null : (
                <motion.circle
                  key={`a${i}`}
                  initial={{ cx: CX, cy: CY, opacity: 0 }}
                  animate={{ cx: p.x, cy: p.y, opacity: 1 }}
                  transition={trans(0.25)}
                  r={ativo === i ? 5.5 : 4}
                  fill={ROSA}
                  stroke="#fff"
                  strokeWidth={2}
                />
              );
            })
          : null}
        {temEu
          ? eu.map((v, i) => {
              const p = ponto(i, n, v ?? 0);
              return v == null ? null : (
                <motion.circle
                  key={`e${i}`}
                  initial={{ cx: CX, cy: CY, opacity: 0 }}
                  animate={{ cx: p.x, cy: p.y, opacity: 1 }}
                  transition={trans(0)}
                  r={ativo === i ? 5.5 : 4}
                  fill={AZUL}
                  stroke="#fff"
                  strokeWidth={2}
                />
              );
            })
          : null}

        {/* rótulos */}
        {eixos.map((e, i) => {
          const a = -Math.PI / 2 + (i * 2 * Math.PI) / n;
          const lx = CX + (R + 18) * Math.cos(a);
          const ly = CY + (R + 18) * Math.sin(a);
          const cos = Math.cos(a);
          const anchor = Math.abs(cos) < 0.2 ? "middle" : cos > 0 ? "start" : "end";
          const linhas = e.curto ? [e.curto] : partirRotulo(e.rotulo);
          const sin = Math.sin(a);
          const dy0 = sin < -0.5 ? -(linhas.length - 1) * 12 : sin > 0.5 ? 6 : -((linhas.length - 1) * 12) / 2 + 3;
          const vazio = e.eu == null && (!mostrarAmigos || e.amigos == null);
          return (
            <text
              key={i}
              x={lx}
              y={ly + dy0}
              textAnchor={anchor}
              fontSize={11.5}
              fontWeight={ativo === i ? 700 : 600}
              fill="#0F1222"
              fillOpacity={vazio ? 0.3 : ativo === i ? 1 : 0.72}
            >
              {linhas.map((l, k) => (
                <tspan key={k} x={lx} dy={k === 0 ? 0 : 12}>
                  {l}
                </tspan>
              ))}
            </text>
          );
        })}

        {/* zonas de toque, maiores do que as marcas */}
        {eixos.map((e, i) => {
          const a1 = -Math.PI / 2 + ((i - 0.5) * 2 * Math.PI) / n;
          const a2 = -Math.PI / 2 + ((i + 0.5) * 2 * Math.PI) / n;
          const rr = R + 40;
          const d = `M${CX} ${CY} L${CX + rr * Math.cos(a1)} ${CY + rr * Math.sin(a1)} A${rr} ${rr} 0 0 1 ${CX + rr * Math.cos(a2)} ${CY + rr * Math.sin(a2)} Z`;
          return (
            <path
              key={`z${i}`}
              d={d}
              fill="transparent"
              className="cursor-pointer outline-none"
              tabIndex={0}
              aria-label={`${e.rotulo}: ${rotuloEu} ${e.eu ?? "-"}, ${rotuloAmigos} ${mostrarAmigos ? (e.amigos ?? "-") : "-"}`}
              onMouseEnter={() => setAtivo(i)}
              onFocus={() => setAtivo(i)}
              onBlur={() => setAtivo(null)}
              onClick={() => setAtivo((x) => (x === i ? null : i))}
            />
          );
        })}
      </svg>

      {tip && tipPos ? (
        <div
          className="pointer-events-none absolute z-10 max-w-64 min-w-36 -translate-x-1/2 -translate-y-1/2 rounded-lg border border-[#0F1222]/10 bg-white px-3 py-2 text-xs shadow-[0_8px_24px_-12px_rgb(15_18_34/0.3)]"
          style={{ left: `${(tipPos.x / W) * 100}%`, top: `${(tipPos.y / H) * 100}%` }}
        >
          <div className="mb-1 leading-snug font-semibold text-[#0F1222]">{tip.rotulo}</div>
          <div className="flex items-center justify-between gap-3 text-[#0F1222]/75">
            <span className="flex items-center gap-1.5">
              <span className="size-2 rounded-full" style={{ background: AZUL }} />
              {rotuloEu}
            </span>
            <span className="font-semibold tabular-nums text-[#0F1222]">{tip.tipEu ?? tip.eu ?? "-"}</span>
          </div>
          {mostrarAmigos ? (
            <div className="flex items-center justify-between gap-3 text-[#0F1222]/75">
              <span className="flex items-center gap-1.5">
                <span className="size-2 rounded-full" style={{ background: ROSA }} />
                {rotuloAmigos}
              </span>
              <span className="font-semibold tabular-nums text-[#0F1222]">{tip.tipAmigos ?? tip.amigos ?? "-"}</span>
            </div>
          ) : null}
        </div>
      ) : null}

      {legenda ? (
        <div className="mt-1 flex items-center justify-center gap-5 text-xs font-medium text-[#0F1222]/70">
          <span className="flex items-center gap-2">
            <span className="h-2.5 w-5 rounded-full" style={{ background: AZUL }} />
            {rotuloEu}
          </span>
          {mostrarAmigos ? (
            <span className="flex items-center gap-2">
              <span className="h-2.5 w-5 rounded-full" style={{ background: ROSA }} />
              {rotuloAmigos}
            </span>
          ) : null}
        </div>
      ) : null}

      <table className="sr-only">
        <thead>
          <tr>
            <th scope="col" />
            <th scope="col">{rotuloEu}</th>
            {mostrarAmigos ? <th scope="col">{rotuloAmigos}</th> : null}
          </tr>
        </thead>
        <tbody>
          {eixos.map((e, i) => (
            <tr key={i}>
              <th scope="row">{e.rotulo}</th>
              <td>{e.eu ?? "-"}</td>
              {mostrarAmigos ? <td>{e.amigos ?? "-"}</td> : null}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
