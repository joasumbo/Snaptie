import Link from "next/link";
import { ArrowRight, Clock, Lock, SkipForward } from "lucide-react";
import { cn } from "@/lib/utils";
import { grupo, teste } from "@/lib/mirrory/dados";
import { linguaAtual } from "@/lib/mirrory/lingua";
import { requireUtilizador } from "@/lib/mirrory/sessao";
import { estadoHojeSerial } from "@/lib/mirrory/consultas";
import { MIN_RESPONDIDAS } from "@/lib/mirrory/tipos";
import { T, f } from "@/lib/mirrory/textos";
import { TesteEu } from "@/components/mirrory/teste-eu";
import { EcraSimples } from "@/components/mirrory/ecra-simples";
import { AvisoDiagnostico } from "@/components/mirrory/aviso-diagnostico";
import { BTN, BTN_SEC } from "@/components/mirrory/estilos";

export const dynamic = "force-dynamic";

export default async function TestePagina({ params }: { params: Promise<{ id: string }> }) {
  const { id: idTexto } = await params;
  const id = Number(idTexto);
  const u = await requireUtilizador(`/mirrory/teste/${idTexto}`);
  const lingua = await linguaAtual();
  const t = T[lingua];
  const x = Number.isInteger(id) ? teste(id) : undefined;

  if (!x || x.perguntas.length === 0) {
    return (
      <EcraSimples titulo={t.bloqueio.inexistente}>
        <Link href="/mirrory/testes" className={BTN}>
          {t.bloqueio.voltarTestes}
        </Link>
      </EcraSimples>
    );
  }

  const estado = await estadoHojeSerial(u);
  const pode = estado.permitidos === "todos" || estado.permitidos.includes(x.id);
  if (!pode) {
    const razao = estado.restantes === 0 ? t.bloqueio.limite : !estado.escolhe ? t.bloqueio.soDoDia : t.bloqueio.naoIncluido;
    return (
      <EcraSimples
        icone={
          <span className="grid size-11 place-items-center rounded-full border border-[#0F1222]/12 bg-white text-[#0F1222]/60">
            <Lock className="size-5" />
          </span>
        }
        titulo={t.bloqueio.titulo}
        texto={razao}
      >
        <p className="-mt-3 mb-1 text-[15px] text-[#0F1222]/50">{x.titulo[lingua]}</p>
        {estado.plano !== "completo" ? (
          <Link href="/mirrory/planos" className={BTN}>
            {t.painel.verPlanos}
            <ArrowRight />
          </Link>
        ) : null}
        {!estado.escolhe && estado.testeDoDia && estado.restantes !== 0 ? (
          <Link href={`/mirrory/teste/${estado.testeDoDia}`} className={BTN_SEC}>
            {t.bloqueio.irTesteDoDia}
          </Link>
        ) : null}
        <Link href="/mirrory/testes" className="mt-1 text-sm text-[#0F1222]/55 underline-offset-4 hover:text-[#0F1222] hover:underline">
          {t.bloqueio.voltarTestes}
        </Link>
      </EcraSimples>
    );
  }

  const g = grupo(x.grupo);
  const intro = (
    <div>
      <p className="text-[15px] text-[#0F1222]/50">{g?.titulo[lingua]}</p>
      <h1 className="mr-display mt-3 text-[2.4rem] leading-[1.08] font-semibold text-balance sm:text-[3.2rem]">{x.titulo[lingua]}</h1>
      <p className="mt-4 max-w-xl text-[18px] leading-relaxed text-[#0F1222]/65">{x.descricao[lingua]}</p>
      <ul className="mt-7 space-y-2.5 text-[15px] text-[#0F1222]/60">
        <li className="flex items-center gap-2.5">
          <Clock className="size-4 text-[#1F5BFF]" /> {t.corredor.perguntas}
        </li>
        <li className="flex items-start gap-2.5">
          <SkipForward className="mt-0.5 size-4 shrink-0 text-[#1F5BFF]" /> {f(t.corredor.podesSaltar, { min: MIN_RESPONDIDAS })}
        </li>
      </ul>
      <p className="mt-5 max-w-xl text-[15px] leading-relaxed text-[#0F1222]/50">{t.corredor.honesto}</p>
      {x.grupo === 7 ? (
        <div className="mt-6 max-w-xl">
          <AvisoDiagnostico lingua={lingua} />
        </div>
      ) : null}
    </div>
  );

  return <TesteEu lingua={lingua} testeId={x.id} perguntas={x.perguntas.map((p) => p.eu[lingua])} intro={intro} />;
}
