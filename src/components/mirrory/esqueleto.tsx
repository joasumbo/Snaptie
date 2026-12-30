// Esqueletos de carregamento.
export function EsqueletoPainel() {
  return (
    <div className="mx-auto max-w-5xl px-5 pt-8 pb-24 sm:px-6 sm:pt-12" aria-busy="true">
      <div className="flex items-center justify-between">
        <div className="mr-skeleton h-10 w-56" />
        <div className="mr-skeleton h-7 w-40 rounded-full" />
      </div>
      <div className="mr-skeleton mt-14 h-44 w-full rounded-2xl" />
      <div className="mt-14 grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-5">
        {Array.from({ length: 10 }, (_, i) => (
          <div key={i} className="mr-skeleton h-36 rounded-2xl" />
        ))}
      </div>
    </div>
  );
}

export function EsqueletoResultado() {
  return (
    <div className="mx-auto max-w-3xl px-4 pt-10 pb-20 sm:px-6" aria-busy="true">
      <div className="mx-auto flex flex-col items-center">
        <div className="mr-skeleton h-6 w-32 rounded-full" />
        <div className="mr-skeleton mt-5 h-12 w-80 max-w-full" />
        <div className="mr-skeleton mt-10 size-48 rounded-full" />
      </div>
      <div className="mr-skeleton mt-12 h-80 rounded-2xl" />
      <div className="mr-skeleton mt-10 h-64 rounded-2xl" />
    </div>
  );
}
