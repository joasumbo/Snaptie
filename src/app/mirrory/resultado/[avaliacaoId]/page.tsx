import Link from "next/link";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { cn } from "@/lib/utils";
import { grupo, teste } from "@/lib/mirrory/dados";
import { linguaAtual } from "@/lib/mirrory/lingua";
import { requireUtilizador } from "@/lib/mirrory/sessao";
import { radarGrupos, resultado } from "@/lib/mirrory/consultas";
import { MIN_AMIGOS } from "@/lib/mirrory/tipos";
import { T, f } from "@/lib/mirrory/textos";
import { Aparecer } from "@/components/mirrory/animacoes";
import { Pontuacao } from "@/components/mirrory/pontuacao";
import { Convite } from "@/components/mirrory/convite";
import { Comparacao } from "@/components/mirrory/comparacao";
import { ConclusaoIa } from "@/components/mirrory/conclusao-ia";
import { Radar } from "@/components/mirrory/radar";
import { EcraSimples } from "@/components/mirrory/ecra-simples";
import { AvisoDiagnostico } from "@/components/mirrory/aviso-diagnostico";
import { BTN, CARTAO } from "@/components/mirrory/estilos";

export const metadata = { title: "Resultado" };
export const dynamic = "force-dynamic";

export default async function Resultado({
  params,
  searchParams,
}: {
  params: Promise<{ avaliacaoId: string }>;
  searchParams: Promise<{ novo?: string }>; // ?novo=1 vem do fim do teste (já sem efeitos)
}) {
  const { avaliacaoId } = await params;
  void searchParams;
  const u = await requireUtilizador(`/mirrory/resultado/${avaliacaoId}`);
  const lingua = await linguaAtual();
  const t = T[lingua];
  const r = await resultado(avaliacaoId, u.id, lingua);
  const x = r ? teste(r.testeId) : undefined;

  if (!r || !x) {
    return (
      <EcraSimples titulo={t.bloqueio.inexistente}>
        <Link href="/mirrory/testes" className={BTN}>
          {t.bloqueio.voltarTestes}
        </Link>
      </EcraSimples>
    );
  }

  const g = grupo(x.grupo);
  const radares = await radarGrupos(u.id);
  const rg = radares.find((y) => y.grupo === x.grupo);
  const eixos = (g?.testes ?? []).map((tt) => {
    const e = rg?.eixos.find((y) => y.testeId === tt.id);
    return { rotulo: tt.traco[lingua], eu: e?.eu ?? null, amigos: e?.amigos ?? null };
  });
  const desbloqueado = r.nAmigos >= MIN_AMIGOS;
  const linhas = x.perguntas.map((p, i) => ({ texto: p.eu[lingua], eu: r.porPergunta[i]?.eu ?? null, amigos: r.porPergunta[i]?.amigos ?? null }));

  return (
    <div className="mx-auto max-w-3xl px-5 pt-8 pb-24 sm:px-6 sm:pt-12">
      <Link href="/mirrory/testes" className="mr-foco inline-flex items-center gap-1.5 rounded-md text-sm text-[#0F1222]/55 hover:text-[#0F1222]">
        <ArrowLeft className="size-4" />
        {t.resultado.voltarTestes}
      </Link>

      <Aparecer className="mt-8">
        <p className="text-[15px] text-[#0F1222]/50">{g?.titulo[lingua]}</p>
        <h1 className="mr-display mt-2 text-[2.4rem] leading-[1.08] font-semibold text-balance sm:text-[3.2rem]">{x.titulo[lingua]}</h1>
        <p className="mt-3 max-w-xl text-[16px] leading-relaxed text-[#0F1222]/55">{x.descricao[lingua]}</p>
      </Aparecer>

      <div className="mt-10">
        <Pontuacao lingua={lingua} pontuacao={r.pontuacao} mediaAmigos={r.mediaAmigos} faltam={r.faltam} positivo={x.positivo} />
      </div>

      {x.grupo === 7 ? (
        <div className="mt-8">
          <AvisoDiagnostico lingua={lingua} />
        </div>
      ) : null}

      <Aparecer className="mt-12">
        <Convite lingua={lingua} codigo={r.codigo} titulo={x.titulo[lingua]} nAmigos={r.nAmigos} />
      </Aparecer>

      <div className="mt-16">
        <ConclusaoIa key={`${r.nAmigos}-${lingua}`} lingua={lingua} avaliacaoId={r.avaliacaoId} inicial={r.conclusao} atual={r.conclusaoAtual} />
      </div>

      <section className="mt-16">
        <h2 className="mr-display text-2xl font-semibold sm:text-[1.75rem]">{t.resultado.comparacaoTitulo}</h2>
        <p className="mt-1 mb-6 text-sm text-[#0F1222]/50">{t.resultado.comparacaoSub}</p>
        <Comparacao lingua={lingua} linhas={linhas} desbloqueado={desbloqueado} />
      </section>

      {eixos.length >= 3 ? (
        <section className="mt-16">
          <h2 className="mr-display mb-6 text-2xl font-semibold sm:text-[1.75rem]">{f(t.resultado.radarTitulo, { grupo: g?.titulo[lingua] ?? "" })}</h2>
          <div className={cn(CARTAO, "p-3 sm:p-6")}>
            <Radar eixos={eixos} rotuloEu={t.geral.tu} rotuloAmigos={t.geral.amigos} />
          </div>
        </section>
      ) : null}

      <div className="mt-16 flex flex-col gap-3 border-t border-[#0F1222]/[0.08] pt-8 sm:flex-row sm:items-center sm:justify-between">
        <Link href={`/mirrory/testes/area/${x.grupo}`} className="mr-foco rounded-md text-[15px] text-[#0F1222]/60 underline-offset-4 hover:text-[#0F1222] hover:underline">
          {g?.titulo[lingua]}
        </Link>
        <Link href="/mirrory/testes" className={BTN}>
          {t.resultado.outroTeste}
          <ArrowRight />
        </Link>
      </div>
    </div>
  );
}
