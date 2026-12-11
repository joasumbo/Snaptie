"use client";

import { useCallback, useEffect, useState, useTransition } from "react";
import { toast } from "sonner";
import { Check, EyeOff, Loader2, Monitor, RotateCcw, Trash2 } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import {
  dadosDiversao,
  limparDiversao,
  marcarPremioEntregue,
  moderarPergunta,
  type DadosDiversao,
} from "@/app/dashboard/qr-codes/diversao-actions";
import { NOME_JOGO } from "@/lib/diversao";
import { cn } from "@/lib/utils";

const data = (iso: string) => new Date(iso).toLocaleString("pt-PT", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });

// O que aconteceu num elemento de Diversão: votos, vencedores da roda,
// pontuações e perguntas, com o que o dono pode fazer a cada um.
export function DiversaoDados({ blockId, titulo, onClose }: { blockId: string; titulo: string; onClose: () => void }) {
  const [dados, setDados] = useState<DadosDiversao | null | undefined>(undefined);
  const [aGuardar, iniciar] = useTransition();

  const carregar = useCallback(() => {
    dadosDiversao(blockId).then(setDados).catch(() => setDados(null));
  }, [blockId]);
  useEffect(() => {
    carregar();
    const id = setInterval(carregar, 8000);
    return () => clearInterval(id);
  }, [carregar]);

  function correr(fn: () => Promise<{ ok: boolean; message?: string }>, ok?: string) {
    iniciar(async () => {
      const r = await fn();
      if (!r.ok) toast.error(r.message ?? "Erro.");
      else if (ok) toast.success(ok);
      carregar();
    });
  }

  function limpar(o_que: "dados" | "banco", pergunta: string) {
    if (!confirm(pergunta)) return;
    correr(() => limparDiversao(blockId, o_que), "Feito.");
  }

  let corpo: React.ReactNode = (
    <div className="flex justify-center py-8">
      <Loader2 className="size-5 animate-spin text-muted-foreground" />
    </div>
  );
  if (dados === null) corpo = <p className="py-6 text-center text-sm text-muted-foreground">Não foi possível carregar.</p>;
  else if (dados?.tipo === "VOTACAO") {
    const max = Math.max(1, ...dados.opcoes.map((o) => o.votos));
    corpo = (
      <div className="space-y-3">
        <p className="text-sm text-muted-foreground">{dados.total} votos</p>
        {dados.opcoes.map((o) => (
          <div key={o.texto}>
            <div className="flex justify-between text-sm">
              <span>{o.texto}</span>
              <span className="font-semibold tabular-nums">
                {o.votos} ({dados.total ? Math.round((o.votos / dados.total) * 100) : 0}%)
              </span>
            </div>
            <div className="mt-1 h-2 rounded-full bg-muted">
              <div className="h-full rounded-full bg-indigo-600" style={{ width: `${(o.votos / max) * 100}%` }} />
            </div>
          </div>
        ))}
        <Button variant="outline" size="sm" onClick={() => limpar("dados", "Apagar todos os votos e recomeçar a votação?")}>
          <RotateCcw /> Recomeçar a votação
        </Button>
      </div>
    );
  } else if (dados?.tipo === "RODA_SORTE") {
    const porPremio = new Map<string, number>();
    for (const j of dados.jogadas) porPremio.set(j.premio ?? "-", (porPremio.get(j.premio ?? "-") ?? 0) + 1);
    corpo = (
      <div className="space-y-3">
        <div className="flex flex-wrap gap-1.5 text-xs">
          {[...porPremio].map(([p, n]) => (
            <span key={p} className="rounded-full bg-muted px-2.5 py-1">
              {p}: <strong>{n}</strong>
            </span>
          ))}
        </div>
        {dados.jogadas.length === 0 ? <p className="text-sm text-muted-foreground">Ainda ninguém jogou.</p> : null}
        <ul className="max-h-80 divide-y overflow-y-auto rounded-lg border text-sm">
          {dados.jogadas.map((j) => (
            <li key={j.id} className="flex items-center justify-between gap-3 p-2.5">
              <div className="min-w-0">
                <div className="font-medium">{j.premio}</div>
                <div className="truncate text-xs text-muted-foreground">
                  {data(j.data)}
                  {j.nome ? ` · ${j.nome}` : ""}
                  {j.contacto ? ` · ${j.contacto}` : ""}
                </div>
              </div>
              <label className="flex shrink-0 items-center gap-1.5 text-xs">
                <input type="checkbox" checked={j.entregue} onChange={(e) => correr(() => marcarPremioEntregue(blockId, j.id, e.target.checked))} />
                Entregue
              </label>
            </li>
          ))}
        </ul>
        <Button variant="outline" size="sm" onClick={() => limpar("dados", "Apagar todas as jogadas? O stock dos prémios volta ao início.")}>
          <RotateCcw /> Recomeçar a roda
        </Button>
      </div>
    );
  } else if (dados?.tipo === "JOGOS") {
    corpo = (
      <div className="space-y-3">
        {dados.perguntasNoBanco !== undefined ? (
          <p className="text-sm text-muted-foreground">{dados.perguntasNoBanco} perguntas no banco do quiz (feitas pela IA).</p>
        ) : null}
        {dados.pontuacoes.length === 0 ? <p className="text-sm text-muted-foreground">Ainda não há pontuações.</p> : null}
        <ol className="max-h-80 divide-y overflow-y-auto rounded-lg border text-sm">
          {dados.pontuacoes.map((p, i) => (
            <li key={p.id} className="flex items-center gap-3 p-2.5">
              <span className="w-6 text-right text-muted-foreground">{i + 1}</span>
              <span className="min-w-0 flex-1 truncate font-medium">{p.nome}</span>
              <span className="text-xs text-muted-foreground">{NOME_JOGO[p.jogo as keyof typeof NOME_JOGO] ?? p.jogo}</span>
              <span className="w-14 text-right font-semibold tabular-nums">{p.pontos}</span>
            </li>
          ))}
        </ol>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" onClick={() => limpar("dados", "Apagar todas as pontuações?")}>
            <RotateCcw /> Limpar pontuações
          </Button>
          {dados.perguntasNoBanco !== undefined ? (
            <Button variant="outline" size="sm" onClick={() => limpar("banco", "Apagar as perguntas do quiz? A IA faz perguntas novas no próximo jogo.")}>
              <RotateCcw /> Perguntas novas
            </Button>
          ) : null}
        </div>
      </div>
    );
  } else if (dados?.tipo === "PERGUNTAS_ANONIMAS") {
    const pendentes = dados.perguntas.filter((p) => p.estado === "pendente").length;
    corpo = (
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-sm text-muted-foreground">
            {dados.perguntas.length} perguntas{pendentes ? `, ${pendentes} à espera de aprovação` : ""}
          </p>
          <Button variant="outline" size="sm" nativeButton={false} render={<a href={`/ecra/${blockId}`} target="_blank" rel="noreferrer" />}>
            <Monitor /> Abrir o ecrã
          </Button>
        </div>
        <ul className="max-h-96 divide-y overflow-y-auto rounded-lg border text-sm">
          {dados.perguntas.map((p) => (
            <li key={p.id} className={cn("flex items-start gap-3 p-2.5", p.estado === "oculta" && "opacity-50")}>
              <div className="min-w-0 flex-1">
                <div>{p.texto}</div>
                <div className="text-xs text-muted-foreground">
                  {data(p.data)} · {p.estado === "aprovada" ? "aprovada" : p.estado === "oculta" ? "oculta" : "à espera"}
                </div>
              </div>
              <div className="flex shrink-0 gap-1">
                {p.estado !== "aprovada" ? (
                  <button type="button" title="Aprovar" disabled={aGuardar} onClick={() => correr(() => moderarPergunta(blockId, p.id, "aprovada"))} className="rounded-md border p-1.5 text-emerald-700 hover:bg-emerald-50">
                    <Check className="size-4" />
                  </button>
                ) : (
                  <button type="button" title="Ocultar" disabled={aGuardar} onClick={() => correr(() => moderarPergunta(blockId, p.id, "oculta"))} className="rounded-md border p-1.5 hover:bg-muted">
                    <EyeOff className="size-4" />
                  </button>
                )}
                <button type="button" title="Apagar" disabled={aGuardar} onClick={() => correr(() => moderarPergunta(blockId, p.id, "apagar"))} className="rounded-md border p-1.5 text-red-600 hover:bg-red-50">
                  <Trash2 className="size-4" />
                </button>
              </div>
            </li>
          ))}
        </ul>
      </div>
    );
  }

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{titulo}</DialogTitle>
        </DialogHeader>
        {corpo}
      </DialogContent>
    </Dialog>
  );
}
