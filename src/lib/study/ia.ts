import "server-only";

import { AsyncLocalStorage } from "node:async_hooks";
import Anthropic from "@anthropic-ai/sdk";
import { prisma } from "@/lib/prisma";

// A IA do Study, num sítio só. O resto do Study só usa ler() e gerar().
//
// Principal: o Claude (Opus 5.5), pela API. Nos passos em que o aluno está à
// espera (ler as fotografias, fazer o plano, corrigir uma resposta) vai no modo
// rápido; as atividades, que se preparam enquanto o aluno lê, vão no normal.
// A matéria do estudo fica em cache entre pedidos (mais barato e mais rápido).
// Se o Claude recusar, a API passa sozinha a outro modelo (fallbacks).
//
// Reserva: a JOAs (Ollama no servidor de GPU, por túnel em joas.internal). Só
// entra se não houver chave do Claude ou se a API do Claude falhar.

const MODELO_CLAUDE = process.env.STUDY_CLAUDE_MODELO || "claude-opus-5-5";
const chaveClaude = process.env.ANTHROPIC_API_KEY;
const claude = chaveClaude ? new Anthropic({ apiKey: chaveClaude, timeout: 120_000, maxRetries: 2 }) : null;

// Onde o aluno espera: modo rápido e um pouco mais de cuidado.
const RAPIDO = new Set(["ler", "plano", "corrigir"]);
const ESFORCO: Record<string, "low" | "medium"> = { plano: "medium", corrigir: "medium" };

// ---------- Registo de consumo ----------

// O motor diz a que estudo e a que trabalho pertencem os pedidos que corre
// dentro de comUso().
const contexto = new AsyncLocalStorage<{ sessaoId: string; tipo: string }>();

export function comUso<T>(sessaoId: string, tipo: string, fn: () => Promise<T>): Promise<T> {
  return contexto.run({ sessaoId, tipo }, fn);
}

function registar(tipo: string | undefined, entrada: number, saida: number, ms: number) {
  const c = contexto.getStore();
  if (!c) return;
  void prisma.studyUso
    .create({ data: { sessaoId: c.sessaoId, tipo: tipo ?? c.tipo, entrada, saida, ms } })
    .catch((e) => console.warn("[study] uso", String(e)));
}

// ---------- Claude ----------

// As respostas estruturadas pedem objetos fechados: sem propriedades a mais.
function estrito(esquema: unknown): unknown {
  if (Array.isArray(esquema)) return esquema.map(estrito);
  if (!esquema || typeof esquema !== "object") return esquema;
  const s = Object.fromEntries(Object.entries(esquema).map(([k, v]) => [k, estrito(v)]));
  if (s.type === "object" && !("additionalProperties" in s)) s.additionalProperties = false;
  return s;
}

function tipoImagem(base64: string): "image/png" | "image/jpeg" | "image/webp" {
  if (base64.startsWith("iVBOR")) return "image/png";
  if (base64.startsWith("UklGR")) return "image/webp";
  return "image/jpeg";
}

async function claudePedir(opts: {
  sistema?: string;
  pedido: string;
  imagens?: string[];
  esquema?: object;
}): Promise<string> {
  if (!claude) throw new Error("sem chave do Claude");
  const c = contexto.getStore();
  const tipo = c?.tipo ?? "";
  const rapido = RAPIDO.has(tipo);
  const content: Anthropic.Beta.BetaContentBlockParam[] = [
    ...(opts.imagens ?? []).map(
      (data): Anthropic.Beta.BetaContentBlockParam => ({ type: "image", source: { type: "base64", media_type: tipoImagem(data), data } }),
    ),
    { type: "text", text: opts.pedido },
  ];
  const pedir = (comRapido: boolean) =>
    claude.beta.messages.create({
      model: MODELO_CLAUDE,
      max_tokens: 16000,
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      ...(comRapido ? { speed: "fast" as const } : {}),
      // A matéria do estudo vai no sistema e fica em cache entre pedidos.
      ...(opts.sistema ? { system: [{ type: "text" as const, text: opts.sistema, cache_control: { type: "ephemeral" as const } }] } : {}),
      messages: [{ role: "user", content }],
      output_config: {
        effort: ESFORCO[tipo] ?? "low",
        ...(opts.esquema ? { format: { type: "json_schema" as const, schema: estrito(opts.esquema) as Record<string, unknown> } } : {}),
      },
    });
  const inicio = Date.now();
  let r: Anthropic.Beta.BetaMessage;
  try {
    r = await pedir(rapido);
  } catch (e) {
    // O modo rápido tem limites próprios: cheios, vai no modo normal.
    if (rapido && e instanceof Anthropic.RateLimitError) r = await pedir(false);
    else throw e;
  }
  const u = r.usage;
  registar(undefined, (u.input_tokens ?? 0) + (u.cache_read_input_tokens ?? 0) + (u.cache_creation_input_tokens ?? 0), u.output_tokens ?? 0, Date.now() - inicio);
  if (r.stop_reason === "refusal") throw new Error("o Claude recusou este pedido");
  const texto = r.content
    .filter((b): b is Anthropic.Beta.BetaTextBlock => b.type === "text")
    .map((b) => b.text)
    .join("")
    .trim();
  if (!texto) throw new Error(`o Claude não respondeu (${r.stop_reason})`);
  return texto;
}

// Falhas da API (rede, sobrecarga, chave) passam para a JOAs; uma recusa ou
// um JSON estragado não, porque a JOAs não faria melhor.
function falhaDaApi(e: unknown): boolean {
  return (
    e instanceof Anthropic.APIConnectionError ||
    e instanceof Anthropic.InternalServerError ||
    e instanceof Anthropic.RateLimitError ||
    e instanceof Anthropic.AuthenticationError ||
    e instanceof Anthropic.PermissionDeniedError ||
    (e instanceof Error && e.message === "sem chave do Claude")
  );
}

// ---------- JOAs (reserva) ----------

const URL_JOAS = process.env.STUDY_IA_URL || "http://joas.internal:11500";
const JOAS_FORTE = process.env.STUDY_IA_MODELO || "joas-gemma";
const JOAS_RAPIDO = process.env.STUDY_IA_MODELO_RAPIDO || "gemma3:4b";

async function joasPedir(opts: { sistema?: string; pedido: string; imagens?: string[]; esquema?: object; temperatura?: number }): Promise<string> {
  const tipo = contexto.getStore()?.tipo ?? "";
  const forte = ["ler", "plano", "atividade_forte"].includes(tipo);
  const inicio = Date.now();
  const r = await fetch(`${URL_JOAS}/api/chat`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      model: forte ? JOAS_FORTE : JOAS_RAPIDO,
      messages: [
        ...(opts.sistema ? [{ role: "system", content: opts.sistema }] : []),
        { role: "user", content: opts.pedido, ...(opts.imagens?.length ? { images: opts.imagens } : {}) },
      ],
      stream: false,
      ...(opts.esquema ? { format: opts.esquema } : {}),
      options: { temperature: opts.temperatura ?? 0.4, ...(forte ? {} : { num_gpu: 99 }) },
    }),
    signal: AbortSignal.timeout(300_000),
  });
  if (!r.ok) throw new Error(`JOAs respondeu ${r.status}: ${(await r.text()).slice(0, 200)}`);
  const d = (await r.json()) as { message?: { content?: string }; prompt_eval_count?: number; eval_count?: number };
  registar(`${tipo}_joas`, d.prompt_eval_count ?? 0, d.eval_count ?? 0, Date.now() - inicio);
  return d.message?.content?.trim() ?? "";
}

async function pedir(opts: { sistema?: string; pedido: string; imagens?: string[]; esquema?: object; temperatura?: number }): Promise<string> {
  try {
    return await claudePedir(opts);
  } catch (e) {
    if (!falhaDaApi(e)) throw e;
    console.warn("[study] Claude indisponível, vai a JOAs:", e instanceof Error ? e.message : e);
    return joasPedir(opts);
  }
}

// ---------- O que o motor usa ----------

// Transcreve uma fotografia de uma página (JPEG em base64).
export async function ler(imagemBase64: string): Promise<string> {
  return pedir({
    pedido:
      "Transcreve todo o texto desta página de manual escolar, tal como está, em português: títulos, texto, legendas, caixas e vocabulário. " +
      "Se houver imagens, esquemas ou mapas, descreve cada um numa linha começada por [Imagem: ...], com as legendas que tiverem. Só a transcrição, sem comentários. " +
      "Se a página estiver ilegível ou não for de um manual, responde só ILEGIVEL.",
    imagens: [imagemBase64],
    temperatura: 0,
  });
}

// Pede uma resposta em JSON com a forma do esquema. O sistema vem primeiro e
// é igual entre pedidos do mesmo estudo, para ficar em cache.
export async function gerar<T>(sistema: string, pedido: string, esquema: object, temperatura = 0.4, imagens?: string[]): Promise<T> {
  let ultimo: unknown;
  for (let tentativa = 0; tentativa < 2; tentativa++) {
    const texto = await pedir({ sistema, pedido, esquema, temperatura, imagens });
    try {
      return JSON.parse(texto) as T;
    } catch (e) {
      ultimo = e;
    }
  }
  throw new Error(`A IA não devolveu JSON válido: ${String(ultimo)}`);
}
