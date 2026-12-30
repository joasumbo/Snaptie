import { Check, ShieldCheck } from "lucide-react";
import { linguaAtual } from "@/lib/mirrory/lingua";
import { getUtilizador } from "@/lib/mirrory/sessao";
import { precoUpgrade } from "@/lib/mirrory/tipos";
import { T, euros, f } from "@/lib/mirrory/textos";
import { Aparecer } from "@/components/mirrory/animacoes";
import { Precos } from "@/components/mirrory/precos";
import { Faq } from "@/components/mirrory/faq";

export const metadata = { title: "Planos" };
export const dynamic = "force-dynamic";

export default async function Planos({ searchParams }: { searchParams: Promise<{ payment_intent?: string }> }) {
  const [{ payment_intent }, lingua, u] = await Promise.all([searchParams, linguaAtual(), getUtilizador()]);
  const t = T[lingua];
  const upgrade = u?.plano === "intermedio" ? precoUpgrade("intermedio", "completo") : null;
  return (
    <div>
      <div className="mx-auto max-w-5xl px-5 pt-10 pb-24 sm:px-6 sm:pt-14">
        <Aparecer className="max-w-2xl">
          <h1 className="mr-display text-4xl font-semibold sm:text-5xl">{t.planos.titulo}</h1>
          <p className="mt-3 text-lg text-[#0F1222]/60">{t.planos.sub}</p>
          {upgrade ? (
            <p className="mt-5 inline-block rounded-full border border-[#0F1222]/12 bg-white px-4 py-2 text-sm font-medium">
              {f(t.precos.upgradeNota, { preco: euros(upgrade, lingua) })}
            </p>
          ) : null}
        </Aparecer>
        <div className="mt-12">
          <Precos lingua={lingua} planoAtual={u?.plano ?? null} modo="comprar" retornoPi={payment_intent ?? null} />
        </div>
        <Aparecer className="mt-10 flex flex-wrap items-center gap-x-6 gap-y-2 text-sm text-[#0F1222]/55">
          <ShieldCheck className="size-4 text-[#0F1222]/45" />
          {t.planos.condicoes.map((c) => (
            <span key={c} className="inline-flex items-center gap-1.5">
              <Check className="size-3.5 text-[#0F1222]/40" /> {c}
            </span>
          ))}
        </Aparecer>
        <div className="mt-16 max-w-3xl">
          <Faq itens={t.faq.itens.filter((_, i) => i === 3 || i === 1)} />
        </div>
      </div>
    </div>
  );
}
