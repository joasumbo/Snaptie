"use client";

import { useEffect, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Search, X } from "lucide-react";
import { campoClasse } from "./ui";
import { cn } from "@/lib/utils";

export type Filtro = { nome: string; rotulo: string; opcoes: { valor: string; nome: string }[] };

// Pesquisa e filtros guardados no endereço, para se poder partilhar e voltar.
export function Filtros({ filtros, placeholder = "Procurar…" }: { filtros: Filtro[]; placeholder?: string }) {
  const router = useRouter();
  const caminho = usePathname();
  const params = useSearchParams();
  const [q, setQ] = useState(params.get("q") ?? "");

  function mudar(nome: string, valor: string) {
    const p = new URLSearchParams(params.toString());
    if (valor) p.set(nome, valor);
    else p.delete(nome);
    p.delete("pagina");
    router.replace(`${caminho}?${p.toString()}`, { scroll: false });
  }

  useEffect(() => {
    const t = setTimeout(() => {
      if ((params.get("q") ?? "") !== q) mudar("q", q.trim());
    }, 350);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q]);

  const ativos = filtros.filter((f) => params.get(f.nome)).length + (params.get("q") ? 1 : 0) + (params.get("pesquisa") ? 1 : 0);

  return (
    <div className="flex flex-wrap items-center gap-2">
      <div className="relative min-w-56 flex-1">
        <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={placeholder} className={cn(campoClasse, "pl-9")} />
      </div>
      {filtros.map((f) => (
        <select key={f.nome} value={params.get(f.nome) ?? ""} onChange={(e) => mudar(f.nome, e.target.value)} className={cn(campoClasse, "w-auto min-w-36")}>
          <option value="">{f.rotulo}</option>
          {f.opcoes.map((o) => (
            <option key={o.valor} value={o.valor}>
              {o.nome}
            </option>
          ))}
        </select>
      ))}
      {ativos ? (
        <button
          type="button"
          onClick={() => {
            setQ("");
            router.replace(caminho, { scroll: false });
          }}
          className="flex h-9 items-center gap-1 rounded-lg px-3 text-sm text-muted-foreground transition hover:bg-muted hover:text-foreground"
        >
          <X className="size-4" /> Limpar
        </button>
      ) : null}
    </div>
  );
}
