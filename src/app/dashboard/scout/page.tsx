import Link from "next/link";
import { AlertTriangle, ArrowRight, Building2, CalendarCheck, CheckCircle2, Euro, FileText, Mail, MailCheck, MessageSquareReply, Search, Sparkles, Target, Trophy, Users } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { gastoHoje } from "@/lib/scout/ia";
import { MINIMO, resultados } from "@/lib/scout/aprendizagem";
import { PAISES, PRIORIDADE, eur } from "@/lib/scout/tipos";
import { Anel, Barra, BarraEmpilhada, Etiqueta, Item, Kpi, Lista, Seccao, Vazio } from "@/components/scout/ui";

export const dynamic = "force-dynamic";

const CONTACTO = ["email", "chamada", "mensagem"];

export default async function ScoutPainel() {
  const inicioMes = new Date();
  inicioMes.setDate(1);
  inicioMes.setHours(0, 0, 0, 0);
  const [
    descobertas,
    investigadas,
    qualificadas,
    opsQualificadas,
    contactos,
    mensagens,
    enviadas,
    contactadas,
    responderam,
    reunioes,
    propostas,
    vendas,
    valor,
    porProduto,
    produtos,
    prioritarias,
    cobertura,
    hoje,
    mes,
    porConfirmar,
    aprendizagem,
  ] = await Promise.all([
    prisma.scoutEmpresa.count(),
    prisma.scoutEmpresa.count({ where: { ultimaVerificacao: { not: null } } }),
    prisma.scoutEmpresa.count({ where: { estado: { in: ["qualificada", "cliente"] } } }),
    prisma.scoutOportunidade.count({ where: { prioridade: { in: ["alta", "media"] }, estado: { notIn: ["descartada"] } } }),
    prisma.scoutContacto.count({ where: { OR: [{ email: { not: null } }, { telefone: { not: null } }], estado: { not: "invalido" } } }),
    prisma.scoutMensagem.count(),
    prisma.scoutMensagem.count({ where: { estado: "enviada" } }),
    prisma.scoutEmpresa.count({ where: { interacoes: { some: { tipo: { in: CONTACTO } } } } }),
    prisma.scoutEmpresa.count({ where: { interacoes: { some: { OR: [{ tipo: "resposta" }, { resultado: { in: ["interessado", "pediu_informacao", "reuniao", "proposta", "venda", "recusou"] } }] } } } }),
    prisma.scoutEmpresa.count({ where: { interacoes: { some: { OR: [{ tipo: "reuniao" }, { resultado: "reuniao" }] } } } }),
    prisma.scoutOportunidade.count({ where: { OR: [{ estado: "proposta" }, { estado: "ganha" }, { interacoes: { some: { tipo: "proposta" } } }] } }),
    prisma.scoutOportunidade.count({ where: { estado: "ganha" } }),
    prisma.scoutInteracao.aggregate({ _sum: { valorVenda: true } }),
    prisma.scoutOportunidade.groupBy({ by: ["produtoId", "prioridade"], _count: true, where: { estado: { not: "descartada" } } }),
    prisma.scoutProduto.findMany({ select: { id: true, nome: true }, orderBy: { nome: "asc" } }),
    prisma.scoutOportunidade.findMany({
      where: { prioridade: "alta", estado: { in: ["qualificada", "em_contacto", "proposta"] } },
      orderBy: [{ compatibilidade: "desc" }, { potencial: "desc" }],
      take: 8,
      include: { empresa: { select: { id: true, nome: true, cidade: true, pais: true } }, produto: { select: { nome: true } } },
    }),
    prisma.scoutPesquisa.groupBy({ by: ["pais", "regiao"], _sum: { novas: true }, _count: true }),
    gastoHoje(),
    prisma.scoutUso.aggregate({ where: { createdAt: { gte: inicioMes } }, _sum: { custoEur: true } }),
    prisma.scoutProduto.count({ where: { confirmado: false, ativo: true } }),
    resultados(),
  ]);

  const valorVendas = Number(valor._sum.valorVenda ?? 0);
  const conversao = contactadas ? (vendas / contactadas) * 100 : 0;
  const funil = [
    { nome: "Descobertas", n: descobertas, cor: "bg-sky-500" },
    { nome: "Investigadas", n: investigadas, cor: "bg-indigo-500" },
    { nome: "Qualificadas", n: qualificadas, cor: "bg-violet-500" },
    { nome: "Contactadas", n: contactadas, cor: "bg-amber-500" },
    { nome: "Responderam", n: responderam, cor: "bg-orange-500" },
    { nome: "Reuniões", n: reunioes, cor: "bg-rose-500" },
    { nome: "Vendas", n: vendas, cor: "bg-emerald-500" },
  ];
  const nomeProduto = new Map(produtos.map((p) => [p.id, p.nome]));
  const linhasProduto = [...new Set(porProduto.map((p) => p.produtoId))]
    .map((id) => {
      const l = porProduto.filter((p) => p.produtoId === id);
      const conta = (pr: string) => l.find((x) => x.prioridade === pr)?._count ?? 0;
      return { id, nome: nomeProduto.get(id) ?? "?", alta: conta("alta"), media: conta("media"), baixa: conta("baixa") + conta("por_avaliar") };
    })
    .sort((a, b) => b.alta + b.media - (a.alta + a.media));
  const maxProduto = Math.max(1, ...linhasProduto.map((l) => l.alta + l.media + l.baixa));

  if (descobertas === 0) {
    return (
      <div className="space-y-5">
        {porConfirmar ? <AvisoCatalogo n={porConfirmar} /> : null}
        <Vazio icone={<Search />} titulo="O Scout ainda não procurou nada" texto="Diga-lhe onde procurar (país, região e, se quiser, o tipo de negócio). Ele descobre as empresas, investiga cada uma, compara com o catálogo e prepara o primeiro contacto.">
          <Link href="/dashboard/scout/pesquisas" className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground shadow-sm transition hover:opacity-90">
            Criar a primeira pesquisa <ArrowRight className="size-4" />
          </Link>
        </Vazio>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {porConfirmar ? <AvisoCatalogo n={porConfirmar} /> : null}

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        <Kpi icone={<Building2 />} titulo="Descobertas" valor={descobertas} detalhe={`${investigadas} investigadas`} atraso={0} />
        <Kpi icone={<Target />} titulo="Oportunidades qualificadas" valor={opsQualificadas} cor="text-violet-600" atraso={0.04} />
        <Kpi icone={<Users />} titulo="Contactos" valor={contactos} cor="text-sky-600" atraso={0.08} />
        <Kpi icone={<Mail />} titulo="Mensagens" valor={mensagens} detalhe={`${enviadas} enviadas`} cor="text-amber-600" atraso={0.12} />
        <Kpi icone={<MessageSquareReply />} titulo="Respostas" valor={responderam} detalhe={`${reunioes} reuniões`} cor="text-orange-600" atraso={0.16} />
        <Kpi icone={<FileText />} titulo="Propostas" valor={propostas} cor="text-rose-600" atraso={0.2} />
        <Kpi icone={<Trophy />} titulo="Vendas" valor={vendas} cor="text-emerald-600" atraso={0.24} />
        <Kpi icone={<Euro />} titulo="Valor vendido" valor={valorVendas} casas={2} sufixo=" €" cor="text-emerald-600" atraso={0.28} />
        <Kpi icone={<CheckCircle2 />} titulo="Conversão" valor={conversao} casas={1} sufixo="%" detalhe="vendas / contactadas" cor="text-emerald-600" atraso={0.32} />
        <Kpi icone={<MailCheck />} titulo="Contactadas" valor={contactadas} cor="text-amber-600" atraso={0.36} />
        <Kpi icone={<CalendarCheck />} titulo="Reuniões" valor={reunioes} cor="text-rose-600" atraso={0.4} />
        <Kpi icone={<Sparkles />} titulo="IA este mês" valor={mes._sum.custoEur ?? 0} casas={2} sufixo=" €" detalhe={`hoje ${eur(hoje)}`} cor="text-zinc-500" atraso={0.44} />
      </div>

      <div className="grid gap-5 lg:grid-cols-5">
        <Seccao titulo="Funil de prospeção" descricao="Da descoberta à venda." className="lg:col-span-3" atraso={0.1}>
          <div className="space-y-2.5">
            {funil.map((f, i) => (
              <div key={f.nome} className="grid grid-cols-[7rem_1fr_3rem] items-center gap-3 text-sm">
                <span className="text-muted-foreground">{f.nome}</span>
                <Barra valor={f.n} max={Math.max(1, descobertas)} cor={f.cor} atraso={0.15 + i * 0.07} className="h-3" />
                <span className="text-right font-semibold tabular-nums">{f.n}</span>
              </div>
            ))}
          </div>
        </Seccao>

        <Seccao titulo="Oportunidades por produto" descricao="Alta, média e baixa prioridade." className="lg:col-span-2" atraso={0.15}>
          {linhasProduto.length ? (
            <div className="space-y-3">
              {linhasProduto.map((l, i) => (
                <Link key={l.id} href={`/dashboard/scout/oportunidades?produto=${l.id}`} className="block rounded-lg p-1 transition hover:bg-muted/60">
                  <div className="flex justify-between text-sm">
                    <span className="truncate font-medium">{l.nome}</span>
                    <span className="shrink-0 tabular-nums text-muted-foreground">{l.alta + l.media + l.baixa}</span>
                  </div>
                  <div className="mt-1">
                    <BarraEmpilhada
                      max={maxProduto}
                      atraso={0.2 + i * 0.05}
                      partes={[
                        { valor: l.alta, cor: "bg-rose-500" },
                        { valor: l.media, cor: "bg-amber-400" },
                        { valor: l.baixa, cor: "bg-zinc-300" },
                      ]}
                    />
                  </div>
                  <div className="mt-1 flex gap-3 text-[11px] text-muted-foreground">
                    <span>{l.alta} alta</span>
                    <span>{l.media} média</span>
                    <span>{l.baixa} baixa</span>
                  </div>
                </Link>
              ))}
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">Ainda nenhuma empresa foi avaliada.</p>
          )}
        </Seccao>
      </div>

      <div className="grid gap-5 lg:grid-cols-5">
        <Seccao
          titulo="Prioritárias"
          descricao="As melhores oportunidades e porquê."
          className="lg:col-span-3"
          atraso={0.2}
          acoes={
            <Link href="/dashboard/scout/oportunidades?prioridade=alta" className="text-sm text-primary hover:underline">
              Ver todas
            </Link>
          }
        >
          {prioritarias.length ? (
            <Lista className="divide-y">
              {prioritarias.map((o) => (
                <Item key={o.id}>
                  <Link href={`/dashboard/scout/empresas/${o.empresa.id}`} className="flex items-center gap-4 py-3 transition hover:bg-muted/40">
                    <Anel valor={o.compatibilidade} tamanho={46} />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-medium">{o.empresa.nome}</span>
                        <Etiqueta cor={PRIORIDADE[o.prioridade].cor}>{o.produto.nome}</Etiqueta>
                      </div>
                      <p className="mt-0.5 line-clamp-2 text-sm text-muted-foreground">{o.justificacao}</p>
                    </div>
                    <span className="hidden shrink-0 text-xs text-muted-foreground sm:block">{[o.empresa.cidade, PAISES[o.empresa.pais]?.nome].filter(Boolean).join(", ")}</span>
                  </Link>
                </Item>
              ))}
            </Lista>
          ) : (
            <p className="text-sm text-muted-foreground">Ainda não há oportunidades de alta prioridade.</p>
          )}
        </Seccao>

        <Seccao
          titulo="Onde já se procurou"
          descricao="Empresas novas por zona."
          className="lg:col-span-2"
          atraso={0.25}
          acoes={
            <Link href="/dashboard/scout/pesquisas" className="text-sm text-primary hover:underline">
              Pesquisas
            </Link>
          }
        >
          <div className="space-y-2">
            {cobertura
              .sort((a, b) => (b._sum.novas ?? 0) - (a._sum.novas ?? 0))
              .slice(0, 10)
              .map((c, i) => (
                <div key={`${c.pais}-${c.regiao}`} className="text-sm">
                  <div className="flex justify-between">
                    <span>
                      {c.regiao || "Todo o país"} <span className="text-muted-foreground">· {PAISES[c.pais]?.nome ?? c.pais}</span>
                    </span>
                    <span className="tabular-nums text-muted-foreground">
                      {c._sum.novas ?? 0} em {c._count} pesquisas
                    </span>
                  </div>
                  <Barra valor={c._sum.novas ?? 0} max={Math.max(1, ...cobertura.map((x) => x._sum.novas ?? 0))} cor="bg-sky-500" atraso={0.3 + i * 0.05} className="mt-1 h-1.5" />
                </div>
              ))}
          </div>
        </Seccao>
      </div>

      <Seccao titulo="O que está a resultar" descricao={`Aprende com os resultados reais. Começa a influenciar as pontuações a partir de ${MINIMO} empresas contactadas (agora: ${aprendizagem.total.contactadas}).`} atraso={0.3}>
        {aprendizagem.total.contactadas ? (
          <div className="grid gap-6 md:grid-cols-2">
            {[
              { titulo: "Por tipo de empresa", linhas: aprendizagem.porTipo },
              { titulo: "Por produto", linhas: aprendizagem.porProduto },
            ].map((g) => (
              <div key={g.titulo}>
                <div className="mb-2 text-sm font-medium">{g.titulo}</div>
                <div className="space-y-2">
                  {g.linhas.slice(0, 8).map((l) => (
                    <div key={l.chave} className="grid grid-cols-[1fr_auto] items-center gap-2 text-sm">
                      <span className="truncate">{l.chave}</span>
                      <span className="text-xs tabular-nums text-muted-foreground">
                        {l.contactadas} contact. · {l.respostas} resp. · {l.reunioes} reun. · <span className="font-semibold text-emerald-600">{l.vendas} vendas</span>
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">Quando começar a contactar empresas e a registar as respostas, aparece aqui o que responde e compra mais.</p>
        )}
      </Seccao>
    </div>
  );
}

function AvisoCatalogo({ n }: { n: number }) {
  return (
    <Link href="/dashboard/scout/produtos" className="flex items-center gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900 transition hover:bg-amber-100">
      <AlertTriangle className="size-5 shrink-0 text-amber-600" />
      <span>
        {n === 1 ? "1 produto do catálogo está" : `${n} produtos do catálogo estão`} por confirmar. O Scout usa-os na mesma, mas as avaliações ficam melhores com a descrição certa.
      </span>
      <ArrowRight className="ml-auto size-4 shrink-0" />
    </Link>
  );
}
