import Link from "next/link";
import { Building2, Globe, Mail, MapPin, Target } from "lucide-react";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { ESTADO_EMPRESA, PAISES, PRIORIDADE, TIPO_EMPRESA } from "@/lib/scout/tipos";
import { Filtros } from "@/components/scout/filtros";
import { Anel, Etiqueta, Item, Lista, Vazio } from "@/components/scout/ui";

export const dynamic = "force-dynamic";

const POR_PAGINA = 40;

export default async function EmpresasPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const pagina = Math.max(1, Number(sp.pagina) || 1);
  const where: Prisma.ScoutEmpresaWhereInput = {};
  if (sp.q) where.OR = [{ nome: { contains: sp.q, mode: "insensitive" } }, { cidade: { contains: sp.q, mode: "insensitive" } }, { subsetor: { contains: sp.q, mode: "insensitive" } }, { dominio: { contains: sp.q, mode: "insensitive" } }];
  if (sp.pais) where.pais = sp.pais;
  if (sp.estado) where.estado = sp.estado;
  if (sp.tipo) where.tipoEmpresa = sp.tipo;
  if (sp.pesquisa) where.pesquisaId = sp.pesquisa;
  if (sp.prioridade) where.oportunidades = { some: { prioridade: sp.prioridade } };

  const [empresas, total] = await Promise.all([
    prisma.scoutEmpresa.findMany({
      where,
      orderBy: sp.ordem === "recentes" ? { descobertaEm: "desc" } : [{ estado: "asc" }, { descobertaEm: "desc" }],
      skip: (pagina - 1) * POR_PAGINA,
      take: POR_PAGINA,
      include: {
        oportunidades: { orderBy: { compatibilidade: "desc" }, take: 3, include: { produto: { select: { nome: true } } } },
        _count: { select: { contactos: true, evidencias: true } },
      },
    }),
    prisma.scoutEmpresa.count({ where }),
  ]);
  // As qualificadas primeiro, por melhor compatibilidade.
  const ordenadas = sp.ordem === "recentes" ? empresas : [...empresas].sort((a, b) => (b.oportunidades[0]?.compatibilidade ?? -1) - (a.oportunidades[0]?.compatibilidade ?? -1));
  const paginas = Math.ceil(total / POR_PAGINA);
  const link = (n: number) => {
    const p = new URLSearchParams(Object.entries(sp).filter((e): e is [string, string] => !!e[1]));
    p.set("pagina", String(n));
    return `?${p.toString()}`;
  };

  return (
    <div className="space-y-4">
      <Filtros
        placeholder="Procurar por nome, cidade, tipo ou site…"
        filtros={[
          { nome: "pais", rotulo: "Todos os países", opcoes: Object.entries(PAISES).map(([v, p]) => ({ valor: v, nome: p.nome })) },
          { nome: "estado", rotulo: "Todos os estados", opcoes: Object.entries(ESTADO_EMPRESA).map(([v, e]) => ({ valor: v, nome: e.nome })) },
          { nome: "prioridade", rotulo: "Qualquer prioridade", opcoes: ["alta", "media", "baixa"].map((v) => ({ valor: v, nome: `Prioridade ${PRIORIDADE[v].nome.toLowerCase()}` })) },
          { nome: "tipo", rotulo: "Todos os tipos", opcoes: Object.entries(TIPO_EMPRESA).map(([v, n]) => ({ valor: v, nome: n })) },
          { nome: "ordem", rotulo: "Melhores primeiro", opcoes: [{ valor: "recentes", nome: "Mais recentes" }] },
        ]}
      />
      <div className="text-sm text-muted-foreground">{total.toLocaleString("pt-PT")} empresas</div>

      {ordenadas.length ? (
        <Lista className="grid gap-3 md:grid-cols-2">
          {ordenadas.map((e) => {
            const melhor = e.oportunidades[0];
            return (
              <Item key={e.id}>
                <Link href={`/dashboard/scout/empresas/${e.id}`} className="group flex h-full gap-4 rounded-xl border bg-card p-4 shadow-sm transition hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-md">
                  {melhor ? <Anel valor={melhor.compatibilidade} tamanho={50} /> : <div className="flex size-[50px] shrink-0 items-center justify-center rounded-full bg-muted"><Building2 className="size-5 text-muted-foreground" /></div>}
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-2">
                      <div className="font-semibold leading-tight group-hover:text-primary">{e.nome}</div>
                      <Etiqueta cor={ESTADO_EMPRESA[e.estado]?.cor ?? ""} className="shrink-0">
                        {ESTADO_EMPRESA[e.estado]?.nome ?? e.estado}
                      </Etiqueta>
                    </div>
                    <div className="mt-1 flex flex-wrap gap-x-3 gap-y-0.5 text-xs text-muted-foreground">
                      <span className="flex items-center gap-1">
                        <MapPin className="size-3" />
                        {[e.cidade, PAISES[e.pais]?.nome].filter(Boolean).join(", ")}
                      </span>
                      {e.dominio ? (
                        <span className="flex items-center gap-1">
                          <Globe className="size-3" />
                          {e.dominio}
                        </span>
                      ) : null}
                      {e._count.contactos ? (
                        <span className="flex items-center gap-1">
                          <Mail className="size-3" />
                          {e._count.contactos}
                        </span>
                      ) : null}
                    </div>
                    <p className="mt-1.5 line-clamp-2 text-sm text-muted-foreground">{e.descricao ?? e.motivoDescoberta ?? e.subsetor ?? ""}</p>
                    {e.oportunidades.length ? (
                      <div className="mt-2 flex flex-wrap gap-1">
                        {e.oportunidades.map((o) => (
                          <Etiqueta key={o.id} cor={PRIORIDADE[o.prioridade]?.cor ?? ""}>
                            <Target className="size-3" />
                            {o.produto.nome} · {o.compatibilidade}
                          </Etiqueta>
                        ))}
                      </div>
                    ) : null}
                  </div>
                </Link>
              </Item>
            );
          })}
        </Lista>
      ) : (
        <Vazio icone={<Building2 />} titulo="Nenhuma empresa" texto="Mude os filtros ou crie uma pesquisa nova." />
      )}

      {paginas > 1 ? (
        <div className="flex items-center justify-center gap-2 text-sm">
          {pagina > 1 ? (
            <Link href={link(pagina - 1)} className="rounded-lg border px-3 py-1.5 hover:bg-muted">
              Anterior
            </Link>
          ) : null}
          <span className="text-muted-foreground">
            Página {pagina} de {paginas}
          </span>
          {pagina < paginas ? (
            <Link href={link(pagina + 1)} className="rounded-lg border px-3 py-1.5 hover:bg-muted">
              Seguinte
            </Link>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
