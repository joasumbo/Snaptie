import { cn } from "@/lib/utils";

// Progresso de uma área em segmentos: azul = feito, ponto rosa = amigos já responderam.
export function Segmentos({ itens, className }: { itens: { feito: boolean; amigos: boolean }[]; className?: string }) {
  return (
    <div className={cn("flex gap-[3px]", className)} aria-hidden>
      {itens.map((x, i) => (
        <span key={i} className="relative h-1 flex-1">
          <span className={cn("absolute inset-0 rounded-full", x.feito ? "bg-[#1F5BFF]" : "bg-[#0F1222]/[0.08]")} />
          {x.amigos ? <span className="absolute -top-[5px] left-1/2 size-1.5 -translate-x-1/2 rounded-full bg-[#EC4899]" /> : null}
        </span>
      ))}
    </div>
  );
}
