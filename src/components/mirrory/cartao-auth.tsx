import { LogoIcone } from "./logo";

export function CartaoAuth({ titulo, sub, children, rodape }: { titulo: string; sub: string; children: React.ReactNode; rodape?: React.ReactNode }) {
  return (
    <div className="flex min-h-[calc(100dvh-4rem)] items-start justify-center px-5 pt-10 pb-16 sm:items-center sm:pt-0">
      <div className="w-full max-w-[400px]">
        <LogoIcone className="h-8" />
        <h1 className="mr-display mt-6 text-[2rem] leading-tight font-semibold">{titulo}</h1>
        <p className="mt-2 text-[15px] leading-relaxed text-[#0F1222]/55">{sub}</p>
        <div className="mt-8">{children}</div>
        {rodape ? <div className="mt-8 border-t border-[#0F1222]/[0.08] pt-6 text-sm text-[#0F1222]/55">{rodape}</div> : null}
      </div>
    </div>
  );
}
