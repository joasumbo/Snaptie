"use client";

import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { Brain, Check, RotateCcw, Timer, Trophy, X } from "lucide-react";
import { lerQuiz, type Dificuldade } from "@/lib/diversao";
import { cn } from "@/lib/utils";
import { APreparar, Botao, BotaoSecundario, Cartao, GuardarPontuacao, pedirDiversao } from "./comum";

type Pergunta = { id: string; pergunta: string; opcoes: string[] };
type Correcao = { id: string; certa: string | null; acertou: boolean; explicacao: string | null };

// O quiz: escolher tema e dificuldade, responder contra o relógio, ver a
// pontuação (calculada no servidor) e entrar no ranking.
export function QuizElemento({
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
  const cfg = lerQuiz(conteudo);
  const [tema, setTema] = useState(cfg.temas[0]);
  const [dificuldade, setDificuldade] = useState<Dificuldade>(cfg.dificuldades[Math.min(1, cfg.dificuldades.length - 1)]);
  const [fase, setFase] = useState<"inicio" | "a_preparar" | "jogo" | "a_corrigir" | "fim">("inicio");
  const [perguntas, setPerguntas] = useState<Pergunta[]>([]);
  const [i, setI] = useState(0);
  const [escolha, setEscolha] = useState<string | null>(null);
  const [restam, setRestam] = useState(cfg.segundos);
  const respostas = useRef<{ id: string; resposta: string; ms: number }[]>([]);
  const inicio = useRef(0);
  const [resultado, setResultado] = useState<{ pontos: number; certas: number; total: number; correcao: Correcao[] } | null>(null);
  const [erro, setErro] = useState<string | null>(null);

  async function comecar() {
    setErro(null);
    setFase("a_preparar");
    try {
      const d = await pedirDiversao<{ perguntas: Pergunta[] }>(blockId, codigo, "quiz_comecar", { tema, dificuldade });
      if (!d.perguntas.length) throw new Error(t("noQuestions"));
      respostas.current = [];
      setPerguntas(d.perguntas);
      setI(0);
      setEscolha(null);
      setRestam(cfg.segundos);
      inicio.current = Date.now();
      setFase("jogo");
    } catch (e) {
      setErro(e instanceof Error ? e.message : "Erro.");
      setFase("inicio");
    }
  }

  async function terminar() {
    setFase("a_corrigir");
    try {
      setResultado(await pedirDiversao(blockId, codigo, "quiz_corrigir", { respostas: respostas.current }));
      setFase("fim");
    } catch (e) {
      setErro(e instanceof Error ? e.message : "Erro.");
      setFase("inicio");
    }
  }

  function responder(resposta: string) {
    if (escolha !== null) return;
    setEscolha(resposta);
    respostas.current.push({ id: perguntas[i].id, resposta, ms: Date.now() - inicio.current });
    setTimeout(() => {
      if (i + 1 >= perguntas.length) {
        void terminar();
        return;
      }
      setI(i + 1);
      setEscolha(null);
      setRestam(cfg.segundos);
      inicio.current = Date.now();
    }, 600);
  }

  // O relógio de cada pergunta: ao chegar a zero, conta como sem resposta.
  useEffect(() => {
    if (fase !== "jogo" || escolha !== null) return;
    if (restam <= 0) {
      responder("");
      return;
    }
    const id = setTimeout(() => setRestam((r) => r - 1), 1000);
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fase, restam, escolha]);

  if (fase === "a_preparar") return <Cartao titulo={titulo || t("quizTitle")}><APreparar texto={t("preparingQuiz")} /></Cartao>;
  if (fase === "a_corrigir") return <Cartao titulo={titulo || t("quizTitle")}><APreparar texto={t("checking")} /></Cartao>;

  if (fase === "jogo") {
    const p = perguntas[i];
    return (
      <Cartao>
        <div className="flex items-center justify-between text-xs font-medium text-zinc-500">
          <span>{t("questionOf", { n: i + 1, total: perguntas.length })}</span>
          <span className={cn("flex items-center gap-1", restam <= 5 && "text-red-600")}>
            <Timer className="size-3.5" /> {restam}s
          </span>
        </div>
        <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-zinc-100">
          <div className="h-full rounded-full transition-all duration-1000" style={{ width: `${(restam / cfg.segundos) * 100}%`, backgroundColor: cor }} />
        </div>
        <p className="mt-4 text-lg font-semibold leading-snug">{p.pergunta}</p>
        <div className="mt-3 space-y-2">
          {p.opcoes.map((o) => (
            <button
              key={o}
              type="button"
              disabled={escolha !== null}
              onClick={() => responder(o)}
              className={cn(
                "w-full rounded-lg border px-4 py-3 text-left text-sm font-medium transition",
                escolha === o ? "border-zinc-900 bg-zinc-900 text-white" : "hover:bg-zinc-50",
              )}
            >
              {o}
            </button>
          ))}
        </div>
      </Cartao>
    );
  }

  if (fase === "fim" && resultado) {
    return (
      <Cartao>
        <div className="text-center">
          <Trophy className="mx-auto size-8" style={{ color: cor }} />
          <div className="mt-2 text-3xl font-bold">{resultado.pontos}</div>
          <div className="text-sm text-zinc-500">{t("quizResult", { certas: resultado.certas, total: resultado.total })}</div>
        </div>
        <GuardarPontuacao
          pontos={resultado.pontos}
          cor={cor}
          onGuardar={async (nome) => {
            // Só entra no ranking quem dá o nome.
            await pedirDiversao(blockId, codigo, "quiz_terminar", { respostas: respostas.current, tema, dificuldade, nome });
          }}
        />
        <details className="mt-3 text-sm">
          <summary className="cursor-pointer text-zinc-500">{t("seeAnswers")}</summary>
          <ul className="mt-2 space-y-2 text-left">
            {resultado.correcao.map((c, k) => (
              <li key={c.id} className="rounded-lg bg-zinc-50 p-2">
                <div className="flex items-start gap-2">
                  {c.acertou ? <Check className="mt-0.5 size-4 shrink-0 text-emerald-600" /> : <X className="mt-0.5 size-4 shrink-0 text-red-600" />}
                  <div>
                    <div className="font-medium">{perguntas[k]?.pergunta}</div>
                    {!c.acertou && c.certa ? <div className="text-zinc-600">{t("rightAnswer", { resposta: c.certa })}</div> : null}
                    {c.explicacao ? <div className="text-xs text-zinc-500">{c.explicacao}</div> : null}
                  </div>
                </div>
              </li>
            ))}
          </ul>
        </details>
        <BotaoSecundario className="mt-3" onClick={() => setFase("inicio")}>
          <RotateCcw className="size-4" /> {t("playAgain")}
        </BotaoSecundario>
      </Cartao>
    );
  }

  return (
    <Cartao titulo={titulo || t("quizTitle")}>
      <div className="flex justify-center">
        <Brain className="size-8" style={{ color: cor }} />
      </div>
      {cfg.temas.length > 1 ? (
        <div className="mt-3">
          <div className="mb-1.5 text-xs font-medium text-zinc-500">{t("theme")}</div>
          <div className="flex flex-wrap gap-1.5">
            {cfg.temas.map((x) => (
              <button
                key={x}
                type="button"
                onClick={() => setTema(x)}
                className={cn("rounded-full border px-3 py-1.5 text-sm", tema === x ? "border-transparent text-white" : "hover:bg-zinc-50")}
                style={tema === x ? { backgroundColor: cor } : undefined}
              >
                {x}
              </button>
            ))}
          </div>
        </div>
      ) : (
        <p className="mt-2 text-center text-sm text-zinc-600">{cfg.temas[0]}</p>
      )}
      {cfg.dificuldades.length > 1 ? (
        <div className="mt-3">
          <div className="mb-1.5 text-xs font-medium text-zinc-500">{t("difficulty")}</div>
          <div className="grid grid-cols-3 gap-1.5">
            {cfg.dificuldades.map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => setDificuldade(d)}
                className={cn("rounded-lg border px-2 py-2 text-sm", dificuldade === d ? "border-transparent text-white" : "hover:bg-zinc-50")}
                style={dificuldade === d ? { backgroundColor: cor } : undefined}
              >
                {t(`dif_${d}`)}
              </button>
            ))}
          </div>
        </div>
      ) : null}
      <p className="mt-3 text-center text-xs text-zinc-500">{t("quizRules", { n: cfg.perguntas, s: cfg.segundos })}</p>
      {erro ? <p className="mt-2 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{erro}</p> : null}
      <Botao cor={cor} className="mt-3" onClick={comecar}>
        {t("start")}
      </Botao>
    </Cartao>
  );
}
