"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

// Peças comuns aos elementos de Diversão da página pública.

// Fala com /api/diversao/<id>. Devolve os dados ou lança o erro do servidor.
export async function pedirDiversao<T>(blockId: string, codigo: string | undefined, acao: string, extra: Record<string, unknown> = {}): Promise<T> {
  const r = await fetch(`/api/diversao/${blockId}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ acao, codigo, ...extra }),
  });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error((d as { erro?: string }).erro || "Erro.");
  return d as T;
}

// O identificador deste aparelho, para "um voto por pessoa" e "uma volta por
// pessoa". Fica no browser; sem ele, gera-se um novo de cada vez.
export function useVotante(): string | null {
  const [id, setId] = useState<string | null>(null);
  useEffect(() => {
    let v: string | null = null;
    try {
      v = localStorage.getItem("snaptie-votante");
    } catch {}
    if (!v || !/^[A-Za-z0-9_-]{16,64}$/.test(v)) {
      const bytes = new Uint8Array(18);
      crypto.getRandomValues(bytes);
      v = btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
      try {
        localStorage.setItem("snaptie-votante", v);
      } catch {}
    }
    setId(v);
  }, []);
  return id;
}

// O nome do jogador, lembrado para o próximo jogo.
export function useNomeJogador(): [string, (n: string) => void] {
  const [nome, setNome] = useState("");
  useEffect(() => {
    try {
      setNome(localStorage.getItem("snaptie-jogador") ?? "");
    } catch {}
  }, []);
  return [
    nome,
    (n: string) => {
      setNome(n);
      try {
        localStorage.setItem("snaptie-jogador", n);
      } catch {}
    },
  ];
}

export function Cartao({ titulo, children, className }: { titulo?: string; children: React.ReactNode; className?: string }) {
  return (
    <div className={cn("rounded-xl border bg-white p-4 text-zinc-900", className)}>
      {titulo ? <div className="mb-3 text-center font-semibold">{titulo}</div> : null}
      {children}
    </div>
  );
}

export function Botao({
  cor,
  className,
  children,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { cor: string }) {
  return (
    <button
      type="button"
      {...props}
      style={{ backgroundColor: cor, ...props.style }}
      className={cn(
        "flex h-11 w-full items-center justify-center gap-2 rounded-lg px-4 text-sm font-semibold text-white transition hover:opacity-90 disabled:opacity-50",
        className,
      )}
    >
      {children}
    </button>
  );
}

export function BotaoSecundario({ className, children, ...props }: React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type="button"
      {...props}
      className={cn("flex h-10 w-full items-center justify-center gap-2 rounded-lg border px-4 text-sm font-medium text-zinc-700 hover:bg-zinc-50", className)}
    >
      {children}
    </button>
  );
}

export function APreparar({ texto }: { texto: string }) {
  return (
    <div className="flex items-center justify-center gap-2 py-6 text-sm text-zinc-500">
      <Loader2 className="size-4 animate-spin" />
      {texto}
    </div>
  );
}

// No fim de um jogo: o nome para o ranking e enviar.
export function GuardarPontuacao({
  pontos,
  cor,
  onGuardar,
}: {
  pontos: number;
  cor: string;
  onGuardar: (nome: string) => Promise<void>;
}) {
  const t = useTranslations("Diversao");
  const [nome, setNome] = useNomeJogador();
  const [estado, setEstado] = useState<"livre" | "a_enviar" | "feito">("livre");
  const [erro, setErro] = useState<string | null>(null);
  if (estado === "feito") return <p className="text-center text-sm text-emerald-700">{t("savedScore")}</p>;
  return (
    <form
      className="mt-3 flex gap-2"
      onSubmit={async (e) => {
        e.preventDefault();
        setEstado("a_enviar");
        setErro(null);
        try {
          await onGuardar(nome.trim());
          setEstado("feito");
        } catch (er) {
          setErro(er instanceof Error ? er.message : "Erro.");
          setEstado("livre");
        }
      }}
    >
      <input
        value={nome}
        onChange={(e) => setNome(e.target.value.slice(0, 24))}
        placeholder={t("yourName")}
        aria-label={t("yourName")}
        className="h-10 min-w-0 flex-1 rounded-lg border px-3 text-sm outline-none focus:border-zinc-900"
      />
      <button
        type="submit"
        disabled={estado === "a_enviar"}
        style={{ backgroundColor: cor }}
        className="h-10 shrink-0 rounded-lg px-4 text-sm font-semibold text-white disabled:opacity-50"
      >
        {t("saveScore", { pontos })}
      </button>
      {erro ? <p className="text-xs text-red-600">{erro}</p> : null}
    </form>
  );
}
