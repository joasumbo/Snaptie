"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { motion } from "motion/react";
import { toast } from "sonner";
import { Check, Loader2, RotateCcw, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cancelarTarefa, concluirTarefa, guardarDefinicoes, tentarDeNovo } from "@/app/dashboard/scout/acoes";
import { areaClasse, campoClasse } from "./ui";
import { cn } from "@/lib/utils";

type R = { ok: boolean; message?: string };

function useAcao() {
  const router = useRouter();
  const [aGuardar, iniciar] = useTransition();
  return {
    aGuardar,
    correr: (f: () => Promise<R>, sucesso: string) =>
      iniciar(async () => {
        const r = await f();
        if (!r.ok) return void toast.error(r.message ?? "Não foi possível.");
        toast.success(sucesso);
        router.refresh();
      }),
  };
}

export function AcoesTarefaHumana({ id }: { id: string }) {
  const { aGuardar, correr } = useAcao();
  const [nota, setNota] = useState("");
  const [aberto, setAberto] = useState(false);
  if (!aberto)
    return (
      <div className="flex gap-1">
        <Button size="sm" variant="outline" onClick={() => setAberto(true)}>
          <Check /> Feito
        </Button>
        <Button size="icon" variant="ghost" disabled={aGuardar} aria-label="Cancelar tarefa" onClick={() => correr(() => cancelarTarefa(id), "Tarefa cancelada.")}>
          <X />
        </Button>
      </div>
    );
  return (
    <motion.form
      initial={{ opacity: 0, width: 0 }}
      animate={{ opacity: 1, width: "auto" }}
      className="flex gap-1"
      onSubmit={(e) => {
        e.preventDefault();
        correr(() => concluirTarefa(id, nota), "Tarefa concluída.");
      }}
    >
      <input autoFocus value={nota} onChange={(e) => setNota(e.target.value)} placeholder="O que aconteceu? (opcional)" className={cn(campoClasse, "w-56")} />
      <Button size="sm" type="submit" disabled={aGuardar}>
        {aGuardar ? <Loader2 className="animate-spin" /> : <Check />}
      </Button>
    </motion.form>
  );
}

export function TentarDeNovo({ id }: { id: string }) {
  const { aGuardar, correr } = useAcao();
  return (
    <div className="flex gap-1">
      <Button size="sm" variant="outline" disabled={aGuardar} onClick={() => correr(() => tentarDeNovo(id), "De volta à fila.")}>
        <RotateCcw /> Tentar de novo
      </Button>
      <Button size="icon" variant="ghost" disabled={aGuardar} aria-label="Cancelar tarefa" onClick={() => correr(() => cancelarTarefa(id), "Tarefa cancelada.")}>
        <X />
      </Button>
    </div>
  );
}

export function FormDefinicoes({ inicial }: { inicial: { pausado: boolean; limiteDiaEur: number; assinatura: string; paralelo: number } }) {
  const { aGuardar, correr } = useAcao();
  const [f, setF] = useState(inicial);
  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        correr(() => guardarDefinicoes(f), "Definições guardadas.");
      }}
    >
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" checked={f.pausado} onChange={(e) => setF({ ...f, pausado: e.target.checked })} className="size-4 accent-primary" />
        Scout em pausa (não corre nada sozinho)
      </label>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="space-y-1">
          <span className="text-xs font-medium text-muted-foreground">Limite de gasto por dia (€)</span>
          <input type="number" min={0} max={500} step={0.5} value={f.limiteDiaEur} onChange={(e) => setF({ ...f, limiteDiaEur: Number(e.target.value) })} className={campoClasse} />
        </label>
        <label className="space-y-1">
          <span className="text-xs font-medium text-muted-foreground">Tarefas em paralelo</span>
          <input type="number" min={1} max={6} value={f.paralelo} onChange={(e) => setF({ ...f, paralelo: Number(e.target.value) })} className={campoClasse} />
        </label>
      </div>
      <label className="block space-y-1">
        <span className="text-xs font-medium text-muted-foreground">Assinatura das mensagens</span>
        <textarea value={f.assinatura} onChange={(e) => setF({ ...f, assinatura: e.target.value })} rows={3} className={areaClasse} />
      </label>
      <Button type="submit" disabled={aGuardar}>
        {aGuardar ? <Loader2 className="animate-spin" /> : null} Guardar
      </Button>
    </form>
  );
}
