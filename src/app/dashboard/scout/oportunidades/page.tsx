import Link from "next/link";
import { MapPin, Target } from "lucide-react";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { ESTADO_OPORTUNIDADE, PAISES, PRIORIDADE, eur, listaTexto } from "@/lib/scout/tipos";
import { Filtros } from "@/components/scout/filtros";
import { Anel, Barra, Etiqueta, Item, Lista, Vazio } from "@/components/scout/ui";

export const dynamic = "force-dynamic";

const POR_PAGINA = 40;

export default async function OportunidadesPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const pagina = Math.max(1, Number(sp.pagina) || 1);
  const where: Prisma.ScoutOportunidadeWhereInput = { estado: sp.estado ? sp.estado : { not: "descartada" } };
  if (sp.produto) where.produtoId = sp.produto;
  if (sp.prioridade) where.prioridade = sp.prioridade;
  const emp: Prisma.ScoutEmpresaWhereInput = { estado: { not: "nao_contactar" } };
  if (sp.pais) emp.pais = sp.pais;
  if (sp.q) emp.OR = [{ nome: { contains: sp.q, mode: "insensitive" } }, { cidade: { contains: sp.q, mode: "insensitive" } }, { subsetor: { contains: sp.q, mode: "insensitive" } }];
  where.empresa = emp;

  const ordem: Prisma.ScoutOportunidadeOrderByWithRelationInput[] =
    sp.ordem === "potencial" ? [{ potencial: "desc" }] : sp.ordem === "valor" ? [{ valorEstimado: { sort: "desc", nulls: "last" } }] : sp.ordem === "recentes" ? [{ createdAt: "desc" }] : [{ compatibilidade: "desc" }, { potencial: "desc" }];

  const [lista, total, produtos, totais] = await Promise.all([
    prisma.scoutOportunidade.findMany({
      where,
      orderBy: ordem,
      skip: (pagina - 1) * POR_PAGINA,
      take: POR_PAGINA,
      include: { produto: { select: { nome: true } }, empresa: { select: { id: true, nome: true, cidade: true, pais: true, subsetor: true, setor: true } } },
    }),
    prisma.scoutOportunidade.count({ where }),
    prisma.scoutProduto.findMany({ orderBy: { nome: "asc" }, select: { id: true, nome: true } }),
    prisma.scoutOportunidade.aggregate({ where, _sum: { valorEstimado: true } }),
  ]);
  const paginas = Math.ceil(total / POR_PAGINA);
  const link = (n: number) => {
    const p = new URLSearchParams(Object.entries(sp).filter(([, v]) => v) as [string, string][]);
    p.set("pagina", String(n));
    return `?${p.toString()}`;
  };
  const valorTotal = Number(totais._sum.valorEstimado ?? 0);

  return (
    <div className="space-y-4">
      <Filtros
        placeholder="Empresa, cidade ou setor…"
        filtros={[
          { nome: "produto", rotulo: "Todos os produtos", opcoes: produtos.map((p) => ({ valor: p.id, nome: p.nome })) },
          { nome: "prioridade", rotulo: "Qualquer prioridade", opcoes: Object.entries(PRIORIDADE).map(([valor, v]) => ({ valor, nome: v.nome })) },
          { nome: "estado", rotulo: "Em aberto", opcoes: Object.entries(ESTADO_OPORTUNIDADE).map(([valor, v]) => ({ valor, nome: v.nome })) },
          { nome: "pais", rotulo: "Todos os países", opcoes: Object.entries(PAISES).map(([valor, v]) => ({ valor, nome: v.nome })) },
          { nome: "ordem", rotulo: "Mais compatíveis", opcoes: [{ valor: "potencial", nome: "Maior potencial" }, { valor: "valor", nome: "Maior valor" }, { valor: "recentes", nome: "Mais recentes" }] },
        ]}
      />
      <p className="text-sm text-muted-foreground">
        {total} {total === 1 ? "oportunidade" : "oportunidades"}
        {valorTotal ? ` · valor estimado ${eur(valorTotal, 0)}` : ""}
      </p>

      {lista.length ? (
        <Lista className="space-y-2.5">
          {lista.map((o) => {
            const lacunas = listaTexto(o.lacunas);
            return (
              <Item key={o.id}>
                <Link
                  href={`/dashboard/scout/empresas/${o.empresa.id}`}
                  className="group flex gap-4 rounded-xl border bg-card p-4 transition hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-md"
                >
                  <Anel valor={o.compatibilidade} rotulo="compat." />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold group-hover:text-primary">{o.empresa.nome}</span>
                      <span className="text-sm text-muted-foreground">→ {o.produto.nome}</span>
                      <Etiqueta cor={PRIORIDADE[o.prioridade]?.cor ?? ""}>{PRIORIDADE[o.prioridade]?.nome ?? o.prioridade}</Etiqueta>
                      <Etiqueta cor={ESTADO_OPORTUNIDADE[o.estado]?.cor ?? ""}>{ESTADO_OPORTUNIDADE[o.estado]?.nome ?? o.estado}</Etiqueta>
                    </div>
                    <div className="mt-0.5 flex items-center gap-1 text-xs text-muted-foreground">
                      <MapPin className="size-3" />
                      {[o.empresa.cidade, PAISES[o.empresa.pais]?.nome].filter(Boolean).join(", ")}
                      {o.empresa.subsetor || o.empresa.setor ? ` · ${o.empresa.subsetor || o.empresa.setor}` : ""}
                    </div>
                    <p className="mt-1.5 line-clamp-2 text-sm">{o.necessidade || o.justificacao}</p>
                    <div className="mt-2 grid max-w-md grid-cols-2 gap-x-4 gap-y-1 text-[11px] text-muted-foreground">
                      <div>
                        Potencial {o.potencial}
                        <Barra valor={o.potencial} cor="bg-sky-500" className="mt-0.5" />
                      </div>
                      <div>
                        Momento {o.momento}
                        <Barra valor={o.momento} cor="bg-violet-500" className="mt-0.5" />
                      </div>
                    </div>
                    {lacunas.length ? <p className="mt-1.5 text-[11px] text-amber-700">Falta saber: {lacunas.slice(0, 3).join(" · ")}</p> : null}
                  </div>
                  <div className="hidden shrink-0 text-right sm:block">
                    {o.valorEstimado ? <div className="font-semibold">{eur(Number(o.valorEstimado), 0)}</div> : <div className="text-xs italic text-muted-foreground">valor por saber</div>}
                    <div className="text-[11px] text-muted-foreground">confiança {o.confianca}</div>
                  </div>
                </Link>
              </Item>
            );
          })}
        </Lista>
      ) : (
        <Vazio icone={<Target />} titulo="Sem oportunidades" texto="Quando o Scout investigar empresas, as que encaixam num produto aparecem aqui." />
      )}

      {paginas > 1 ? (
        <div className="flex items-center justify-center gap-2 text-sm">
          {pagina > 1 ? <Link href={link(pagina - 1)} className="rounded-lg border px-3 py-1.5 hover:bg-muted">Anterior</Link> : null}
          <span className="text-muted-foreground">
            {pagina} de {paginas}
          </span>
          {pagina < paginas ? <Link href={link(pagina + 1)} className="rounded-lg border px-3 py-1.5 hover:bg-muted">Seguinte</Link> : null}
        </div>
      ) : null}
    </div>
  );
}
