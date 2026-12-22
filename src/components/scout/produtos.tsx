"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { toast } from "sonner";
import { AlertTriangle, CheckCircle2, ChevronDown, Loader2, Pencil, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { apagarProduto, guardarProduto, type ProdutoForm } from "@/app/dashboard/scout/acoes";
import { Etiqueta, areaClasse, campoClasse } from "./ui";
import { cn } from "@/lib/utils";

export type ProdutoVista = ProdutoForm & { id: string; oportunidades: number; qualificadas: number; ganhas: number };

const VAZIO: ProdutoForm = {
  nome: "",
  categoria: "",
  descricao: "",
  problema: "",
  clienteIdeal: "",
  sinaisCompat: "",
  sinaisIncompat: "",
  modeloComercial: "",
  precoReferencia: "",
  ativo: true,
  confirmado: true,
};

const CAMPOS: { k: keyof ProdutoForm; rotulo: string; ajuda: string; area?: boolean }[] = [
  { k: "descricao", rotulo: "O que é", ajuda: "Explique o produto como a um cliente.", area: true },
  { k: "problema", rotulo: "Problema que resolve", ajuda: "Que dor ou oportunidade do cliente ataca.", area: true },
  { k: "clienteIdeal", rotulo: "Cliente ideal", ajuda: "Que tipo de empresa compra isto.", area: true },
  { k: "sinaisCompat", rotulo: "Sinais de que encaixa", ajuda: "O que, numa empresa, indica que precisa disto.", area: true },
  { k: "sinaisIncompat", rotulo: "Sinais de que não encaixa", ajuda: "O que exclui uma empresa.", area: true },
  { k: "modeloComercial", rotulo: "Modelo comercial", ajuda: "Venda única, assinatura, por unidade…" },
  { k: "precoReferencia", rotulo: "Preço de referência", ajuda: "Ajuda a estimar o valor de cada oportunidade." },
];

function Formulario({ inicial, aoFechar }: { inicial: ProdutoForm; aoFechar: () => void }) {
  const router = useRouter();
  const [aGuardar, iniciar] = useTransition();
  const [f, setF] = useState<ProdutoForm>(inicial);
  const mudar = <K extends keyof ProdutoForm>(k: K, v: ProdutoForm[K]) => setF((x) => ({ ...x, [k]: v }));

  return (
    <motion.form
      initial={{ opacity: 0, height: 0 }}
      animate={{ opacity: 1, height: "auto" }}
      exit={{ opacity: 0, height: 0 }}
      className="overflow-hidden"
      onSubmit={(e) => {
        e.preventDefault();
        iniciar(async () => {
          const r = await guardarProduto(f);
          if (!r.ok) return void toast.error(r.message);
          toast.success("Produto guardado. As próximas avaliações já o usam.");
          aoFechar();
          router.refresh();
        });
      }}
    >
      <div className="grid gap-3 pt-4 sm:grid-cols-2">
        <label className="space-y-1">
          <span className="text-xs font-medium text-muted-foreground">Nome</span>
          <input required value={f.nome} onChange={(e) => mudar("nome", e.target.value)} className={campoClasse} />
        </label>
        <label className="space-y-1">
          <span className="text-xs font-medium text-muted-foreground">Categoria</span>
          <input required value={f.categoria} onChange={(e) => mudar("categoria", e.target.value)} className={campoClasse} />
        </label>
        {CAMPOS.map((c) => (
          <label key={c.k} className={cn("space-y-1", c.area && "sm:col-span-2")}>
            <span className="text-xs font-medium text-muted-foreground">
              {c.rotulo} <span className="font-normal opacity-70">· {c.ajuda}</span>
            </span>
            {c.area ? (
              <textarea value={f[c.k] as string} onChange={(e) => mudar(c.k, e.target.value as never)} className={areaClasse} rows={3} />
            ) : (
              <input value={f[c.k] as string} onChange={(e) => mudar(c.k, e.target.value as never)} className={campoClasse} />
            )}
          </label>
        ))}
        <div className="flex flex-wrap items-center gap-4 sm:col-span-2">
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={f.ativo} onChange={(e) => mudar("ativo", e.target.checked)} className="size-4 accent-primary" />
            Ativo (o Scout avalia empresas para este produto)
          </label>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={f.confirmado} onChange={(e) => mudar("confirmado", e.target.checked)} className="size-4 accent-primary" />
            Descrição revista
          </label>
          <div className="ml-auto flex gap-2">
            <Button type="button" variant="ghost" onClick={aoFechar}>
              Cancelar
            </Button>
            <Button type="submit" disabled={aGuardar}>
              {aGuardar ? <Loader2 className="animate-spin" /> : null} Guardar
            </Button>
          </div>
        </div>
      </div>
    </motion.form>
  );
}

export function NovoProduto() {
  const [aberto, setAberto] = useState(false);
  return (
    <div className="rounded-xl border border-dashed bg-card/50 p-4">
      {!aberto ? (
        <button type="button" onClick={() => setAberto(true)} className="flex w-full items-center justify-center gap-2 text-sm font-medium text-muted-foreground transition hover:text-primary">
          <Plus className="size-4" /> Adicionar produto
        </button>
      ) : (
        <>
          <h3 className="font-semibold">Novo produto</h3>
          <AnimatePresence>
            <Formulario inicial={VAZIO} aoFechar={() => setAberto(false)} />
          </AnimatePresence>
        </>
      )}
    </div>
  );
}

export function CartaoProduto({ p }: { p: ProdutoVista }) {
  const router = useRouter();
  const [aberto, setAberto] = useState(false);
  const [aEditar, setAEditar] = useState(false);
  const [aApagar, iniciar] = useTransition();

  return (
    <div className={cn("rounded-xl border bg-card p-4 shadow-sm transition", !p.ativo && "opacity-60")}>
      <div className="flex flex-wrap items-start gap-3">
        <button type="button" onClick={() => setAberto((a) => !a)} className="min-w-0 flex-1 text-left">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-semibold">{p.nome}</span>
            <span className="text-xs text-muted-foreground">{p.categoria}</span>
            {!p.ativo ? <Etiqueta cor="bg-zinc-100 text-zinc-600">Inativo</Etiqueta> : null}
            {p.confirmado ? (
              <CheckCircle2 className="size-4 text-emerald-600" aria-label="Descrição revista" />
            ) : (
              <Etiqueta cor="bg-amber-100 text-amber-800">
                <AlertTriangle className="mr-1 inline size-3" />
                Descrição por rever
              </Etiqueta>
            )}
          </div>
          <p className={cn("mt-1 text-sm text-muted-foreground", !aberto && "line-clamp-2")}>{p.descricao}</p>
        </button>
        <div className="flex items-center gap-4 text-center text-xs text-muted-foreground">
          <div>
            <div className="text-lg font-semibold text-foreground">{p.oportunidades}</div>
            oportunidades
          </div>
          <div>
            <div className="text-lg font-semibold text-foreground">{p.qualificadas}</div>
            qualificadas
          </div>
          <div>
            <div className="text-lg font-semibold text-emerald-700">{p.ganhas}</div>
            vendas
          </div>
        </div>
        <div className="flex gap-1">
          <Button variant="ghost" size="icon" onClick={() => setAEditar((a) => !a)} aria-label="Editar">
            <Pencil />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            disabled={aApagar}
            aria-label="Apagar"
            onClick={() => {
              if (!confirm(`Apagar "${p.nome}"? Se tiver oportunidades em curso fica só desativado.`)) return;
              iniciar(async () => {
                const r = await apagarProduto(p.id);
                if (r.ok) toast.success("Produto apagado.");
                else toast.message(r.message);
                router.refresh();
              });
            }}
          >
            <Trash2 />
          </Button>
          <Button variant="ghost" size="icon" onClick={() => setAberto((a) => !a)} aria-label="Detalhes">
            <ChevronDown className={cn("transition", aberto && "rotate-180")} />
          </Button>
        </div>
      </div>
      <AnimatePresence initial={false}>
        {aberto && !aEditar ? (
          <motion.dl initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }} className="grid gap-3 overflow-hidden pt-4 text-sm sm:grid-cols-2">
            {CAMPOS.slice(1).map((c) => (
              <div key={c.k}>
                <dt className="text-xs font-medium text-muted-foreground">{c.rotulo}</dt>
                <dd className="mt-0.5 whitespace-pre-line">{(p[c.k] as string) || <span className="italic text-muted-foreground/70">Por preencher</span>}</dd>
              </div>
            ))}
          </motion.dl>
        ) : null}
        {aEditar ? <Formulario key="f" inicial={p} aoFechar={() => setAEditar(false)} /> : null}
      </AnimatePresence>
    </div>
  );
}
