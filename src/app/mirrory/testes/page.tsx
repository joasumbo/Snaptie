import Link from "next/link";
import { ArrowRight, ArrowUpRight, Check, Clock } from "lucide-react";
import { cn } from "@/lib/utils";
import { GRUPOS, TODOS_OS_TESTES, grupo as obterGrupo, teste as obterTeste } from "@/lib/mirrory/dados";
import { inicioDoDiaLisboa } from "@/lib/mirrory/dia";
import { linguaAtual } from "@/lib/mirrory/lingua";
import { requireUtilizador } from "@/lib/mirrory/sessao";
import { estadoHojeSerial, painel, radarGrupos } from "@/lib/mirrory/consultas";
import { MIN_AMIGOS, type Teste } from "@/lib/mirrory/tipos";
import { T, f } from "@/lib/mirrory/textos";
import { Aparecer } from "@/components/mirrory/animacoes";
import { Contagem } from "@/components/mirrory/contagem";
import { RadarMini } from "@/components/mirrory/radar-mini";
import { IconeArea } from "@/components/mirrory/icone-area";
import { Segmentos } from "@/components/mirrory/segmentos";
import { BTN, CARTAO, CHIP, ROTULO } from "@/components/mirrory/estilos";

export const metadata = { title: "Os meus testes" };
export const dynamic = "force-dynamic";

export default async function Testes() {
  const u = await requireUtilizador("/mirrory/testes");
  const [lingua, estado, linhas, radares] = await Promise.all([linguaAtual(), estadoHojeSerial(u), painel(u.id), radarGrupos(u.id)]);
  const t = T[lingua];
  const tp = t.painel;

  const feitos = new Map<number, (typeof linhas)[number]>();
  for (const l of linhas) if (!feitos.has(l.testeId)) feitos.set(l.testeId, l);
  const permitido = (id: number) => estado.permitidos === "todos" || estado.permitidos.includes(id);
  const semLimite = estado.porDia === null;
  const acabouHoje = estado.restantes === 0;
  const segundos = Math.max(0, Math.round((inicioDoDiaLisboa().getTime() + 24 * 3600_000 - Date.now()) / 1000));

  // O que mostrar em "Hoje".
  let proposta: Teste | undefined;
  if (!acabouHoje) {
    proposta = !estado.escolhe || estado.primeiro
      ? estado.testeDoDia
        ? obterTeste(estado.testeDoDia)
        : undefined
      : TODOS_OS_TESTES.find((x) => permitido(x.id) && !feitos.has(x.id));
  }
  const deHoje = estado.testeDoDia ? feitos.get(estado.testeDoDia) : undefined;
  const aEsperar = [...feitos.values()].filter((l) => l.nAmigos < MIN_AMIGOS);

  const nomePlano = lingua === "en" ? t.precos.nomes[estado.plano] : t.precos.nomes[estado.plano].toLowerCase();
  const disponiveis = proposta || !acabouHoje ? (estado.restantes ?? 0) : 0;
  const chip = semLimite
    ? f(tp.chipSemLimite, { plano: nomePlano })
    : disponiveis === 1
      ? f(tp.chipDisp1, { plano: nomePlano })
      : f(tp.chipDisp, { plano: nomePlano, n: disponiveis });
  const totalAmigos = [...feitos.values()].reduce((s, l) => s + l.nAmigos, 0);
  const subtitulo =
    feitos.size === 0 && proposta
      ? tp.subInicio
      : proposta
        ? tp.subPronto
        : totalAmigos > 0
          ? `${totalAmigos === 1 ? tp.subAmigos1 : f(tp.subAmigos, { n: totalAmigos })} ${acabouHoje ? tp.subAmanha : ""}`.trim()
          : acabouHoje
            ? tp.subAmanha
            : tp.sub;
  const algumDesbloqueado = [...feitos.values()].some((l) => l.nAmigos >= MIN_AMIGOS);
  const passoAtual = feitos.size === 0 ? 0 : 1;

  return (
    <div className="mx-auto max-w-5xl px-5 pt-8 pb-24 sm:px-6 sm:pt-12">
      {/* topo */}
      <Aparecer className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="mr-display text-3xl font-semibold sm:text-4xl">{f(tp.ola, { nome: u.nome.split(" ")[0] })}</h1>
          <p className="mt-1.5 text-[15px] text-[#0F1222]/50">{subtitulo}</p>
        </div>
        <span className={cn(CHIP, "mt-1")}>
          <span className={cn("size-1.5 rounded-full", disponiveis > 0 || semLimite ? "bg-emerald-500" : "bg-[#0F1222]/30")} />
          {chip}
        </span>
      </Aparecer>

      {/* hoje */}
      <section className="mt-10" aria-labelledby="mr-hoje">
        <h2 id="mr-hoje" className={ROTULO}>
          {tp.hoje}
        </h2>
        <Aparecer atraso={0.05} className={cn(CARTAO, "mt-3 p-6 sm:p-8")}>
          {proposta ? (
            <div className="grid gap-8 md:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] md:items-center">
              <div>
                <p className="flex items-center gap-2 text-[13px] text-[#0F1222]/50">
                  <IconeArea id={proposta.grupo} className="size-4 text-[#0F1222]/45" />
                  {obterGrupo(proposta.grupo)?.titulo[lingua]}
                  <span className="text-[#0F1222]/25">·</span>
                  <span className="font-medium text-[#1F5BFF]">{estado.escolhe ? tp.sugestao : tp.testeDeHoje}</span>
                </p>
                <h3 className="mr-display mt-3 text-[1.9rem] leading-tight font-semibold sm:text-4xl">{proposta.titulo[lingua]}</h3>
                <p className="mt-2 text-[15px] leading-relaxed text-[#0F1222]/60">{proposta.descricao[lingua]}</p>
                {estado.primeiro ? (
                  <p className="mt-3 text-[14px] leading-relaxed text-[#0F1222]/50">
                    {tp.primeiroEscolhes.split(".")[0]}.{" "}
                    <a href="#mr-areas" className="underline underline-offset-4 hover:text-[#0F1222]">
                      {tp.primeiroEscolhes.split(".").slice(1).join(".").trim()}
                    </a>
                  </p>
                ) : null}
                <Link href={`/mirrory/teste/${proposta.id}`} className={cn(BTN, "mt-6 h-13 px-7 text-base")}>
                  {tp.comecar}
                  <ArrowRight />
                </Link>
                <p className="mt-4 flex items-start gap-2 text-[13px] leading-relaxed text-[#0F1222]/45">
                  <Clock className="mt-0.5 size-3.5 shrink-0" />
                  {tp.metaHoje}
                </p>
              </div>
              {proposta.perguntas[0] ? (
                <div className="hidden rounded-xl border border-[#0F1222]/[0.07] bg-[#FAFAF7] p-5 sm:block" aria-hidden>
                  <p className="text-[12px] font-medium text-[#1F5BFF] tabular-nums">1 {"\u2192"}</p>
                  <p className="mr-display mt-1.5 text-[17px] leading-snug font-medium text-[#0F1222]/85">{proposta.perguntas[0].eu[lingua]}</p>
                  <div className="mt-4 flex flex-col gap-1.5 opacity-55">
                    {t.corredor.escala.map((r, i) => (
                      <div key={i} className="flex h-8 items-center gap-2.5 rounded-lg border border-[#0F1222]/10 bg-white px-2.5 text-[12px] text-[#0F1222]/70">
                        <span className="grid size-[18px] place-items-center rounded border border-[#0F1222]/15 text-[10px] font-semibold text-[#0F1222]/50">{i + 1}</span>
                        {r}
                      </div>
                    ))}
                  </div>
                </div>
              ) : null}
            </div>
          ) : acabouHoje ? (
            <div className="flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h3 className="mr-display text-2xl font-semibold sm:text-3xl">{tp.voltaAmanha}</h3>
                <p className="mt-2 text-[15px] text-[#0F1222]/55">
                  {tp.novoDaqui} <Contagem segundos={segundos} className="font-medium text-[#0F1222] tabular-nums" />
                </p>
              </div>
              {deHoje ? (
                <div className="sm:text-right">
                  <p className="text-[13px] text-[#0F1222]/50">{tp.amigosHoje}</p>
                  <p className="mt-1 text-lg font-medium">
                    <span className="text-[#db2777] tabular-nums">{deHoje.nAmigos}</span>
                    <span className="text-[#0F1222]/40"> / {MIN_AMIGOS}</span>
                  </p>
                  <Link href={`/mirrory/resultado/${deHoje.avaliacaoId}#convidar`} className="mt-1 inline-flex items-center gap-1 text-sm font-medium underline underline-offset-4 hover:text-[#1F5BFF]">
                    {tp.verConvite}
                  </Link>
                </div>
              ) : null}
            </div>
          ) : (
            <p className="text-[15px] text-[#0F1222]/60">{tp.tudoFeito}</p>
          )}
        </Aparecer>

        {aEsperar.length > 0 ? (
          <Aparecer atraso={0.1}>
            <Link
              href={`/mirrory/resultado/${aEsperar[0].avaliacaoId}#convidar`}
              className="group mt-3 flex items-center gap-3 rounded-xl px-1 py-2 text-[15px] text-[#0F1222]/70 hover:text-[#0F1222]"
            >
              <span className="size-2 rounded-full bg-[#EC4899]" />
              {f(tp.lembrar, { n: aEsperar.length })}
              <span className="ml-auto inline-flex items-center gap-1 font-medium text-[#0F1222]">
                {tp.lembrarCta}
                <ArrowRight className="size-4 transition group-hover:translate-x-0.5" />
              </span>
            </Link>
          </Aparecer>
        ) : null}
      </section>

      {/* testes feitos */}
      {feitos.size > 0 ? (
        <section className="mt-12" aria-labelledby="mr-feitos">
          <div className="flex items-baseline justify-between">
            <h2 id="mr-feitos" className={ROTULO}>
              {tp.feitosTitulo}
            </h2>
            <span className="text-[13px] text-[#0F1222]/40 tabular-nums">{feitos.size}</span>
          </div>
          <Aparecer atraso={0.08} className={cn(CARTAO, "mt-3 overflow-hidden")}>
            <ListaFeitos linhas={[...feitos.values()].slice(0, 5)} lingua={lingua} tp={tp} />
            {feitos.size > 5 ? (
              <details className="group/mais border-t border-[#0F1222]/[0.07]">
                <summary className="mr-foco cursor-pointer list-none px-5 py-3 text-[14px] font-medium text-[#0F1222]/60 hover:text-[#0F1222] group-open/mais:hidden">
                  {f(tp.verMais, { n: feitos.size - 5 })}
                </summary>
                <ListaFeitos linhas={[...feitos.values()].slice(5)} lingua={lingua} tp={tp} />
              </details>
            ) : null}
          </Aparecer>
        </section>
      ) : null}

      {/* primeiros passos */}
      {!algumDesbloqueado ? (
        <Aparecer atraso={0.12}>
          <ol className="mt-10 grid gap-px overflow-hidden rounded-xl border border-[#0F1222]/[0.08] bg-[#0F1222]/[0.08] sm:grid-cols-3">
            {tp.passos3.map((p, i) => {
              const feito = i < passoAtual;
              const atual = i === passoAtual;
              return (
                <li key={i} className={cn("flex items-center gap-3 bg-white px-4 py-3.5 text-[14px]", atual ? "text-[#0F1222]" : "text-[#0F1222]/45")}>
                  <span
                    className={cn(
                      "grid size-6 shrink-0 place-items-center rounded-full text-[12px] font-semibold tabular-nums",
                      feito ? "bg-[#1F5BFF] text-white" : atual ? "bg-[#0F1222] text-white" : "border border-[#0F1222]/15",
                    )}
                  >
                    {feito ? <Check className="size-3.5" strokeWidth={3} /> : i + 1}
                  </span>
                  <span className={atual ? "font-medium" : ""}>{p}</span>
                </li>
              );
            })}
          </ol>
        </Aparecer>
      ) : null}

      {/* áreas */}
      <section className="mt-14" aria-labelledby="mr-areas">
        <div className="flex items-baseline justify-between">
          <h2 id="mr-areas" className={ROTULO}>
            {tp.areas}
          </h2>
          <span className="text-[13px] text-[#0F1222]/40">{f(tp.feitos, { n: feitos.size, total: TODOS_OS_TESTES.length })}</span>
        </div>
        <div className="mt-3 grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-5">
          {GRUPOS.map((g, k) => {
            const r = radares.find((x) => x.grupo === g.id);
            const nFeitos = g.testes.filter((x) => feitos.has(x.id)).length;
            const vazio = g.testes.length === 0;
            const tracos = g.testes.slice(0, 3).map((x) => x.traco[lingua]).join(", ");
            const segs = (vazio ? Array.from({ length: 10 }, () => null) : g.testes).map((x) => {
              const l = x ? feitos.get(x.id) : undefined;
              return { feito: !!l, amigos: !!l && l.nAmigos > 0 };
            });
            const conteudo = (
              <div className="flex h-full flex-col">
                <div className="flex items-start justify-between">
                  <span className="grid size-9 place-items-center rounded-lg border border-[#0F1222]/[0.08] text-[#0F1222]/65">
                    <IconeArea id={g.id} className="size-[18px]" />
                  </span>
                  {nFeitos >= 3 ? (
                    <RadarMini eu={r?.eixos.map((e) => e.eu) ?? []} amigos={r?.eixos.map((e) => e.amigos)} tamanho={40} />
                  ) : !vazio ? (
                    <ArrowUpRight className="size-4 text-[#0F1222]/0 transition duration-200 group-hover:text-[#0F1222]/50" />
                  ) : null}
                </div>
                <p className={cn("mt-4 text-[15px] leading-snug font-medium", vazio && "text-[#0F1222]/40")}>{vazio ? t.grupos.emBreve : g.titulo[lingua]}</p>
                {!vazio ? <p className="mt-1 line-clamp-2 text-[12.5px] leading-snug text-[#0F1222]/45">{tracos}</p> : null}
                <div className="mt-auto pt-5">
                  <Segmentos itens={segs} />
                  <p className="mt-2 text-[12px] text-[#0F1222]/45 tabular-nums">
                    {nFeitos}/{vazio ? 10 : g.testes.length}
                  </p>
                </div>
              </div>
            );
            return (
              <Aparecer key={g.id} atraso={0.03 * k}>
                {vazio ? (
                  <div className={cn(CARTAO, "h-full p-4 opacity-60")}>{conteudo}</div>
                ) : (
                  <Link
                    href={`/mirrory/testes/area/${g.id}`}
                    className={cn(CARTAO, "mr-foco group block h-full p-4 transition duration-200 hover:-translate-y-0.5 hover:border-[#0F1222]/20 hover:shadow-[0_12px_30px_-18px_rgb(15_18_34/0.3)]")}
                  >
                    {conteudo}
                  </Link>
                )}
              </Aparecer>
            );
          })}
        </div>
        {estado.plano !== "completo" ? (
          <p className="mt-6 text-sm text-[#0F1222]/50">
            <Link href="/mirrory/planos" className="underline underline-offset-4 hover:text-[#0F1222]">
              {tp.planosLinha}
            </Link>
          </p>
        ) : null}
      </section>
    </div>
  );
}

type LinhaFeito = Awaited<ReturnType<typeof painel>>[number];

function ListaFeitos({ linhas, lingua, tp }: { linhas: LinhaFeito[]; lingua: keyof typeof T; tp: (typeof T)[keyof typeof T]["painel"] }) {
  return (
    <ul className="divide-y divide-[#0F1222]/[0.07]">
      {linhas.map((l) => {
        const x = obterTeste(l.testeId);
        if (!x) return null;
        const desbloqueado = l.mediaAmigos !== null;
        return (
          <li key={l.avaliacaoId}>
            <Link
              href={`/mirrory/resultado/${l.avaliacaoId}`}
              className="mr-foco group flex items-center gap-4 px-5 py-3.5 transition hover:bg-[#0F1222]/[0.02]"
            >
              <span className="grid size-9 shrink-0 place-items-center rounded-lg border border-[#0F1222]/[0.08] text-[#0F1222]/60">
                <IconeArea id={x.grupo} className="size-4" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[15px] font-medium">{x.titulo[lingua]}</span>
                <span className="block truncate text-[12.5px] text-[#0F1222]/45">{obterGrupo(x.grupo)?.titulo[lingua]}</span>
              </span>
              <span className="flex shrink-0 items-center gap-4 text-[13px] tabular-nums">
                <span className="flex items-center gap-1.5">
                  <span className="size-2 rounded-full bg-[#1F5BFF]" />
                  <span className="font-semibold">{l.pontuacao}</span>
                </span>
                <span className={cn("flex items-center gap-1.5", desbloqueado ? "" : "text-[#0F1222]/45")}>
                  <span className={cn("size-2 rounded-full", desbloqueado ? "bg-[#EC4899]" : "border border-[#EC4899]")} />
                  {desbloqueado ? (
                    <span className="font-semibold">{l.mediaAmigos}</span>
                  ) : (
                    <span className="hidden sm:inline">{f(tp.amigosDe, { n: l.nAmigos, min: MIN_AMIGOS })}</span>
                  )}
                  {!desbloqueado ? <span className="sm:hidden">{l.nAmigos}/{MIN_AMIGOS}</span> : null}
                </span>
                <ArrowRight className="size-4 text-[#0F1222]/30 transition group-hover:translate-x-0.5 group-hover:text-[#0F1222]/60" />
              </span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
