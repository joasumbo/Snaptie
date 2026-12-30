import Link from "next/link";
import { redirect } from "next/navigation";
import { linguaAtual } from "@/lib/mirrory/lingua";
import { getUtilizador, proximoSeguro } from "@/lib/mirrory/sessao";
import { T } from "@/lib/mirrory/textos";
import { CartaoAuth } from "@/components/mirrory/cartao-auth";
import { FormAuth } from "@/components/mirrory/form-auth";

export const metadata = { title: "Criar conta" };

export default async function Registar({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams;
  const proximo = proximoSeguro(next, "/mirrory/testes");
  if (await getUtilizador()) redirect(proximo);
  const lingua = await linguaAtual();
  const t = T[lingua].auth;
  return (
    <CartaoAuth
      titulo={t.registarTitulo}
      sub={t.registarSub}
      rodape={
        <>
          {t.temConta}{" "}
          <Link href={`/mirrory/entrar${next ? `?next=${encodeURIComponent(proximo)}` : ""}`} className="font-medium text-[#0F1222] underline underline-offset-4 hover:text-[#1F5BFF]">
            {T[lingua].geral.entrar}
          </Link>
        </>
      }
    >
      <FormAuth modo="registar" lingua={lingua} proximo={proximo} />
    </CartaoAuth>
  );
}
