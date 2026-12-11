"use client";

import { useCallback, useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { QRCodeSVG } from "qrcode.react";
import { Loader2, Medal, MessageCircleQuestion, Send, Trophy } from "lucide-react";
import { lerPerguntas, NOME_JOGO } from "@/lib/diversao";
import { cn } from "@/lib/utils";
import { APreparar, Botao, Cartao, pedirDiversao } from "./comum";

// ---------- Ranking ----------

type Linha = { id: string; nome: string; pontos: number; jogo: string };

export function RankingElemento({ blockId, codigo, titulo, cor }: { blockId: string; codigo?: string; titulo: string; cor: string }) {
  const t = useTranslations("Diversao");
  const [lista, setLista] = useState<Linha[] | null>(null);

  const carregar = useCallback(async () => {
    try {
      setLista((await pedirDiversao<{ lista: Linha[] }>(blockId, codigo, "ranking")).lista);
    } catch {
      setLista((l) => l ?? []);
    }
  }, [blockId, codigo]);

  // Ao vivo: atualiza de 5 em 5 segundos.
  useEffect(() => {
    void carregar();
    const id = setInterval(() => void carregar(), 5000);
    return () => clearInterval(id);
  }, [carregar]);

  const cores = ["#f59e0b", "#a1a1aa", "#b45309"];
  return (
    <Cartao titulo={titulo || t("rankingTitle")}>
      {lista === null ? (
        <APreparar texto={t("loading")} />
      ) : lista.length === 0 ? (
        <div className="py-4 text-center text-sm text-zinc-500">
          <Trophy className="mx-auto mb-1 size-6" style={{ color: cor }} />
          {t("rankingEmpty")}
        </div>
      ) : (
        <ol className="divide-y text-left">
          {lista.map((l, i) => (
            <li key={l.id} className="flex items-center gap-3 py-2">
              <span className="flex size-7 shrink-0 items-center justify-center text-sm font-bold">
                {i < 3 ? <Medal className="size-5" style={{ color: cores[i] }} /> : i + 1}
              </span>
              <span className="min-w-0 flex-1 truncate font-medium">{l.nome}</span>
              <span className="shrink-0 text-xs text-zinc-400">{NOME_JOGO[l.jogo as keyof typeof NOME_JOGO] ?? l.jogo}</span>
              <span className="shrink-0 font-bold tabular-nums" style={{ color: i === 0 ? cor : undefined }}>
                {l.pontos}
              </span>
            </li>
          ))}
        </ol>
      )}
    </Cartao>
  );
}

// ---------- Perguntas anónimas ----------

type Pergunta = { id: string; texto: string };

export function PerguntasElemento({
  blockId,
  codigo,
  titulo,
  conteudo,
  cor,
}: {
  blockId: string;
  codigo?: string;
  titulo: string;
  conteudo: Record<string, unknown>;
  cor: string;
}) {
  const t = useTranslations("Diversao");
  const cfg = lerPerguntas(conteudo);
  const [texto, setTexto] = useState("");
  const [aEnviar, setAEnviar] = useState(false);
  const [aviso, setAviso] = useState<{ ok: boolean; texto: string } | null>(null);
  const [lista, setLista] = useState<Pergunta[]>([]);

  const carregar = useCallback(async () => {
    try {
      setLista((await pedirDiversao<{ lista: Pergunta[] }>(blockId, codigo, "perguntas")).lista);
    } catch {}
  }, [blockId, codigo]);

  useEffect(() => {
    void carregar();
    const id = setInterval(() => void carregar(), 8000);
    return () => clearInterval(id);
  }, [carregar]);

  async function enviar(e: React.FormEvent) {
    e.preventDefault();
    setAEnviar(true);
    setAviso(null);
    try {
      const r = await pedirDiversao<{ moderada: boolean }>(blockId, codigo, "pergunta", { texto });
      setTexto("");
      setAviso({ ok: true, texto: r.moderada ? t("askSentModerated") : t("askSent") });
      void carregar();
    } catch (er) {
      setAviso({ ok: false, texto: er instanceof Error ? er.message : "Erro." });
    } finally {
      setAEnviar(false);
    }
  }

  return (
    <Cartao titulo={titulo || t("askTitle")}>
      <p className="mb-3 text-center text-sm text-zinc-600">{cfg.convite || t("askInvite")}</p>
      <form onSubmit={enviar} className="space-y-2">
        <textarea
          value={texto}
          onChange={(e) => setTexto(e.target.value.slice(0, 500))}
          rows={3}
          placeholder={t("askPlaceholder")}
          className="w-full rounded-lg border p-3 text-sm outline-none focus:border-zinc-900"
        />
        <Botao cor={cor} type="submit" disabled={aEnviar || texto.trim().length < 3}>
          {aEnviar ? <Loader2 className="size-4 animate-spin" /> : <Send className="size-4" />}
          {t("askSend")}
        </Botao>
      </form>
      {aviso ? (
        <p className={cn("mt-2 rounded-lg px-3 py-2 text-sm", aviso.ok ? "bg-emerald-50 text-emerald-800" : "bg-red-50 text-red-700")}>{aviso.texto}</p>
      ) : null}
      {lista.length ? (
        <ul className="mt-4 space-y-2">
          {lista.slice(0, 10).map((p) => (
            <li key={p.id} className="flex gap-2 rounded-lg bg-zinc-50 p-3 text-sm">
              <MessageCircleQuestion className="mt-0.5 size-4 shrink-0" style={{ color: cor }} />
              <span>{p.texto}</span>
            </li>
          ))}
        </ul>
      ) : null}
    </Cartao>
  );
}

// O ecrã para projetar numa sala: as perguntas aprovadas, uma de cada vez,
// em letra grande, a rodar; atualiza sozinho.
export function EcraPerguntas({ blockId, codigo, titulo, link, cor }: { blockId: string; codigo: string; titulo: string; link: string; cor: string }) {
  const t = useTranslations("Diversao");
  const [lista, setLista] = useState<Pergunta[]>([]);
  const [i, setI] = useState(0);

  useEffect(() => {
    const carregar = () =>
      pedirDiversao<{ lista: Pergunta[] }>(blockId, codigo, "perguntas")
        .then((d) => setLista(d.lista))
        .catch(() => undefined);
    void carregar();
    const id = setInterval(carregar, 6000);
    return () => clearInterval(id);
  }, [blockId, codigo]);

  useEffect(() => {
    if (lista.length < 2) return;
    const id = setInterval(() => setI((x) => (x + 1) % lista.length), 9000);
    return () => clearInterval(id);
  }, [lista.length]);

  const atual = lista.length ? lista[i % lista.length] : null;
  return (
    <div className="flex min-h-screen flex-col bg-zinc-950 p-8 text-white sm:p-14">
      <div className="flex items-center justify-between gap-6">
        <div className="text-2xl font-semibold sm:text-3xl">{titulo || t("askTitle")}</div>
        <div className="flex items-center gap-4">
          <div className="text-right text-sm text-zinc-400 sm:text-base">
            {t("screenJoin")}
            <div className="font-mono text-white">{link}</div>
          </div>
          <div className="shrink-0 rounded-lg bg-white p-2">
            <QRCodeSVG value={`https://${link}`} size={112} />
          </div>
        </div>
      </div>
      <div className="flex flex-1 items-center justify-center">
        {atual ? (
          <p key={atual.id} className="max-w-5xl animate-in fade-in text-center text-4xl font-bold leading-tight sm:text-6xl">
            {atual.texto}
          </p>
        ) : (
          <p className="text-3xl text-zinc-500">{t("screenEmpty")}</p>
        )}
      </div>
      {lista.length > 1 ? (
        <div className="flex justify-center gap-2">
          {lista.slice(0, 20).map((p, k) => (
            <span key={p.id} className="h-1.5 w-6 rounded-full" style={{ backgroundColor: k === i % lista.length ? cor : "#3f3f46" }} />
          ))}
        </div>
      ) : null}
    </div>
  );
}
