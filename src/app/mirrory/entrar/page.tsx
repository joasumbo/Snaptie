import Link from "next/link";
import { redirect } from "next/navigation";
import { linguaAtual } from "@/lib/mirrory/lingua";
import { getUtilizador, proximoSeguro } from "@/lib/mirrory/sessao";
import { T } from "@/lib/mirrory/textos";
import { CartaoAuth } from "@/components/mirrory/cartao-auth";
import { FormAuth } from "@/components/mirrory/form-auth";

export const metadata = { title: "Entrar" };

export default async function Entrar({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams;
  const proximo = proximoSeguro(next, "/mirrory/testes");
  if (await getUtilizador()) redirect(proximo);
  const lingua = await linguaAtual();
  const t = T[lingua].auth;
  return (
    <CartaoAuth
      titulo={t.entrarTitulo}
      sub={t.entrarSub}
      rodape={
        <>
          {t.semConta}{" "}
          <Link href={`/mirrory/registar${next ? `?next=${encodeURIComponent(proximo)}` : ""}`} className="font-medium text-[#0F1222] underline underline-offset-4 hover:text-[#1F5BFF]">
            {t.criarConta}
          </Link>
        </>
      }
    >
      <FormAuth modo="entrar" lingua={lingua} proximo={proximo} />
    </CartaoAuth>
  );
}
