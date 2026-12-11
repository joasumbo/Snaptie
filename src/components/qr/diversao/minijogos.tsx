"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import {
  Anchor,
  ArrowLeft,
  Bell,
  Brain,
  Coffee,
  Crosshair,
  Gift,
  Heart,
  Moon,
  Music,
  Puzzle,
  RotateCcw,
  Star,
  Sun,
  Trophy,
  Zap,
  type LucideIcon,
} from "lucide-react";
import { lerMiniJogo, type Jogo } from "@/lib/diversao";
import { cn } from "@/lib/utils";
import { Botao, BotaoSecundario, Cartao, GuardarPontuacao, pedirDiversao } from "./comum";

// Os mini-jogos correm no telemóvel; no fim, a pontuação vai para o ranking
// da página (o servidor recusa pontuações impossíveis).

const ICONE_JOGO: Record<Jogo, LucideIcon> = { memoria: Puzzle, reflexos: Zap, logica: Brain, habilidade: Crosshair };

export function MiniJogosElemento({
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
  const { jogos } = lerMiniJogo(conteudo);
  const [jogo, setJogo] = useState<Jogo | null>(jogos.length === 1 ? jogos[0] : null);
  const [pontos, setPontos] = useState<number | null>(null);
  const [ronda, setRonda] = useState(0);

  const acabar = useCallback((p: number) => setPontos(Math.max(0, Math.round(p))), []);

  if (!jogo) {
    return (
      <Cartao titulo={titulo || t("gamesTitle")}>
        <div className="grid grid-cols-2 gap-2">
          {jogos.map((j) => {
            const Icone = ICONE_JOGO[j];
            return (
              <button key={j} type="button" onClick={() => setJogo(j)} className="flex flex-col items-center gap-1.5 rounded-lg border p-3 hover:bg-zinc-50">
                <Icone className="size-6" style={{ color: cor }} />
                <span className="text-sm font-semibold">{t(`game_${j}`)}</span>
                <span className="text-center text-xs text-zinc-500">{t(`gameHint_${j}`)}</span>
              </button>
            );
          })}
        </div>
      </Cartao>
    );
  }

  const voltar =
    jogos.length > 1 ? (
      <button type="button" onClick={() => (setJogo(null), setPontos(null))} className="mb-2 inline-flex items-center gap-1 text-xs text-zinc-500">
        <ArrowLeft className="size-3.5" /> {t("otherGames")}
      </button>
    ) : null;

  if (pontos !== null) {
    return (
      <Cartao>
        {voltar}
        <div className="text-center">
          <Trophy className="mx-auto size-8" style={{ color: cor }} />
          <div className="mt-1 text-sm text-zinc-500">{t(`game_${jogo}`)}</div>
          <div className="text-3xl font-bold">{pontos}</div>
        </div>
        <GuardarPontuacao
          pontos={pontos}
          cor={cor}
          onGuardar={async (nome) => {
            await pedirDiversao(blockId, codigo, "pontuacao", { jogo, pontos, nome });
          }}
        />
        <BotaoSecundario className="mt-3" onClick={() => (setPontos(null), setRonda((r) => r + 1))}>
          <RotateCcw className="size-4" /> {t("playAgain")}
        </BotaoSecundario>
      </Cartao>
    );
  }

  return (
    <Cartao titulo={`${titulo || t("gamesTitle")} · ${t(`game_${jogo}`)}`}>
      {voltar}
      {jogo === "memoria" ? <Memoria key={ronda} cor={cor} onFim={acabar} /> : null}
      {jogo === "reflexos" ? <Reflexos key={ronda} cor={cor} onFim={acabar} /> : null}
      {jogo === "logica" ? <Sequencia key={ronda} cor={cor} onFim={acabar} /> : null}
      {jogo === "habilidade" ? <Alvos key={ronda} cor={cor} onFim={acabar} /> : null}
    </Cartao>
  );
}

// ---------- Memória: encontrar os pares ----------

const ICONES: LucideIcon[] = [Star, Heart, Sun, Moon, Music, Gift, Coffee, Anchor, Bell, Zap];

function Memoria({ cor, onFim }: { cor: string; onFim: (p: number) => void }) {
  const t = useTranslations("Diversao");
  const [cartas] = useState(() => {
    const escolhidos = [...ICONES].sort(() => Math.random() - 0.5).slice(0, 6);
    return [...escolhidos, ...escolhidos].map((Icone, i) => ({ i, Icone })).sort(() => Math.random() - 0.5);
  });
  const [abertas, setAbertas] = useState<number[]>([]);
  const [feitas, setFeitas] = useState<Set<number>>(new Set());
  const [jogadas, setJogadas] = useState(0);
  const inicio = useRef<number | null>(null);

  function abrir(k: number) {
    if (abertas.length === 2 || abertas.includes(k) || feitas.has(k)) return;
    inicio.current ??= Date.now();
    const novas = [...abertas, k];
    setAbertas(novas);
    if (novas.length === 2) {
      setJogadas((j) => j + 1);
      const [a, b] = novas;
      if (cartas[a].Icone === cartas[b].Icone) {
        const f = new Set(feitas).add(a).add(b);
        setFeitas(f);
        setAbertas([]);
        if (f.size === cartas.length) {
          const s = (Date.now() - (inicio.current ?? Date.now())) / 1000;
          onFim(Math.max(50, 1000 - s * 8 - Math.max(0, jogadas + 1 - 6) * 15));
        }
      } else setTimeout(() => setAbertas([]), 700);
    }
  }

  return (
    <div>
      <div className="mb-2 text-center text-xs text-zinc-500">{t("moves", { n: jogadas })}</div>
      <div className="grid grid-cols-4 gap-2">
        {cartas.map(({ Icone }, k) => {
          const visivel = abertas.includes(k) || feitas.has(k);
          return (
            <button
              key={k}
              type="button"
              onClick={() => abrir(k)}
              className={cn("flex aspect-square items-center justify-center rounded-lg border transition", visivel ? "bg-white" : "border-transparent")}
              style={visivel ? undefined : { backgroundColor: cor }}
              aria-label={t("card")}
            >
              {visivel ? <Icone className={cn("size-7", feitas.has(k) ? "opacity-40" : "")} style={{ color: cor }} /> : null}
            </button>
          );
        })}
      </div>
    </div>
  );
}

// ---------- Reflexos: tocar assim que fica verde ----------

function Reflexos({ cor, onFim }: { cor: string; onFim: (p: number) => void }) {
  const t = useTranslations("Diversao");
  const RONDAS = 5;
  const [fase, setFase] = useState<"pronto" | "espera" | "ja" | "cedo">("pronto");
  const [tempos, setTempos] = useState<number[]>([]);
  const desde = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => () => void (timer.current && clearTimeout(timer.current)), []);

  function armar() {
    setFase("espera");
    timer.current = setTimeout(() => {
      desde.current = performance.now();
      setFase("ja");
    }, 1200 + Math.random() * 2500);
  }

  function tocar() {
    if (fase === "pronto" || fase === "cedo") return armar();
    if (fase === "espera") {
      if (timer.current) clearTimeout(timer.current);
      setTempos((l) => [...l, 1000]); // cedo demais conta como 1 segundo
      return setFase("cedo");
    }
    const ms = Math.round(performance.now() - desde.current);
    const novos = [...tempos, ms];
    setTempos(novos);
    if (novos.length >= RONDAS) onFim(novos.reduce((s, x) => s + Math.max(0, 600 - x), 0));
    else setFase("pronto");
  }

  const fundo = fase === "ja" ? "#10b981" : fase === "cedo" ? "#ef4444" : fase === "espera" ? "#71717a" : cor;
  return (
    <div>
      <button
        type="button"
        onClick={tocar}
        className="flex h-48 w-full flex-col items-center justify-center rounded-xl text-white transition-colors"
        style={{ backgroundColor: fundo }}
      >
        <span className="text-xl font-bold">
          {fase === "pronto" ? t("reflexStart") : fase === "espera" ? t("reflexWait") : fase === "ja" ? t("reflexNow") : t("reflexEarly")}
        </span>
        {tempos.length && fase !== "ja" ? <span className="mt-1 text-sm opacity-90">{t("lastTime", { ms: tempos[tempos.length - 1] })}</span> : null}
      </button>
      <div className="mt-2 text-center text-xs text-zinc-500">{t("roundOf", { n: Math.min(tempos.length + 1, RONDAS), total: RONDAS })}</div>
    </div>
  );
}

// ---------- Lógica: repetir a sequência de cores ----------

const PADS = ["#ef4444", "#10b981", "#3b82f6", "#f59e0b"];

function Sequencia({ cor, onFim }: { cor: string; onFim: (p: number) => void }) {
  const t = useTranslations("Diversao");
  const [seq, setSeq] = useState<number[]>([]);
  const [pos, setPos] = useState(0);
  const [aceso, setAceso] = useState<number | null>(null);
  const [aMostrar, setAMostrar] = useState(false);
  const [comecou, setComecou] = useState(false);

  const mostrar = useCallback(async (s: number[]) => {
    setAMostrar(true);
    await new Promise((r) => setTimeout(r, 500));
    for (const k of s) {
      setAceso(k);
      await new Promise((r) => setTimeout(r, 450));
      setAceso(null);
      await new Promise((r) => setTimeout(r, 180));
    }
    setPos(0);
    setAMostrar(false);
  }, []);

  function proxima(s: number[]) {
    const nova = [...s, Math.floor(Math.random() * 4)];
    setSeq(nova);
    void mostrar(nova);
  }

  function tocar(k: number) {
    if (aMostrar || !comecou) return;
    setAceso(k);
    setTimeout(() => setAceso(null), 150);
    if (seq[pos] !== k) return onFim((seq.length - 1) * 100);
    if (pos + 1 === seq.length) {
      if (seq.length >= 30) return onFim(3000);
      setTimeout(() => proxima(seq), 400);
    } else setPos(pos + 1);
  }

  return (
    <div>
      <div className="mb-2 text-center text-xs text-zinc-500">
        {comecou ? (aMostrar ? t("watch") : t("yourTurn")) : t("logicHint")} · {t("level", { n: Math.max(1, seq.length) })}
      </div>
      <div className="mx-auto grid max-w-64 grid-cols-2 gap-2">
        {PADS.map((c, k) => (
          <button
            key={k}
            type="button"
            onClick={() => tocar(k)}
            aria-label={`${k + 1}`}
            className="aspect-square rounded-xl transition"
            style={{ backgroundColor: c, opacity: aceso === k ? 1 : 0.35, transform: aceso === k ? "scale(0.95)" : undefined }}
          />
        ))}
      </div>
      {!comecou ? (
        <Botao cor={cor} className="mt-3" onClick={() => (setComecou(true), proxima([]))}>
          {t("start")}
        </Botao>
      ) : null}
    </div>
  );
}

// ---------- Habilidade: acertar nos alvos em 20 segundos ----------

function Alvos({ cor, onFim }: { cor: string; onFim: (p: number) => void }) {
  const t = useTranslations("Diversao");
  const DURACAO = 20;
  const [restam, setRestam] = useState(DURACAO);
  const [acertos, setAcertos] = useState(0);
  const [alvo, setAlvo] = useState({ x: 50, y: 50 });
  const [comecou, setComecou] = useState(false);
  const acertosRef = useRef(0);

  const mover = useCallback(() => setAlvo({ x: 8 + Math.random() * 84, y: 8 + Math.random() * 84 }), []);

  useEffect(() => {
    if (!comecou) return;
    if (restam <= 0) return onFim(acertosRef.current * 10);
    const id = setTimeout(() => setRestam((r) => r - 1), 1000);
    return () => clearTimeout(id);
  }, [comecou, restam, onFim]);

  // O alvo foge sozinho, cada vez mais depressa.
  useEffect(() => {
    if (!comecou || restam <= 0) return;
    const id = setInterval(mover, Math.max(450, 1100 - acertos * 25));
    return () => clearInterval(id);
  }, [comecou, restam, acertos, mover]);

  return (
    <div>
      <div className="mb-2 flex justify-between text-xs text-zinc-500">
        <span>{t("hits", { n: acertos })}</span>
        <span>{restam}s</span>
      </div>
      <div className="relative h-64 w-full overflow-hidden rounded-xl bg-zinc-100">
        {comecou ? (
          <button
            type="button"
            aria-label={t("target")}
            onPointerDown={() => {
              acertosRef.current += 1;
              setAcertos(acertosRef.current);
              mover();
            }}
            className="absolute size-12 -translate-x-1/2 -translate-y-1/2 rounded-full border-4 border-white shadow-lg"
            style={{ left: `${alvo.x}%`, top: `${alvo.y}%`, backgroundColor: cor }}
          />
        ) : (
          <div className="flex h-full items-center justify-center p-4">
            <Botao cor={cor} onClick={() => setComecou(true)}>
              {t("start")}
            </Botao>
          </div>
        )}
      </div>
    </div>
  );
}
