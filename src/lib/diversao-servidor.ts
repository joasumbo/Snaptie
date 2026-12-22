import "server-only";
import { joasPedir } from "@/lib/study/ia";

import { randomInt } from "node:crypto";
import { cookies } from "next/headers";
import Anthropic from "@anthropic-ai/sdk";
import type { BlockType, Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { accessCookieName, hasAccess } from "@/lib/auth/qr-access";
import { lerQuiz, lerRoda, type Dificuldade, type Jogo, NOME_DIFICULDADE } from "@/lib/diversao";

// O lado do servidor dos elementos de Diversão.

// ---------- Acesso ----------

// O elemento existe, está ativo, a página está publicada, a empresa ativa e o
// visitante passou as barreiras da página (as mesmas do botão de Pagamento).
export async function blocoPublico(blockId: string, codigo: string, tipo: BlockType) {
  if (!blockId || !codigo) return null;
  const block = await prisma.qrBlock.findFirst({
    where: { id: blockId, tipo, ativo: true, qr: { codigo, publicado: true } },
    select: {
      id: true,
      titulo: true,
      conteudo: true,
      qr: { select: { id: true, idioma: true, acessoModo: true, ativadoEm: true, company: { select: { estado: true } } } },
    },
  });
  if (!block || block.qr.company.estado !== "ATIVA") return null;
  if (block.qr.acessoModo === "ativacao" && !block.qr.ativadoEm) return null;
  if (block.qr.acessoModo === "privado") {
    const token = (await cookies()).get(accessCookieName(block.qr.id))?.value;
    if (!(await hasAccess(token, block.qr.id))) return null;
  }
  return { ...block, conteudo: (block.conteudo ?? {}) as Record<string, unknown> };
}

// O aparelho de quem joga ou vota: um identificador aleatório guardado no
// browser. Não é infalível (uma janela privada é outro aparelho), mas chega
// para "um voto por pessoa" num evento.
export function votanteValido(v: unknown): string | null {
  return typeof v === "string" && /^[A-Za-z0-9_-]{16,64}$/.test(v) ? v : null;
}

export function nomeJogador(v: unknown): string {
  const n = typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, 24) : "";
  return n || "Anónimo";
}

// ---------- Quiz: banco de perguntas feito pelo Claude ----------

// A IA paga só se ligar de propósito (IA_CLAUDE_QUIZ=1); por defeito as perguntas vêm da JOAs.
const chave = process.env.IA_CLAUDE_QUIZ === "1" ? process.env.ANTHROPIC_API_KEY : undefined;
const claude = chave ? new Anthropic({ apiKey: chave, timeout: 90_000, maxRetries: 2 }) : null;

type PerguntaGerada = { pergunta: string; certa: string; erradas: string[]; explicacao: string };

const ESQUEMA_QUIZ = {
  type: "object",
  additionalProperties: false,
  properties: {
    perguntas: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        properties: {
          pergunta: { type: "string" },
          certa: { type: "string" },
          erradas: { type: "array", items: { type: "string" } },
          explicacao: { type: "string" },
        },
        required: ["pergunta", "certa", "erradas", "explicacao"],
      },
    },
  },
  required: ["perguntas"],
};

const NIVEL: Record<Dificuldade, string> = {
  facil: "fáceis, que quase toda a gente sabe",
  media: "de dificuldade média, para quem gosta do tema",
  dificil: "difíceis, para quem percebe muito do tema",
};

async function gerarPerguntas(tema: string, dificuldade: Dificuldade, idioma: string, evitar: string[]): Promise<PerguntaGerada[]> {
  const lingua = idioma && idioma !== "pt" ? `na língua com o código "${idioma}"` : "em português de Portugal";
  if (!claude) {
    const texto = await joasPedir({
      sistema:
        "Fazes perguntas de quiz para jogos em eventos, restaurantes e espaços públicos. As perguntas são factuais, certas e verificáveis, " +
        "sem ambiguidade (só uma opção certa), sem temas sensíveis nem ofensivos, e divertidas. As opções são curtas e de tamanho parecido. Respondes só com JSON.",
      pedido:
        `Escreve 20 perguntas de escolha múltipla ${lingua} sobre o tema "${tema}", ${NIVEL[dificuldade]}. ` +
        'Responde com {"perguntas":[{"pergunta":"","certa":"","erradas":["","",""],"explicacao":""}]}. As opções são curtas, sem letras nem números à frente. Não repitas perguntas.' +
        (evitar.length ? `\nNão repitas estas, que já existem:\n${evitar.slice(0, 60).map((p) => `- ${p}`).join("\n")}` : ""),
      esquema: ESQUEMA_QUIZ,
      temperatura: 0.7,
    });
    const d = JSON.parse(texto) as { perguntas?: PerguntaGerada[] };
    return (d.perguntas ?? []).filter(
      (p) => p?.pergunta?.trim() && p.certa?.trim() && Array.isArray(p.erradas) && p.erradas.filter((e) => e?.trim()).length >= 3,
    );
  }
  const r = await claude.beta.messages.create({
    model: "claude-opus-5-5",
    max_tokens: 16000,
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
    system:
      "Fazes perguntas de quiz para jogos em eventos, restaurantes e espaços públicos. As perguntas são factuais, certas e verificáveis, " +
      "sem ambiguidade (só uma opção certa), sem temas sensíveis nem ofensivos, e divertidas. As opções são curtas e de tamanho parecido.",
    messages: [
      {
        role: "user",
        content:
          `Escreve 20 perguntas de escolha múltipla ${lingua} sobre o tema "${tema}", ${NIVEL[dificuldade]}. ` +
          "Cada pergunta tem uma resposta certa (\"certa\") e três erradas plausíveis (\"erradas\"), todas curtas, sem letras nem números à frente. " +
          "\"explicacao\" é uma frase curta com a curiosidade por trás da resposta. Varia os assuntos dentro do tema e não repitas perguntas." +
          (evitar.length ? `\nNão repitas estas, que já existem:\n${evitar.slice(0, 60).map((p) => `- ${p}`).join("\n")}` : ""),
      },
    ],
    output_config: { effort: "low", format: { type: "json_schema", schema: ESQUEMA_QUIZ } },
  });
  if (r.stop_reason === "refusal") throw new Error("Não foi possível fazer perguntas sobre este tema.");
  const texto = r.content.filter((b): b is Anthropic.Beta.BetaTextBlock => b.type === "text").map((b) => b.text).join("");
  const d = JSON.parse(texto) as { perguntas?: PerguntaGerada[] };
  return (d.perguntas ?? []).filter(
    (p) => p?.pergunta?.trim() && p.certa?.trim() && Array.isArray(p.erradas) && p.erradas.filter((e) => e?.trim()).length >= 3,
  );
}

// Garante pelo menos `minimo` perguntas no banco para o tema e a dificuldade.
// Pedidos ao mesmo tempo para o mesmo banco esperam pela mesma geração.
const aGerar = new Map<string, Promise<number>>();
export function garantirBanco(blockId: string, tema: string, dificuldade: Dificuldade, idioma: string, minimo = 15): Promise<number> {
  const chave = `${blockId}|${tema}|${dificuldade}`;
  const emCurso = aGerar.get(chave);
  if (emCurso) return emCurso;
  const p = encherBanco(blockId, tema, dificuldade, idioma, minimo).finally(() => aGerar.delete(chave));
  aGerar.set(chave, p);
  return p;
}

// Quando o dono guarda o quiz, as perguntas ficam feitas logo, em segundo
// plano: o primeiro jogador já não espera pela IA.
export function prepararBanco(blockId: string, conteudo: Record<string, unknown>) {
  const cfg = lerQuiz(conteudo);
  for (const tema of cfg.temas)
    for (const dificuldade of cfg.dificuldades)
      garantirBanco(blockId, tema, dificuldade, "pt", Math.max(15, cfg.perguntas)).catch((e) =>
        console.error("[quiz] banco", blockId, tema, dificuldade, e instanceof Error ? e.message : e),
      );
}

async function encherBanco(blockId: string, tema: string, dificuldade: Dificuldade, idioma: string, minimo: number) {
  const existentes = await prisma.quizPergunta.findMany({ where: { blockId, tema, dificuldade }, select: { pergunta: true } });
  if (existentes.length >= minimo) return existentes.length;
  const novas = await gerarPerguntas(tema, dificuldade, idioma, existentes.map((e) => e.pergunta));
  const vistas = new Set(existentes.map((e) => e.pergunta.toLowerCase()));
  const dados: Prisma.QuizPerguntaCreateManyInput[] = [];
  for (const p of novas) {
    if (vistas.has(p.pergunta.toLowerCase())) continue;
    vistas.add(p.pergunta.toLowerCase());
    dados.push({
      blockId,
      tema,
      dificuldade,
      pergunta: p.pergunta.trim(),
      opcoes: [p.certa.trim(), ...p.erradas.map((e) => e.trim()).filter(Boolean).slice(0, 3)],
      correta: 0,
      explicacao: p.explicacao?.trim() || null,
    });
  }
  if (dados.length) await prisma.quizPergunta.createMany({ data: dados });
  return existentes.length + dados.length;
}

function baralhar<T>(l: T[]): T[] {
  const a = [...l];
  for (let i = a.length - 1; i > 0; i--) {
    const j = randomInt(0, i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// Escolhe as perguntas de um jogo. As opções vão baralhadas e sem dizer qual é
// a certa: a correção é feita no servidor, no fim.
export async function perguntasDoJogo(blockId: string, conteudo: Record<string, unknown>, tema: string, dificuldade: Dificuldade, idioma: string) {
  const cfg = lerQuiz(conteudo);
  if (!cfg.temas.includes(tema)) throw new Error("Tema inválido.");
  if (!cfg.dificuldades.includes(dificuldade)) throw new Error("Dificuldade inválida.");
  await garantirBanco(blockId, tema, dificuldade, idioma, Math.max(15, cfg.perguntas));
  const banco = await prisma.quizPergunta.findMany({ where: { blockId, tema, dificuldade } });
  return baralhar(banco)
    .slice(0, cfg.perguntas)
    .map((p) => ({ id: p.id, pergunta: p.pergunta, opcoes: baralhar((p.opcoes as string[]).map((texto) => texto)) }));
}

// Corrige um jogo: cada resposta certa vale 100, mais até 50 pela rapidez.
export async function corrigirQuiz(blockId: string, conteudo: Record<string, unknown>, respostas: { id: string; resposta: string; ms: number }[]) {
  const cfg = lerQuiz(conteudo);
  const ids = respostas.map((r) => r.id).slice(0, cfg.perguntas);
  const perguntas = await prisma.quizPergunta.findMany({ where: { blockId, id: { in: ids } } });
  const porId = new Map(perguntas.map((p) => [p.id, p]));
  let pontos = 0;
  let certas = 0;
  const correcao = respostas.slice(0, cfg.perguntas).map((r) => {
    const p = porId.get(r.id);
    if (!p) return { id: r.id, certa: null as string | null, acertou: false, explicacao: null as string | null };
    const certa = (p.opcoes as string[])[p.correta];
    const acertou = r.resposta === certa;
    if (acertou) {
      certas++;
      const tempo = Math.min(cfg.segundos * 1000, Math.max(0, Number(r.ms) || cfg.segundos * 1000));
      pontos += 100 + Math.round(50 * (1 - tempo / (cfg.segundos * 1000)));
    }
    return { id: r.id, certa, acertou, explicacao: p.explicacao };
  });
  return { pontos, certas, total: correcao.length, correcao };
}

export { NOME_DIFICULDADE };

// ---------- Roda da sorte ----------

// Sorteia no servidor, pelos pesos, sem prémios esgotados. Devolve a posição
// do prémio na roda (para a animação parar no sítio certo).
export async function sortearRoda(blockId: string, conteudo: Record<string, unknown>): Promise<{ indice: number; premio: string } | null> {
  const cfg = lerRoda(conteudo);
  const saidas = await prisma.rodaJogada.groupBy({ by: ["premio"], where: { blockId }, _count: { _all: true } });
  const usados = new Map(saidas.map((s) => [s.premio, s._count._all]));
  const disponiveis = cfg.premios
    .map((p, indice) => ({ ...p, indice }))
    .filter((p) => p.peso > 0 && (p.stock === null || (usados.get(p.nome) ?? 0) < p.stock));
  const total = disponiveis.reduce((s, p) => s + p.peso, 0);
  if (!total) return null;
  let r = randomInt(0, total);
  for (const p of disponiveis) {
    if (r < p.peso) return { indice: p.indice, premio: p.nome };
    r -= p.peso;
  }
  return null;
}

// ---------- Ranking ----------

export async function ranking(qrId: string, jogo: Jogo | "quiz" | "todos", periodo: "hoje" | "sempre", limite: number) {
  const desde = periodo === "hoje" ? new Date(new Date().setHours(0, 0, 0, 0)) : undefined;
  const linhas = await prisma.jogoPontuacao.findMany({
    where: { qrId, ...(jogo === "todos" ? {} : { jogo }), ...(desde ? { createdAt: { gte: desde } } : {}) },
    orderBy: [{ pontos: "desc" }, { createdAt: "asc" }],
    take: 200,
    select: { id: true, nome: true, pontos: true, jogo: true, createdAt: true },
  });
  // Cada nome aparece uma vez, com a melhor pontuação.
  const vistos = new Set<string>();
  const top: typeof linhas = [];
  for (const l of linhas) {
    const chaveNome = `${l.nome.toLowerCase()}|${jogo === "todos" ? l.jogo : ""}`;
    if (vistos.has(chaveNome)) continue;
    vistos.add(chaveNome);
    top.push(l);
    if (top.length >= limite) break;
  }
  return top.map((l) => ({ id: l.id, nome: l.nome, pontos: l.pontos, jogo: l.jogo, data: l.createdAt.toISOString() }));
}
