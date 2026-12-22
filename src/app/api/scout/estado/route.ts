import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/dal";
import { prisma } from "@/lib/prisma";
import { gastoHoje, lerDefinicoes } from "@/lib/scout/ia";

export const dynamic = "force-dynamic";

// O estado do motor, para o indicador "ao vivo" da interface.
export async function GET() {
  const u = await getCurrentUser();
  if (!u || u.role !== "ADMIN") return NextResponse.json({ error: "Sem permissao" }, { status: 401 });
  const [defs, gasto, fila, aCorrer, ultima, total] = await Promise.all([
    lerDefinicoes(),
    gastoHoje(),
    prisma.scoutTarefa.count({ where: { estado: "pendente", automatica: true } }),
    prisma.scoutTarefa.findMany({ where: { estado: "em_curso" }, select: { id: true, tipo: true, titulo: true, iniciadaEm: true }, orderBy: { iniciadaEm: "asc" } }),
    prisma.scoutTarefa.findFirst({ where: { estado: { in: ["concluida", "falhou"] }, automatica: true }, orderBy: { concluidaEm: "desc" }, select: { id: true, titulo: true, resultado: true, estado: true, concluidaEm: true } }),
    prisma.scoutTarefa.count({ where: { estado: "concluida" } }),
  ]);
  return NextResponse.json(
    { pausado: defs.pausado, limite: defs.limiteDiaEur, gasto, fila, aCorrer, ultima, total, semOrcamento: gasto >= defs.limiteDiaEur },
    { headers: { "Cache-Control": "no-store" } },
  );
}
