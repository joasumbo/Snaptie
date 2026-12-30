import type { Metadata, Viewport } from "next";
import { Comfortaa, Outfit } from "next/font/google";
import { cn } from "@/lib/utils";
import { linguaAtual } from "@/lib/mirrory/lingua";
import { getUtilizador } from "@/lib/mirrory/sessao";
import { T } from "@/lib/mirrory/textos";
import { Cabecalho } from "@/components/mirrory/cabecalho";
import { Rodape } from "@/components/mirrory/rodape";
import { ProvedorMovimento } from "@/components/mirrory/animacoes";
import "./mirrory.css";

const outfit = Outfit({ subsets: ["latin"], variable: "--font-mirrory-display", weight: ["400", "500", "600", "700", "800"] });
const comfortaa = Comfortaa({ subsets: ["latin"], variable: "--font-mirrory-logo", weight: ["700"] });

export const metadata: Metadata = {
  title: { default: "Snaptie Mirrory", template: "%s | Snaptie Mirrory" },
  description: "See yourself. Discover how others see you.",
  robots: { index: false, follow: false },
  openGraph: { title: "Snaptie Mirrory", description: "See yourself. Discover how others see you.", siteName: "Snaptie Mirrory" },
};

export const viewport: Viewport = { themeColor: "#ffffff" };

export default async function MirroryLayout({ children }: { children: React.ReactNode }) {
  const [lingua, u] = await Promise.all([linguaAtual(), getUtilizador()]);
  return (
    <div lang={lingua} className={cn("mirrory relative flex min-h-dvh flex-col", outfit.variable, comfortaa.variable)}>
      <a
        href="#mr-conteudo"
        className="sr-only z-[70] rounded-full bg-white px-4 py-2 text-sm font-semibold shadow focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
      >
        {T[lingua].geral.continuar}
      </a>
      <ProvedorMovimento>
        <Cabecalho lingua={lingua} nome={u?.nome ?? null} />
        <main id="mr-conteudo" className="relative flex-1">
          {children}
        </main>
        <Rodape lingua={lingua} />
      </ProvedorMovimento>
    </div>
  );
}
