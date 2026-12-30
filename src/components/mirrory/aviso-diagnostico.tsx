import { Info } from "lucide-react";
import type { Lingua } from "@/lib/mirrory/tipos";
import { T } from "@/lib/mirrory/textos";

// Aviso suave do grupo 7 (tendências de autismo, PHDA, ansiedade...).
export function AvisoDiagnostico({ lingua }: { lingua: Lingua }) {
  const t = T[lingua].corredor;
  return (
    <div className="flex gap-3 rounded-xl border border-[#0F1222]/10 bg-white p-4 text-left">
      <Info className="mt-0.5 size-4.5 shrink-0 text-[#1F5BFF]" />
      <div>
        <p className="text-sm font-medium">{t.aviso7Titulo}</p>
        <p className="mt-1 text-sm leading-relaxed text-[#0F1222]/60">{t.aviso7}</p>
      </div>
    </div>
  );
}
