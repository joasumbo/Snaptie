"use server";

import { getCurrentUser } from "@/lib/auth/dal";
import { prisma } from "@/lib/prisma";
import { lerVotacao } from "@/lib/diversao";

// O painel do dono para os elementos de Diversão: ver o que aconteceu (votos,
// vencedores da roda, pontuações, perguntas) e gerir (aprovar, limpar).

const PAPEIS = ["ADMIN", "GESTOR_EMPRESA", "GESTOR_QR"];

// O elemento existe e quem pede pode gerir o QR dele.
async function blocoDoDono(blockId: string) {
  const u = await getCurrentUser();
  if (!u || !PAPEIS.includes(u.role)) return null;
  const b = await prisma.qrBlock.findUnique({
    where: { id: blockId },
    select: { id: true, tipo: true, conteudo: true, qrId: true, qr: { select: { companyId: true } } },
  });
  if (!b) return null;
  if (u.role !== "ADMIN" && b.qr.companyId !== u.companyId) return null;
  return b;
}

export type DadosDiversao =
  | { tipo: "VOTACAO"; opcoes: { texto: string; votos: number }[]; total: number }
  | { tipo: "RODA_SORTE"; jogadas: { id: string; data: string; premio: string | null; nome: string | null; contacto: string | null; entregue: boolean }[] }
  | { tipo: "JOGOS"; pontuacoes: { id: string; data: string; nome: string; jogo: string; pontos: number }[]; perguntasNoBanco?: number }
  | { tipo: "PERGUNTAS_ANONIMAS"; perguntas: { id: string; data: string; texto: string; estado: string }[] };

export async function dadosDiversao(blockId: string): Promise<DadosDiversao | null> {
  const b = await blocoDoDono(blockId);
  if (!b) return null;
  if (b.tipo === "VOTACAO") {
    const cfg = lerVotacao((b.conteudo ?? {}) as Record<string, unknown>);
    const g = await prisma.voto.groupBy({ by: ["opcao"], where: { blockId }, _count: { _all: true } });
    const opcoes = cfg.opcoes.map((texto, i) => ({ texto, votos: g.find((x) => x.opcao === i)?._count._all ?? 0 }));
    return { tipo: "VOTACAO", opcoes, total: opcoes.reduce((s, o) => s + o.votos, 0) };
  }
  if (b.tipo === "RODA_SORTE") {
    const l = await prisma.rodaJogada.findMany({ where: { blockId }, orderBy: { createdAt: "desc" }, take: 300 });
    return {
      tipo: "RODA_SORTE",
      jogadas: l.map((j) => ({ id: j.id, data: j.createdAt.toISOString(), premio: j.premio, nome: j.nome, contacto: j.contacto, entregue: j.entregue })),
    };
  }
  if (b.tipo === "QUIZ" || b.tipo === "MINIJOGO" || b.tipo === "RANKING") {
    const l = await prisma.jogoPontuacao.findMany({
      where: b.tipo === "RANKING" ? { qrId: b.qrId } : { blockId },
      orderBy: [{ pontos: "desc" }],
      take: 300,
    });
    const perguntasNoBanco = b.tipo === "QUIZ" ? await prisma.quizPergunta.count({ where: { blockId } }) : undefined;
    return {
      tipo: "JOGOS",
      pontuacoes: l.map((p) => ({ id: p.id, data: p.createdAt.toISOString(), nome: p.nome, jogo: p.jogo, pontos: p.pontos })),
      perguntasNoBanco,
    };
  }
  if (b.tipo === "PERGUNTAS_ANONIMAS") {
    const l = await prisma.qrMessage.findMany({ where: { blockId }, orderBy: { createdAt: "desc" }, take: 300 });
    return { tipo: "PERGUNTAS_ANONIMAS", perguntas: l.map((m) => ({ id: m.id, data: m.createdAt.toISOString(), texto: m.mensagem, estado: m.estado ?? "pendente" })) };
  }
  return null;
}

type R = { ok: true } | { ok: false; message: string };
const semPermissao: R = { ok: false, message: "Sem permissão." };

// Perguntas: aprovar, ocultar ou apagar.
export async function moderarPergunta(blockId: string, mensagemId: string, acao: "aprovada" | "oculta" | "apagar"): Promise<R> {
  const b = await blocoDoDono(blockId);
  if (!b || b.tipo !== "PERGUNTAS_ANONIMAS") return semPermissao;
  if (acao === "apagar") await prisma.qrMessage.deleteMany({ where: { id: mensagemId, blockId } });
  else await prisma.qrMessage.updateMany({ where: { id: mensagemId, blockId }, data: { estado: acao } });
  return { ok: true };
}

export async function marcarPremioEntregue(blockId: string, jogadaId: string, entregue: boolean): Promise<R> {
  const b = await blocoDoDono(blockId);
  if (!b || b.tipo !== "RODA_SORTE") return semPermissao;
  await prisma.rodaJogada.updateMany({ where: { id: jogadaId, blockId }, data: { entregue } });
  return { ok: true };
}

// Recomeçar: apaga votos, jogadas da roda, pontuações ou perguntas do elemento.
// No quiz, "banco" apaga as perguntas feitas pela IA (são feitas de novo).
export async function limparDiversao(blockId: string, o_que: "dados" | "banco"): Promise<R> {
  const b = await blocoDoDono(blockId);
  if (!b) return semPermissao;
  if (o_que === "banco") {
    if (b.tipo !== "QUIZ") return semPermissao;
    await prisma.quizPergunta.deleteMany({ where: { blockId } });
    return { ok: true };
  }
  switch (b.tipo) {
    case "VOTACAO":
      await prisma.voto.deleteMany({ where: { blockId } });
      break;
    case "RODA_SORTE":
      await prisma.rodaJogada.deleteMany({ where: { blockId } });
      break;
    case "QUIZ":
    case "MINIJOGO":
      await prisma.jogoPontuacao.deleteMany({ where: { blockId } });
      break;
    case "RANKING":
      await prisma.jogoPontuacao.deleteMany({ where: { qrId: b.qrId } });
      break;
    case "PERGUNTAS_ANONIMAS":
      await prisma.qrMessage.deleteMany({ where: { blockId } });
      break;
    default:
      return semPermissao;
  }
  return { ok: true };
}
