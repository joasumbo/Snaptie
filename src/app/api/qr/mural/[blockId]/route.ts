import { createHash } from "node:crypto";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

/**
 * A "impressão digital" das últimas mensagens de um mural, para a página saber
 * se há novidades sem voltar a pedir tudo. Só um resumo (nada do conteúdo),
 * por isso não precisa do código de acesso da página.
 */
export async function GET(_req: Request, ctx: { params: Promise<{ blockId: string }> }) {
  const { blockId } = await ctx.params;
  const ultimas = await prisma.qrMessage.findMany({
    where: { blockId, block: { ativo: true, qr: { publicado: true } } },
    orderBy: { createdAt: "desc" },
    take: 30,
    select: { id: true, estado: true },
  });
  const versao = createHash("sha1")
    .update(ultimas.map((m) => `${m.id}:${m.estado ?? ""}`).join("|"))
    .digest("hex")
    .slice(0, 16);
  return NextResponse.json({ versao }, { headers: { "Cache-Control": "no-store" } });
}
