"use client";

import { useEffect, useState } from "react";
import { Check, Copy, MessageCircle, Share2 } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { MIN_AMIGOS, type Lingua } from "@/lib/mirrory/tipos";
import { T, f } from "@/lib/mirrory/textos";
import { BTN, BTN_SEC } from "./estilos";

// Convite simples: progresso dos amigos, campo com o link, copiar, WhatsApp,
// partilhar e um lembrete (o Pedro quer que a app insista, mas com calma).
export function Convite({ lingua, codigo, titulo, nAmigos }: { lingua: Lingua; codigo: string; titulo: string; nAmigos: number }) {
  const t = T[lingua].resultado;
  const [origem, setOrigem] = useState("https://mysnaptie.com");
  const [copiado, setCopiado] = useState(false);
  const [podePartilhar, setPodePartilhar] = useState(false);

  useEffect(() => {
    setOrigem(window.location.origin);
    setPodePartilhar(typeof navigator.share === "function");
  }, []);

  const link = `${origem}/mirrory/a/${codigo}`;
  const faltam = Math.max(0, MIN_AMIGOS - nAmigos);
  const texto = f(t.textoPartilha, { titulo });
  const lembrete = f(t.textoLembrar, { link });
  const dica = t.insistir[Math.min(nAmigos, t.insistir.length - 1)];

  async function copiar() {
    try {
      await navigator.clipboard.writeText(link);
      setCopiado(true);
      toast.success(t.copiado);
      window.setTimeout(() => setCopiado(false), 1800);
    } catch {
      toast.error(link);
    }
  }

  async function partilhar() {
    try {
      await navigator.share({ title: "Snaptie Mirrory", text: texto, url: link });
    } catch {}
  }

  return (
    <section id="convidar" className="scroll-mt-24 rounded-2xl border border-[#0F1222]/[0.08] bg-white p-6 sm:p-8">
      <h2 className="mr-display text-2xl font-semibold sm:text-[1.75rem]">{t.conviteTitulo}</h2>
      <p className="mt-2 max-w-xl text-[15px] leading-relaxed text-[#0F1222]/60">{t.conviteSub}</p>

      {/* progresso */}
      <div className="mt-6 flex items-center gap-4">
        <div className="flex gap-1.5" aria-hidden>
          {Array.from({ length: MIN_AMIGOS }, (_, i) => (
            <span key={i} className={cn("h-1.5 w-10 rounded-full", i < nAmigos ? "bg-[#EC4899]" : "bg-[#0F1222]/10")} />
          ))}
        </div>
        <p className="text-sm text-[#0F1222]/65">
          {faltam === 0 ? f(t.nAmigos, { n: nAmigos }) : faltam === 1 ? t.faltam1 : f(t.faltam, { n: faltam })}
        </p>
      </div>

      {/* link */}
      <div className="mt-6 flex flex-col gap-2 sm:flex-row">
        <label className="sr-only" htmlFor="mr-link">
          {t.copiar}
        </label>
        <input
          id="mr-link"
          readOnly
          value={link}
          onFocus={(e) => e.currentTarget.select()}
          className="h-12 min-w-0 flex-1 rounded-xl border border-[#0F1222]/12 bg-[#FAFAF7] px-4 font-mono text-[13px] text-[#0F1222]/70 outline-none focus:border-[#0F1222]/40"
        />
        <button type="button" onClick={copiar} className={cn(BTN, "shrink-0")}>
          {copiado ? <Check /> : <Copy />}
          {copiado ? t.copiado : t.copiar}
        </button>
      </div>
      <div className="mt-2 flex flex-wrap gap-2">
        <a href={`https://wa.me/?text=${encodeURIComponent(`${texto} ${link}`)}`} target="_blank" rel="noopener noreferrer" className={cn(BTN_SEC, "h-11 px-4")}>
          <MessageCircle className="text-[#25D366]" />
          {t.whatsapp}
        </a>
        {podePartilhar ? (
          <button type="button" onClick={partilhar} className={cn(BTN_SEC, "h-11 px-4")}>
            <Share2 />
            {t.partilhar}
          </button>
        ) : null}
      </div>

      {/* lembrete */}
      <div className="mt-6 flex flex-col gap-3 border-t border-[#0F1222]/[0.07] pt-5 sm:flex-row sm:items-center sm:justify-between">
        <p className="max-w-md text-sm leading-relaxed text-[#0F1222]/55">{dica}</p>
        <a
          href={`https://wa.me/?text=${encodeURIComponent(lembrete)}`}
          target="_blank"
          rel="noopener noreferrer"
          className="mr-foco inline-flex shrink-0 items-center gap-1.5 rounded-md text-sm font-medium underline underline-offset-4 hover:text-[#db2777]"
        >
          {t.lembrar}
        </a>
      </div>
    </section>
  );
}
