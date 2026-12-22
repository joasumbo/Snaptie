"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion } from "motion/react";
import { toast } from "sonner";
import { Check, Copy, Loader2, Mail, Send, Undo2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { guardarMensagem, marcarEnviada, mudarEstadoMensagem } from "@/app/dashboard/scout/acoes";
import { ESTADO_MENSAGEM, IDIOMAS } from "@/lib/scout/tipos";
import { Etiqueta, areaClasse, campoClasse } from "./ui";
import { cn } from "@/lib/utils";

export type MensagemVista = {
  id: string;
  empresaId: string;
  empresa: string;
  produto: string | null;
  para: string | null;
  paraNome: string | null;
  idioma: string;
  assunto: string;
  corpo: string;
  porque: string;
  estado: string;
  criada: string;
};

export function CartaoMensagem({ m, mostrarEmpresa = false }: { m: MensagemVista; mostrarEmpresa?: boolean }) {
  const router = useRouter();
  const [aGuardar, iniciar] = useTransition();
  const [assunto, setAssunto] = useState(m.assunto);
  const [corpo, setCorpo] = useState(m.corpo);
  const alterada = assunto !== m.assunto || corpo !== m.corpo;
  const editavel = m.estado === "rascunho" || m.estado === "aprovada";

  const correr = (fn: () => Promise<{ ok: boolean; message?: string }>, ok: string) =>
    iniciar(async () => {
      if (alterada && editavel) {
        const g = await guardarMensagem(m.id, assunto, corpo);
        if (!g.ok) return void toast.error(g.message);
      }
      const r = await fn();
      if (!r.ok) return void toast.error(r.message ?? "Erro.");
      toast.success(ok);
      router.refresh();
    });

  const mailto = m.para ? `mailto:${m.para}?subject=${encodeURIComponent(assunto)}&body=${encodeURIComponent(corpo)}` : null;

  return (
    <motion.div layout initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="rounded-xl border bg-card p-4 shadow-sm">
      <div className="flex flex-wrap items-center gap-2 text-sm">
        {mostrarEmpresa ? (
          <Link href={`/dashboard/scout/empresas/${m.empresaId}`} className="font-semibold hover:text-primary">
            {m.empresa}
          </Link>
        ) : null}
        <Etiqueta cor={ESTADO_MENSAGEM[m.estado]?.cor ?? ""}>{ESTADO_MENSAGEM[m.estado]?.nome}</Etiqueta>
        {m.produto ? <Etiqueta cor="bg-primary/10 text-primary">{m.produto}</Etiqueta> : null}
        <span className="text-xs text-muted-foreground">
          {IDIOMAS[m.idioma] ?? m.idioma} · {m.criada}
        </span>
      </div>
      <div className="mt-2 text-sm">
        Para:{" "}
        {m.para ? (
          <span className="font-medium">
            {m.paraNome ? `${m.paraNome} <${m.para}>` : m.para}
          </span>
        ) : (
          <span className="text-amber-700">sem email conhecido (veja a tarefa "Encontrar um email")</span>
        )}
      </div>
      <div className="mt-3 space-y-2">
        <input value={assunto} disabled={!editavel} onChange={(e) => setAssunto(e.target.value)} className={cn(campoClasse, "font-medium")} />
        <textarea value={corpo} disabled={!editavel} onChange={(e) => setCorpo(e.target.value)} rows={Math.min(16, corpo.split("\n").length + 2)} className={`${areaClasse} leading-relaxed`} />
      </div>
      {m.porque ? <p className="mt-2 text-xs italic text-muted-foreground">Porquê este ângulo: {m.porque}</p> : null}
      <div className="mt-3 flex flex-wrap gap-2">
        {m.estado === "rascunho" ? (
          <Button size="sm" disabled={aGuardar} onClick={() => correr(() => mudarEstadoMensagem(m.id, "aprovada"), "Aprovada.")}>
            {aGuardar ? <Loader2 className="animate-spin" /> : <Check />}
            Aprovar
          </Button>
        ) : null}
        {alterada && editavel ? (
          <Button size="sm" variant="outline" disabled={aGuardar} onClick={() => correr(async () => ({ ok: true }), "Alterações guardadas.")}>
            Guardar alterações
          </Button>
        ) : null}
        {m.estado === "aprovada" ? (
          <>
            {mailto ? (
              <Button size="sm" variant="outline" nativeButton={false} render={<a href={mailto} />}>
                <Mail /> Abrir no email
              </Button>
            ) : null}
            <Button
              size="sm"
              variant="outline"
              onClick={() => {
                navigator.clipboard.writeText(`${assunto}\n\n${corpo}`);
                toast.success("Copiada.");
              }}
            >
              <Copy /> Copiar
            </Button>
            <Button size="sm" disabled={aGuardar} onClick={() => correr(() => marcarEnviada(m.id), "Registada como enviada. Seguimento daqui a 5 dias.")}>
              <Send /> Marcar como enviada
            </Button>
            <Button size="sm" variant="ghost" disabled={aGuardar} onClick={() => correr(() => mudarEstadoMensagem(m.id, "rascunho"), "Voltou a rascunho.")}>
              <Undo2 />
            </Button>
          </>
        ) : null}
        {editavel ? (
          <Button size="sm" variant="ghost" disabled={aGuardar} onClick={() => correr(() => mudarEstadoMensagem(m.id, "rejeitada"), "Rejeitada.")}>
            <X /> Rejeitar
          </Button>
        ) : null}
      </div>
    </motion.div>
  );
}
