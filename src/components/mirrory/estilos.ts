// Classes partilhadas do Mirrory (sem JSX, servem servidor e cliente).
// Direção: calma, editorial. Botões sólidos a tinta, bordas de 1px, azul = tu,
// rosa = amigos. Gradiente só no logótipo.

export const BTN =
  "mr-foco inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-[#0F1222] px-6 text-[15px] font-medium text-white transition hover:bg-[#262a3d] active:scale-[0.99] disabled:pointer-events-none disabled:opacity-50 [&_svg]:size-4";

export const BTN_SEC =
  "mr-foco inline-flex h-12 items-center justify-center gap-2 rounded-xl border border-[#0F1222]/12 bg-white px-6 text-[15px] font-medium text-[#0F1222] transition hover:border-[#0F1222]/25 active:scale-[0.99] disabled:pointer-events-none disabled:opacity-50 [&_svg]:size-4";

export const BTN_FANTASMA =
  "mr-foco inline-flex h-10 items-center justify-center gap-2 rounded-lg px-3 text-sm font-medium text-[#0F1222]/55 transition hover:bg-[#0F1222]/[0.04] hover:text-[#0F1222] disabled:pointer-events-none disabled:opacity-40 [&_svg]:size-4";

export const CARTAO = "rounded-2xl border border-[#0F1222]/[0.08] bg-white";

export const INPUT =
  "h-12 w-full rounded-xl border border-[#0F1222]/12 bg-white px-4 text-[15px] text-[#0F1222] outline-none transition placeholder:text-[#0F1222]/35 focus:border-[#0F1222]/40 focus:ring-4 focus:ring-[#1F5BFF]/10";

export const ROTULO = "text-[13px] font-medium text-[#0F1222]/50";

export const CHIP = "inline-flex items-center gap-1.5 rounded-full border border-[#0F1222]/10 bg-white px-3 py-1 text-[13px] font-medium text-[#0F1222]/70";
