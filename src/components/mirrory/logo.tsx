import { cn } from "@/lib/utils";

// Logo do Snaptie Mirrory: os dois arcos "( )" do Snaptie com um espelho
// redondo em gradiente no lugar do QR. Sem hooks: serve servidor e cliente.
// Os ids dos gradientes repetem-se se houver vários logos na página, mas as
// definições são iguais, por isso não faz mal.

export function LogoIcone({ className, titulo }: { className?: string; titulo?: string }) {
  return (
    <svg
      viewBox="0 0 64 48"
      className={cn("h-8 w-auto shrink-0", className)}
      role={titulo ? "img" : undefined}
      aria-hidden={titulo ? undefined : true}
      aria-label={titulo}
    >
      <defs>
        <linearGradient id="mr-arco-e" x1="0" y1="8" x2="0" y2="40" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#1F5BFF" />
          <stop offset="0.7" stopColor="#3B4DFF" />
          <stop offset="1" stopColor="#A23BEF" />
        </linearGradient>
        <linearGradient id="mr-arco-d" x1="0" y1="8" x2="0" y2="40" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#EC4899" />
          <stop offset="0.55" stopColor="#D946EF" />
          <stop offset="1" stopColor="#A23BEF" />
        </linearGradient>
        <linearGradient id="mr-espelho" x1="22" y1="14" x2="42" y2="34" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#1F5BFF" />
          <stop offset="0.55" stopColor="#A23BEF" />
          <stop offset="1" stopColor="#EC4899" />
        </linearGradient>
      </defs>
      <path d="M17.15 9.15 A21 21 0 0 0 17.15 38.85" fill="none" stroke="url(#mr-arco-e)" strokeWidth="7" strokeLinecap="round" />
      <path d="M46.85 9.15 A21 21 0 0 1 46.85 38.85" fill="none" stroke="url(#mr-arco-d)" strokeWidth="7" strokeLinecap="round" />
      <circle cx="32" cy="24" r="10" fill="url(#mr-espelho)" />
      {/* brilho do espelho */}
      <path d="M26.2 21.2 A6.6 6.6 0 0 1 30.6 17.6" fill="none" stroke="#fff" strokeOpacity="0.85" strokeWidth="2" strokeLinecap="round" />
      <circle cx="35.6" cy="29" r="1.3" fill="#fff" fillOpacity="0.55" />
    </svg>
  );
}

export function Logo({
  className,
  compacto = false,
  produto = true,
}: {
  className?: string;
  compacto?: boolean;
  produto?: boolean;
}) {
  return (
    <span className={cn("inline-flex items-center gap-2 select-none", className)} aria-label="Snaptie Mirrory" role="img">
      <LogoIcone className="h-7 sm:h-8" />
      {compacto ? null : (
        <span className="flex items-baseline gap-1.5 leading-none" aria-hidden>
          <span className="mr-logo-font text-[1.35rem] font-bold tracking-tight text-[#0F1222]">
            snap<span className="mr-grad-text">tie</span>
          </span>
          {produto ? (
            <span className="mr-display text-[1.05rem] font-semibold tracking-tight text-[#0F1222]/70">Mirrory</span>
          ) : null}
        </span>
      )}
    </span>
  );
}
