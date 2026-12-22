"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { toast } from "sonner";
import { Loader2, Plus, RefreshCw, Search, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { adicionarEmpresa, maisResultados, novaPesquisa } from "@/app/dashboard/scout/acoes";
import { PAISES, SETORES_SUGERIDOS } from "@/lib/scout/tipos";
import { areaClasse, campoClasse } from "./ui";
import { cn } from "@/lib/utils";

function Campo({ rotulo, children, className }: { rotulo: string; children: React.ReactNode; className?: string }) {
  return (
    <label className={cn("block space-y-1", className)}>
      <span className="text-xs font-medium text-muted-foreground">{rotulo}</span>
      {children}
    </label>
  );
}

export function NovaPesquisa() {
  const router = useRouter();
  const [aGuardar, iniciar] = useTransition();
  const [pais, setPais] = useState("PT");
  const [regiao, setRegiao] = useState("");
  const [cidade, setCidade] = useState("");
  const [setor, setSetor] = useState("");
  const [livre, setLivre] = useState(false);
  const [consulta, setConsulta] = useState("");

  function enviar(e: React.FormEvent) {
    e.preventDefault();
    iniciar(async () => {
      const r = await novaPesquisa({ pais, regiao, cidade, setor: livre ? "" : setor, consulta });
      if (!r.ok) return void toast.error(r.message);
      toast.success("Pesquisa na fila. O Scout começa já.");
      setCidade("");
      setSetor("");
      setConsulta("");
      router.refresh();
    });
  }

  return (
    <form onSubmit={enviar} className="space-y-4">
      <div className="flex flex-wrap gap-2">
        {Object.entries(PAISES).map(([codigo, p]) => (
          <button
            key={codigo}
            type="button"
            onClick={() => setPais(codigo)}
            className={cn("relative rounded-lg border px-4 py-2 text-sm font-medium transition", pais === codigo ? "border-transparent text-primary-foreground" : "hover:bg-muted")}
          >
            {pais === codigo ? <motion.span layoutId="pais-escolhido" className="absolute inset-0 rounded-lg bg-primary" transition={{ type: "spring", stiffness: 400, damping: 32 }} /> : null}
            <span className="relative">{p.nome}</span>
          </button>
        ))}
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <Campo rotulo="Região ou distrito (opcional)">
          <input value={regiao} onChange={(e) => setRegiao(e.target.value)} placeholder="ex.: Algarve, Andaluzia, Lisboa" className={campoClasse} />
        </Campo>
        <Campo rotulo="Cidade (opcional)">
          <input value={cidade} onChange={(e) => setCidade(e.target.value)} placeholder="ex.: Faro" className={campoClasse} />
        </Campo>
      </div>
      <div className="space-y-2">
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={livre} onChange={(e) => setLivre(e.target.checked)} className="size-4 accent-[var(--primary)]" />
          <Sparkles className="size-4 text-violet-600" /> Deixar o Scout escolher os tipos de negócio com mais potencial
        </label>
        <AnimatePresence initial={false}>
          {!livre ? (
            <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
              <Campo rotulo="Tipo de negócio">
                <input value={setor} onChange={(e) => setSetor(e.target.value)} placeholder="ex.: lojas de souvenirs" className={campoClasse} />
              </Campo>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {SETORES_SUGERIDOS.map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => setSetor(s)}
                    className={cn("rounded-full border px-2.5 py-1 text-xs transition", setor === s ? "border-primary bg-primary/10 text-primary" : "text-muted-foreground hover:bg-muted")}
                  >
                    {s}
                  </button>
                ))}
              </div>
            </motion.div>
          ) : null}
        </AnimatePresence>
      </div>
      <Campo rotulo="Indicações extra (opcional)">
        <textarea value={consulta} onChange={(e) => setConsulta(e.target.value)} placeholder="ex.: só distribuidores que vendam para várias lojas; evitar cadeias" className={areaClasse} />
      </Campo>
      <Button type="submit" disabled={aGuardar || (!livre && !setor.trim())} className="w-full sm:w-auto">
        {aGuardar ? <Loader2 className="animate-spin" /> : <Search />}
        Procurar empresas
      </Button>
    </form>
  );
}

export function AdicionarEmpresa() {
  const router = useRouter();
  const [aGuardar, iniciar] = useTransition();
  const [aberto, setAberto] = useState(false);
  const [nome, setNome] = useState("");
  const [website, setWebsite] = useState("");
  const [pais, setPais] = useState("PT");
  const [cidade, setCidade] = useState("");
  if (!aberto) {
    return (
      <Button variant="outline" size="sm" onClick={() => setAberto(true)}>
        <Plus /> Adicionar empresa à mão
      </Button>
    );
  }
  return (
    <motion.form
      initial={{ opacity: 0, y: -6 }}
      animate={{ opacity: 1, y: 0 }}
      onSubmit={(e) => {
        e.preventDefault();
        iniciar(async () => {
          const r = await adicionarEmpresa({ nome, website, pais, cidade });
          if (!r.ok) return void toast.error(r.message);
          toast.success("Empresa adicionada. O Scout vai investigá-la.");
          router.push(`/dashboard/scout/empresas/${r.id}`);
        });
      }}
      className="grid gap-2 rounded-xl border bg-muted/30 p-3 sm:grid-cols-[1fr_1fr_7rem_1fr_auto]"
    >
      <input required value={nome} onChange={(e) => setNome(e.target.value)} placeholder="Nome" className={campoClasse} />
      <input value={website} onChange={(e) => setWebsite(e.target.value)} placeholder="Site (opcional)" className={campoClasse} />
      <select value={pais} onChange={(e) => setPais(e.target.value)} className={campoClasse}>
        {Object.entries(PAISES).map(([c, p]) => (
          <option key={c} value={c}>
            {p.nome}
          </option>
        ))}
      </select>
      <input value={cidade} onChange={(e) => setCidade(e.target.value)} placeholder="Cidade" className={campoClasse} />
      <Button type="submit" disabled={aGuardar}>
        {aGuardar ? <Loader2 className="animate-spin" /> : <Plus />}
        Adicionar
      </Button>
    </motion.form>
  );
}

export function BotaoMais({ pesquisaId, ocupado }: { pesquisaId: string; ocupado: boolean }) {
  const router = useRouter();
  const [aGuardar, iniciar] = useTransition();
  return (
    <Button
      variant="outline"
      size="sm"
      disabled={aGuardar || ocupado}
      onClick={() =>
        iniciar(async () => {
          const r = await maisResultados(pesquisaId);
          if (!r.ok) return void toast.error(r.message);
          toast.success("A procurar mais nesta zona.");
          router.refresh();
        })
      }
    >
      {aGuardar || ocupado ? <Loader2 className="animate-spin" /> : <RefreshCw />}
      {ocupado ? "A procurar" : "Procurar mais"}
    </Button>
  );
}
