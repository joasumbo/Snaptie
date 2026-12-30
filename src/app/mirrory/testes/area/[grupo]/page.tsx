import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { cn } from "@/lib/utils";
import { GRUPOS, grupo as obterGrupo } from "@/lib/mirrory/dados";
import { linguaAtual } from "@/lib/mirrory/lingua";
import { requireUtilizador } from "@/lib/mirrory/sessao";
import { estadoHojeSerial, painel, radarGrupos } from "@/lib/mirrory/consultas";
import { MIN_AMIGOS } from "@/lib/mirrory/tipos";
import { T, f } from "@/lib/mirrory/textos";
import { Aparecer } from "@/components/mirrory/animacoes";
import { Radar } from "@/components/mirrory/radar";
import { AvisoDiagnostico } from "@/components/mirrory/aviso-diagnostico";
import { IconeArea } from "@/components/mirrory/icone-area";
import { Segmentos } from "@/components/mirrory/segmentos";
import { CARTAO } from "@/components/mirrory/estilos";

export const dynamic = "force-dynamic";

export default async function Area({ params }: { params: Promise<{ grupo: string }> }) {
  const { grupo: gTexto } = await params;
  const u = await requireUtilizador(`/mirrory/testes/area/${gTexto}`);
  const g = obterGrupo(Number(gTexto));
  if (!g || g.testes.length === 0) notFound();
  const [lingua, estado, linhas, radares] = await Promise.all([linguaAtual(), estadoHojeSerial(u), painel(u.id), radarGrupos(u.id)]);
  const t = T[lingua];
  const tp = t.painel;

  const feitos = new Map<number, (typeof linhas)[number]>();
  for (const l of linhas) if (!feitos.has(l.testeId)) feitos.set(l.testeId, l);
  const permitido = (id: number) => estado.permitidos === "todos" || estado.permitidos.includes(id);
  const r = radares.find((x) => x.grupo === g.id);
  const eixos = g.testes.map((x) => {
    const e = r?.eixos.find((y) => y.testeId === x.id);
    return { rotulo: x.traco[lingua], eu: e?.eu ?? null, amigos: e?.amigos ?? null };
  });
  const nFeitos = g.testes.filter((x) => feitos.has(x.id)).length;
  // Com 1 ou 2 testes a teia fica um risco estranho: até 3 mostra-se vazia.
  const eixosRadar = nFeitos >= 3 ? eixos : eixos.map((e) => ({ ...e, eu: null, amigos: null }));
  const comTestes = GRUPOS.filter((x) => x.testes.length > 0);
  const pos = comTestes.findIndex((x) => x.id === g.id);
  const antes = comTestes[pos - 1];
  const depois = comTestes[pos + 1];

  return (
    <div className="mx-auto max-w-5xl px-5 pt-8 pb-24 sm:px-6 sm:pt-12">
      <Link href="/mirrory/testes" className="mr-foco inline-flex items-center gap-1.5 rounded-md text-sm text-[#0F1222]/55 hover:text-[#0F1222]">
        <ArrowLeft className="size-4" />
        {tp.todasAreas}
      </Link>
      <Aparecer className="mt-6">
        <div className="flex items-center gap-4">
          <span className="grid size-12 shrink-0 place-items-center rounded-xl border border-[#0F1222]/[0.08] bg-white text-[#0F1222]/70">
            <IconeArea id={g.id} className="size-[22px]" />
          </span>
          <h1 className="mr-display text-3xl font-semibold sm:text-[2.6rem]">{g.titulo[lingua]}</h1>
        </div>
        <div className="mt-5 flex max-w-md items-center gap-4">
          <Segmentos className="flex-1" itens={g.testes.map((x) => ({ feito: feitos.has(x.id), amigos: (feitos.get(x.id)?.nAmigos ?? 0) > 0 }))} />
          <span className="shrink-0 text-sm text-[#0F1222]/45 tabular-nums">{f(tp.feitos, { n: nFeitos, total: g.testes.length })}</span>
        </div>
      </Aparecer>

      {g.id === 7 ? (
        <div className="mt-6">
          <AvisoDiagnostico lingua={lingua} />
        </div>
      ) : null}

      <div className="mt-8 grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] lg:gap-12">
        <Aparecer atraso={0.05} className="lg:sticky lg:top-24 lg:self-start">
          <div className={cn(CARTAO, "p-3 sm:p-5")}>
            <Radar eixos={eixosRadar} rotuloEu={t.geral.tu} rotuloAmigos={t.geral.amigos} />
          </div>
          {nFeitos < 3 ? <p className="mt-3 text-sm text-[#0F1222]/45">{f(tp.radarVazio, { n: nFeitos })}</p> : null}
        </Aparecer>

        <div>
          <Aparecer atraso={0.08}>
          <ul className="divide-y divide-[#0F1222]/[0.07] border-y border-[#0F1222]/[0.07]">
            {g.testes.map((x, k) => {
              const feito = feitos.get(x.id);
              const pode = permitido(x.id);
              const ativo = !!feito || pode;
              const href = feito ? `/mirrory/resultado/${feito.avaliacaoId}` : `/mirrory/teste/${x.id}`;
              return (
                  <li key={x.id}>
                    <Link
                      href={href}
                      className={cn("mr-foco group flex items-center gap-4 py-4 transition", ativo ? "hover:bg-[#0F1222]/[0.02]" : "")}
                    >
                      <span className="w-6 shrink-0 text-[13px] text-[#0F1222]/30 tabular-nums">{String(k + 1).padStart(2, "0")}</span>
                      <span className={cn("flex-1 text-[16px] leading-snug", ativo ? "font-medium text-[#0F1222]" : "text-[#0F1222]/40")}>{x.titulo[lingua]}</span>
                      {feito ? (
                        <span className="flex shrink-0 items-baseline gap-3 text-sm tabular-nums">
                          <span className="text-lg font-semibold text-[#1F5BFF]">{feito.pontuacao}</span>
                          <span className={feito.nAmigos >= MIN_AMIGOS ? "font-medium text-[#db2777]" : "text-[#0F1222]/40"}>
                            {feito.mediaAmigos != null ? feito.mediaAmigos : `${feito.nAmigos}/${MIN_AMIGOS}`}
                          </span>
                        </span>
                      ) : pode ? (
                        <span className="inline-flex shrink-0 items-center gap-1 text-sm font-medium">
                          {tp.comecar}
                          <ArrowRight className="size-4 transition group-hover:translate-x-0.5" />
                        </span>
                      ) : (
                        <span className="shrink-0 text-[13px] text-[#0F1222]/35">{tp.indisponivel}</span>
                      )}
                    </Link>
                  </li>
              );
            })}
          </ul>
          </Aparecer>
          <div className="mt-4 flex items-center gap-4 text-[13px] text-[#0F1222]/45">
            <span className="inline-flex items-center gap-1.5">
              <span className="size-2 rounded-full bg-[#1F5BFF]" /> {t.geral.tu}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="size-2 rounded-full bg-[#EC4899]" /> {t.geral.amigos}
            </span>
          </div>
          {estado.plano !== "completo" ? (
            <p className="mt-6 text-sm text-[#0F1222]/50">
              <Link href="/mirrory/planos" className="underline underline-offset-4 hover:text-[#0F1222]">
                {tp.planosLinha}
              </Link>
            </p>
          ) : null}
        </div>
      </div>

      <nav className="mt-16 flex items-center justify-between border-t border-[#0F1222]/[0.07] pt-6 text-sm">
        {antes ? (
          <Link href={`/mirrory/testes/area/${antes.id}`} className="mr-foco inline-flex items-center gap-2 rounded-md text-[#0F1222]/60 hover:text-[#0F1222]">
            <ArrowLeft className="size-4" /> {antes.titulo[lingua]}
          </Link>
        ) : (
          <span />
        )}
        {depois ? (
          <Link href={`/mirrory/testes/area/${depois.id}`} className="mr-foco inline-flex items-center gap-2 rounded-md text-[#0F1222]/60 hover:text-[#0F1222]">
            {depois.titulo[lingua]} <ArrowRight className="size-4" />
          </Link>
        ) : null}
      </nav>
    </div>
  );
}
