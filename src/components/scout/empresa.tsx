"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { toast } from "sonner";
import { ChevronDown, ExternalLink, Loader2, Mail, Plus, RefreshCw, ScanSearch, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  adicionarContacto,
  mudarEstadoContacto,
  mudarEstadoEmpresa,
  mudarEstadoOportunidade,
  prepararMensagem,
  reavaliar,
  registarInteracao,
  reinvestigar,
} from "@/app/dashboard/scout/acoes";
import { CONCLUSAO, ESTADO_OPORTUNIDADE, PRIORIDADE, RESULTADO, TIPO_INTERACAO, type Sinal } from "@/lib/scout/tipos";
import { Anel, Etiqueta, areaClasse, campoClasse } from "./ui";
import { cn } from "@/lib/utils";

type Res = { ok: true } | { ok: false; message: string };

function useAcao() {
  const router = useRouter();
  const [aGuardar, iniciar] = useTransition();
  const correr = (fn: () => Promise<Res | { ok: true; id?: string }>, ok?: string) =>
    iniciar(async () => {
      const r = await fn();
      if (!r.ok) return void toast.error((r as { message: string }).message);
      if (ok) toast.success(ok);
      router.refresh();
    });
  return { aGuardar, correr };
}

export function AcoesEmpresa({ id, estado, website }: { id: string; estado: string; website: string | null }) {
  const { aGuardar, correr } = useAcao();
  return (
    <div className="flex flex-wrap items-center gap-2">
      {website ? (
        <Button variant="outline" size="sm" nativeButton={false} render={<a href={website} target="_blank" rel="noreferrer" />}>
          <ExternalLink /> Site
        </Button>
      ) : null}
      <Button variant="outline" size="sm" disabled={aGuardar} onClick={() => correr(() => reinvestigar(id), "Na fila para voltar a investigar.")}>
        <ScanSearch /> Investigar de novo
      </Button>
      <Button variant="outline" size="sm" disabled={aGuardar} onClick={() => correr(() => reavaliar(id), "Na fila para reavaliar os produtos.")}>
        <RefreshCw /> Reavaliar produtos
      </Button>
      <select
        value=""
        disabled={aGuardar}
        onChange={(e) => {
          const v = e.target.value;
          if (!v) return;
          if (v === "nao_contactar" && !confirm("Marcar para não contactar? Cancela as mensagens e tarefas desta empresa.")) return;
          correr(() => mudarEstadoEmpresa(id, v), "Estado mudado.");
        }}
        className={cn(campoClasse, "h-7 w-auto text-xs")}
      >
        <option value="">Mudar estado…</option>
        {[
          ["qualificada", "Qualificada"],
          ["investigada", "Investigada"],
          ["cliente", "Cliente"],
          ["descartada", "Descartada"],
          ["nao_contactar", "Não contactar (oposição)"],
        ]
          .filter(([v]) => v !== estado)
          .map(([v, n]) => (
            <option key={v} value={v}>
              {n}
            </option>
          ))}
      </select>
    </div>
  );
}

export type EvidenciaVista = { id: string; facto: string; url: string; conclusao: string; citacao: string | null; titulo: string | null };

export type OportunidadeVista = {
  id: string;
  produto: string;
  produtoDescricao: string;
  necessidade: string;
  sinais: Sinal[];
  compatibilidade: number;
  potencial: number;
  momento: number;
  confianca: string;
  justificacao: string;
  lacunas: string[];
  prioridade: string;
  estado: string;
  valor: string | null;
  motivoValor: string | null;
  temMensagem: boolean;
};

export function CartaoOportunidade({ o, evidencias, aberto: abertoInicial = false, naoContactar }: { o: OportunidadeVista; evidencias: Record<string, EvidenciaVista>; aberto?: boolean; naoContactar: boolean }) {
  const [aberto, setAberto] = useState(abertoInicial);
  const { aGuardar, correr } = useAcao();
  return (
    <motion.div layout className="overflow-hidden rounded-xl border bg-card shadow-sm">
      <button type="button" onClick={() => setAberto((a) => !a)} className="flex w-full items-center gap-4 p-4 text-left transition hover:bg-muted/40">
        <Anel valor={o.compatibilidade} tamanho={54} />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-semibold">{o.produto}</span>
            <Etiqueta cor={PRIORIDADE[o.prioridade]?.cor ?? ""}>Prioridade {PRIORIDADE[o.prioridade]?.nome.toLowerCase()}</Etiqueta>
            <Etiqueta cor={ESTADO_OPORTUNIDADE[o.estado]?.cor ?? ""}>{ESTADO_OPORTUNIDADE[o.estado]?.nome}</Etiqueta>
          </div>
          <p className={cn("mt-1 text-sm text-muted-foreground", !aberto && "line-clamp-2")}>{o.justificacao}</p>
        </div>
        <motion.span animate={{ rotate: aberto ? 180 : 0 }}>
          <ChevronDown className="size-5 text-muted-foreground" />
        </motion.span>
      </button>
      <AnimatePresence initial={false}>
        {aberto ? (
          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.3 }} className="overflow-hidden">
            <div className="space-y-4 border-t px-4 pb-4 pt-4">
              <div className="flex flex-wrap items-center gap-6">
                <Anel valor={o.compatibilidade} rotulo="Compatib." tamanho={58} />
                <Anel valor={o.potencial} rotulo="Potencial" tamanho={58} />
                <Anel valor={o.momento} rotulo="Momento" tamanho={58} />
                <div className="text-sm">
                  <div className="text-muted-foreground">Confiança</div>
                  <div className="font-semibold capitalize">{o.confianca === "media" ? "média" : o.confianca}</div>
                  {o.valor ? (
                    <div className="mt-1 text-muted-foreground">
                      Valor estimado: <span className="font-semibold text-foreground">{o.valor}</span>
                    </div>
                  ) : null}
                </div>
              </div>
              <p className="rounded-lg bg-muted/50 p-3 text-xs text-muted-foreground">
                A compatibilidade diz se o negócio encaixa no produto; o momento são sinais atuais (expansão, novidades). Nenhum dos dois é intenção de compra.
              </p>
              {o.necessidade ? (
                <div>
                  <div className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Necessidade</div>
                  <p className="mt-1 text-sm">{o.necessidade}</p>
                </div>
              ) : null}
              <div>
                <div className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Porquê (sinais e fontes)</div>
                <ul className="mt-2 space-y-2">
                  {o.sinais.map((s, i) => (
                    <li key={i} className="rounded-lg border p-2.5 text-sm">
                      <div className="flex items-start gap-2">
                        <Etiqueta cor={CONCLUSAO[s.tipo]?.cor ?? ""} className="shrink-0">
                          {CONCLUSAO[s.tipo]?.nome}
                        </Etiqueta>
                        <span>{s.sinal}</span>
                      </div>
                      {s.evidencias.length ? (
                        <div className="mt-1.5 space-y-1 pl-1">
                          {s.evidencias.map((id) => {
                            const ev = evidencias[id];
                            if (!ev) return null;
                            return (
                              <a key={id} href={ev.url} target="_blank" rel="noreferrer" className="flex items-start gap-1.5 text-xs text-muted-foreground hover:text-primary">
                                <ExternalLink className="mt-0.5 size-3 shrink-0" />
                                <span>
                                  {ev.citacao ? `"${ev.citacao}"` : ev.facto} <span className="opacity-70">({hostDe(ev.url)})</span>
                                </span>
                              </a>
                            );
                          })}
                        </div>
                      ) : (
                        <div className="mt-1 pl-1 text-xs italic text-muted-foreground">Sem fonte direta: dedução da IA.</div>
                      )}
                    </li>
                  ))}
                </ul>
              </div>
              {o.lacunas.length ? (
                <div>
                  <div className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Falta confirmar</div>
                  <ul className="mt-1 list-inside list-disc text-sm text-muted-foreground">
                    {o.lacunas.map((l) => (
                      <li key={l}>{l}</li>
                    ))}
                  </ul>
                </div>
              ) : null}
              {o.motivoValor ? <p className="text-xs text-muted-foreground">Valor: {o.motivoValor}</p> : null}
              <div className="flex flex-wrap items-center gap-2 border-t pt-3">
                <select
                  value={o.estado}
                  disabled={aGuardar}
                  onChange={(e) => correr(() => mudarEstadoOportunidade(o.id, e.target.value), "Oportunidade atualizada.")}
                  className={cn(campoClasse, "h-8 w-auto")}
                >
                  {Object.entries(ESTADO_OPORTUNIDADE).map(([v, e]) => (
                    <option key={v} value={v}>
                      {e.nome}
                    </option>
                  ))}
                </select>
                {!naoContactar ? (
                  <Button size="sm" variant={o.temMensagem ? "outline" : "default"} disabled={aGuardar} onClick={() => correr(() => prepararMensagem(o.id), "A preparar a mensagem…")}>
                    {aGuardar ? <Loader2 className="animate-spin" /> : <Sparkles />}
                    {o.temMensagem ? "Preparar outra mensagem" : "Preparar mensagem"}
                  </Button>
                ) : null}
              </div>
            </div>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </motion.div>
  );
}

function hostDe(url: string) {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}

export function EstadoContacto({ id, estado }: { id: string; estado: string }) {
  const { aGuardar, correr } = useAcao();
  return (
    <select value={estado} disabled={aGuardar} onChange={(e) => correr(() => mudarEstadoContacto(id, e.target.value))} className={cn(campoClasse, "h-7 w-auto text-xs")}>
      <option value="por_verificar">Por verificar</option>
      <option value="valido">Válido</option>
      <option value="invalido">Inválido</option>
      <option value="nao_contactar">Não contactar</option>
    </select>
  );
}

export function NovoContacto({ empresaId }: { empresaId: string }) {
  const { aGuardar, correr } = useAcao();
  const [aberto, setAberto] = useState(false);
  const [f, setF] = useState({ nome: "", cargo: "", papel: "geral", email: "", telefone: "" });
  if (!aberto)
    return (
      <Button variant="ghost" size="sm" onClick={() => setAberto(true)}>
        <Plus /> Contacto
      </Button>
    );
  return (
    <motion.form
      initial={{ opacity: 0, height: 0 }}
      animate={{ opacity: 1, height: "auto" }}
      onSubmit={(e) => {
        e.preventDefault();
        correr(async () => {
          const r = await adicionarContacto(empresaId, f);
          if (r.ok) setAberto(false);
          return r;
        }, "Contacto adicionado.");
      }}
      className="mt-3 grid gap-2 rounded-lg border bg-muted/30 p-3 sm:grid-cols-2"
    >
      <input placeholder="Nome" value={f.nome} onChange={(e) => setF({ ...f, nome: e.target.value })} className={campoClasse} />
      <input placeholder="Cargo" value={f.cargo} onChange={(e) => setF({ ...f, cargo: e.target.value })} className={campoClasse} />
      <input placeholder="Email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} className={campoClasse} />
      <input placeholder="Telefone" value={f.telefone} onChange={(e) => setF({ ...f, telefone: e.target.value })} className={campoClasse} />
      <select value={f.papel} onChange={(e) => setF({ ...f, papel: e.target.value })} className={campoClasse}>
        {["geral", "compras", "comercial", "direcao", "parcerias", "outro"].map((p) => (
          <option key={p} value={p}>
            {p === "direcao" ? "direção" : p}
          </option>
        ))}
      </select>
      <Button type="submit" disabled={aGuardar}>
        Guardar
      </Button>
    </motion.form>
  );
}

export function RegistarInteracao({ empresaId, oportunidades, contactos }: { empresaId: string; oportunidades: { id: string; nome: string }[]; contactos: { id: string; nome: string }[] }) {
  const { aGuardar, correr } = useAcao();
  const [aberto, setAberto] = useState(false);
  const vazio = { tipo: "email", canal: "email", resumo: "", resultado: "", oportunidadeId: oportunidades[0]?.id ?? "", contactoId: "", valorVenda: "", proximaAcao: "", proximaData: "" };
  const [f, setF] = useState(vazio);
  if (!aberto)
    return (
      <Button size="sm" onClick={() => setAberto(true)}>
        <Mail /> Registar contacto ou resultado
      </Button>
    );
  return (
    <motion.form
      initial={{ opacity: 0, y: -6 }}
      animate={{ opacity: 1, y: 0 }}
      onSubmit={(e) => {
        e.preventDefault();
        correr(async () => {
          const r = await registarInteracao(empresaId, f);
          if (r.ok) {
            setF(vazio);
            setAberto(false);
          }
          return r;
        }, "Registado no histórico.");
      }}
      className="space-y-2 rounded-xl border bg-muted/30 p-3"
    >
      <div className="grid gap-2 sm:grid-cols-3">
        <select value={f.tipo} onChange={(e) => setF({ ...f, tipo: e.target.value })} className={campoClasse}>
          {Object.entries(TIPO_INTERACAO)
            .filter(([v]) => !["pesquisa", "investigacao"].includes(v))
            .map(([v, n]) => (
              <option key={v} value={v}>
                {n}
              </option>
            ))}
        </select>
        <select value={f.resultado} onChange={(e) => setF({ ...f, resultado: e.target.value })} className={campoClasse}>
          <option value="">Resultado…</option>
          {Object.entries(RESULTADO).map(([v, n]) => (
            <option key={v} value={v}>
              {n}
            </option>
          ))}
        </select>
        <select value={f.oportunidadeId} onChange={(e) => setF({ ...f, oportunidadeId: e.target.value })} className={campoClasse}>
          <option value="">Sem produto</option>
          {oportunidades.map((o) => (
            <option key={o.id} value={o.id}>
              {o.nome}
            </option>
          ))}
        </select>
      </div>
      <textarea required placeholder="O que aconteceu?" value={f.resumo} onChange={(e) => setF({ ...f, resumo: e.target.value })} className={areaClasse} />
      <div className="grid gap-2 sm:grid-cols-4">
        <select value={f.contactoId} onChange={(e) => setF({ ...f, contactoId: e.target.value })} className={campoClasse}>
          <option value="">Contacto…</option>
          {contactos.map((c) => (
            <option key={c.id} value={c.id}>
              {c.nome}
            </option>
          ))}
        </select>
        <input placeholder="Valor da venda (€)" inputMode="decimal" value={f.valorVenda} onChange={(e) => setF({ ...f, valorVenda: e.target.value })} className={campoClasse} />
        <input placeholder="Próximo passo" value={f.proximaAcao} onChange={(e) => setF({ ...f, proximaAcao: e.target.value })} className={campoClasse} />
        <input type="date" value={f.proximaData} onChange={(e) => setF({ ...f, proximaData: e.target.value })} className={campoClasse} />
      </div>
      <div className="flex gap-2">
        <Button type="submit" size="sm" disabled={aGuardar}>
          {aGuardar ? <Loader2 className="animate-spin" /> : null}Guardar
        </Button>
        <Button type="button" size="sm" variant="ghost" onClick={() => setAberto(false)}>
          Cancelar
        </Button>
      </div>
    </motion.form>
  );
}
