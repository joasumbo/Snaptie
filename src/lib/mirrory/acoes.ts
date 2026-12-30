"use server";

import { createHash, randomBytes, randomInt } from "node:crypto";
import { cookies } from "next/headers";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { hashPassword, verifyPassword } from "@/lib/auth/password";
import { checkPinRate, clearPinFailures, registerPinFailure, visitorIp } from "@/lib/rate-limit";
import { enviarEmail } from "@/lib/email";
import { APP, MARCA, appUrl, stripe, stripeConfigurado } from "@/lib/stripe";
import { teste } from "./dados";
import { diaLisboa } from "./dia";
import type { CodigoErro } from "./erros";
import { estadoHojeCom, nEfetivo, normalizarCodigo } from "./consultas";
import { conclusaoIa, conclusaoReserva, type DadosConclusao } from "./conclusao";
import { aplicarCompraMirrory } from "./pagamentos";
import { COOKIE_LINGUA, linguaAtual } from "./lingua";
import { criarSessao, getUtilizador, lerIdSessao, planoValido, terminarSessao } from "./sessao";
import {
  eLingua,
  MIN_AMIGOS,
  MIN_RESPONDIDAS,
  N_PERGUNTAS,
  pontuar,
  precoUpgrade,
  type Conclusao,
  type Lingua,
  type Plano,
} from "./tipos";

// As ações do Mirrory. Tudo o que chega do cliente é validado aqui: o plano, o
// dono da avaliação e as respostas vêm sempre da base, nunca do pedido.

type Erro = { erro?: CodigoErro };

const sha256 = (s: string) => createHash("sha256").update(s).digest("hex");
const UM_ANO = 60 * 60 * 24 * 365;

// Limites em memória (o Mirrory corre num só servidor). As chaves são hashes:
// o IP nunca fica guardado, nem aqui em claro.
const contadores = new Map<string, { n: number; ate: number }>();
function contar(chave: string, max: number, janelaMs: number, somar = true): boolean {
  const agora = Date.now();
  if (contadores.size > 50_000) for (const [k, v] of contadores) if (v.ate < agora) contadores.delete(k);
  const c = contadores.get(chave);
  const atual = c && c.ate > agora ? c : { n: 0, ate: agora + janelaMs };
  if (atual.n >= max) return false;
  if (somar) atual.n++;
  contadores.set(chave, atual);
  return true;
}

function emailValido(e: unknown): string | null {
  if (typeof e !== "string") return null;
  const x = e.trim().toLowerCase();
  return x.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(x) ? x : null;
}

function senhaErro(s: unknown): CodigoErro | null {
  if (typeof s !== "string" || s.length < 8) return "senha_curta";
  if (s.length > 200) return "senha_curta";
  return null;
}

function respostasValidas(r: unknown): { ok: (number | null)[] } | { erro: CodigoErro } {
  if (!Array.isArray(r) || r.length !== N_PERGUNTAS) return { erro: "respostas_invalidas" };
  for (const v of r) if (v !== null && !(Number.isInteger(v) && v >= 1 && v <= 5)) return { erro: "respostas_invalidas" };
  if (r.filter((v) => v !== null).length < MIN_RESPONDIDAS) return { erro: "poucas_respostas" };
  return { ok: r as (number | null)[] };
}

const unico = (e: unknown) => e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002";

// ---------------------------------------------------------------- contas

export async function registar(d: { nome: string; email: string; senha: string; lingua: Lingua; next?: string }): Promise<Erro> {
  const nome = typeof d?.nome === "string" ? d.nome.trim().replace(/\s+/g, " ") : "";
  if (!nome || nome.length > 60) return { erro: "nome_invalido" };
  const email = emailValido(d.email);
  if (!email) return { erro: "email_invalido" };
  const se = senhaErro(d.senha);
  if (se) return { erro: se };
  if (!contar(`registo:${sha256(await visitorIp())}`, 10, 60 * 60_000)) return { erro: "demasiados_pedidos" };
  const lingua = eLingua(d.lingua) ? d.lingua : await linguaAtual();
  try {
    const u = await prisma.mirroryUtilizador.create({
      data: { nome, email, senhaHash: await hashPassword(d.senha), lingua },
      select: { id: true },
    });
    await criarSessao(u.id);
    return {};
  } catch (e) {
    if (unico(e)) return { erro: "email_existe" };
    console.error("[mirrory] registar", e);
    return { erro: "interno" };
  }
}

// Um hash qualquer para gastar o mesmo tempo quando o email não existe.
let hashVazio: Promise<string> | null = null;

export async function entrar(d: { email: string; senha: string }): Promise<Erro> {
  const email = emailValido(d?.email);
  const senha = typeof d?.senha === "string" ? d.senha.slice(0, 200) : "";
  if (!email || !senha) return { erro: "credenciais" };
  const chave = `mirrory-login:${sha256(`${await visitorIp()}|${email}`)}`;
  const rate = await checkPinRate(chave);
  if (!rate.ok) return { erro: "demasiados_pedidos" };
  const u = await prisma.mirroryUtilizador.findUnique({ where: { email }, select: { id: true, senhaHash: true } });
  const certo = await verifyPassword(senha, u?.senhaHash ?? (await (hashVazio ??= hashPassword(randomBytes(16).toString("hex")))));
  if (!u || !certo) {
    await registerPinFailure(chave);
    return { erro: "credenciais" };
  }
  await clearPinFailures(chave);
  await criarSessao(u.id);
  return {};
}

export async function sair(): Promise<void> {
  await terminarSessao();
}

const EMAIL_RECUPERAR: Record<Lingua, { assunto: string; ola: string; texto: string; botao: string; ignorar: string }> = {
  pt: {
    assunto: "Recuperar a palavra-passe do Snaptie Mirrory",
    ola: "Olá",
    texto: "Recebemos um pedido para definir uma nova palavra-passe na sua conta do Mirrory. O link é válido durante 1 hora.",
    botao: "Definir nova palavra-passe",
    ignorar: "Se não foi você a pedir, pode ignorar este email.",
  },
  en: {
    assunto: "Reset your Snaptie Mirrory password",
    ola: "Hi",
    texto: "We received a request to set a new password for your Mirrory account. The link is valid for 1 hour.",
    botao: "Set a new password",
    ignorar: "If you did not ask for this, you can ignore this email.",
  },
  es: {
    assunto: "Recupera tu contraseña de Snaptie Mirrory",
    ola: "Hola",
    texto: "Hemos recibido una solicitud para crear una nueva contraseña en tu cuenta de Mirrory. El enlace es válido durante 1 hora.",
    botao: "Crear nueva contraseña",
    ignorar: "Si no lo has pedido tú, puedes ignorar este correo.",
  },
  fr: {
    assunto: "Réinitialiser votre mot de passe Snaptie Mirrory",
    ola: "Bonjour",
    texto: "Nous avons reçu une demande pour définir un nouveau mot de passe sur votre compte Mirrory. Le lien est valable 1 heure.",
    botao: "Définir un nouveau mot de passe",
    ignorar: "Si vous n'êtes pas à l'origine de cette demande, ignorez cet e-mail.",
  },
};

const escapar = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

export async function pedirRecuperacao(d: { email: string }): Promise<{ ok: true }> {
  const email = emailValido(d?.email);
  if (!email || !contar(`recuperar:${sha256(await visitorIp())}`, 5, 60 * 60_000)) return { ok: true };
  try {
    const u = await prisma.mirroryUtilizador.findUnique({ where: { email }, select: { id: true, nome: true, lingua: true } });
    if (!u) return { ok: true };
    const token = randomBytes(32).toString("base64url");
    await prisma.mirroryUtilizador.update({
      where: { id: u.id },
      data: { resetToken: sha256(token), resetExpira: new Date(Date.now() + 60 * 60_000) },
    });
    const t = EMAIL_RECUPERAR[eLingua(u.lingua) ? u.lingua : "pt"];
    const link = `${appUrl()}/mirrory/redefinir/${token}`;
    await enviarEmail({
      to: email,
      subject: t.assunto,
      html: `<div style="font-family: system-ui, sans-serif; max-width: 480px; margin: 0 auto; padding: 24px; color: #0F1222;">
  <p style="margin: 0 0 12px;">${t.ola} ${escapar(u.nome.split(" ")[0] ?? "")},</p>
  <p style="margin: 0 0 20px; color: #52525b;">${t.texto}</p>
  <p style="margin: 0 0 24px;"><a href="${link}" style="display: inline-block; background: #1F5BFF; color: #fff; text-decoration: none; padding: 10px 18px; border-radius: 8px; font-weight: 600;">${t.botao}</a></p>
  <p style="margin: 0; font-size: 13px; color: #a1a1aa;">${t.ignorar}</p>
</div>`,
    });
  } catch (e) {
    console.error("[mirrory] recuperação", e);
  }
  return { ok: true };
}

export async function redefinirSenha(d: { token: string; senha: string }): Promise<Erro> {
  if (typeof d?.token !== "string" || !/^[A-Za-z0-9_-]{20,100}$/.test(d.token)) return { erro: "token_invalido" };
  const se = senhaErro(d.senha);
  if (se) return { erro: se };
  const u = await prisma.mirroryUtilizador.findUnique({ where: { resetToken: sha256(d.token) }, select: { id: true, resetExpira: true } });
  if (!u || !u.resetExpira || u.resetExpira < new Date()) return { erro: "token_invalido" };
  await prisma.mirroryUtilizador.update({
    where: { id: u.id },
    data: { senhaHash: await hashPassword(d.senha), resetToken: null, resetExpira: null },
  });
  await criarSessao(u.id);
  return {};
}

export async function mudarLingua(l: Lingua): Promise<void> {
  if (!eLingua(l)) return;
  (await cookies()).set(COOKIE_LINGUA, l, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: UM_ANO,
  });
  const id = await lerIdSessao();
  if (id) await prisma.mirroryUtilizador.updateMany({ where: { id }, data: { lingua: l } });
}

// ---------------------------------------------------------------- testes

const ALFABETO = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // sem 0/O, 1/I
const novoCodigo = () => Array.from({ length: 10 }, () => ALFABETO[randomInt(ALFABETO.length)]).join("");

export async function guardarAvaliacao(d: { testeId: number; respostas: (number | null)[] }): Promise<Erro & { avaliacaoId?: string }> {
  const u = await getUtilizador();
  if (!u) return { erro: "sessao" };
  const t = Number.isInteger(d?.testeId) ? teste(d.testeId) : undefined;
  if (!t) return { erro: "teste_invalido" };
  const v = respostasValidas(d.respostas);
  if ("erro" in v) return { erro: v.erro };
  const pontuacao = pontuar(t, v.ok);
  if (pontuacao === null) return { erro: "poucas_respostas" };

  try {
    return await prisma.$transaction(async (tx) => {
      // Um pedido de cada vez por pessoa, para o limite do dia não se furar
      // com dois envios ao mesmo tempo.
      await tx.$queryRaw`SELECT id FROM mirrory_utilizadores WHERE id = ${u.id} FOR UPDATE`;
      const fresco = await tx.mirroryUtilizador.findUnique({ where: { id: u.id }, select: { plano: true } });
      if (!fresco) return { erro: "sessao" as const };
      const est = await estadoHojeCom(tx, { id: u.id, plano: fresco.plano });
      if (!est.podeFazer(t.id)) return { erro: est.restantes === 0 ? ("limite_hoje" as const) : ("teste_nao_permitido" as const) };

      const antes = await tx.mirroryAvaliacao.findUnique({
        where: { utilizadorId_testeId: { utilizadorId: u.id, testeId: t.id } },
        select: { id: true },
      });
      if (antes) {
        // Repetir: novas respostas, mesmo link e mesmos amigos; a conclusão refaz-se.
        await tx.mirroryAvaliacao.update({
          where: { id: antes.id },
          data: { respostas: v.ok, pontuacao, feitaEm: new Date(), conclusao: Prisma.DbNull, conclusaoN: -1 },
        });
        return { avaliacaoId: antes.id };
      }
      let codigo = novoCodigo();
      while (await tx.mirroryAvaliacao.findUnique({ where: { codigo }, select: { id: true } })) codigo = novoCodigo();
      const a = await tx.mirroryAvaliacao.create({
        data: { utilizadorId: u.id, testeId: t.id, respostas: v.ok, pontuacao, codigo },
        select: { id: true },
      });
      return { avaliacaoId: a.id };
    });
  } catch (e) {
    console.error("[mirrory] guardar avaliação", e);
    return { erro: "interno" };
  }
}

const COOKIE_DISP = "mirrory_disp";

export async function responderAmigo(d: { codigo: string; respostas: (number | null)[] }): Promise<Erro> {
  const codigo = normalizarCodigo(d?.codigo);
  if (!codigo) return { erro: "convite_invalido" };
  const a = await prisma.mirroryAvaliacao.findUnique({ where: { codigo }, select: { id: true, utilizadorId: true, testeId: true } });
  const t = a ? teste(a.testeId) : undefined;
  if (!a || !t) return { erro: "convite_invalido" };
  if ((await lerIdSessao()) === a.utilizadorId) return { erro: "proprio_teste" };
  const v = respostasValidas(d.respostas);
  if ("erro" in v) return { erro: v.erro };
  const pontuacao = pontuar(t, v.ok);
  if (pontuacao === null) return { erro: "poucas_respostas" };

  // Um identificador aleatório do dispositivo, só para não responder duas vezes.
  const jar = await cookies();
  let disp = jar.get(COOKIE_DISP)?.value ?? "";
  if (!/^[A-Za-z0-9_-]{32}$/.test(disp)) {
    disp = randomBytes(24).toString("base64url");
    jar.set(COOKIE_DISP, disp, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: 2 * UM_ANO,
    });
  }
  const impressao = sha256(`${disp}:${a.id}`);
  const chaveIp = `amigo:${sha256(`${await visitorIp()}|${a.id}|${diaLisboa()}`)}`;
  if (!contar(chaveIp, 5, 24 * 60 * 60_000, false)) return { erro: "demasiados_pedidos" };

  try {
    await prisma.mirroryResposta.create({ data: { avaliacaoId: a.id, respostas: v.ok, pontuacao, impressao } });
  } catch (e) {
    if (unico(e)) return { erro: "ja_respondeste" };
    console.error("[mirrory] resposta de amigo", e);
    return { erro: "interno" };
  }
  contar(chaveIp, 5, 24 * 60 * 60_000);
  return {};
}

// ---------------------------------------------------------------- conclusão

// Pedidos à IA em curso, para dois cliques não pedirem duas vezes.
const emCurso = new Map<string, Promise<{ conclusao: Conclusao; guardada: boolean }>>();

export async function pedirConclusao(avaliacaoId: string): Promise<Erro & { conclusao?: Conclusao }> {
  const u = await getUtilizador();
  if (!u) return { erro: "sessao" };
  if (typeof avaliacaoId !== "string" || avaliacaoId.length > 40) return { erro: "teste_invalido" };
  const a = await prisma.mirroryAvaliacao.findFirst({
    where: { id: avaliacaoId, utilizadorId: u.id },
    include: { amigos: { select: { respostas: true, pontuacao: true } } },
  });
  const t = a ? teste(a.testeId) : undefined;
  if (!a || !t) return { erro: "teste_invalido" };

  const lingua = await linguaAtual();
  const total = a.amigos.length;
  const n = nEfetivo(total);
  const guardada = a.conclusao as (Conclusao & { lingua?: string }) | null;
  if (guardada && a.conclusaoN === n && (guardada.lingua ?? lingua) === lingua) {
    const { lingua: _l, ...c } = guardada;
    void _l;
    return { conclusao: c };
  }

  const eu = (Array.isArray(a.respostas) ? a.respostas : []) as (number | null)[];
  const deles = n ? a.amigos.map((r) => (Array.isArray(r.respostas) ? r.respostas : []) as (number | null)[]) : [];
  const diferencas = n
    ? t.perguntas
        .map((p, i) => {
          const vals = deles.map((r) => r[i]).filter((x): x is number => typeof x === "number");
          const meu = eu[i];
          if (typeof meu !== "number" || !vals.length) return null;
          const media = Math.round((vals.reduce((s, x) => s + x, 0) / vals.length) * 10) / 10;
          return { afirmacao: p.eu[lingua], eu: meu, amigos: media };
        })
        .filter((x): x is NonNullable<typeof x> => x !== null)
        .sort((x, y) => Math.abs(y.eu - y.amigos) - Math.abs(x.eu - x.amigos))
        .slice(0, 4)
    : [];
  const dados: DadosConclusao = {
    teste: t,
    lingua,
    eu: a.pontuacao,
    amigos: n ? Math.round(a.amigos.reduce((s, r) => s + r.pontuacao, 0) / total) : null,
    nAmigos: total,
    diferencas,
  };

  const chave = `${a.id}:${n}:${lingua}:${a.pontuacao}`;
  let p = emCurso.get(chave);
  if (!p) {
    p = (async () => {
      const ia = await conclusaoIa(dados);
      if (!ia) return { conclusao: conclusaoReserva(dados, Math.max(0, MIN_AMIGOS - total)), guardada: false };
      // Só grava se a avaliação não mudou entretanto (repetição do teste).
      await prisma.mirroryAvaliacao.updateMany({
        where: { id: a.id, pontuacao: a.pontuacao, feitaEm: a.feitaEm },
        data: { conclusao: { ...ia, lingua }, conclusaoN: n },
      });
      return { conclusao: ia, guardada: true };
    })().finally(() => emCurso.delete(chave));
    emCurso.set(chave, p);
  }
  try {
    return { conclusao: (await p).conclusao };
  } catch (e) {
    console.error("[mirrory] conclusão", e);
    return { conclusao: conclusaoReserva(dados, Math.max(0, MIN_AMIGOS - total)) };
  }
}

// ---------------------------------------------------------------- compras

type Pago = Exclude<Plano, "gratis">;

export async function comprar(
  plano: Pago,
): Promise<Erro & { clientSecret?: string; publishableKey?: string; simulado?: boolean; centimos?: number }> {
  const u = await getUtilizador();
  if (!u) return { erro: "sessao" };
  if (plano !== "intermedio" && plano !== "completo") return { erro: "interno" };
  const centimos = precoUpgrade(u.plano, plano);
  if (centimos === null) return { erro: "ja_tens_plano" };

  try {
    if (process.env.MIRRORY_PAGAMENTO_SIMULADO === "1" && process.env.NODE_ENV !== "production") {
      await prisma.$transaction([
        prisma.mirroryCompra.create({ data: { utilizadorId: u.id, plano, centimos, estado: "pago", pagoEm: new Date() } }),
        prisma.mirroryUtilizador.update({ where: { id: u.id }, data: { plano } }),
      ]);
      return { simulado: true, centimos };
    }
    if (!stripeConfigurado()) return { erro: "interno" };
    const publishableKey = process.env.STRIPE_PUBLISHABLE_KEY ?? "";

    // Uma compra por pagar igual à pedida: reaproveita o mesmo intent.
    const pendente = await prisma.mirroryCompra.findFirst({
      where: { utilizadorId: u.id, plano, centimos, estado: "pendente", stripeIntent: { not: null } },
      orderBy: { createdAt: "desc" },
    });
    if (pendente?.stripeIntent) {
      const i = await stripe().paymentIntents.retrieve(pendente.stripeIntent).catch(() => null);
      if (i && i.client_secret && ["requires_payment_method", "requires_confirmation", "requires_action"].includes(i.status)) {
        return { clientSecret: i.client_secret, publishableKey, centimos };
      }
    }

    const compra = await prisma.mirroryCompra.create({ data: { utilizadorId: u.id, plano, centimos } });
    const intent = await stripe().paymentIntents.create({
      amount: centimos,
      currency: "eur",
      automatic_payment_methods: { enabled: true },
      description: `Snaptie Mirrory ${plano}`,
      receipt_email: u.email,
      metadata: { ...MARCA, tipo: "mirrory", compraId: compra.id, utilizadorId: u.id, plano },
    });
    await prisma.mirroryCompra.update({ where: { id: compra.id }, data: { stripeIntent: intent.id } });
    if (!intent.client_secret) return { erro: "pagamento_falhou" };
    return { clientSecret: intent.client_secret, publishableKey, centimos };
  } catch (e) {
    console.error("[mirrory] comprar", e);
    return { erro: "interno" };
  }
}

export async function confirmarCompra(paymentIntentId: string): Promise<Erro & { plano?: Plano; pendente?: true }> {
  const u = await getUtilizador();
  if (!u) return { erro: "sessao" };
  if (typeof paymentIntentId !== "string" || !/^pi_[A-Za-z0-9]{8,80}$/.test(paymentIntentId)) return { erro: "pagamento_falhou" };
  if (!stripeConfigurado()) return { erro: "interno" };
  try {
    const i = await stripe().paymentIntents.retrieve(paymentIntentId);
    if (i.metadata?.app !== APP || i.metadata?.tipo !== "mirrory" || i.metadata?.utilizadorId !== u.id) {
      return { erro: "pagamento_falhou" };
    }
    if (i.status === "succeeded") {
      const plano = await aplicarCompraMirrory(i.id);
      return plano ? { plano } : { erro: "pagamento_falhou" };
    }
    if (i.status === "processing") return { plano: planoValido(u.plano), pendente: true };
    return { erro: "pagamento_falhou" };
  } catch (e) {
    console.error("[mirrory] confirmar compra", e);
    return { erro: "interno" };
  }
}
