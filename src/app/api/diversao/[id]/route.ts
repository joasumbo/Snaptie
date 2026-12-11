import type { BlockType } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { visitorIp } from "@/lib/rate-limit";
import {
  blocoPublico,
  corrigirQuiz,
  nomeJogador,
  perguntasDoJogo,
  ranking,
  sortearRoda,
  votanteValido,
} from "@/lib/diversao-servidor";
import {
  DIFICULDADES,
  JOGOS,
  PONTOS_MAXIMOS,
  lerPerguntas,
  lerRanking,
  lerRoda,
  lerVotacao,
  type Dificuldade,
  type Jogo,
} from "@/lib/diversao";

export const dynamic = "force-dynamic";

// As ações públicas dos elementos de Diversão de uma página:
//   POST /api/diversao/<blockId>  { acao, codigo, ... }
// Cada ação só funciona no tipo de elemento a que pertence, e com as mesmas
// barreiras de acesso da página.

// Limites por endereço, em memória: quantas vezes, em quantos minutos.
const LIMITES: Record<string, [number, number]> = {
  quiz_comecar: [20, 10],
  quiz_corrigir: [20, 10],
  quiz_terminar: [20, 10],
  pontuacao: [40, 10],
  votar: [20, 10],
  roda: [20, 10],
  pergunta: [10, 5],
};
const contagens = new Map<string, number[]>();
function excedeu(chave: string, acao: string): boolean {
  const l = LIMITES[acao];
  if (!l) return false;
  const agora = Date.now();
  const lista = (contagens.get(chave) ?? []).filter((t) => t > agora - l[1] * 60_000);
  lista.push(agora);
  contagens.set(chave, lista);
  return lista.length > l[0];
}

const TIPO_DA_ACAO: Record<string, BlockType> = {
  quiz_comecar: "QUIZ",
  quiz_corrigir: "QUIZ",
  quiz_terminar: "QUIZ",
  pontuacao: "MINIJOGO",
  votos: "VOTACAO",
  votar: "VOTACAO",
  roda: "RODA_SORTE",
  roda_estado: "RODA_SORTE",
  ranking: "RANKING",
  pergunta: "PERGUNTAS_ANONIMAS",
  perguntas: "PERGUNTAS_ANONIMAS",
};

const erro = (mensagem: string, status = 400) => Response.json({ erro: mensagem }, { status });

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const c = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  if (!c) return erro("Pedido inválido.");
  const acao = String(c.acao ?? "");
  const tipo = TIPO_DA_ACAO[acao];
  if (!tipo) return erro("Ação desconhecida.");
  const bloco = await blocoPublico(id, String(c.codigo ?? ""), tipo);
  if (!bloco) return erro("Este elemento não está disponível.", 404);
  const ip = await visitorIp();
  if (excedeu(`${ip}|${id}|${acao}`, acao)) return erro("Demasiados pedidos. Espere um pouco.", 429);

  try {
    switch (acao) {
      // ---------- Quiz ----------
      case "quiz_comecar": {
        const tema = String(c.tema ?? "");
        const dificuldade = String(c.dificuldade ?? "") as Dificuldade;
        if (!(DIFICULDADES as readonly string[]).includes(dificuldade)) return erro("Dificuldade inválida.");
        const perguntas = await perguntasDoJogo(id, bloco.conteudo, tema, dificuldade, bloco.qr.idioma ?? "pt");
        return Response.json({ perguntas });
      }
      // Corrigir só corrige; terminar corrige de novo e grava no ranking com o nome.
      case "quiz_corrigir":
      case "quiz_terminar": {
        const respostas = (Array.isArray(c.respostas) ? c.respostas : [])
          .map((r) => r as Record<string, unknown>)
          .map((r) => ({ id: String(r.id ?? ""), resposta: String(r.resposta ?? ""), ms: Number(r.ms) || 0 }))
          .filter((r) => r.id);
        const resultado = await corrigirQuiz(id, bloco.conteudo, respostas);
        if (acao === "quiz_corrigir") return Response.json(resultado);
        await prisma.jogoPontuacao.create({
          data: {
            blockId: id,
            qrId: bloco.qr.id,
            jogo: "quiz",
            nome: nomeJogador(c.nome),
            pontos: Math.min(PONTOS_MAXIMOS.quiz, resultado.pontos),
            detalhe: { certas: resultado.certas, total: resultado.total, tema: String(c.tema ?? ""), dificuldade: String(c.dificuldade ?? "") },
            ip,
          },
        });
        return Response.json(resultado);
      }

      // ---------- Mini-jogos ----------
      case "pontuacao": {
        const jogo = String(c.jogo ?? "") as Jogo;
        if (!(JOGOS as readonly string[]).includes(jogo)) return erro("Jogo inválido.");
        const pontos = Math.round(Number(c.pontos));
        if (!Number.isFinite(pontos) || pontos < 0 || pontos > PONTOS_MAXIMOS[jogo]) return erro("Pontuação inválida.");
        await prisma.jogoPontuacao.create({ data: { blockId: id, qrId: bloco.qr.id, jogo, nome: nomeJogador(c.nome), pontos, ip } });
        return Response.json({ ok: true });
      }

      // ---------- Votação ----------
      case "votos":
      case "votar": {
        const cfg = lerVotacao(bloco.conteudo);
        const votante = votanteValido(c.votante);
        if (acao === "votar") {
          if (cfg.fechada) return erro("A votação já fechou.", 409);
          if (!votante) return erro("Pedido inválido.");
          const opcao = Math.round(Number(c.opcao));
          if (!Number.isInteger(opcao) || opcao < 0 || opcao >= cfg.opcoes.length) return erro("Opção inválida.");
          await prisma.voto.upsert({
            where: { blockId_votante: { blockId: id, votante } },
            create: { blockId: id, votante, opcao, ip },
            update: {},
          });
        }
        const [grupos, meu] = await Promise.all([
          prisma.voto.groupBy({ by: ["opcao"], where: { blockId: id }, _count: { _all: true } }),
          votante ? prisma.voto.findUnique({ where: { blockId_votante: { blockId: id, votante } }, select: { opcao: true } }) : null,
        ]);
        const votei = meu?.opcao ?? null;
        const mostrar = cfg.resultados === "sempre" || (cfg.resultados === "depois" && (votei !== null || cfg.fechada));
        const contagem = cfg.opcoes.map((_, i) => grupos.find((g) => g.opcao === i)?._count._all ?? 0);
        return Response.json({
          votei,
          fechada: cfg.fechada,
          total: mostrar ? contagem.reduce((s, n) => s + n, 0) : null,
          contagem: mostrar ? contagem : null,
        });
      }

      // ---------- Roda da sorte ----------
      case "roda_estado":
      case "roda": {
        const cfg = lerRoda(bloco.conteudo);
        const votante = votanteValido(c.votante);
        if (!votante) return erro("Pedido inválido.");
        const desde = cfg.limite === "dia" ? new Date(Date.now() - 24 * 3600_000) : undefined;
        const anterior =
          cfg.limite === "livre"
            ? null
            : await prisma.rodaJogada.findFirst({
                where: { blockId: id, votante, ...(desde ? { createdAt: { gte: desde } } : {}) },
                orderBy: { createdAt: "desc" },
              });
        if (acao === "roda_estado") return Response.json({ podeJogar: !anterior, ultimo: anterior?.premio ?? null });
        if (anterior) return erro(cfg.limite === "dia" ? "Já jogou hoje. Volte amanhã." : "Já jogou esta roda.", 409);
        const nome = cfg.pedirNome ? nomeJogador(c.nome) : null;
        const contacto = typeof c.contacto === "string" ? c.contacto.trim().slice(0, 120) : null;
        if (cfg.pedirNome && (nome === "Anónimo" || !contacto)) return erro("Indique o nome e um contacto para receber o prémio.");
        const r = await sortearRoda(id, bloco.conteudo);
        if (!r) return erro("Os prémios esgotaram.", 409);
        await prisma.rodaJogada.create({ data: { blockId: id, votante, premio: r.premio, nome, contacto, ip } });
        return Response.json(r);
      }

      // ---------- Ranking ----------
      case "ranking": {
        const cfg = lerRanking(bloco.conteudo);
        return Response.json({ lista: await ranking(bloco.qr.id, cfg.jogo, cfg.periodo, cfg.mostrar) });
      }

      // ---------- Perguntas anónimas ----------
      case "pergunta": {
        const texto = typeof c.texto === "string" ? c.texto.replace(/\s+/g, " ").trim().slice(0, 500) : "";
        if (texto.length < 3) return erro("Escreva a sua pergunta.");
        const cfg = lerPerguntas(bloco.conteudo);
        await prisma.qrMessage.create({
          data: { blockId: id, nome: "Anónimo", mensagem: texto, estado: cfg.moderar ? "pendente" : "aprovada", ip },
        });
        return Response.json({ ok: true, moderada: cfg.moderar });
      }
      case "perguntas": {
        const lista = await prisma.qrMessage.findMany({
          where: { blockId: id, estado: "aprovada" },
          orderBy: { createdAt: "desc" },
          take: 50,
          select: { id: true, mensagem: true, createdAt: true },
        });
        return Response.json({ lista: lista.map((m) => ({ id: m.id, texto: m.mensagem, data: m.createdAt.toISOString() })) });
      }
    }
  } catch (e) {
    console.error("[diversao]", acao, id, e);
    return erro(e instanceof Error ? e.message : "Erro.", 500);
  }
  return erro("Ação desconhecida.");
}
