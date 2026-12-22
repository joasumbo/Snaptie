import "server-only";

import Anthropic from "@anthropic-ai/sdk";
import { prisma } from "@/lib/prisma";

// A IA do Scout. Cada chamada fica registada com o custo, para o limite
// diário e para o painel.

const MODELO = process.env.SCOUT_MODELO || "claude-opus-5-5";
const chave = process.env.ANTHROPIC_API_KEY;
const claude = chave ? new Anthropic({ apiKey: chave, timeout: 180_000, maxRetries: 2 }) : null;

// Preços por milhão de tokens (USD) e por pesquisa web; câmbio aproximado.
const PRECO = { entrada: 4, saida: 20, cacheLer: 0.2, cacheEscrever: 5, pesquisa: 0.01 };
const USD_EUR = Number(process.env.SCOUT_USD_EUR || 0.92);

export class SemOrcamento extends Error {}

type Uso = { input_tokens?: number | null; output_tokens?: number | null; cache_read_input_tokens?: number | null; cache_creation_input_tokens?: number | null; server_tool_use?: { web_search_requests?: number | null } | null };

function custo(u: Uso): number {
  const usd =
    ((u.input_tokens ?? 0) * PRECO.entrada +
      (u.output_tokens ?? 0) * PRECO.saida +
      (u.cache_read_input_tokens ?? 0) * PRECO.cacheLer +
      (u.cache_creation_input_tokens ?? 0) * PRECO.cacheEscrever) /
      1_000_000 +
    (u.server_tool_use?.web_search_requests ?? 0) * PRECO.pesquisa;
  return usd * USD_EUR;
}

async function registar(tipo: string, tarefaId: string | undefined, u: Uso, ms: number) {
  await prisma.scoutUso.create({
    data: {
      tipo,
      tarefaId,
      entrada: (u.input_tokens ?? 0) + (u.cache_read_input_tokens ?? 0) + (u.cache_creation_input_tokens ?? 0),
      saida: u.output_tokens ?? 0,
      pesquisas: u.server_tool_use?.web_search_requests ?? 0,
      custoEur: custo(u),
      ms,
    },
  });
}

// ---------- Definições e orçamento ----------

export type Definicoes = { pausado: boolean; limiteDiaEur: number; assinatura: string; paralelo: number };
const PADRAO: Definicoes = { pausado: false, limiteDiaEur: 5, assinatura: "Equipa Snaptie\nmysnaptie.com", paralelo: 3 };

export async function lerDefinicoes(): Promise<Definicoes> {
  const l = await prisma.scoutDefinicao.findMany();
  const d: Record<string, unknown> = Object.fromEntries(l.map((x) => [x.chave, x.valor]));
  return {
    pausado: typeof d.pausado === "boolean" ? d.pausado : PADRAO.pausado,
    limiteDiaEur: typeof d.limiteDiaEur === "number" ? d.limiteDiaEur : PADRAO.limiteDiaEur,
    assinatura: typeof d.assinatura === "string" ? d.assinatura : PADRAO.assinatura,
    paralelo: typeof d.paralelo === "number" ? d.paralelo : PADRAO.paralelo,
  };
}

export async function gastoHoje(): Promise<number> {
  const inicio = new Date();
  inicio.setHours(0, 0, 0, 0);
  const s = await prisma.scoutUso.aggregate({ where: { createdAt: { gte: inicio } }, _sum: { custoEur: true } });
  return s._sum.custoEur ?? 0;
}

export async function temOrcamento(): Promise<boolean> {
  const [d, g] = await Promise.all([lerDefinicoes(), gastoHoje()]);
  return g < d.limiteDiaEur;
}

// ---------- Chamadas ----------

// Os esquemas estritos pedem additionalProperties: false em todos os objetos.
function estrito(e: unknown): unknown {
  if (Array.isArray(e)) return e.map(estrito);
  if (e && typeof e === "object") {
    const o = Object.fromEntries(Object.entries(e).map(([k, v]) => [k, estrito(v)]));
    if (o.type === "object") o.additionalProperties = false;
    return o;
  }
  return e;
}

function textoDe(r: Anthropic.Beta.BetaMessage) {
  return r.content
    .filter((b): b is Anthropic.Beta.BetaTextBlock => b.type === "text")
    .map((b) => b.text)
    .join("")
    .trim();
}

type Pedido = { tipo: string; tarefaId?: string; sistema: string; pedido: string; esforco?: "low" | "medium" };

// Resposta em JSON garantido pelo esquema.
export async function gerar<T>(p: Pedido & { esquema: object }): Promise<T> {
  if (!claude) throw new Error("Falta a chave da IA no servidor.");
  if (!(await temOrcamento())) throw new SemOrcamento("Limite diário de gasto atingido.");
  const inicio = Date.now();
  const r = await claude.beta.messages.create({
    model: MODELO,
    max_tokens: 16000,
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
    system: [{ type: "text", text: p.sistema, cache_control: { type: "ephemeral" } }],
    messages: [{ role: "user", content: p.pedido }],
    output_config: {
      effort: p.esforco ?? "low",
      format: { type: "json_schema", schema: estrito(p.esquema) as Record<string, unknown> },
    },
  });
  await registar(p.tipo, p.tarefaId, r.usage, Date.now() - inicio);
  if (r.stop_reason === "refusal") throw new Error("A IA recusou este pedido.");
  const t = textoDe(r);
  if (!t) throw new Error(`A IA não respondeu (${r.stop_reason}).`);
  return JSON.parse(t) as T;
}

// Com pesquisa na web. A resposta final traz um bloco JSON no texto.
export async function pesquisar<T>(p: Pedido & { maxPesquisas?: number }): Promise<{ dados: T; fontes: { url: string; titulo: string }[] }> {
  if (!claude) throw new Error("Falta a chave da IA no servidor.");
  if (!(await temOrcamento())) throw new SemOrcamento("Limite diário de gasto atingido.");
  const mensagens: Anthropic.Beta.BetaMessageParam[] = [{ role: "user", content: p.pedido }];
  const fontes = new Map<string, string>();
  let texto = "";
  for (let volta = 0; volta < 4; volta++) {
    const inicio = Date.now();
    const r = await claude.beta.messages.create({
      model: MODELO,
      max_tokens: 16000,
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      system: [{ type: "text", text: p.sistema, cache_control: { type: "ephemeral" } }],
      messages: mensagens,
      tools: [{ type: "web_search_20260318", name: "web_search", max_uses: p.maxPesquisas ?? 6 }],
      output_config: { effort: p.esforco ?? "low" },
    });
    await registar(p.tipo, p.tarefaId, r.usage, Date.now() - inicio);
    for (const b of r.content) {
      if (b.type === "web_search_tool_result" && Array.isArray(b.content)) {
        for (const x of b.content) if (x.type === "web_search_result") fontes.set(x.url, x.title);
      }
    }
    if (r.stop_reason === "refusal") throw new Error("A IA recusou este pedido.");
    texto += textoDe(r);
    // Pesquisas longas param a meio: continua-se com o que já foi feito.
    if (r.stop_reason !== "pause_turn") break;
    mensagens.push({ role: "assistant", content: r.content as Anthropic.Beta.BetaContentBlockParam[] });
  }
  return { dados: extrairJson<T>(texto), fontes: [...fontes].map(([url, titulo]) => ({ url, titulo })) };
}

export function extrairJson<T>(texto: string): T {
  const cerca = texto.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const bruto = cerca ? cerca[1] : texto.slice(texto.indexOf("{"), texto.lastIndexOf("}") + 1);
  try {
    return JSON.parse(bruto) as T;
  } catch {
    throw new Error("A resposta da IA não trouxe dados legíveis.");
  }
}
