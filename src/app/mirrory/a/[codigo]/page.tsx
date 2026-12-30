import type { Metadata } from "next";
import Link from "next/link";
import { Clock, EyeOff, Link2Off, UserX } from "lucide-react";
import { teste } from "@/lib/mirrory/dados";
import { linguaAtual } from "@/lib/mirrory/lingua";
import { convite } from "@/lib/mirrory/consultas";
import { T, f } from "@/lib/mirrory/textos";
import { TesteAmigo } from "@/components/mirrory/teste-amigo";
import { EcraSimples } from "@/components/mirrory/ecra-simples";
import { AvisoDiagnostico } from "@/components/mirrory/aviso-diagnostico";
import { BTN } from "@/components/mirrory/estilos";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ codigo: string }> }): Promise<Metadata> {
  const { codigo } = await params;
  const [c, lingua] = await Promise.all([convite(codigo), linguaAtual()]);
  if (!c) return { title: "Snaptie Mirrory" };
  const titulo = f(T[lingua].amigo.introTitulo, { nome: c.nome });
  return { title: titulo, openGraph: { title: titulo, description: T[lingua].geral.tagline } };
}

export default async function Amigo({ params }: { params: Promise<{ codigo: string }> }) {
  const { codigo } = await params;
  const [c, lingua] = await Promise.all([convite(codigo), linguaAtual()]);
  const t = T[lingua];
  const x = c ? teste(c.testeId) : undefined;

  if (!c || !x) {
    return (
      <EcraSimples
        icone={
          <span className="grid size-11 place-items-center rounded-full border border-[#0F1222]/12 bg-white text-[#0F1222]/55">
            <Link2Off className="size-5" />
          </span>
        }
        titulo={t.amigo.invalido}
        texto={t.amigo.invalidoSub}
      >
        <Link href="/mirrory" className={BTN}>
          {t.geral.inicio}
        </Link>
      </EcraSimples>
    );
  }

  const nome = c.nome || "?";
  const intro = (
    <div>
      <p className="flex items-center gap-2 text-[15px] text-[#0F1222]/50">
        <span className="size-2 rounded-full bg-[#EC4899]" />
        {f(t.amigo.selo, { nome })}
      </p>
      <h1 className="mr-display mt-3 text-[2.4rem] leading-[1.08] font-semibold text-balance sm:text-[3.2rem]">{f(t.amigo.introTitulo, { nome })}</h1>
      <p className="mt-4 max-w-xl text-[18px] leading-relaxed text-[#0F1222]/65">{f(t.amigo.introSub, { nome })}</p>
      <ul className="mt-7 space-y-2.5 text-[15px] text-[#0F1222]/60">
        <li className="flex items-center gap-2.5">
          <EyeOff className="size-4 text-[#EC4899]" /> {f(t.amigo.anonimato[0], { nome })}
        </li>
        <li className="flex items-center gap-2.5">
          <UserX className="size-4 text-[#EC4899]" /> {t.amigo.anonimato[1]}
        </li>
        <li className="flex items-center gap-2.5">
          <Clock className="size-4 text-[#EC4899]" /> {t.amigo.anonimato[2]}
        </li>
      </ul>
      {c.nAmigos >= 2 ? <p className="mt-5 text-[13px] text-[#0F1222]/40">{f(t.amigo.respostasAte, { n: c.nAmigos })}</p> : null}
      {x.grupo === 7 ? (
        <div className="mt-6 max-w-xl">
          <AvisoDiagnostico lingua={lingua} />
        </div>
      ) : null}
    </div>
  );

  return (
    <TesteAmigo
      lingua={lingua}
      codigo={codigo}
      nome={nome}
      perguntas={x.perguntas.map((p) => p.outro[lingua].replaceAll("{nome}", nome))}
      intro={intro}
    />
  );
}
