import "server-only";

import { createHash } from "node:crypto";
import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { SignJWT, jwtVerify } from "jose";
import { prisma } from "@/lib/prisma";
import { eLingua, PLANOS, type Lingua, type Plano } from "./tipos";

// Sessão das contas do Mirrory, à parte da do Snaptie (empresas). A chave de
// assinatura deriva do AUTH_SECRET mas não é a mesma, e o token leva t:"mirrory"
// e audiência própria: um token do Snaptie não abre o Mirrory e vice-versa.

export const COOKIE_SESSAO = "mirrory_sessao";
const DURACAO = 60 * 60 * 24 * 30; // 30 dias

export type UtilizadorMirrory = { id: string; nome: string; email: string; lingua: Lingua; plano: Plano };

function chave(): Uint8Array {
  const segredo = process.env.AUTH_SECRET;
  if (!segredo) throw new Error("AUTH_SECRET is not set");
  return createHash("sha256").update(`mirrory:sessao:${segredo}`).digest();
}

export function planoValido(p: string): Plano {
  return (PLANOS as readonly string[]).includes(p) ? (p as Plano) : "gratis";
}

export async function lerIdSessao(): Promise<string | null> {
  const token = (await cookies()).get(COOKIE_SESSAO)?.value;
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, chave(), { algorithms: ["HS256"], audience: "mirrory" });
    return payload.t === "mirrory" && typeof payload.mid === "string" ? payload.mid : null;
  } catch {
    return null;
  }
}

export const getUtilizador = cache(async (): Promise<UtilizadorMirrory | null> => {
  const id = await lerIdSessao();
  if (!id) return null;
  const u = await prisma.mirroryUtilizador.findUnique({
    where: { id },
    select: { id: true, nome: true, email: true, lingua: true, plano: true },
  });
  if (!u) return null;
  return { ...u, lingua: eLingua(u.lingua) ? u.lingua : "pt", plano: planoValido(u.plano) };
});

export async function requireUtilizador(proximo?: string): Promise<UtilizadorMirrory> {
  const u = await getUtilizador();
  if (!u) redirect(proximo ? `/mirrory/entrar?next=${encodeURIComponent(proximo)}` : "/mirrory/entrar");
  return u;
}

export async function criarSessao(id: string): Promise<void> {
  const token = await new SignJWT({ mid: id, t: "mirrory" })
    .setProtectedHeader({ alg: "HS256" })
    .setAudience("mirrory")
    .setIssuedAt()
    .setExpirationTime(`${DURACAO}s`)
    .sign(chave());
  (await cookies()).set(COOKIE_SESSAO, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: DURACAO,
  });
}

export async function terminarSessao(): Promise<void> {
  (await cookies()).delete(COOKIE_SESSAO);
}

// Para onde voltar depois de entrar: só caminhos do próprio Mirrory.
export function proximoSeguro(next: string | null | undefined, omissao = "/mirrory/painel"): string {
  if (!next || !next.startsWith("/mirrory") || next.startsWith("//") || /[\\\r\n]/.test(next)) return omissao;
  return next;
}
