import { NextRequest, NextResponse } from "next/server";
import { processar } from "@/lib/scout/motor";

export const dynamic = "force-dynamic";
export const maxDuration = 120;

// Chamado de minuto a minuto pelo temporizador scout-trabalho no servidor,
// com a chave CRON_SECRET. Corre tarefas da fila durante cerca de 50 s.
export async function GET(req: NextRequest) {
  const segredo = process.env.CRON_SECRET;
  if (!segredo) return NextResponse.json({ error: "CRON_SECRET nao definido" }, { status: 503 });
  if (req.headers.get("authorization") !== `Bearer ${segredo}`) {
    return NextResponse.json({ error: "Sem permissao" }, { status: 401 });
  }
  const r = await processar(50_000);
  return NextResponse.json(r);
}
