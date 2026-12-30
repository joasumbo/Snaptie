"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { ArrowRight, Eye, EyeOff, Loader2, MailCheck } from "lucide-react";
import { cn } from "@/lib/utils";
import { entrar, pedirRecuperacao, redefinirSenha, registar } from "@/lib/mirrory/acoes";
import { LINGUAS, type Lingua } from "@/lib/mirrory/tipos";
import { NOMES_LINGUA, T } from "@/lib/mirrory/textos";
import { BTN, INPUT } from "./estilos";
import { msgErro } from "./erro";

type Modo = "entrar" | "registar" | "recuperar" | "redefinir";

export function FormAuth({ modo, lingua, proximo, token }: { modo: Modo; lingua: Lingua; proximo?: string; token?: string }) {
  const t = T[lingua].auth;
  const router = useRouter();
  const [nome, setNome] = useState("");
  const [email, setEmail] = useState("");
  const [senha, setSenha] = useState("");
  const [lng, setLng] = useState<Lingua>(lingua);
  const [ver, setVer] = useState(false);
  const [aEnviar, setAEnviar] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [ok, setOk] = useState(false);
  const destino = proximo ?? "/mirrory/testes";

  async function submeter(e: React.FormEvent) {
    e.preventDefault();
    setErro(null);
    setAEnviar(true);
    try {
      if (modo === "entrar") {
        const r = await entrar({ email, senha });
        if (r.erro) return setErro(msgErro(r.erro, lingua));
        router.push(destino);
        router.refresh();
        return;
      }
      if (modo === "registar") {
        const r = await registar({ nome, email, senha, lingua: lng, next: destino });
        if (r.erro) return setErro(msgErro(r.erro, lingua));
        router.push(destino);
        router.refresh();
        return;
      }
      if (modo === "recuperar") {
        await pedirRecuperacao({ email });
        setOk(true);
        return;
      }
      const r = await redefinirSenha({ token: token ?? "", senha });
      if (r.erro) return setErro(msgErro(r.erro, lingua));
      setOk(true);
    } catch {
      setErro(msgErro("interno", lingua));
    } finally {
      setAEnviar(false);
    }
  }

  if (ok) {
    return (
      <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} role="status">
        <div className="grid size-12 place-items-center rounded-full bg-[#0F1222] text-white">
          <MailCheck className="size-6" />
        </div>
        <p className="mt-4 text-[15px] leading-relaxed text-[#0F1222]/70">{modo === "recuperar" ? t.linkEnviado : t.senhaGuardada}</p>
        <Link href="/mirrory/entrar" className={cn(BTN, "mt-6 w-full")}>
          {t.voltarEntrar}
        </Link>
      </motion.div>
    );
  }

  const precisaSenha = modo !== "recuperar";
  const precisaEmail = modo !== "redefinir";

  return (
    <form onSubmit={submeter} className="space-y-4" noValidate>
      {modo === "registar" ? (
        <Campo id="mr-nome" rotulo={t.nome} ajuda={t.nomeAjuda}>
          <input id="mr-nome" className={INPUT} value={nome} onChange={(e) => setNome(e.target.value)} autoComplete="given-name" maxLength={60} required autoFocus />
        </Campo>
      ) : null}
      {precisaEmail ? (
        <Campo id="mr-email" rotulo={t.email}>
          <input
            id="mr-email"
            type="email"
            inputMode="email"
            className={INPUT}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            autoComplete="email"
            required
            autoFocus={modo !== "registar"}
          />
        </Campo>
      ) : null}
      {precisaSenha ? (
        <Campo id="mr-senha" rotulo={modo === "redefinir" ? t.senhaNova : t.senha} ajuda={modo === "entrar" ? undefined : t.senhaMin}>
          <div className="relative">
            <input
              id="mr-senha"
              type={ver ? "text" : "password"}
              className={cn(INPUT, "pr-12")}
              value={senha}
              onChange={(e) => setSenha(e.target.value)}
              autoComplete={modo === "entrar" ? "current-password" : "new-password"}
              minLength={modo === "entrar" ? undefined : 8}
              required
              autoFocus={modo === "redefinir"}
            />
            <button
              type="button"
              onClick={() => setVer((v) => !v)}
              className="mr-foco absolute top-1/2 right-2 grid size-9 -translate-y-1/2 place-items-center rounded-full text-[#0F1222]/45 hover:bg-[#0F1222]/5 hover:text-[#0F1222]"
              aria-label={ver ? t.esconder : t.mostrar}
            >
              {ver ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
            </button>
          </div>
        </Campo>
      ) : null}
      {modo === "registar" ? (
        <fieldset>
          <legend className="mb-1.5 text-sm font-medium">{t.lingua}</legend>
          <div className="grid grid-cols-4 gap-1.5 rounded-xl bg-[#0F1222]/[0.05] p-1">
            {LINGUAS.map((l) => (
              <button
                key={l}
                type="button"
                onClick={() => setLng(l)}
                aria-pressed={lng === l}
                title={NOMES_LINGUA[l]}
                className={cn(
                  "mr-foco relative h-10 rounded-lg text-sm font-medium uppercase transition",
                  lng === l ? "text-[#0F1222]" : "text-[#0F1222]/45 hover:text-[#0F1222]",
                )}
              >
                {lng === l ? <motion.span layoutId="mr-lng" className="absolute inset-0 rounded-lg bg-white shadow-sm" /> : null}
                <span className="relative">{l}</span>
              </button>
            ))}
          </div>
        </fieldset>
      ) : null}

      {modo === "entrar" ? (
        <div className="text-right">
          <Link href="/mirrory/recuperar" className="text-sm font-medium text-[#0F1222]/60 underline-offset-4 hover:text-[#0F1222] hover:underline">
            {t.esqueci}
          </Link>
        </div>
      ) : null}

      <AnimatePresence>
        {erro ? (
          <motion.p
            role="alert"
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            className="overflow-hidden rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700"
          >
            {erro}
          </motion.p>
        ) : null}
      </AnimatePresence>

      <button type="submit" className={cn(BTN, "h-13 w-full text-base")} disabled={aEnviar}>
        {aEnviar ? <Loader2 className="animate-spin" /> : null}
        {aEnviar
          ? t.aEnviar
          : modo === "entrar"
            ? T[lingua].geral.entrar
            : modo === "registar"
              ? t.criarConta
              : modo === "recuperar"
                ? t.enviarLink
                : t.guardarSenha}
        {!aEnviar ? <ArrowRight /> : null}
      </button>
      {modo === "registar" ? <p className="text-center text-xs text-[#0F1222]/45">{t.termos}</p> : null}
    </form>
  );
}

function Campo({ id, rotulo, ajuda, children }: { id: string; rotulo: string; ajuda?: string; children: React.ReactNode }) {
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-sm font-medium">
        {rotulo}
      </label>
      {children}
      {ajuda ? <p className="mt-1.5 text-xs text-[#0F1222]/45">{ajuda}</p> : null}
    </div>
  );
}
