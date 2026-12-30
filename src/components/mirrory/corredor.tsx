"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { ArrowRight, ChevronDown, ChevronUp, CornerDownLeft, Loader2, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { MIN_RESPONDIDAS, type Lingua } from "@/lib/mirrory/tipos";
import { T, f } from "@/lib/mirrory/textos";
import { Confirmar, EASE } from "./animacoes";
import { LogoIcone } from "./logo";

// Corredor estilo Typeform: ecrã inteiro, uma afirmação de cada vez, cinco
// opções empilhadas com tecla 1 a 5, avanço automático com deslize vertical.
// Serve o teste da própria pessoa e o dos amigos. As respostas vivem só aqui
// até ao fim; abandonar não guarda nada.

type Valor = number | null | undefined; // undefined = não vista, null = saltada
type Fase = "intro" | "perguntas" | "rever" | "enviar";

const AZUL = "#1F5BFF";
const ROSA = "#EC4899";

export function Corredor({
  lingua,
  perguntas,
  intro,
  sairHref,
  modo,
  onConcluir,
}: {
  lingua: Lingua;
  perguntas: string[];
  intro: React.ReactNode;
  sairHref: string;
  modo: "eu" | "amigo";
  sobre?: string;
  onConcluir: (respostas: (number | null)[]) => Promise<string | null>;
}) {
  const t = T[lingua].corredor;
  const router = useRouter();
  const n = perguntas.length;
  const cor = modo === "eu" ? AZUL : ROSA;
  const [fase, setFase] = useState<Fase>("intro");
  const [resp, setResp] = useState<Valor[]>(() => Array.from({ length: n }, () => undefined));
  const [i, setI] = useState(0);
  const [dir, setDir] = useState(1);
  const [confirmar, setConfirmar] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [escolhido, setEscolhido] = useState<number | null>(null);

  const respondidas = resp.filter((v) => typeof v === "number").length;
  const vistas = resp.filter((v) => v !== undefined).length;
  const primeiraSaltada = resp.findIndex((v) => typeof v !== "number");

  // Ecrã inteiro: sem scroll da página por trás.
  useEffect(() => {
    const antes = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = antes;
    };
  }, []);

  const irPara = useCallback(
    (novo: number) => {
      setDir(novo >= i || fase === "intro" ? 1 : -1);
      if (novo >= n) {
        setFase("rever");
        return;
      }
      setI(Math.max(0, novo));
      setFase("perguntas");
    },
    [i, n, fase],
  );

  const responder = useCallback(
    (v: number) => {
      if (escolhido !== null) return;
      setResp((r) => {
        const c = [...r];
        c[i] = v;
        return c;
      });
      setEscolhido(v);
      window.setTimeout(() => {
        setEscolhido(null);
        irPara(i + 1);
      }, 420);
    },
    [escolhido, i, irPara],
  );

  const saltar = useCallback(() => {
    setResp((r) => {
      const c = [...r];
      if (typeof c[i] !== "number") c[i] = null;
      return c;
    });
    irPara(i + 1);
  }, [i, irPara]);

  const anterior = useCallback(() => {
    if (fase === "rever") {
      setDir(-1);
      setI(n - 1);
      setFase("perguntas");
      return;
    }
    if (i > 0) irPara(i - 1);
  }, [fase, i, irPara, n]);

  const enviar = useCallback(async () => {
    setErro(null);
    setFase("enviar");
    const e = await onConcluir(resp.map((v) => (typeof v === "number" ? v : null)));
    if (e) {
      setErro(e);
      setFase("rever");
    }
  }, [onConcluir, resp]);

  useEffect(() => {
    if (confirmar) return;
    const tecla = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA") return;
      if (fase === "intro" && e.key === "Enter") {
        e.preventDefault();
        setFase("perguntas");
      } else if (fase === "perguntas") {
        if (/^[1-5]$/.test(e.key)) {
          e.preventDefault();
          responder(Number(e.key));
        } else if (e.key === "s" || e.key === "S") {
          e.preventDefault();
          saltar();
        } else if (e.key === "ArrowUp" || e.key === "ArrowLeft") {
          e.preventDefault();
          anterior();
        } else if ((e.key === "ArrowDown" || e.key === "ArrowRight" || e.key === "Enter") && typeof resp[i] === "number") {
          e.preventDefault();
          irPara(i + 1);
        }
      } else if (fase === "rever") {
        if (e.key === "Enter" && respondidas >= MIN_RESPONDIDAS && (e.target as HTMLElement | null)?.tagName !== "BUTTON") {
          e.preventDefault();
          void enviar();
        } else if (e.key === "ArrowUp") {
          e.preventDefault();
          anterior();
        }
      }
    };
    window.addEventListener("keydown", tecla);
    return () => window.removeEventListener("keydown", tecla);
  }, [fase, confirmar, responder, saltar, anterior, irPara, resp, i, respondidas, enviar]);

  function abandonar() {
    if (vistas === 0) router.push(sairHref);
    else setConfirmar(true);
  }

  const progresso = fase === "intro" ? 0 : fase === "perguntas" ? i / n : 1;
  const chave = fase === "perguntas" ? `p${i}` : fase;

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-[#FAFAF7]">
      {/* progresso */}
      <div className="h-[3px] w-full bg-[#0F1222]/[0.06]">
        <motion.div className="h-full" style={{ background: cor }} initial={false} animate={{ width: `${progresso * 100}%` }} transition={{ duration: 0.4, ease: EASE }} />
      </div>

      <header className="flex h-14 shrink-0 items-center justify-between px-4 sm:px-6">
        <LogoIcone className="h-6 sm:h-6" />
        <div className="flex items-center gap-2">
          {fase === "perguntas" ? (
            <span className="text-sm text-[#0F1222]/45 tabular-nums">{f(t.progresso, { i: i + 1, n })}</span>
          ) : null}
          <button
            type="button"
            onClick={abandonar}
            className="mr-foco grid size-9 place-items-center rounded-lg text-[#0F1222]/45 transition hover:bg-[#0F1222]/5 hover:text-[#0F1222]"
            aria-label={t.abandonar}
            title={t.abandonar}
          >
            <X className="size-5" />
          </button>
        </div>
      </header>

      <div className="relative flex flex-1 overflow-y-auto">
        <AnimatePresence mode="wait" initial={false} custom={dir}>
          <motion.div
            key={chave}
            custom={dir}
            variants={{
              entra: (d: number) => ({ opacity: 0, y: d * 40 }),
              fica: { opacity: 1, y: 0 },
              sai: (d: number) => ({ opacity: 0, y: d * -40 }),
            }}
            initial="entra"
            animate="fica"
            exit="sai"
            transition={{ duration: 0.32, ease: EASE }}
            className="m-auto w-full max-w-2xl px-6 py-10 sm:px-8"
          >
            {fase === "intro" ? (
              <div>
                {intro}
                <div className="mt-10 flex items-center gap-4">
                  <button type="button" onClick={() => setFase("perguntas")} className="mr-foco inline-flex h-12 items-center gap-2 rounded-xl bg-[#0F1222] px-6 text-[16px] font-medium text-white transition hover:bg-[#262a3d]">
                    {t.comecar}
                    <ArrowRight className="size-4" />
                  </button>
                  <DicaEnter texto={t.enter} />
                </div>
              </div>
            ) : null}

            {fase === "perguntas" ? (
              <div>
                <p className="flex items-center gap-1.5 text-[15px] font-medium tabular-nums" style={{ color: cor }}>
                  {i + 1}
                  <ArrowRight className="size-3.5" />
                </p>
                <h2 className="mr-display mt-3 text-[26px] leading-[1.2] font-medium text-[#0F1222] sm:text-[36px]">{perguntas[i]}</h2>

                <div role="radiogroup" aria-label={perguntas[i]} className="mt-8 flex max-w-md flex-col gap-2">
                  {t.escala.map((rotulo, k) => {
                    const v = k + 1;
                    const sel = escolhido === v || (escolhido === null && resp[i] === v);
                    return (
                      <button
                        key={v}
                        type="button"
                        role="radio"
                        aria-checked={sel}
                        onClick={() => responder(v)}
                        className={cn(
                          "mr-foco group flex h-[52px] items-center gap-3 rounded-xl border px-3 text-left text-[16px] transition-colors duration-150",
                          sel ? "border-[#0F1222] bg-[#0F1222] text-white" : "border-[#0F1222]/12 bg-white text-[#0F1222] hover:border-[#0F1222]/30 hover:bg-[#0F1222]/[0.02]",
                          escolhido === v && "mr-piscar",
                        )}
                      >
                        <span
                          className={cn(
                            "grid size-7 shrink-0 place-items-center rounded-md border text-[12px] font-semibold tabular-nums",
                            sel ? "border-white/30 text-white" : "border-[#0F1222]/15 text-[#0F1222]/55",
                          )}
                        >
                          {v}
                        </span>
                        <span className="flex-1">{rotulo}</span>
                      </button>
                    );
                  })}
                </div>

                <div className="mt-6 flex items-center gap-4">
                  <button type="button" onClick={saltar} className="mr-foco rounded-md text-[15px] font-medium text-[#0F1222]/50 underline-offset-4 hover:text-[#0F1222] hover:underline">
                    {t.saltar}
                  </button>
                  {resp[i] === null ? <span className="text-[13px] text-[#0F1222]/35">{t.saltada}</span> : null}
                  <span className="hidden text-[13px] text-[#0F1222]/35 md:inline">{t.teclas}</span>
                </div>
              </div>
            ) : null}

            {fase === "rever" ? (
              <div>
                <h2 className="mr-display text-[32px] leading-tight font-semibold sm:text-[40px]">
                  {respondidas >= MIN_RESPONDIDAS ? t.quaseTitulo : t.poucasTitulo}
                </h2>
                <p className="mt-3 max-w-lg text-[17px] leading-relaxed text-[#0F1222]/60">
                  {respondidas >= MIN_RESPONDIDAS ? f(t.quaseTexto, { n: respondidas, total: n }) : f(t.poucasTexto, { n: respondidas, min: MIN_RESPONDIDAS })}
                </p>

                <div className="mt-7 flex max-w-md flex-wrap gap-1.5">
                  {resp.map((v, k) => (
                    <button
                      key={k}
                      type="button"
                      onClick={() => irPara(k)}
                      className={cn(
                        "mr-foco grid size-8 place-items-center rounded-md text-[11px] font-semibold tabular-nums transition",
                        typeof v === "number" ? "bg-[#0F1222] text-white hover:bg-[#262a3d]" : "border border-dashed border-[#0F1222]/30 text-[#0F1222]/50 hover:border-[#0F1222]",
                      )}
                      aria-label={`${k + 1}${typeof v === "number" ? "" : ` (${t.saltada})`}`}
                    >
                      {k + 1}
                    </button>
                  ))}
                </div>

                {erro ? (
                  <p role="alert" className="mt-6 max-w-md rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
                    {erro}
                  </p>
                ) : null}

                <div className="mt-9 flex flex-wrap items-center gap-4">
                  {respondidas >= MIN_RESPONDIDAS ? (
                    <>
                      <button type="button" onClick={enviar} className="mr-foco inline-flex h-12 items-center gap-2 rounded-xl bg-[#0F1222] px-6 text-[16px] font-medium text-white transition hover:bg-[#262a3d]">
                        {modo === "eu" ? t.terminar : t.enviar}
                        <ArrowRight className="size-4" />
                      </button>
                      <DicaEnter texto={t.enter} />
                    </>
                  ) : null}
                  {primeiraSaltada >= 0 ? (
                    <button
                      type="button"
                      onClick={() => irPara(primeiraSaltada)}
                      className={cn(
                        "mr-foco inline-flex h-12 items-center rounded-xl px-5 text-[15px] font-medium transition",
                        respondidas >= MIN_RESPONDIDAS ? "text-[#0F1222]/60 hover:bg-[#0F1222]/5 hover:text-[#0F1222]" : "bg-[#0F1222] text-white hover:bg-[#262a3d]",
                      )}
                    >
                      {t.rever}
                    </button>
                  ) : null}
                </div>
              </div>
            ) : null}

            {fase === "enviar" ? (
              <div className="flex items-center gap-3 text-[18px] text-[#0F1222]/70" role="status" aria-live="polite">
                <Loader2 className="size-5 animate-spin" style={{ color: cor }} />
                {t.aGuardar}
              </div>
            ) : null}
          </motion.div>
        </AnimatePresence>
      </div>

      {/* navegação estilo Typeform */}
      {fase === "perguntas" || fase === "rever" ? (
        <div className="pointer-events-none absolute right-4 bottom-4 flex overflow-hidden rounded-lg border border-[#0F1222]/10 bg-white sm:right-6 sm:bottom-6">
          <button
            type="button"
            onClick={anterior}
            disabled={fase === "perguntas" && i === 0}
            className="mr-foco pointer-events-auto grid size-10 place-items-center text-[#0F1222]/60 transition hover:bg-[#0F1222]/5 hover:text-[#0F1222] disabled:opacity-30"
            aria-label={t.anteriorCurto}
          >
            <ChevronUp className="size-5" />
          </button>
          <span className="w-px bg-[#0F1222]/10" />
          <button
            type="button"
            onClick={() => (typeof resp[i] === "number" ? irPara(i + 1) : saltar())}
            disabled={fase !== "perguntas"}
            className="mr-foco pointer-events-auto grid size-10 place-items-center text-[#0F1222]/60 transition hover:bg-[#0F1222]/5 hover:text-[#0F1222] disabled:opacity-30"
            aria-label={t.seguinte}
          >
            <ChevronDown className="size-5" />
          </button>
        </div>
      ) : null}

      <Confirmar
        aberto={confirmar}
        titulo={t.abandonarTitulo}
        texto={t.abandonarTexto}
        sim={t.abandonarSim}
        nao={t.abandonarNao}
        perigo
        onNao={() => setConfirmar(false)}
        onSim={() => {
          setConfirmar(false);
          router.push(sairHref);
        }}
      />
    </div>
  );
}

function DicaEnter({ texto }: { texto: string }) {
  return (
    <span className="hidden items-center gap-1.5 text-[13px] text-[#0F1222]/40 sm:inline-flex">
      {texto}
      <CornerDownLeft className="size-3.5" />
    </span>
  );
}
