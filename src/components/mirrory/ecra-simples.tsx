// Ecrã centrado para estados vazios, bloqueios e erros.
export function EcraSimples({ icone, titulo, texto, children }: { icone?: React.ReactNode; titulo: string; texto?: string; children?: React.ReactNode }) {
  return (
    <div className="flex min-h-[calc(100dvh-4rem)] items-center justify-center px-5 py-16">
      <div className="w-full max-w-md">
        {icone ? <div className="mb-6">{icone}</div> : null}
        <h1 className="mr-display text-[2rem] leading-tight font-semibold text-balance">{titulo}</h1>
        {texto ? <p className="mt-3 text-[16px] leading-relaxed text-[#0F1222]/60">{texto}</p> : null}
        {children ? <div className="mt-8 flex flex-col items-start gap-3">{children}</div> : null}
      </div>
    </div>
  );
}
