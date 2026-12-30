"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { ArrowRight, Check, Clock, Loader2, X } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { comprar, confirmarCompra } from "@/lib/mirrory/acoes";
import { PLANOS, PRECO_CENTIMOS, precoUpgrade, type Lingua, type Plano } from "@/lib/mirrory/tipos";
import { T, euros, f } from "@/lib/mirrory/textos";
import { BTN, BTN_SEC } from "./estilos";
import { EASE } from "./animacoes";
import { Checkout } from "./checkout";
import { msgErro } from "./erro";

type Pago = Exclude<Plano, "gratis">;
type Sessao = { plano: Pago; clientSecret: string; chave: string; centimos: number };

export function Precos({
  lingua,
  planoAtual,
  modo,
  retornoPi,
}: {
  lingua: Lingua;
  planoAtual: Plano | null; // null = sem sessão
  modo: "landing" | "comprar";
  retornoPi?: string | null;
}) {
  const t = T[lingua].precos;
  const tp = T[lingua].planos;
  const router = useRouter();
  const [aPedir, setAPedir] = useState<Pago | null>(null);
  const [sessao, setSessao] = useState<Sessao | null>(null);
  const [fim, setFim] = useState<{ plano: Plano; pendente: boolean } | null>(null);
  const confirmado = useRef(false);

  // Volta de um redirecionamento do Stripe (3-D Secure, MB Way, etc.).
  useEffect(() => {
    if (!retornoPi || confirmado.current) return;
    confirmado.current = true;
    void concluir(retornoPi);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [retornoPi]);

  async function concluir(pi: string) {
    const r = await confirmarCompra(pi);
    if (r.erro) {
      toast.error(msgErro(r.erro, lingua));
      return;
    }
    setSessao(null);
    setFim({ plano: r.plano ?? planoAtual ?? "gratis", pendente: !!r.pendente });
    window.history.replaceState(null, "", "/mirrory/planos");
    router.refresh();
  }

  async function escolher(p: Pago) {
    setAPedir(p);
    try {
      const r = await comprar(p);
      if (r.erro) {
        toast.error(msgErro(r.erro, lingua));
        if (r.erro === "sessao") router.push("/mirrory/entrar?next=/mirrory/planos");
        return;
      }
      if (r.simulado) {
        setFim({ plano: p, pendente: false });
        router.refresh();
        return;
      }
      if (r.clientSecret && r.publishableKey) {
        setSessao({ plano: p, clientSecret: r.clientSecret, chave: r.publishableKey, centimos: r.centimos ?? PRECO_CENTIMOS[p] });
      } else toast.error(msgErro("interno", lingua));
    } catch {
      toast.error(msgErro("interno", lingua));
    } finally {
      setAPedir(null);
    }
  }

  const ordem = (p: Plano) => PLANOS.indexOf(p);

  return (
    <>
      <div className="grid gap-4 lg:grid-cols-3 lg:gap-5">
        {PLANOS.map((p, k) => {
          const destaque = p === "completo";
          const tem = planoAtual !== null && ordem(planoAtual) >= ordem(p);
          const atual = planoAtual === p;
          const base = p === "gratis" ? 0 : PRECO_CENTIMOS[p];
          const preco = p === "gratis" ? 0 : planoAtual ? (precoUpgrade(planoAtual, p) ?? base) : base;
          const desconto = p !== "gratis" && preco < base && !tem;
          return (
            <motion.div
              key={p}
              initial={{ opacity: 0, y: 10 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: "-40px" }}
              transition={{ duration: 0.5, delay: k * 0.06, ease: EASE }}
              className={cn(
                "relative flex flex-col rounded-2xl border bg-white p-6 sm:p-7",
                destaque ? "border-[#0F1222] shadow-[0_20px_50px_-30px_rgb(15_18_34/0.35)]" : "border-[#0F1222]/[0.08]",
              )}
            >
              {destaque ? (
                <span className="absolute -top-3 left-6 rounded-full bg-[#0F1222] px-2.5 py-1 text-xs font-medium text-white">{t.maisPopular}</span>
              ) : null}
              <div className="flex items-center justify-between">
                <h3 className="mr-display text-xl font-semibold">{t.nomes[p]}</h3>
                {atual ? <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-700">{t.atual}</span> : null}
              </div>
              <p className="mt-1 text-sm text-[#0F1222]/55">{t.descricao[p]}</p>
              <div className="mt-5 flex items-end gap-2">
                {desconto ? <span className="mb-1 text-lg text-[#0F1222]/35 line-through">{euros(base, lingua)}</span> : null}
                <span className="mr-display text-5xl font-semibold">
                  {p === "gratis" ? t.gratisPreco : euros(preco, lingua)}
                </span>
              </div>
              <p className="mt-1 text-[13px] text-[#0F1222]/45">{p === "gratis" ? "\u00a0" : t.unico}</p>
              <ul className="mt-6 flex-1 space-y-3">
                {t.itens[p].map((it) => (
                  <li key={it} className="flex items-start gap-2.5 text-[15px]">
                    <Check className="mt-1 size-4 shrink-0 text-[#0F1222]/45" />
                    {it}
                  </li>
                ))}
              </ul>
              <div className="mt-7">
                {modo === "landing" || planoAtual === null ? (
                  <Link
                    href={planoAtual === null ? (p === "gratis" ? "/mirrory/registar" : "/mirrory/registar?next=/mirrory/planos") : "/mirrory/planos"}
                    className={cn(destaque ? BTN : BTN_SEC, "w-full")}
                  >
                    {p === "gratis" ? t.comecarGratis : f(t.escolher, { plano: t.nomes[p] })}
                    <ArrowRight />
                  </Link>
                ) : tem ? (
                  <div className="flex h-12 items-center justify-center gap-2 rounded-xl bg-[#0F1222]/[0.04] text-sm font-medium text-[#0F1222]/55">
                    <Check className="size-4" /> {atual ? t.atual : t.incluido}
                  </div>
                ) : (
                  <button type="button" onClick={() => escolher(p as Pago)} disabled={aPedir !== null} className={cn(destaque ? BTN : BTN_SEC, "w-full")}>
                    {aPedir === p ? <Loader2 className="animate-spin" /> : null}
                    {f(tp.pagar, { preco: euros(preco, lingua) })}
                  </button>
                )}
              </div>
            </motion.div>
          );
        })}
      </div>

      {modo === "comprar" && planoAtual === null ? (
        <p className="mt-6 text-center text-sm text-[#0F1222]/60">
          <Link href="/mirrory/entrar?next=/mirrory/planos" className="font-medium text-[#0F1222] underline underline-offset-4">
            {tp.entrarParaComprar}
          </Link>
        </p>
      ) : null}

      {/* folha de pagamento */}
      <AnimatePresence>
        {sessao ? (
          <motion.div
            className="fixed inset-0 z-[60] flex items-end justify-center bg-[#0F1222]/30 sm:items-center sm:p-4"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          >
            <motion.div
              role="dialog"
              aria-modal="true"
              aria-labelledby="mr-checkout-t"
              className="max-h-[92dvh] w-full max-w-md overflow-y-auto rounded-t-2xl bg-white p-6 shadow-2xl sm:rounded-2xl sm:p-7"
              initial={{ y: 60, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 60, opacity: 0 }}
              transition={{ type: "spring", stiffness: 380, damping: 34 }}
            >
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-[13px] text-[#0F1222]/45">{tp.resumo}</p>
                  <h2 id="mr-checkout-t" className="mr-display mt-1 text-2xl font-semibold">
                    Mirrory {t.nomes[sessao.plano]}
                  </h2>
                </div>
                <button type="button" onClick={() => setSessao(null)} className="mr-foco grid size-9 place-items-center rounded-full hover:bg-[#0F1222]/5" aria-label={tp.cancelar}>
                  <X className="size-5" />
                </button>
              </div>
              <div className="mt-4 rounded-xl bg-[#FAFAF7] p-4 text-sm">
                {planoAtual === "intermedio" && sessao.plano === "completo" ? (
                  <div className="mb-2 flex justify-between text-[#0F1222]/60">
                    <span>{tp.upgrade}</span>
                  </div>
                ) : null}
                <ul className="mb-3 space-y-1 text-[#0F1222]/60">
                  {tp.condicoes.map((c) => (
                    <li key={c} className="flex items-center gap-2">
                      <Check className="size-3.5 text-[#0F1222]/45" /> {c}
                    </li>
                  ))}
                </ul>
                <div className="flex items-center justify-between border-t border-[#0F1222]/[0.07] pt-3 text-base font-semibold">
                  <span>{tp.total}</span>
                  <span>{euros(sessao.centimos, lingua)}</span>
                </div>
              </div>
              <div className="mt-5">
                <Checkout lingua={lingua} chavePublica={sessao.chave} clientSecret={sessao.clientSecret} preco={euros(sessao.centimos, lingua)} onPago={concluir} />
              </div>
            </motion.div>
          </motion.div>
        ) : null}
      </AnimatePresence>

      {/* sucesso */}
      <AnimatePresence>
        {fim ? (
          <motion.div className="fixed inset-0 z-[70] grid place-items-center bg-[#FAFAF7] p-5" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <motion.div
              initial={{ scale: 0.9, y: 20, opacity: 0 }}
              animate={{ scale: 1, y: 0, opacity: 1 }}
              transition={{ type: "spring", stiffness: 300, damping: 24 }}
              className="relative w-full max-w-sm text-center"
              role="status"
            >
              <div className="relative mx-auto grid size-16 place-items-center">
                <motion.div
                  initial={{ scale: 0.8, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  transition={{ duration: 0.35, ease: EASE }}
                  className={cn("grid size-16 place-items-center rounded-full text-white", fim.pendente ? "bg-amber-500" : "bg-[#0F1222]")}
                >
                  {fim.pendente ? <Clock className="size-7" /> : <Check className="size-7" strokeWidth={2.5} />}
                </motion.div>
              </div>
              <h2 className="mr-display mt-6 text-3xl font-semibold">{fim.pendente ? tp.pendente : tp.sucesso}</h2>
              <p className="mt-2 text-[#0F1222]/60">{fim.pendente ? tp.pendenteSub : f(tp.sucessoSub, { plano: t.nomes[fim.plano] })}</p>
              <Link href="/mirrory/testes" className={cn(BTN, "mt-8 w-full")}>
                {tp.irTestes}
                <ArrowRight />
              </Link>
              <button type="button" onClick={() => setFim(null)} className="mt-3 text-sm text-[#0F1222]/50 hover:text-[#0F1222]">
                {T[lingua].geral.fechar}
              </button>
            </motion.div>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </>
  );
}
