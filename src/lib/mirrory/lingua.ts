import "server-only";

import { cookies, headers } from "next/headers";
import { getUtilizador } from "./sessao";
import { eLingua, LINGUAS, type Lingua } from "./tipos";

export const COOKIE_LINGUA = "mirrory_lingua";

// A língua de quem está a ver: a que escolheu (cookie), a da conta, a do
// browser, e por fim português.
export async function linguaAtual(): Promise<Lingua> {
  const c = (await cookies()).get(COOKIE_LINGUA)?.value;
  if (eLingua(c)) return c;
  const u = await getUtilizador();
  if (u) return u.lingua;
  return linguaDoBrowser((await headers()).get("accept-language"));
}

export function linguaDoBrowser(cabecalho: string | null): Lingua {
  const pedidas = (cabecalho ?? "")
    .split(",")
    .map((p) => {
      const [tag, ...params] = p.trim().toLowerCase().split(";");
      const q = Number(params.find((x) => x.trim().startsWith("q="))?.split("=")[1] ?? 1);
      return { l: tag.slice(0, 2), q: Number.isFinite(q) ? q : 0 };
    })
    .sort((a, b) => b.q - a.q);
  const achada = pedidas.find((p) => (LINGUAS as readonly string[]).includes(p.l));
  return achada ? (achada.l as Lingua) : "pt";
}
