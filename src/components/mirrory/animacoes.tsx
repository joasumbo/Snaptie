"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, MotionConfig, animate, motion, useInView, useReducedMotion, type HTMLMotionProps } from "motion/react";
import { cn } from "@/lib/utils";

export const EASE = [0.22, 1, 0.36, 1] as const;

export function ProvedorMovimento({ children }: { children: React.ReactNode }) {
  return <MotionConfig reducedMotion="user">{children}</MotionConfig>;
}

// Entrada discreta quando aparece no ecrã (uma vez).
export function Aparecer({
  children,
  atraso = 0,
  y = 10,
  className,
  ...props
}: HTMLMotionProps<"div"> & { atraso?: number; y?: number }) {
  return (
    <motion.div
      initial={{ opacity: 0, y }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-40px" }}
      transition={{ duration: 0.5, delay: atraso, ease: EASE }}
      className={className}
      {...props}
    >
      {children}
    </motion.div>
  );
}

// Número que sobe de 0 até ao valor.
export function ContaNumero({ valor, duracao = 1.1, atraso = 0, className }: { valor: number; duracao?: number; atraso?: number; className?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const visto = useInView(ref, { once: true });
  const reduzir = useReducedMotion();
  const [v, setV] = useState(0);
  useEffect(() => {
    if (!visto) return;
    if (reduzir) {
      setV(valor);
      return;
    }
    const c = animate(0, valor, { duration: duracao, delay: atraso, ease: [0.16, 1, 0.3, 1], onUpdate: (x) => setV(Math.round(x)) });
    return () => c.stop();
  }, [visto, valor, duracao, atraso, reduzir]);
  return (
    <span ref={ref} className={cn("tabular-nums", className)}>
      {v}
    </span>
  );
}

// Diálogo de confirmação, acessível por teclado.
export function Confirmar({
  aberto,
  titulo,
  texto,
  sim,
  nao,
  onSim,
  onNao,
  perigo = false,
}: {
  aberto: boolean;
  titulo: string;
  texto: string;
  sim: string;
  nao: string;
  onSim: () => void;
  onNao: () => void;
  perigo?: boolean;
}) {
  const ref = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!aberto) return;
    ref.current?.focus();
    const tecla = (e: KeyboardEvent) => {
      if (e.key === "Escape") onNao();
    };
    window.addEventListener("keydown", tecla);
    return () => window.removeEventListener("keydown", tecla);
  }, [aberto, onNao]);
  return (
    <AnimatePresence>
      {aberto ? (
        <motion.div
          className="fixed inset-0 z-[80] flex items-end justify-center bg-[#0F1222]/25 p-4 sm:items-center"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.15 }}
          onClick={onNao}
        >
          <motion.div
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="mr-confirmar-t"
            aria-describedby="mr-confirmar-d"
            className="w-full max-w-sm rounded-2xl border border-[#0F1222]/10 bg-white p-6 shadow-[0_20px_60px_-20px_rgb(15_18_34/0.3)]"
            initial={{ y: 12, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 8, opacity: 0 }}
            transition={{ duration: 0.2, ease: EASE }}
            onClick={(e) => e.stopPropagation()}
          >
            <h2 id="mr-confirmar-t" className="mr-display text-xl font-semibold">
              {titulo}
            </h2>
            <p id="mr-confirmar-d" className="mt-2 text-[15px] leading-relaxed text-[#0F1222]/60">
              {texto}
            </p>
            <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={onSim}
                className={cn(
                  "mr-foco h-11 rounded-xl px-4 text-[15px] font-medium transition",
                  perigo ? "text-rose-600 hover:bg-rose-50" : "text-[#0F1222]/60 hover:bg-[#0F1222]/5",
                )}
              >
                {sim}
              </button>
              <button ref={ref} type="button" onClick={onNao} className="mr-foco h-11 rounded-xl bg-[#0F1222] px-5 text-[15px] font-medium text-white hover:bg-[#262a3d]">
                {nao}
              </button>
            </div>
          </motion.div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}
