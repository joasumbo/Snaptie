"use client";

import { useRouter } from "next/navigation";
import { guardarAvaliacao } from "@/lib/mirrory/acoes";
import type { Lingua } from "@/lib/mirrory/tipos";
import { Corredor } from "./corredor";
import { msgErro } from "./erro";

export function TesteEu({
  lingua,
  testeId,
  perguntas,
  intro,
}: {
  lingua: Lingua;
  testeId: number;
  perguntas: string[];
  intro: React.ReactNode;
}) {
  const router = useRouter();
  return (
    <Corredor
      lingua={lingua}
      perguntas={perguntas}
      intro={intro}
      modo="eu"
      sairHref="/mirrory/testes"
      onConcluir={async (respostas) => {
        try {
          const r = await guardarAvaliacao({ testeId, respostas });
          if (r.erro || !r.avaliacaoId) return msgErro(r.erro ?? "interno", lingua);
          router.push(`/mirrory/resultado/${r.avaliacaoId}?novo=1`);
          return null;
        } catch {
          return msgErro("interno", lingua);
        }
      }}
    />
  );
}
