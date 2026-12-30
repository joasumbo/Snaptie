import Link from "next/link";
import { linguaAtual } from "@/lib/mirrory/lingua";
import { T } from "@/lib/mirrory/textos";
import { CartaoAuth } from "@/components/mirrory/cartao-auth";
import { FormAuth } from "@/components/mirrory/form-auth";

export const metadata = { title: "Recuperar acesso" };

export default async function Recuperar() {
  const lingua = await linguaAtual();
  const t = T[lingua].auth;
  return (
    <CartaoAuth
      titulo={t.recuperarTitulo}
      sub={t.recuperarSub}
      rodape={
        <Link href="/mirrory/entrar" className="font-medium text-[#0F1222] underline underline-offset-4 hover:text-[#1F5BFF]">
          {t.voltarEntrar}
        </Link>
      }
    >
      <FormAuth modo="recuperar" lingua={lingua} />
    </CartaoAuth>
  );
}
