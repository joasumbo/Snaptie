import Link from "next/link";
import { AlertCircle, CalendarClock, Cpu, Settings, UserRound } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { gastoHoje, lerDefinicoes } from "@/lib/scout/ia";
import { ESTADO_TAREFA, TIPO_TAREFA, eur } from "@/lib/scout/tipos";
import { AcoesTarefaHumana, FormDefinicoes, TentarDeNovo } from "@/components/scout/tarefas";
import { Barra, Etiqueta, Item, Lista, Seccao } from "@/components/scout/ui";

export const dynamic = "force-dynamic";

const quando = (d: Date) => d.toLocaleString("pt-PT", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" });
const incluir = { empresa: { select: { id: true, nome: true } }, pesquisa: { select: { setor: true, cidade: true, regiao: true, pais: true } } } as const;

export default async function TarefasPage() {
  const inicio30 = new Date(Date.now() - 30 * 864e5);
  const [humanas, fila, falhadas, feitas, definicoes, hoje, uso30, porTipo] = await Promise.all([
    prisma.scoutTarefa.findMany({ where: { automatica: false, estado: "pendente" }, orderBy: [{ limite: { sort: "asc", nulls: "last" } }, { prioridade: "asc" }], include: incluir, take: 100 }),
    prisma.scoutTarefa.findMany({ where: { automatica: true, estado: { in: ["pendente", "em_curso"] } }, orderBy: [{ estado: "asc" }, { prioridade: "asc" }, { createdAt: "asc" }], include: incluir, take: 50 }),
    prisma.scoutTarefa.findMany({ where: { estado: "falhou" }, orderBy: { createdAt: "desc" }, include: incluir, take: 30 }),
    prisma.scoutTarefa.findMany({ where: { estado: "concluida" }, orderBy: { concluidaEm: "desc" }, include: incluir, take: 15 }),
    lerDefinicoes(),
    gastoHoje(),
    prisma.scoutUso.aggregate({ where: { createdAt: { gte: inicio30 } }, _sum: { custoEur: true, pesquisas: true }, _count: { _all: true } }),
    prisma.scoutUso.groupBy({ by: ["tipo"], where: { createdAt: { gte: inicio30 } }, _sum: { custoEur: true }, _count: { _all: true } }),
  ]);
  const naFila = await prisma.scoutTarefa.count({ where: { automatica: true, estado: "pendente" } });
  const agora = Date.now();

  const descricao = (t: (typeof fila)[number]) =>
    t.empresa ? (
      <Link href={`/dashboard/scout/empresas/${t.empresa.id}`} className="hover:text-primary hover:underline">
        {t.empresa.nome}
      </Link>
    ) : t.pesquisa ? (
      [t.pesquisa.setor || "escolha do Scout", t.pesquisa.cidade || t.pesquisa.regiao, t.pesquisa.pais].filter(Boolean).join(" · ")
    ) : null;

  return (
    <div className="grid gap-5 lg:grid-cols-5">
      <div className="space-y-5 lg:col-span-3">
        <Seccao titulo="Para si" descricao="Coisas que o Scout não pode fazer sozinho: seguimentos, contactos por validar.">
          {humanas.length ? (
            <Lista className="space-y-2">
              {humanas.map((t) => {
                const atrasada = t.limite && t.limite.getTime() < agora;
                return (
                  <Item key={t.id} className="flex flex-wrap items-center gap-3 rounded-lg border p-3">
                    <UserRound className="size-4 shrink-0 text-primary" />
                    <div className="min-w-0 flex-1">
                      <div className="text-sm font-medium">{t.titulo || TIPO_TAREFA[t.tipo]}</div>
                      <div className="text-xs text-muted-foreground">
                        {descricao(t)}
                        {t.limite ? (
                          <span className={atrasada ? "ml-2 font-medium text-red-600" : "ml-2"}>
                            <CalendarClock className="mr-0.5 inline size-3" />
                            {atrasada ? "atrasada, " : "até "}
                            {t.limite.toLocaleDateString("pt-PT")}
                          </span>
                        ) : null}
                      </div>
                    </div>
                    <AcoesTarefaHumana id={t.id} />
                  </Item>
                );
              })}
            </Lista>
          ) : (
            <p className="text-sm text-muted-foreground">Nada pendente.</p>
          )}
        </Seccao>

        {falhadas.length ? (
          <Seccao titulo="Falharam" descricao="Tentadas três vezes sem sucesso." atraso={0.05}>
            <Lista className="space-y-2">
              {falhadas.map((t) => (
                <Item key={t.id} className="flex flex-wrap items-center gap-3 rounded-lg border border-red-200 bg-red-50/40 p-3">
                  <AlertCircle className="size-4 shrink-0 text-red-600" />
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-medium">
                      {TIPO_TAREFA[t.tipo]} <span className="font-normal text-muted-foreground">· {descricao(t)}</span>
                    </div>
                    {t.resultado ? <div className="line-clamp-2 text-xs text-red-700">{t.resultado}</div> : null}
                  </div>
                  <TentarDeNovo id={t.id} />
                </Item>
              ))}
            </Lista>
          </Seccao>
        ) : null}

        <Seccao titulo="Fila do Scout" descricao={`${naFila} ${naFila === 1 ? "tarefa à espera" : "tarefas à espera"}. Corre sozinho a cada minuto, dentro do limite diário.`} atraso={0.1}>
          {fila.length ? (
            <ul className="divide-y">
              {fila.map((t) => (
                <li key={t.id} className="flex items-center gap-3 py-2 text-sm">
                  <Cpu className={`size-4 shrink-0 ${t.estado === "em_curso" ? "animate-pulse text-sky-600" : "text-muted-foreground"}`} />
                  <span className="min-w-0 flex-1 truncate">
                    {TIPO_TAREFA[t.tipo]} <span className="text-muted-foreground">· {descricao(t)}</span>
                  </span>
                  {t.tentativas ? <span className="text-xs text-amber-700">tentativa {t.tentativas + 1}</span> : null}
                  <Etiqueta cor={ESTADO_TAREFA[t.estado]?.cor ?? ""}>{ESTADO_TAREFA[t.estado]?.nome}</Etiqueta>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-muted-foreground">Fila vazia. Lance uma pesquisa para pôr o Scout a trabalhar.</p>
          )}
        </Seccao>

        {feitas.length ? (
          <Seccao titulo="Feitas recentemente" atraso={0.15}>
            <ul className="divide-y">
              {feitas.map((t) => (
                <li key={t.id} className="py-2 text-sm">
                  <div className="flex items-center gap-2">
                    <span className="min-w-0 flex-1 truncate">
                      {t.titulo || TIPO_TAREFA[t.tipo]} <span className="text-muted-foreground">· {descricao(t)}</span>
                    </span>
                    <span className="shrink-0 text-xs text-muted-foreground">{t.concluidaEm ? quando(t.concluidaEm) : ""}</span>
                  </div>
                  {t.resultado ? <div className="truncate text-xs text-muted-foreground">{t.resultado}</div> : null}
                </li>
              ))}
            </ul>
          </Seccao>
        ) : null}
      </div>

      <div className="space-y-5 lg:col-span-2">
        <Seccao titulo="Custos" descricao="Gasto em IA e pesquisas na web." atraso={0.08}>
          <div className="space-y-4">
            <div>
              <div className="flex items-baseline justify-between text-sm">
                <span>Hoje</span>
                <span className="font-semibold">
                  {eur(hoje)} <span className="font-normal text-muted-foreground">de {eur(definicoes.limiteDiaEur)}</span>
                </span>
              </div>
              <Barra valor={hoje} max={Math.max(definicoes.limiteDiaEur, 0.01)} cor={hoje >= definicoes.limiteDiaEur ? "bg-red-500" : "bg-primary"} className="mt-1.5" />
            </div>
            <div className="flex items-baseline justify-between border-t pt-3 text-sm">
              <span>Últimos 30 dias</span>
              <span className="font-semibold">{eur(uso30._sum.custoEur ?? 0)}</span>
            </div>
            <div className="text-xs text-muted-foreground">
              {uso30._count._all} pedidos à IA · {uso30._sum.pesquisas ?? 0} pesquisas na web
            </div>
            {porTipo.length ? (
              <ul className="space-y-1 text-xs">
                {porTipo
                  .sort((a, b) => (b._sum.custoEur ?? 0) - (a._sum.custoEur ?? 0))
                  .map((u) => (
                    <li key={u.tipo} className="flex justify-between">
                      <span className="text-muted-foreground">
                        {TIPO_TAREFA[u.tipo] ?? u.tipo} ({u._count._all})
                      </span>
                      <span>{eur(u._sum.custoEur ?? 0)}</span>
                    </li>
                  ))}
              </ul>
            ) : null}
          </div>
        </Seccao>

        <Seccao titulo="Definições" atraso={0.12} acoes={<Settings className="size-4 text-muted-foreground" />}>
          <FormDefinicoes inicial={definicoes} />
        </Seccao>
      </div>
    </div>
  );
}
