import "server-only";

import { randomInt } from "node:crypto";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { GRUPOS, teste, TODOS_OS_TESTES } from "./dados";
import { diaLisboa, inicioDoDiaLisboa } from "./dia";
import { planoValido } from "./sessao";
import { eLingua, MIN_AMIGOS, N_PERGUNTAS, REGRAS_PLANO, type Conclusao, type Lingua, type Plano } from "./tipos";

// Leituras do Mirrory para as páginas. Nunca expõem respostas de um amigo em
// particular nem quando respondeu: só contagens e médias, e só a partir de
// MIN_AMIGOS respostas.

type Db = Prisma.TransactionClient | typeof prisma;

export type EstadoHoje = {
  plano: Plano;
  porDia: number | null;
  feitosHoje: number;
  restantes: number | null;
  escolhe: boolean;
  // Ainda não fez nenhum teste: o primeiro escolhe, mesmo no grátis.
  primeiro: boolean;
  testeDoDia: number | null;
  podeFazer: (testeId: number) => boolean;
};

export type EstadoHojeSerial = Omit<EstadoHoje, "podeFazer"> & { permitidos: number[] | "todos" };

// O teste do dia do plano gratuito: sorteado uma vez por dia entre os que a
// pessoa ainda não fez (se já fez todos, entre todos).
async function sorteioDoDia(db: Db, uid: string, dia: string): Promise<number | null> {
  const existente = await db.mirrorySorteio.findUnique({ where: { utilizadorId_dia: { utilizadorId: uid, dia } } });
  if (existente) return existente.testeId;
  if (TODOS_OS_TESTES.length === 0) return null;
  const feitos = new Set(
    (await db.mirroryAvaliacao.findMany({ where: { utilizadorId: uid }, select: { testeId: true } })).map((a) => a.testeId),
  );
  const porFazer = TODOS_OS_TESTES.filter((t) => !feitos.has(t.id));
  // Nos primeiros testes só sai um tema leve e positivo (empatia, humor...),
  // nunca o lado obscuro ou a psicologia: a primeira impressão conta.
  const leves = feitos.size < 3 ? porFazer.filter((t) => t.positivo === true && t.grupo !== 7 && t.grupo !== 9) : [];
  const lista = leves.length ? leves : porFazer.length ? porFazer : TODOS_OS_TESTES;
  const testeId = lista[randomInt(lista.length)].id;
  // Dois pedidos ao mesmo tempo: fica o que chegou primeiro (sem rebentar
  // uma transação aberta, por isso ON CONFLICT DO NOTHING).
  await db.mirrorySorteio.createMany({ data: [{ utilizadorId: uid, dia, testeId }], skipDuplicates: true });
  const fica = await db.mirrorySorteio.findUnique({ where: { utilizadorId_dia: { utilizadorId: uid, dia } } });
  return fica?.testeId ?? testeId;
}

export async function estadoHojeCom(db: Db, u: { id: string; plano: string }): Promise<EstadoHoje> {
  const plano = planoValido(u.plano);
  const regras = REGRAS_PLANO[plano];
  const porDia = regras.porDia;
  const [feitosHoje, total] = await Promise.all([
    db.mirroryAvaliacao.count({ where: { utilizadorId: u.id, feitaEm: { gte: inicioDoDiaLisboa() } } }),
    db.mirroryAvaliacao.count({ where: { utilizadorId: u.id } }),
  ]);
  const primeiro = total === 0;
  const escolhe = regras.escolhe || primeiro;
  const restantes = porDia === null ? null : Math.max(0, porDia - feitosHoje);
  // No primeiro, o sorteio fica só como sugestão (um tema leve).
  const testeDoDia = regras.escolhe ? null : await sorteioDoDia(db, u.id, diaLisboa());
  const podeFazer = (testeId: number) => {
    if (!teste(testeId)) return false;
    if (restantes !== null && restantes <= 0) return false;
    return escolhe || testeId === testeDoDia;
  };
  return { plano, porDia, feitosHoje, restantes, escolhe, primeiro, testeDoDia, podeFazer };
}

export function estadoHoje(u: { id: string; plano: string }): Promise<EstadoHoje> {
  return estadoHojeCom(prisma, u);
}

export async function estadoHojeSerial(u: { id: string; plano: string }): Promise<EstadoHojeSerial> {
  const { podeFazer, ...resto } = await estadoHoje(u);
  const permitidos =
    resto.porDia === null ? "todos" : TODOS_OS_TESTES.map((t) => t.id).filter(podeFazer);
  return { ...resto, permitidos };
}

// ---------------------------------------------------------------- amigos

function respostasDe(v: Prisma.JsonValue): (number | null)[] {
  const a = Array.isArray(v) ? v : [];
  return Array.from({ length: N_PERGUNTAS }, (_, i) => (typeof a[i] === "number" ? (a[i] as number) : null));
}

const uma = (x: number) => Math.round(x * 10) / 10;

// Contagem e média das pontuações dos amigos, por avaliação.
async function resumoAmigos(ids: string[]) {
  if (!ids.length) return new Map<string, { n: number; media: number | null }>();
  const g = await prisma.mirroryResposta.groupBy({
    by: ["avaliacaoId"],
    where: { avaliacaoId: { in: ids } },
    _count: { _all: true },
    _avg: { pontuacao: true },
  });
  return new Map(
    g.map((x) => [
      x.avaliacaoId,
      { n: x._count._all, media: x._count._all >= MIN_AMIGOS && x._avg.pontuacao !== null ? Math.round(x._avg.pontuacao) : null },
    ]),
  );
}

export async function painel(uid: string) {
  const avs = await prisma.mirroryAvaliacao.findMany({
    where: { utilizadorId: uid },
    select: { id: true, testeId: true, pontuacao: true, codigo: true, feitaEm: true },
    orderBy: { feitaEm: "desc" },
  });
  const amigos = await resumoAmigos(avs.map((a) => a.id));
  return avs.map((a) => {
    const r = amigos.get(a.id);
    return {
      avaliacaoId: a.id,
      testeId: a.testeId,
      grupo: teste(a.testeId)?.grupo ?? Math.ceil(a.testeId / 10),
      pontuacao: a.pontuacao,
      nAmigos: r?.n ?? 0,
      mediaAmigos: r?.media ?? null,
      codigo: a.codigo,
      atualizadaEm: a.feitaEm.toISOString(),
    };
  });
}

export async function radarGrupos(uid: string) {
  const linhas = await painel(uid);
  const porTeste = new Map(linhas.map((l) => [l.testeId, l]));
  return GRUPOS.map((g) => ({
    grupo: g.id,
    eixos: g.testes.map((t) => ({
      testeId: t.id,
      eu: porTeste.get(t.id)?.pontuacao ?? null,
      amigos: porTeste.get(t.id)?.mediaAmigos ?? null,
    })),
  }));
}

export type Resultado = {
  avaliacaoId: string;
  testeId: number;
  pontuacao: number;
  respostas: (number | null)[];
  codigo: string;
  nAmigos: number;
  faltam: number;
  mediaAmigos: number | null;
  porPergunta: Array<{ eu: number | null; amigos: number | null }>;
  conclusao: Conclusao | null;
  conclusaoAtual: boolean;
};

// N de amigos que conta para a conclusão: 0 enquanto não houver o mínimo.
export const nEfetivo = (n: number) => (n >= MIN_AMIGOS ? n : 0);

// Com `lingua`, a conclusão só conta como atual se foi escrita nessa língua.
export async function resultado(avaliacaoId: string, uid: string, lingua?: Lingua): Promise<Resultado | null> {
  if (typeof avaliacaoId !== "string" || avaliacaoId.length > 40) return null;
  const a = await prisma.mirroryAvaliacao.findFirst({
    where: { id: avaliacaoId, utilizadorId: uid },
    include: { amigos: { select: { respostas: true, pontuacao: true } } },
  });
  if (!a) return null;
  const eu = respostasDe(a.respostas);
  const n = a.amigos.length;
  const ok = n >= MIN_AMIGOS;
  const deles = ok ? a.amigos.map((r) => respostasDe(r.respostas)) : [];
  const porPergunta = eu.map((v, i) => {
    if (!ok) return { eu: v, amigos: null };
    const vals = deles.map((r) => r[i]).filter((x): x is number => x !== null);
    return { eu: v, amigos: vals.length ? uma(vals.reduce((s, x) => s + x, 0) / vals.length) : null };
  });
  const guardada = (a.conclusao as (Conclusao & { lingua?: string }) | null) ?? null;
  const conclusao: Conclusao | null = guardada
    ? { resumo: guardada.resumo, diferencas: guardada.diferencas, fortes: guardada.fortes, melhorar: guardada.melhorar, conselho: guardada.conselho }
    : null;
  return {
    avaliacaoId: a.id,
    testeId: a.testeId,
    pontuacao: a.pontuacao,
    respostas: eu,
    codigo: a.codigo,
    nAmigos: n,
    faltam: Math.max(0, MIN_AMIGOS - n),
    mediaAmigos: ok ? Math.round(a.amigos.reduce((s, r) => s + r.pontuacao, 0) / n) : null,
    porPergunta,
    conclusao,
    conclusaoAtual:
      conclusao !== null && a.conclusaoN === nEfetivo(n) && (!lingua || !guardada?.lingua || guardada.lingua === lingua),
  };
}

// ---------------------------------------------------------------- convites

export const CODIGO_RE = /^[A-HJ-NP-Z2-9]{10}$/;

export function normalizarCodigo(c: unknown): string | null {
  if (typeof c !== "string") return null;
  const x = c.trim().toUpperCase();
  return CODIGO_RE.test(x) ? x : null;
}

export async function convite(codigo: string): Promise<{ testeId: number; nome: string; lingua: Lingua; nAmigos: number } | null> {
  const c = normalizarCodigo(codigo);
  if (!c) return null;
  const a = await prisma.mirroryAvaliacao.findUnique({
    where: { codigo: c },
    select: { testeId: true, utilizador: { select: { nome: true, lingua: true } }, _count: { select: { amigos: true } } },
  });
  if (!a || !teste(a.testeId)) return null;
  return {
    testeId: a.testeId,
    nome: a.utilizador.nome.trim().split(/\s+/)[0] ?? "",
    lingua: eLingua(a.utilizador.lingua) ? a.utilizador.lingua : "pt",
    nAmigos: a._count.amigos,
  };
}
