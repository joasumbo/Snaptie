import Link from "next/link";
import type { Lingua } from "@/lib/mirrory/tipos";
import { T } from "@/lib/mirrory/textos";
import { Logo } from "./logo";

export function Rodape({ lingua }: { lingua: Lingua }) {
  const g = T[lingua].geral;
  return (
    <footer className="border-t border-[#0F1222]/[0.07]">
      <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-5 py-8 text-center sm:flex-row sm:text-left">
        <Link href="/mirrory" className="mr-foco rounded-lg">
          <Logo />
        </Link>
        <div className="space-y-1 text-xs text-[#0F1222]/50">
          <p>{g.rodape}</p>
          <p>{g.privacidade}</p>
        </div>
      </div>
    </footer>
  );
}
