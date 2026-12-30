import { linguaAtual } from "@/lib/mirrory/lingua";
import { T } from "@/lib/mirrory/textos";
import { CartaoAuth } from "@/components/mirrory/cartao-auth";
import { FormAuth } from "@/components/mirrory/form-auth";

export const metadata = { title: "Nova palavra-passe" };

export default async function Redefinir({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const lingua = await linguaAtual();
  const t = T[lingua].auth;
  return (
    <CartaoAuth titulo={t.redefinirTitulo} sub={t.redefinirSub}>
      <FormAuth modo="redefinir" lingua={lingua} token={token} />
    </CartaoAuth>
  );
}
