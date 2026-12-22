import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, CheckSquare, ExternalLink, FileSearch, HelpCircle, History, Mail, Phone, Star, Target, Users } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { CONCLUSAO, ESTADO_EMPRESA, ESTADO_TAREFA, IDIOMAS, PAISES, RESULTADO, TIPO_EMPRESA, TIPO_INTERACAO, TIPO_TAREFA, eur, listaTexto, type Sinal } from "@/lib/scout/tipos";
import { AcoesEmpresa, CartaoOportunidade, EstadoContacto, NovoContacto, RegistarInteracao, type EvidenciaVista } from "@/components/scout/empresa";
import { CartaoMensagem } from "@/components/scout/mensagem";
import { Etiqueta, Item, Lista, Seccao } from "@/components/scout/ui";

export const dynamic = "force-dynamic";

const quando = (d: Date) => d.toLocaleString("pt-PT", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });

function Dado({ rotulo, valor }: { rotulo: string; valor: React.ReactNode }) {
  const vazio = valor === null || valor === undefined || valor === "" || (Array.isArray(valor) && !valor.length);
  return (
    <div className="min-w-0">
      <div className="text-xs font-medium text-muted-foreground">{rotulo}</div>
      <div className="mt-0.5 text-sm">{vazio ? <span className="italic text-muted-foreground/70">Desconhecido</span> : Array.isArray(valor) ? valor.join(", ") : valor}</div>
    </div>
  );
}

export default async function EmpresaPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const e = await prisma.scoutEmpresa.findUnique({
    where: { id },
    include: {
      contactos: { orderBy: [{ principal: "desc" }, { createdAt: "asc" }] },
      evidencias: { orderBy: { recolhidaEm: "desc" } },
      oportunidades: { orderBy: [{ compatibilidade: "desc" }], include: { produto: true, _count: { select: { mensagens: true } } } },
      interacoes: { orderBy: { dataHora: "desc" }, include: { contacto: { select: { nome: true, email: true } }, oportunidade: { select: { produto: { select: { nome: true } } } } } },
      mensagens: { orderBy: { createdAt: "desc" }, include: { contacto: true, oportunidade: { include: { produto: { select: { nome: true } } } } } },
      tarefas: { orderBy: { createdAt: "desc" }, take: 15 },
      pesquisa: true,
    },
  });
  if (!e) notFound();

  const evidencias: Record<string, EvidenciaVista> = Object.fromEntries(e.evidencias.map((x) => [x.id, { id: x.id, facto: x.facto, url: x.url, conclusao: x.conclusao, citacao: x.citacao, titulo: x.titulo }]));
  const porConclusao = (["facto", "inferencia", "por_confirmar"] as const).map((c) => ({ c, l: e.evidencias.filter((x) => x.conclusao === c) }));
  const naoContactar = e.estado === "nao_contactar";

  return (
    <div className="space-y-5">
      <Link href="/dashboard/scout/empresas" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" /> Empresas
      </Link>

      <Seccao
        titulo={e.nome}
        descricao={[e.subsetor || e.setor, [e.cidade, e.regiao, PAISES[e.pais]?.nome].filter(Boolean).join(", ")].filter(Boolean).join(" · ")}
        acoes={<AcoesEmpresa id={e.id} estado={e.estado} website={e.website} />}
      >
        <div className="flex flex-wrap items-center gap-2">
          <Etiqueta cor={ESTADO_EMPRESA[e.estado]?.cor ?? ""}>{ESTADO_EMPRESA[e.estado]?.nome ?? e.estado}</Etiqueta>
          {e.dominio ? <span className="text-sm text-muted-foreground">{e.dominio}</span> : null}
          <span className="text-xs text-muted-foreground">
            Descoberta {quando(e.descobertaEm)}
            {e.ultimaVerificacao ? ` · verificada ${quando(e.ultimaVerificacao)}` : " · ainda não investigada"}
          </span>
        </div>
        {e.erro ? <p className="mt-2 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{e.erro}</p> : null}
        {e.descricao ? <p className="mt-3 max-w-3xl text-[15px] leading-relaxed">{e.descricao}</p> : e.motivoDescoberta ? <p className="mt-3 text-sm italic text-muted-foreground">{e.motivoDescoberta}</p> : null}
        <div className="mt-4 grid grid-cols-2 gap-x-6 gap-y-3 sm:grid-cols-3 lg:grid-cols-4">
          <Dado rotulo="Tipo" valor={e.tipoEmpresa ? TIPO_EMPRESA[e.tipoEmpresa] : null} />
          <Dado rotulo="Vende a" valor={e.vendeA && e.vendeA !== "desconhecido" ? { consumidor: "Consumidor final", empresas: "Empresas", ambos: "Consumidores e empresas" }[e.vendeA] : null} />
          <Dado rotulo="Dimensão" valor={e.dimensao && e.dimensao !== "desconhecida" ? e.dimensao : null} />
          <Dado rotulo="Lojas / unidades" valor={e.numeroLojas} />
          <Dado rotulo="Produtos que vende" valor={listaTexto(e.produtos)} />
          <Dado rotulo="Marcas" valor={listaTexto(e.marcas)} />
          <Dado rotulo="Clientes" valor={listaTexto(e.tipoClientes)} />
          <Dado rotulo="Países" valor={listaTexto(e.paisesOperacao)} />
          <Dado rotulo="Morada" valor={e.morada} />
          <Dado rotulo="Língua" valor={e.idioma ? IDIOMAS[e.idioma] : null} />
          <Dado rotulo="Sinais de expansão" valor={e.sinaisExpansao} />
          <Dado rotulo="Razão social" valor={e.razaoSocial} />
        </div>
        {listaTexto(e.desconhecidos).length ? (
          <div className="mt-4 flex flex-wrap items-center gap-1.5 text-xs">
            <HelpCircle className="size-4 text-amber-600" />
            <span className="text-muted-foreground">Não se conseguiu saber:</span>
            {listaTexto(e.desconhecidos).map((d) => (
              <span key={d} className="rounded-full bg-amber-50 px-2 py-0.5 text-amber-800">
                {d}
              </span>
            ))}
          </div>
        ) : null}
      </Seccao>

      <div className="grid gap-5 lg:grid-cols-5">
        <div className="space-y-5 lg:col-span-3">
          <Seccao titulo="Oportunidades" descricao="Cada produto Snaptie avaliado para esta empresa, com a pontuação explicada." atraso={0.05}>
            {e.oportunidades.length ? (
              <Lista className="space-y-3">
                {e.oportunidades.map((o, i) => (
                  <Item key={o.id}>
                    <CartaoOportunidade
                      aberto={i === 0}
                      naoContactar={naoContactar}
                      evidencias={evidencias}
                      o={{
                        id: o.id,
                        produto: o.produto.nome,
                        produtoDescricao: o.produto.descricao,
                        necessidade: o.necessidade,
                        sinais: (o.sinais as unknown as Sinal[]) ?? [],
                        compatibilidade: o.compatibilidade,
                        potencial: o.potencial,
                        momento: o.momento,
                        confianca: o.confianca,
                        justificacao: o.justificacao,
                        lacunas: listaTexto(o.lacunas),
                        prioridade: o.prioridade,
                        estado: o.estado,
                        valor: o.valorEstimado ? eur(Number(o.valorEstimado), 0) : null,
                        motivoValor: o.motivoValor,
                        temMensagem: o._count.mensagens > 0,
                      }}
                    />
                  </Item>
                ))}
              </Lista>
            ) : (
              <p className="flex items-center gap-2 text-sm text-muted-foreground">
                <Target className="size-4" />
                {e.ultimaVerificacao ? "Nenhum produto encaixa bem nesta empresa." : "Fica disponível depois da investigação."}
              </p>
            )}
          </Seccao>

          {e.mensagens.length ? (
            <Seccao titulo="Mensagens" atraso={0.1}>
              <div className="space-y-3">
                {e.mensagens.map((m) => (
                  <CartaoMensagem
                    key={m.id}
                    m={{
                      id: m.id,
                      empresaId: e.id,
                      empresa: e.nome,
                      produto: m.oportunidade?.produto.nome ?? null,
                      para: m.contacto?.email ?? null,
                      paraNome: m.contacto?.nome ?? null,
                      idioma: m.idioma,
                      assunto: m.assunto,
                      corpo: m.corpo,
                      porque: m.porque,
                      estado: m.estado,
                      criada: quando(m.createdAt),
                    }}
                  />
                ))}
              </div>
            </Seccao>
          ) : null}

          <Seccao
            titulo="Histórico comercial"
            descricao="Tudo o que aconteceu, da descoberta à venda."
            atraso={0.15}
            acoes={
              naoContactar ? null : (
                <RegistarInteracao
                  empresaId={e.id}
                  oportunidades={e.oportunidades.map((o) => ({ id: o.id, nome: o.produto.nome }))}
                  contactos={e.contactos.map((c) => ({ id: c.id, nome: c.nome || c.email || c.telefone || "Contacto" }))}
                />
              )
            }
          >
            {e.interacoes.length ? (
              <ol className="relative space-y-4 border-l-2 border-muted pl-5">
                {e.interacoes.map((i) => (
                  <li key={i.id} className="relative">
                    <span className="absolute -left-[27px] top-1 flex size-3 rounded-full border-2 border-card bg-primary" />
                    <div className="flex flex-wrap items-center gap-2 text-sm">
                      <span className="font-medium">{TIPO_INTERACAO[i.tipo] ?? i.tipo}</span>
                      {i.resultado ? <Etiqueta cor="bg-muted text-foreground">{RESULTADO[i.resultado] ?? i.resultado}</Etiqueta> : null}
                      {i.oportunidade ? <span className="text-xs text-muted-foreground">{i.oportunidade.produto.nome}</span> : null}
                      <span className="text-xs text-muted-foreground">{quando(i.dataHora)}</span>
                    </div>
                    <p className="mt-0.5 text-sm text-muted-foreground">{i.resumo}</p>
                    {i.valorVenda ? <p className="text-sm font-semibold text-emerald-700">{eur(Number(i.valorVenda))}</p> : null}
                    {i.proximaAcao ? (
                      <p className="text-xs text-muted-foreground">
                        Próximo: {i.proximaAcao}
                        {i.proximaData ? ` (${i.proximaData.toLocaleDateString("pt-PT")})` : ""}
                      </p>
                    ) : null}
                  </li>
                ))}
              </ol>
            ) : (
              <p className="flex items-center gap-2 text-sm text-muted-foreground">
                <History className="size-4" /> Sem registos.
              </p>
            )}
          </Seccao>
        </div>

        <div className="space-y-5 lg:col-span-2">
          <Seccao titulo="Contactos" atraso={0.08} acoes={<NovoContacto empresaId={e.id} />}>
            {e.contactos.length ? (
              <div className="space-y-2">
                {e.contactos.map((c) => (
                  <div key={c.id} className="rounded-lg border p-3 text-sm">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 font-medium">
                          {c.principal ? <Star className="size-3.5 fill-amber-400 text-amber-400" /> : null}
                          {c.nome || (c.papel === "geral" ? "Contacto geral" : c.papel)}
                        </div>
                        {c.cargo ? <div className="text-xs text-muted-foreground">{c.cargo}</div> : null}
                      </div>
                      <EstadoContacto id={c.id} estado={c.estado} />
                    </div>
                    <div className="mt-2 space-y-1">
                      {c.email ? (
                        <a href={`mailto:${c.email}`} className="flex items-center gap-1.5 text-primary hover:underline">
                          <Mail className="size-3.5" /> {c.email}
                        </a>
                      ) : null}
                      {c.telefone ? (
                        <a href={`tel:${c.telefone}`} className="flex items-center gap-1.5 hover:underline">
                          <Phone className="size-3.5" /> {c.telefone}
                        </a>
                      ) : null}
                    </div>
                    {c.fonte ? (
                      <div className="mt-1.5 truncate text-[11px] text-muted-foreground">
                        Fonte: {c.fonte.startsWith("http") ? <a href={c.fonte} target="_blank" rel="noreferrer" className="hover:underline">{c.fonte}</a> : c.fonte}
                        {c.verificadoEm ? ` · ${c.verificadoEm.toLocaleDateString("pt-PT")}` : ""}
                      </div>
                    ) : null}
                  </div>
                ))}
              </div>
            ) : (
              <p className="flex items-center gap-2 text-sm text-muted-foreground">
                <Users className="size-4" /> Nenhum contacto encontrado nas fontes.
              </p>
            )}
          </Seccao>

          <Seccao titulo="Fontes e evidências" descricao="O que sustenta cada conclusão." atraso={0.12}>
            {e.evidencias.length ? (
              <div className="space-y-4">
                {porConclusao
                  .filter((g) => g.l.length)
                  .map((g) => (
                    <div key={g.c}>
                      <div className="mb-1.5 flex items-center gap-2">
                        <Etiqueta cor={CONCLUSAO[g.c].cor}>{CONCLUSAO[g.c].nome}</Etiqueta>
                        <span className="text-xs text-muted-foreground">{CONCLUSAO[g.c].ajuda}</span>
                      </div>
                      <ul className="space-y-2">
                        {g.l.map((x) => (
                          <li key={x.id} className="text-sm">
                            <div>{x.facto}</div>
                            {x.citacao ? <div className="mt-0.5 border-l-2 pl-2 text-xs italic text-muted-foreground">&ldquo;{x.citacao}&rdquo;</div> : null}
                            <a href={x.url} target="_blank" rel="noreferrer" className="mt-0.5 flex items-center gap-1 truncate text-[11px] text-muted-foreground hover:text-primary">
                              <ExternalLink className="size-3 shrink-0" />
                              {x.titulo || x.url} · {x.recolhidaEm.toLocaleDateString("pt-PT")}
                            </a>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ))}
              </div>
            ) : (
              <p className="flex items-center gap-2 text-sm text-muted-foreground">
                <FileSearch className="size-4" /> Ainda sem fontes.
              </p>
            )}
          </Seccao>

          <Seccao titulo="Tarefas" atraso={0.16}>
            {e.tarefas.length ? (
              <ul className="space-y-1.5">
                {e.tarefas.map((t) => (
                  <li key={t.id} className="flex items-center justify-between gap-2 text-sm">
                    <span className="flex min-w-0 items-center gap-1.5">
                      <CheckSquare className="size-3.5 shrink-0 text-muted-foreground" />
                      <span className="truncate">{t.titulo || TIPO_TAREFA[t.tipo]}</span>
                    </span>
                    <Etiqueta cor={ESTADO_TAREFA[t.estado]?.cor ?? ""} className="shrink-0">
                      {ESTADO_TAREFA[t.estado]?.nome}
                    </Etiqueta>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-muted-foreground">Sem tarefas.</p>
            )}
            {e.pesquisa ? (
              <p className="mt-3 border-t pt-3 text-xs text-muted-foreground">
                Encontrada na pesquisa &ldquo;{e.pesquisa.setor || "escolha do Scout"}&rdquo; em {[e.pesquisa.cidade, e.pesquisa.regiao, PAISES[e.pesquisa.pais]?.nome].filter(Boolean).join(", ")}.
              </p>
            ) : null}
          </Seccao>
        </div>
      </div>
    </div>
  );
}
