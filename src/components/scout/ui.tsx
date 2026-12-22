"use client";

import { useEffect, useRef } from "react";
import { animate, motion, useInView, useMotionValue, useTransform } from "motion/react";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

const EASE = [0.21, 0.47, 0.32, 0.98] as const;

// Número que sobe até ao valor quando aparece no ecrã.
export function Numero({ valor, casas = 0, sufixo = "", prefixo = "" }: { valor: number; casas?: number; sufixo?: string; prefixo?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const visto = useInView(ref, { once: true });
  const mv = useMotionValue(0);
  const texto = useTransform(mv, (v) => `${prefixo}${v.toLocaleString("pt-PT", { minimumFractionDigits: casas, maximumFractionDigits: casas })}${sufixo}`);
  useEffect(() => {
    if (!visto) return;
    const c = animate(mv, valor, { duration: 1.1, ease: EASE });
    return () => c.stop();
  }, [visto, valor, mv]);
  return <motion.span ref={ref}>{texto}</motion.span>;
}

// Anel de pontuação 0-100, com a cor a acompanhar a nota.
export function Anel({ valor, tamanho = 52, rotulo }: { valor: number; tamanho?: number; rotulo?: string }) {
  const r = (tamanho - 8) / 2;
  const c = 2 * Math.PI * r;
  const cor = valor >= 75 ? "#10b981" : valor >= 55 ? "#f59e0b" : "#a1a1aa";
  return (
    <div className="relative inline-flex shrink-0 flex-col items-center" title={rotulo}>
      <svg width={tamanho} height={tamanho} className="-rotate-90">
        <circle cx={tamanho / 2} cy={tamanho / 2} r={r} fill="none" stroke="currentColor" strokeWidth={5} className="text-muted" />
        <motion.circle
          cx={tamanho / 2}
          cy={tamanho / 2}
          r={r}
          fill="none"
          stroke={cor}
          strokeWidth={5}
          strokeLinecap="round"
          strokeDasharray={c}
          initial={{ strokeDashoffset: c }}
          animate={{ strokeDashoffset: c * (1 - Math.max(0, Math.min(100, valor)) / 100) }}
          transition={{ duration: 1, ease: EASE }}
        />
      </svg>
      <span className="absolute inset-0 flex items-center justify-center text-sm font-semibold tabular-nums" style={{ height: tamanho }}>
        {valor}
      </span>
      {rotulo ? <span className="mt-1 text-[10px] uppercase tracking-wide text-muted-foreground">{rotulo}</span> : null}
    </div>
  );
}

export function Barra({ valor, max = 100, cor = "bg-primary", atraso = 0, className }: { valor: number; max?: number; cor?: string; atraso?: number; className?: string }) {
  const pct = max > 0 ? Math.min(100, (valor / max) * 100) : 0;
  return (
    <div className={cn("h-2 overflow-hidden rounded-full bg-muted", className)}>
      <motion.div className={cn("h-full rounded-full", cor)} initial={{ width: 0 }} animate={{ width: `${pct}%` }} transition={{ duration: 0.9, delay: atraso, ease: EASE }} />
    </div>
  );
}

export function Etiqueta({ cor, children, className }: { cor: string; children: React.ReactNode; className?: string }) {
  return <span className={cn("inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium", cor, className)}>{children}</span>;
}

export function Kpi({ icone: Icone, titulo, valor, casas = 0, sufixo, detalhe, cor = "text-primary", atraso = 0 }: { icone: LucideIcon; titulo: string; valor: number; casas?: number; sufixo?: string; detalhe?: string; cor?: string; atraso?: number }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.45, delay: atraso, ease: EASE }}
      whileHover={{ y: -3 }}
      className="rounded-xl border bg-card p-4 shadow-sm transition-shadow hover:shadow-md"
    >
      <div className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
        <Icone className={cn("size-4", cor)} />
        {titulo}
      </div>
      <div className="mt-2 text-2xl font-semibold tabular-nums">
        <Numero valor={valor} casas={casas} sufixo={sufixo} />
      </div>
      {detalhe ? <div className="mt-0.5 text-xs text-muted-foreground">{detalhe}</div> : null}
    </motion.div>
  );
}

export function Vazio({ icone: Icone, titulo, texto, children }: { icone: LucideIcon; titulo: string; texto?: string; children?: React.ReactNode }) {
  return (
    <motion.div initial={{ opacity: 0, scale: 0.98 }} animate={{ opacity: 1, scale: 1 }} className="flex flex-col items-center rounded-xl border border-dashed px-6 py-12 text-center">
      <motion.div animate={{ y: [0, -6, 0] }} transition={{ duration: 3, repeat: Infinity, ease: "easeInOut" }} className="rounded-full bg-primary/10 p-3">
        <Icone className="size-6 text-primary" />
      </motion.div>
      <div className="mt-3 font-medium">{titulo}</div>
      {texto ? <p className="mt-1 max-w-md text-sm text-muted-foreground">{texto}</p> : null}
      {children ? <div className="mt-4">{children}</div> : null}
    </motion.div>
  );
}

export function Seccao({ titulo, descricao, acoes, children, atraso = 0, className }: { titulo: string; descricao?: string; acoes?: React.ReactNode; children: React.ReactNode; atraso?: number; className?: string }) {
  return (
    <motion.section
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, delay: atraso, ease: EASE }}
      className={cn("rounded-xl border bg-card p-5 shadow-sm", className)}
    >
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-semibold">{titulo}</h2>
          {descricao ? <p className="mt-0.5 text-sm text-muted-foreground">{descricao}</p> : null}
        </div>
        {acoes}
      </div>
      {children}
    </motion.section>
  );
}

export function Lista({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <motion.div initial="hidden" animate="show" variants={{ hidden: {}, show: { transition: { staggerChildren: 0.04 } } }} className={className}>
      {children}
    </motion.div>
  );
}

export function Item({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <motion.div
      layout
      variants={{ hidden: { opacity: 0, y: 10 }, show: { opacity: 1, y: 0, transition: { duration: 0.35, ease: EASE } } }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

export const campoClasse =
  "h-9 w-full rounded-lg border bg-background px-3 text-sm outline-none transition focus:border-primary focus:ring-3 focus:ring-primary/15";
export const areaClasse =
  "min-h-20 w-full rounded-lg border bg-background px-3 py-2 text-sm outline-none transition focus:border-primary focus:ring-3 focus:ring-primary/15";

export function BarraEmpilhada({ partes, max, atraso = 0 }: { partes: { valor: number; cor: string }[]; max: number; atraso?: number }) {
  return (
    <div className="flex h-2 gap-0.5 overflow-hidden rounded-full bg-muted">
      {partes.map((p, i) =>
        p.valor > 0 ? (
          <motion.div
            key={i}
            className={cn("h-full", p.cor)}
            initial={{ width: 0 }}
            animate={{ width: `${(p.valor / Math.max(1, max)) * 100}%` }}
            transition={{ duration: 0.8, delay: atraso + i * 0.12, ease: EASE }}
          />
        ) : null,
      )}
    </div>
  );
}
