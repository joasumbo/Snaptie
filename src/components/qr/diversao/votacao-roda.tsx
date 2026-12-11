"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { Check, Gift, Loader2, Lock } from "lucide-react";
import { lerVotacao } from "@/lib/diversao";
import { cn } from "@/lib/utils";
import { APreparar, Botao, Cartao, pedirDiversao, useVotante } from "./comum";

// ---------- Votação ----------

type EstadoVotos = { votei: number | null; fechada: boolean; total: number | null; contagem: number[] | null };

export function VotacaoElemento({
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
  const cfg = lerVotacao(conteudo);
  const votante = useVotante();
  const [estado, setEstado] = useState<EstadoVotos | null>(null);
  const [escolha, setEscolha] = useState<number | null>(null);
  const [aEnviar, setAEnviar] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  const carregar = useCallback(async () => {
    if (!votante) return;
    try {
      setEstado(await pedirDiversao<EstadoVotos>(blockId, codigo, "votos", { votante }));
    } catch {}
  }, [blockId, codigo, votante]);

  // Resultados ao vivo enquanto a página está aberta.
  useEffect(() => {
    void carregar();
    const id = setInterval(() => void carregar(), 5000);
    return () => clearInterval(id);
  }, [carregar]);

  async function votar() {
    if (escolha === null || !votante) return;
    setAEnviar(true);
    setErro(null);
    try {
      setEstado(await pedirDiversao<EstadoVotos>(blockId, codigo, "votar", { votante, opcao: escolha }));
    } catch (e) {
      setErro(e instanceof Error ? e.message : "Erro.");
    } finally {
      setAEnviar(false);
    }
  }

  if (!estado) return <Cartao titulo={titulo || t("voteTitle")}><APreparar texto={t("loading")} /></Cartao>;
  const podeVotar = estado.votei === null && !estado.fechada;
  const max = Math.max(1, ...(estado.contagem ?? [0]));

  return (
    <Cartao titulo={titulo || t("voteTitle")}>
      {cfg.pergunta ? <p className="mb-3 text-center font-medium">{cfg.pergunta}</p> : null}
      <div className="space-y-2">
        {cfg.opcoes.map((o, i) => {
          const n = estado.contagem?.[i] ?? null;
          const pct = n !== null && estado.total ? Math.round((n / estado.total) * 100) : null;
          const minha = estado.votei === i;
          return (
            <button
              key={i}
              type="button"
              disabled={!podeVotar}
              onClick={() => setEscolha(i)}
              className={cn(
                "relative w-full overflow-hidden rounded-lg border px-4 py-3 text-left text-sm font-medium transition",
                podeVotar && escolha === i ? "border-zinc-900" : "",
                podeVotar ? "hover:bg-zinc-50" : "",
              )}
            >
              {pct !== null ? (
                <span className="absolute inset-y-0 left-0 opacity-20 transition-all duration-700" style={{ width: `${(n! / max) * 100}%`, backgroundColor: cor }} />
              ) : null}
              <span className="relative flex items-center justify-between gap-3">
                <span className="flex items-center gap-2">
                  {minha ? <Check className="size-4" style={{ color: cor }} /> : null}
                  {o}
                </span>
                {pct !== null ? <span className="shrink-0 tabular-nums text-zinc-600">{pct}%</span> : null}
              </span>
            </button>
          );
        })}
      </div>
      {erro ? <p className="mt-2 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{erro}</p> : null}
      {podeVotar ? (
        <Botao cor={cor} className="mt-3" disabled={escolha === null || aEnviar} onClick={votar}>
          {aEnviar ? <Loader2 className="size-4 animate-spin" /> : null}
          {t("vote")}
        </Botao>
      ) : (
        <p className="mt-3 flex items-center justify-center gap-1.5 text-center text-xs text-zinc-500">
          {estado.fechada ? <Lock className="size-3.5" /> : <Check className="size-3.5" />}
          {estado.fechada ? t("voteClosed") : estado.contagem ? t("votesTotal", { n: estado.total ?? 0 }) : t("voteThanks")}
        </p>
      )}
    </Cartao>
  );
}

// ---------- Roda da sorte ----------

type Premio = { nome: string; cor: string };

export function RodaElemento({
  blockId,
  codigo,
  titulo,
  premios,
  limite,
  pedirNome,
  cor,
}: {
  blockId: string;
  codigo?: string;
  titulo: string;
  premios: Premio[];
  limite: string;
  pedirNome: boolean;
  cor: string;
}) {
  const t = useTranslations("Diversao");
  const votante = useVotante();
  const [podeJogar, setPodeJogar] = useState<boolean | null>(null);
  const [ultimo, setUltimo] = useState<string | null>(null);
  const [angulo, setAngulo] = useState(0);
  const [aRodar, setARodar] = useState(false);
  const [resultado, setResultado] = useState<string | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [nome, setNome] = useState("");
  const [contacto, setContacto] = useState("");
  const voltas = useRef(0);

  useEffect(() => {
    if (!votante) return;
    pedirDiversao<{ podeJogar: boolean; ultimo: string | null }>(blockId, codigo, "roda_estado", { votante })
      .then((d) => {
        setPodeJogar(d.podeJogar);
        setUltimo(d.ultimo);
      })
      .catch(() => setPodeJogar(true));
  }, [blockId, codigo, votante]);

  const n = Math.max(1, premios.length);
  const fatia = 360 / n;

  async function rodar() {
    if (!votante || aRodar) return;
    setErro(null);
    setResultado(null);
    setARodar(true);
    try {
      const r = await pedirDiversao<{ indice: number; premio: string }>(blockId, codigo, "roda", { votante, nome, contacto });
      // Pára com o centro da fatia sorteada debaixo do ponteiro (em cima).
      voltas.current += 5;
      const alvo = voltas.current * 360 + (360 - (r.indice * fatia + fatia / 2));
      setAngulo(alvo);
      setTimeout(() => {
        setResultado(r.premio);
        setARodar(false);
        setPodeJogar(limite === "livre");
      }, 4200);
    } catch (e) {
      setErro(e instanceof Error ? e.message : "Erro.");
      setARodar(false);
    }
  }

  const gradiente = premios.map((p, i) => `${p.cor} ${i * fatia}deg ${(i + 1) * fatia}deg`).join(", ");

  return (
    <Cartao titulo={titulo || t("wheelTitle")}>
      <div className="relative mx-auto aspect-square w-full max-w-72">
        <div className="absolute left-1/2 top-0 z-10 -translate-x-1/2 -translate-y-1 border-x-[12px] border-t-[20px] border-x-transparent border-t-zinc-900" />
        <div
          className="relative size-full rounded-full border-4 border-white shadow-lg"
          style={{
            background: `conic-gradient(${gradiente})`,
            transform: `rotate(${angulo}deg)`,
            transition: aRodar ? "transform 4s cubic-bezier(0.17, 0.67, 0.16, 1)" : "none",
          }}
        >
          {premios.map((p, i) => (
            <div
              key={i}
              className="absolute left-1/2 top-1/2 origin-left text-[11px] font-bold text-white drop-shadow"
              style={{ transform: `rotate(${i * fatia + fatia / 2 - 90}deg) translateX(22%)`, width: "46%" }}
            >
              <span className="block truncate pl-2">{p.nome}</span>
            </div>
          ))}
        </div>
        <div className="absolute left-1/2 top-1/2 size-10 -translate-x-1/2 -translate-y-1/2 rounded-full border-4 border-white bg-zinc-900" />
      </div>

      {resultado ? (
        <div className="mt-3 rounded-lg bg-emerald-50 px-3 py-3 text-center">
          <Gift className="mx-auto size-6 text-emerald-600" />
          <div className="mt-1 font-semibold text-emerald-800">{resultado}</div>
          {pedirNome ? <div className="text-xs text-emerald-700">{t("prizeContact")}</div> : null}
        </div>
      ) : null}
      {erro ? <p className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{erro}</p> : null}

      {podeJogar === null ? null : podeJogar && !resultado ? (
        <div className="mt-3 space-y-2">
          {pedirNome ? (
            <>
              <input value={nome} onChange={(e) => setNome(e.target.value)} placeholder={t("yourName")} className="h-10 w-full rounded-lg border px-3 text-sm" />
              <input value={contacto} onChange={(e) => setContacto(e.target.value)} placeholder={t("contact")} className="h-10 w-full rounded-lg border px-3 text-sm" />
            </>
          ) : null}
          <Botao cor={cor} disabled={aRodar || (pedirNome && (!nome.trim() || !contacto.trim()))} onClick={rodar}>
            {aRodar ? <Loader2 className="size-4 animate-spin" /> : null}
            {t("spin")}
          </Botao>
        </div>
      ) : !resultado ? (
        <p className="mt-3 text-center text-sm text-zinc-500">
          {limite === "dia" ? t("spunToday") : t("spunAlready")}
          {ultimo ? ` ${t("youGot", { premio: ultimo })}` : ""}
        </p>
      ) : null}
    </Cartao>
  );
}
