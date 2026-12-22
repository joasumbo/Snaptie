import Link from "next/link";
import { Map as MapIcon, Search } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { PAISES } from "@/lib/scout/tipos";
import { AdicionarEmpresa, BotaoMais, NovaPesquisa } from "@/components/scout/formularios";
import { Barra, Etiqueta, Item, Lista, Seccao, Vazio } from "@/components/scout/ui";

export const dynamic = "force-dynamic";

const ESTADO: Record<string, { nome: string; cor: string }> = {
  pendente: { nome: "Na fila", cor: "bg-zinc-100 text-zinc-700" },
  a_correr: { nome: "A procurar", cor: "bg-sky-100 text-sky-800" },
  concluida: { nome: "Concluída", cor: "bg-emerald-100 text-emerald-800" },
  falhou: { nome: "Falhou", cor: "bg-red-100 text-red-700" },
};

const data = (d: Date) => d.toLocaleString("pt-PT", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" });

export default async function PesquisasPage() {
  const pesquisas = await prisma.scoutPesquisa.findMany({ orderBy: { createdAt: "desc" }, take: 100 });
  // O mapa do que já foi procurado: país -> região -> tipos de negócio.
  const mapa = new Map<string, Map<string, { setores: Map<string, number>; novas: number; pesquisas: number }>>();
  for (const p of pesquisas) {
    const regioes = mapa.get(p.pais) ?? new Map();
    const chave = [p.cidade, p.regiao].filter(Boolean).join(", ") || "Todo o país";
    const r = regioes.get(chave) ?? { setores: new Map<string, number>(), novas: 0, pesquisas: 0 };
    r.setores.set(p.setor || "Escolha do Scout", (r.setores.get(p.setor || "Escolha do Scout") ?? 0) + p.novas);
    r.novas += p.novas;
    r.pesquisas++;
    regioes.set(chave, r);
    mapa.set(p.pais, regioes);
  }
  const maxNovas = Math.max(1, ...[...mapa.values()].flatMap((m) => [...m.values()].map((r) => r.novas)));

  return (
    <div className="space-y-5">
      <div className="grid gap-5 lg:grid-cols-5">
        <Seccao titulo="Nova pesquisa" descricao="Onde e o que procurar. Cada pesquisa traz até 15 empresas novas; pode pedir mais na mesma zona." className="lg:col-span-3">
          <NovaPesquisa />
          <div className="mt-5 border-t pt-4">
            <AdicionarEmpresa />
          </div>
        </Seccao>
        <Seccao titulo="Onde já se procurou" descricao="Zonas e tipos de negócio cobertos, com as empresas novas encontradas." className="lg:col-span-2" atraso={0.1}>
          {mapa.size ? (
            <div className="space-y-5">
              {[...mapa].map(([pais, regioes]) => (
                <div key={pais}>
                  <div className="mb-2 flex items-center gap-2 text-sm font-semibold">
                    <MapIcon className="size-4 text-primary" /> {PAISES[pais]?.nome ?? pais}
                  </div>
                  <div className="space-y-3 border-l-2 border-primary/20 pl-3">
                    {[...regioes].map(([regiao, r], i) => (
                      <div key={regiao}>
                        <div className="flex justify-between text-sm">
                          <span className="font-medium">{regiao}</span>
                          <span className="text-xs tabular-nums text-muted-foreground">
                            {r.novas} empresas · {r.pesquisas} pesq.
                          </span>
                        </div>
                        <Barra valor={r.novas} max={maxNovas} cor="bg-sky-500" atraso={i * 0.05} className="mt-1 h-1.5" />
                        <div className="mt-1.5 flex flex-wrap gap-1">
                          {[...r.setores].map(([s, n]) => (
                            <span key={s} className="rounded-full bg-muted px-2 py-0.5 text-[11px] text-muted-foreground">
                              {s} · {n}
                            </span>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">Ainda nenhuma zona foi procurada.</p>
          )}
        </Seccao>
      </div>

      <Seccao titulo="Pesquisas" descricao="As mais recentes primeiro." atraso={0.15}>
        {pesquisas.length ? (
          <Lista className="divide-y">
            {pesquisas.map((p) => (
              <Item key={p.id} className="flex flex-wrap items-center gap-3 py-3">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-medium">{p.setor || "Escolha do Scout"}</span>
                    <span className="text-sm text-muted-foreground">em {[p.cidade, p.regiao, PAISES[p.pais]?.nome].filter(Boolean).join(", ")}</span>
                    <Etiqueta cor={ESTADO[p.estado]?.cor ?? ""}>{ESTADO[p.estado]?.nome ?? p.estado}</Etiqueta>
                  </div>
                  <div className="mt-0.5 text-xs text-muted-foreground">
                    {data(p.createdAt)} · {p.rondas} {p.rondas === 1 ? "ronda" : "rondas"} · {p.novas} novas · {p.duplicadas} já conhecidas
                    {p.consulta ? ` · "${p.consulta}"` : ""}
                  </div>
                  {p.notas ? <div className="mt-1 text-xs italic text-muted-foreground">{p.notas}</div> : null}
                </div>
                <Link href={`/dashboard/scout/empresas?pesquisa=${p.id}`} className="text-sm text-primary hover:underline">
                  Ver empresas
                </Link>
                <BotaoMais pesquisaId={p.id} ocupado={p.estado === "pendente" || p.estado === "a_correr"} />
              </Item>
            ))}
          </Lista>
        ) : (
          <Vazio icone={<Search />} titulo="Sem pesquisas" texto="Use o formulário acima para dizer ao Scout onde procurar." />
        )}
      </Seccao>
    </div>
  );
}
