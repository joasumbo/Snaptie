import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { cn } from "@/lib/utils";
import { GRUPOS } from "@/lib/mirrory/dados";
import { linguaAtual } from "@/lib/mirrory/lingua";
import { getUtilizador } from "@/lib/mirrory/sessao";
import { T, f } from "@/lib/mirrory/textos";
import { Aparecer } from "@/components/mirrory/animacoes";
import { RadarDemo } from "@/components/mirrory/radar-demo";
import { Faq } from "@/components/mirrory/faq";
import { Precos } from "@/components/mirrory/precos";
import { Previa } from "@/components/mirrory/previa";
import { BTN, ROTULO } from "@/components/mirrory/estilos";

export default async function MirroryInicio() {
  const [lingua, u] = await Promise.all([linguaAtual(), getUtilizador()]);
  const t = T[lingua];
  const ctaHref = u ? "/mirrory/testes" : "/mirrory/registar";
  const ctaTexto = u ? t.geral.osMeusTestes : t.hero.cta;

  return (
    <div>
      {/* HERO */}
      <section className="mx-auto grid max-w-6xl items-center gap-14 px-5 pt-12 pb-20 sm:px-6 sm:pt-20 lg:grid-cols-[1.1fr_1fr] lg:pt-24 lg:pb-28">
        <div>
          <Aparecer>
            <h1 className="mr-display text-[2.9rem] leading-[1.02] font-semibold sm:text-[4rem] lg:text-[4.6rem]">
              {t.hero.titulo1}
              <br />
              <span className="text-[#0F1222]/45">{t.hero.titulo2}</span>
            </h1>
          </Aparecer>
          <Aparecer atraso={0.08}>
            <p className="mt-6 max-w-lg text-[18px] leading-relaxed text-[#0F1222]/60">{t.hero.sub}</p>
          </Aparecer>
          <Aparecer atraso={0.14} className="mt-9 flex flex-wrap items-center gap-5">
            <Link href={ctaHref} className={cn(BTN, "h-13 px-7 text-base")}>
              {ctaTexto}
              <ArrowRight />
            </Link>
            <a href="#como" className="mr-foco rounded-md text-[15px] font-medium text-[#0F1222]/60 underline-offset-4 hover:text-[#0F1222] hover:underline">
              {t.hero.ctaSecundario}
            </a>
          </Aparecer>
          <Aparecer atraso={0.2}>
            <p className="mt-10 text-[13px] text-[#0F1222]/45">{t.hero.numeros.join("  ·  ")}</p>
          </Aparecer>
        </div>
        <Aparecer atraso={0.15} y={16}>
          <Previa lingua={lingua} />
        </Aparecer>
      </section>

      {/* COMO FUNCIONA */}
      <section id="como" className="scroll-mt-20 border-t border-[#0F1222]/[0.07]">
        <div className="mx-auto max-w-6xl px-5 py-20 sm:px-6 sm:py-28">
          <Aparecer>
            <h2 className="mr-display max-w-xl text-3xl font-semibold sm:text-[2.6rem] sm:leading-tight">{t.como.titulo}</h2>
          </Aparecer>
          <div className="mt-14 grid gap-10 md:grid-cols-3 md:gap-8">
            {t.como.passos.map((p, i) => (
              <Aparecer key={i} atraso={i * 0.08}>
                <p className="text-[15px] font-medium tabular-nums" style={{ color: i === 1 ? "#EC4899" : i === 0 ? "#1F5BFF" : "#0F1222" }}>
                  0{i + 1}
                </p>
                <h3 className="mr-display mt-3 text-2xl font-semibold">{p.t}</h3>
                <p className="mt-2 max-w-xs leading-relaxed text-[#0F1222]/60">{p.d}</p>
              </Aparecer>
            ))}
          </div>
          <p className="mt-14 text-sm text-[#0F1222]/50">{t.geral.privacidade}</p>
        </div>
      </section>

      {/* RADAR */}
      <section className="border-t border-[#0F1222]/[0.07]">
        <div className="mx-auto grid max-w-6xl items-center gap-12 px-5 py-20 sm:px-6 sm:py-28 lg:grid-cols-2">
          <Aparecer>
            <h2 className="mr-display text-3xl font-semibold sm:text-[2.6rem] sm:leading-tight">{t.amostra.titulo}</h2>
            <p className="mt-5 max-w-md text-[17px] leading-relaxed text-[#0F1222]/60">{t.amostra.sub}</p>
            <div className="mt-8 flex gap-6 text-[15px]">
              <span className="flex items-center gap-2">
                <span className="h-0.5 w-6 bg-[#1F5BFF]" /> {t.hero.demoEu}
              </span>
              <span className="flex items-center gap-2">
                <span className="h-0.5 w-6 bg-[#EC4899]" /> {t.hero.demoAmigos}
              </span>
            </div>
          </Aparecer>
          <Aparecer atraso={0.08}>
            <div className="rounded-2xl border border-[#0F1222]/[0.08] bg-white p-3 sm:p-6">
              <RadarDemo lingua={lingua} compacto />
            </div>
          </Aparecer>
        </div>
      </section>

      {/* ÁREAS */}
      <section className="border-t border-[#0F1222]/[0.07]">
        <div className="mx-auto max-w-6xl px-5 py-20 sm:px-6 sm:py-28">
          <Aparecer className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h2 className="mr-display text-3xl font-semibold sm:text-[2.6rem]">{t.grupos.titulo}</h2>
              <p className="mt-3 max-w-lg text-[17px] text-[#0F1222]/60">{t.grupos.sub}</p>
            </div>
          </Aparecer>
          <ol className="mt-12 grid border-t border-[#0F1222]/[0.07] sm:grid-cols-2">
            {GRUPOS.map((g, i) => {
              const vazio = g.testes.length === 0;
              return (
                <li key={g.id} className={cn("flex items-baseline gap-4 border-b border-[#0F1222]/[0.07] py-5", i % 2 === 0 && "sm:pr-8", i % 2 === 1 && "sm:pl-8")}>
                  <span className="w-6 text-[13px] text-[#0F1222]/35 tabular-nums">{String(g.id).padStart(2, "0")}</span>
                  <span className={cn("flex-1 text-[17px] font-medium", vazio && "text-[#0F1222]/35")}>{vazio ? t.grupos.emBreve : g.titulo[lingua]}</span>
                  <span className="hidden text-[13px] text-[#0F1222]/40 sm:inline">
                    {vazio ? "" : g.testes.slice(0, 2).map((x) => x.traco[lingua]).join(", ")}
                  </span>
                  <span className="text-[13px] text-[#0F1222]/35 tabular-nums">{f(t.grupos.nTestes, { n: vazio ? 10 : g.testes.length })}</span>
                </li>
              );
            })}
          </ol>
        </div>
      </section>

      {/* PREÇOS */}
      <section id="precos" className="scroll-mt-20 border-t border-[#0F1222]/[0.07]">
        <div className="mx-auto max-w-6xl px-5 py-20 sm:px-6 sm:py-28">
          <Aparecer className="mb-12 max-w-2xl">
            <h2 className="mr-display text-3xl font-semibold sm:text-[2.6rem]">{t.precos.titulo}</h2>
            <p className="mt-3 text-[17px] text-[#0F1222]/60">{t.precos.sub}</p>
          </Aparecer>
          <Precos lingua={lingua} planoAtual={u?.plano ?? null} modo="landing" />
        </div>
      </section>

      {/* FAQ */}
      <section className="border-t border-[#0F1222]/[0.07]">
        <div className="mx-auto grid max-w-6xl gap-10 px-5 py-20 sm:px-6 sm:py-28 lg:grid-cols-[1fr_1.6fr]">
          <Aparecer>
            <h2 className="mr-display text-3xl font-semibold sm:text-[2.6rem]">{t.faq.titulo}</h2>
          </Aparecer>
          <Aparecer atraso={0.06}>
            <Faq itens={t.faq.itens} />
          </Aparecer>
        </div>
      </section>

      {/* CTA FINAL */}
      <section className="border-t border-[#0F1222]/[0.07]">
        <div className="mx-auto max-w-6xl px-5 py-24 sm:px-6 sm:py-32">
          <Aparecer>
            <p className={ROTULO}>Snaptie Mirrory</p>
            <h2 className="mr-display mt-3 max-w-3xl text-[2.4rem] leading-[1.05] font-semibold sm:text-6xl">{t.ctaFinal.titulo}</h2>
            <p className="mt-5 max-w-lg text-[17px] text-[#0F1222]/60">{t.ctaFinal.sub}</p>
            <Link href={ctaHref} className={cn(BTN, "mt-9 h-13 px-7 text-base")}>
              {u ? t.geral.osMeusTestes : t.ctaFinal.botao}
              <ArrowRight />
            </Link>
          </Aparecer>
        </div>
      </section>
    </div>
  );
}
