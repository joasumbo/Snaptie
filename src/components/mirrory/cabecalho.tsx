"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { Check, ChevronDown, Globe, LayoutGrid, LogOut, Menu, Sparkles, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { mudarLingua, sair } from "@/lib/mirrory/acoes";
import { LINGUAS, type Lingua } from "@/lib/mirrory/tipos";
import { NOMES_LINGUA, T } from "@/lib/mirrory/textos";
import { Logo } from "./logo";
import { BTN } from "./estilos";

export function Cabecalho({ lingua, nome }: { lingua: Lingua; nome: string | null }) {
  const g = T[lingua].geral;
  const path = usePathname();
  const router = useRouter();
  const [rolou, setRolou] = useState(false);
  const [menu, setMenu] = useState(false);
  const [, start] = useTransition();

  useEffect(() => {
    const f = () => setRolou(window.scrollY > 8);
    f();
    window.addEventListener("scroll", f, { passive: true });
    return () => window.removeEventListener("scroll", f);
  }, []);
  useEffect(() => setMenu(false), [path]);

  const emTeste = path?.startsWith("/mirrory/teste/") || path?.startsWith("/mirrory/a/");

  function terminar() {
    start(async () => {
      await sair();
      router.push("/mirrory");
      router.refresh();
    });
  }

  const links = nome
    ? [
        { href: "/mirrory/testes", rotulo: g.osMeusTestes, icone: <LayoutGrid className="size-4" /> },
        { href: "/mirrory/planos", rotulo: g.planos, icone: <Sparkles className="size-4" /> },
      ]
    : [{ href: "/mirrory/planos", rotulo: g.planos, icone: <Sparkles className="size-4" /> }];

  return (
    <header
      className={cn(
        "sticky top-0 z-40 h-16 transition-all duration-300",
        rolou ? "border-b border-[#0F1222]/[0.07] bg-[#FAFAF7]" : "border-b border-transparent bg-[#FAFAF7]",
      )}
    >
      <div className="mx-auto flex h-full max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
        <Link href={nome ? "/mirrory/testes" : "/mirrory"} className="mr-foco rounded-lg" aria-label="Snaptie Mirrory">
          <Logo />
        </Link>

        <nav className="hidden items-center gap-1 md:flex">
          {!emTeste
            ? links.map((l) => (
                <Link
                  key={l.href}
                  href={l.href}
                  className={cn(
                    "mr-foco relative rounded-lg px-3.5 py-2 text-sm font-medium transition",
                    path === l.href ? "text-[#0F1222]" : "text-[#0F1222]/60 hover:text-[#0F1222]",
                  )}
                >
                  {path === l.href ? (
                    <motion.span layoutId="mr-nav" className="absolute inset-0 rounded-lg bg-[#0F1222]/[0.05]" transition={{ type: "spring", stiffness: 400, damping: 32 }} />
                  ) : null}
                  <span className="relative">{l.rotulo}</span>
                </Link>
              ))
            : null}
          <SeletorLingua lingua={lingua} />
          {nome ? (
            <button type="button" onClick={terminar} className="mr-foco ml-1 grid size-10 place-items-center rounded-full text-[#0F1222]/55 transition hover:bg-[#0F1222]/5 hover:text-[#0F1222]" aria-label={g.sair} title={g.sair}>
              <LogOut className="size-4" />
            </button>
          ) : (
            <>
              <Link href="/mirrory/entrar" className="mr-foco rounded-lg px-3.5 py-2 text-sm font-medium text-[#0F1222]/70 hover:text-[#0F1222]">
                {g.entrar}
              </Link>
              <Link href="/mirrory/registar" className={cn(BTN, "h-10 px-5 text-sm")}>
                {g.registar}
              </Link>
            </>
          )}
        </nav>

        <div className="flex items-center gap-1 md:hidden">
          <SeletorLingua lingua={lingua} />
          <button
            type="button"
            onClick={() => setMenu((m) => !m)}
            className="mr-foco grid size-10 place-items-center rounded-full hover:bg-[#0F1222]/5"
            aria-label={g.menu}
            aria-expanded={menu}
          >
            {menu ? <X className="size-5" /> : <Menu className="size-5" />}
          </button>
        </div>
      </div>

      <AnimatePresence>
        {menu ? (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.2 }}
            className="absolute inset-x-3 top-[4.25rem] rounded-2xl border border-[#0F1222]/10 bg-white p-2 shadow-[0_20px_50px_-25px_rgb(15_18_34/0.3)] md:hidden"
          >
            <div className="flex flex-col">
              {links.map((l) => (
                <Link key={l.href} href={l.href} className="mr-foco flex items-center gap-3 rounded-xl px-4 py-3 text-[15px] font-medium hover:bg-[#0F1222]/5">
                  {l.icone}
                  {l.rotulo}
                </Link>
              ))}
              {nome ? (
                <button type="button" onClick={terminar} className="mr-foco flex items-center gap-3 rounded-2xl px-4 py-3 text-left text-[15px] font-semibold text-[#0F1222]/70 hover:bg-[#0F1222]/5">
                  <LogOut className="size-4" />
                  {g.sair}
                </button>
              ) : (
                <div className="mt-2 grid grid-cols-2 gap-2">
                  <Link href="/mirrory/entrar" className="mr-foco flex h-12 items-center justify-center rounded-xl border border-[#0F1222]/12 bg-white text-sm font-medium">
                    {g.entrar}
                  </Link>
                  <Link href="/mirrory/registar" className={cn(BTN, "text-sm")}>
                    {g.registar}
                  </Link>
                </div>
              )}
            </div>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </header>
  );
}

function SeletorLingua({ lingua }: { lingua: Lingua }) {
  const router = useRouter();
  const [aberto, setAberto] = useState(false);
  const [pendente, start] = useTransition();
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!aberto) return;
    const fora = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) setAberto(false);
    };
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setAberto(false);
    document.addEventListener("mousedown", fora);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("mousedown", fora);
      document.removeEventListener("keydown", esc);
    };
  }, [aberto]);

  function escolher(l: Lingua) {
    setAberto(false);
    if (l === lingua) return;
    start(async () => {
      await mudarLingua(l);
      router.refresh();
    });
  }

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setAberto((a) => !a)}
        className={cn(
          "mr-foco flex h-10 items-center gap-1.5 rounded-full px-3 text-sm font-semibold text-[#0F1222]/65 transition hover:bg-[#0F1222]/5 hover:text-[#0F1222]",
          pendente && "opacity-50",
        )}
        aria-haspopup="listbox"
        aria-expanded={aberto}
        aria-label={T[lingua].geral.lingua}
      >
        <Globe className="size-4" />
        <span className="uppercase">{lingua}</span>
        <ChevronDown className={cn("size-3.5 transition", aberto && "rotate-180")} />
      </button>
      <AnimatePresence>
        {aberto ? (
          <motion.ul
            role="listbox"
            initial={{ opacity: 0, scale: 0.95, y: -4 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: -4 }}
            transition={{ duration: 0.15 }}
            className="absolute right-0 z-50 mt-2 w-44 origin-top-right rounded-2xl border border-[#0F1222]/[0.06] bg-white p-1.5 shadow-xl"
          >
            {LINGUAS.map((l) => (
              <li key={l}>
                <button
                  type="button"
                  role="option"
                  aria-selected={l === lingua}
                  onClick={() => escolher(l)}
                  className="mr-foco flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-sm font-medium hover:bg-[#0F1222]/5"
                >
                  <span>
                    <span className="mr-2 text-xs font-medium text-[#0F1222]/40 uppercase">{l}</span>
                    {NOMES_LINGUA[l]}
                  </span>
                  {l === lingua ? <Check className="size-4 text-[#1F5BFF]" /> : null}
                </button>
              </li>
            ))}
          </motion.ul>
        ) : null}
      </AnimatePresence>
    </div>
  );
}
