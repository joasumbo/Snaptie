"use client";

import { useMemo, useState } from "react";
import { loadStripe, type Appearance, type StripeElementLocale } from "@stripe/stripe-js";
import { Elements, PaymentElement, useElements, useStripe } from "@stripe/react-stripe-js";
import { Loader2, Lock } from "lucide-react";
import { cn } from "@/lib/utils";
import type { Lingua } from "@/lib/mirrory/tipos";
import { T, f } from "@/lib/mirrory/textos";
import { BTN } from "./estilos";

// Pagamento com o Payment Element do Stripe, vestido com as cores do Mirrory.

const APARENCIA: Appearance = {
  theme: "flat",
  variables: {
    colorPrimary: "#0F1222",
    colorBackground: "#ffffff",
    colorText: "#0F1222",
    colorTextSecondary: "#5b5e70",
    colorDanger: "#e11d48",
    fontFamily: "Outfit, ui-sans-serif, system-ui, sans-serif",
    fontSizeBase: "15px",
    borderRadius: "12px",
    spacingUnit: "4px",
  },
  rules: {
    ".Input": { border: "1px solid rgba(15,18,34,0.12)", boxShadow: "none", padding: "12px 14px" },
    ".Input:focus": { border: "1px solid #0F1222", boxShadow: "0 0 0 4px rgba(31,91,255,.12)" },
    ".Label": { fontWeight: "600", color: "#0F1222" },
    ".Tab": { border: "1px solid rgba(15,18,34,0.12)", boxShadow: "none" },
    ".Tab--selected": { borderColor: "#0F1222", boxShadow: "0 0 0 1px #0F1222" },
  },
};

const FONTES = [{ cssSrc: "https://fonts.googleapis.com/css2?family=Outfit:wght@400;500;600&display=swap" }];

const cache = new Map<string, ReturnType<typeof loadStripe>>();
function carregar(chave: string) {
  if (!cache.has(chave)) cache.set(chave, loadStripe(chave));
  return cache.get(chave)!;
}

export function Checkout({
  lingua,
  chavePublica,
  clientSecret,
  preco,
  onPago,
}: {
  lingua: Lingua;
  chavePublica: string;
  clientSecret: string;
  preco: string;
  onPago: (paymentIntentId: string) => Promise<void>;
}) {
  const stripePromise = useMemo(() => carregar(chavePublica), [chavePublica]);
  return (
    <Elements stripe={stripePromise} options={{ clientSecret, appearance: APARENCIA, fonts: FONTES, locale: lingua as StripeElementLocale }}>
      <Interior lingua={lingua} preco={preco} onPago={onPago} />
    </Elements>
  );
}

function Interior({ lingua, preco, onPago }: { lingua: Lingua; preco: string; onPago: (id: string) => Promise<void> }) {
  const t = T[lingua].planos;
  const stripe = useStripe();
  const elements = useElements();
  const [pronto, setPronto] = useState(false);
  const [aEnviar, setAEnviar] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  async function enviar(e: React.FormEvent) {
    e.preventDefault();
    if (!stripe || !elements) return;
    setErro(null);
    setAEnviar(true);
    const r = await stripe.confirmPayment({
      elements,
      confirmParams: { return_url: new URL("/mirrory/planos", window.location.origin).toString() },
      redirect: "if_required",
    });
    if (r.error) {
      setErro(r.error.message ?? t.erroPagamento);
      setAEnviar(false);
      return;
    }
    await onPago(r.paymentIntent.id);
    setAEnviar(false);
  }

  return (
    <form onSubmit={enviar} className="space-y-4">
      <div className="min-h-40">
        {!pronto ? (
          <div className="space-y-3" aria-hidden>
            <div className="mr-skeleton h-11" />
            <div className="grid grid-cols-2 gap-3">
              <div className="mr-skeleton h-11" />
              <div className="mr-skeleton h-11" />
            </div>
            <div className="mr-skeleton h-11" />
          </div>
        ) : null}
        <div className={cn(!pronto && "h-0 overflow-hidden")}>
          <PaymentElement
            onReady={() => setPronto(true)}
            options={{ layout: { type: "tabs", defaultCollapsed: false }, wallets: { link: "never" }, terms: { card: "never" } }}
          />
        </div>
      </div>
      {erro ? (
        <p role="alert" className="rounded-2xl bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700">
          {erro}
        </p>
      ) : null}
      <button type="submit" className={cn(BTN, "h-14 w-full text-base")} disabled={!stripe || !pronto || aEnviar}>
        {aEnviar ? <Loader2 className="animate-spin" /> : <Lock />}
        {aEnviar ? t.aProcessar : f(t.pagar, { preco })}
      </button>
      <p className="flex items-center justify-center gap-1.5 text-center text-xs text-[#0F1222]/50">
        <Lock className="size-3" /> {t.seguro}
      </p>
    </form>
  );
}
