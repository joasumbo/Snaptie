"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { toast } from "sonner";
import { Briefcase, Building2, CheckSquare, Gauge, Mail, Package, Pause, Play, Radar, Search, Zap } from "lucide-react";
import { cn } from "@/lib/utils";
import { correrAgora, guardarDefinicoes } from "@/app/dashboard/scout/acoes";
import { TIPO_TAREFA, eur } from "@/lib/scout/tipos";

const SECOES = [
  { href: "/dashboard/scout", nome: "Painel", icone: Gauge },
  { href: "/dashboard/scout/pesquisas", nome: "Pesquisas", icone: Search },
  { href: "/dashboard/scout/empresas", nome: "Empresas", icone: Building2 },
  { href: "/dashboard/scout/oportunidades", nome: "Oportunidades", icone: Briefcase },
  { href: "/dashboard/scout/mensagens", nome: "Mensagens", icone: Mail },
  { href: "/dashboard/scout/produtos", nome: "Produtos", icone: Package },
  { href: "/dashboard/scout/tarefas", nome: "Tarefas", icone: CheckSquare },
];

export function ScoutNav({ porAprovar }: { porAprovar: number }) {
  const caminho = usePathname();
  const ativa = SECOES.filter((s) => caminho === s.href || caminho.startsWith(`${s.href}/`)).sort((a, b) => b.href.length - a.href.length)[0];
  return (
    <nav className="-mx-1 flex gap-1 overflow-x-auto pb-1">
      {SECOES.map((s) => {
        const sel = ativa?.href === s.href;
        return (
          <Link
            key={s.href}
            href={s.href}
            className={cn("relative flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors", sel ? "text-primary-foreground" : "text-muted-foreground hover:bg-muted hover:text-foreground")}
          >
            {sel ? <motion.span layoutId="scout-nav" className="absolute inset-0 rounded-lg bg-primary" transition={{ type: "spring", stiffness: 420, damping: 34 }} /> : null}
            <s.icone className="relative size-4" />
            <span className="relative">{s.nome}</span>
            {s.href.endsWith("mensagens") && porAprovar > 0 ? (
              <span className={cn("relative rounded-full px-1.5 text-[11px] font-semibold", sel ? "bg-white/25" : "bg-amber-500 text-white")}>{porAprovar}</span>
            ) : null}
          </Link>
        );
      })}
    </nav>
  );
}

type Estado = {
  pausado: boolean;
  limite: number;
  gasto: number;
  fila: number;
  aCorrer: { id: string; tipo: string; titulo: string }[];
  ultima: { id: string; titulo: string; resultado: string | null; estado: string } | null;
  total: number;
  semOrcamento: boolean;
};

// O motor visto de fora: o que está a fazer agora, a fila e o gasto do dia.
// Quando acaba uma tarefa, a página volta a pedir os dados sozinha.
export function AoVivo() {
  const router = useRouter();
  const [e, setE] = useState<Estado | null>(null);
  const [aGuardar, iniciar] = useTransition();
  const totalAnterior = useRef<number | null>(null);

  useEffect(() => {
    let parado = false;
    async function ler() {
      if (document.visibilityState !== "visible") return;
      try {
        const r = await fetch("/api/scout/estado", { cache: "no-store" });
        if (!r.ok || parado) return;
        const d = (await r.json()) as Estado;
        setE(d);
        if (totalAnterior.current !== null && d.total !== totalAnterior.current) router.refresh();
        totalAnterior.current = d.total;
      } catch {
        // tenta outra vez
      }
    }
    ler();
    const id = setInterval(ler, 4000);
    return () => {
      parado = true;
      clearInterval(id);
    };
  }, [router]);

  const ativo = !!e && !e.pausado && (e.aCorrer.length > 0 || e.fila > 0) && !e.semOrcamento;
  const estado = !e ? "…" : e.pausado ? "Em pausa" : e.semOrcamento ? "Limite do dia atingido" : e.aCorrer.length ? "A trabalhar" : e.fila ? "À espera de vez" : "Sem trabalho";

  return (
    <div className="flex flex-wrap items-center gap-2">
      <div className="flex min-w-0 items-center gap-2.5 rounded-xl border bg-card px-3 py-2 shadow-sm">
        <span className="relative flex size-2.5">
          {ativo ? <span className="absolute inline-flex size-full animate-ping rounded-full bg-emerald-400 opacity-75" /> : null}
          <span className={cn("relative inline-flex size-2.5 rounded-full", ativo ? "bg-emerald-500" : e?.pausado || e?.semOrcamento ? "bg-amber-500" : "bg-zinc-300")} />
        </span>
        <div className="min-w-0 text-xs leading-tight">
          <div className="font-semibold">{estado}</div>
          <AnimatePresence mode="wait">
            <motion.div
              key={e?.aCorrer[0]?.id ?? e?.ultima?.id ?? "nada"}
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              className="max-w-72 truncate text-muted-foreground"
            >
              {e?.aCorrer.length
                ? `${e.aCorrer[0].titulo || TIPO_TAREFA[e.aCorrer[0].tipo]}${e.aCorrer.length > 1 ? ` e mais ${e.aCorrer.length - 1}` : ""}`
                : e?.ultima
                  ? `Última: ${e.ultima.titulo}`
                  : "Crie uma pesquisa para começar"}
            </motion.div>
          </AnimatePresence>
        </div>
        {e ? (
          <div className="ml-1 hidden border-l pl-2.5 text-xs leading-tight text-muted-foreground sm:block">
            <div>
              <span className="font-semibold text-foreground">{e.fila}</span> na fila
            </div>
            <div title="Gasto de IA hoje / limite diário">
              {eur(e.gasto)} / {eur(e.limite, 0)}
            </div>
          </div>
        ) : null}
      </div>
      {e ? (
        <div className="flex gap-1">
          <button
            type="button"
            disabled={aGuardar}
            title={e.pausado ? "Retomar o Scout" : "Pausar o Scout"}
            onClick={() =>
              iniciar(async () => {
                await guardarDefinicoes({ pausado: !e.pausado });
                setE({ ...e, pausado: !e.pausado });
                toast.success(e.pausado ? "Scout a trabalhar." : "Scout em pausa.");
              })
            }
            className="flex size-9 items-center justify-center rounded-lg border bg-card shadow-sm transition hover:bg-muted"
          >
            {e.pausado ? <Play className="size-4" /> : <Pause className="size-4" />}
          </button>
          {!e.pausado ? (
            <button
              type="button"
              disabled={aGuardar}
              title="Correr a fila agora"
              onClick={() =>
                iniciar(async () => {
                  await correrAgora();
                  toast.success("A correr a fila.");
                })
              }
              className="flex size-9 items-center justify-center rounded-lg border bg-card shadow-sm transition hover:bg-muted"
            >
              <Zap className="size-4" />
            </button>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

export function TituloScout() {
  return (
    <div className="flex items-center gap-3">
      <motion.div
        initial={{ rotate: -30, scale: 0.6, opacity: 0 }}
        animate={{ rotate: 0, scale: 1, opacity: 1 }}
        transition={{ type: "spring", stiffness: 260, damping: 18 }}
        className="relative flex size-11 items-center justify-center rounded-xl bg-gradient-to-br from-primary to-violet-600 text-white shadow-lg shadow-primary/25"
      >
        <Radar className="size-6" />
        <motion.span
          className="absolute inset-0 rounded-xl border-2 border-primary"
          animate={{ scale: [1, 1.35], opacity: [0.6, 0] }}
          transition={{ duration: 2.2, repeat: Infinity, ease: "easeOut" }}
        />
      </motion.div>
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Snaptie Scout</h1>
        <p className="text-sm text-muted-foreground">Prospeção comercial com IA: descobre, investiga, avalia e prepara o contacto.</p>
      </div>
    </div>
  );
}
