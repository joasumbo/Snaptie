"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";
import { Loader2, Send, ImagePlus, X, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { uploadFile } from "@/lib/upload-client";
import { tempoRelativo } from "@/lib/tempo";
import { ESTADOS_MANUTENCAO, estadoManutencao } from "@/lib/qr";
import { postWallMessage, requestWallUpload } from "@/app/[empresa]/[codigo]/wall-actions";

export type WallMessage = {
  id: string;
  nome: string;
  mensagem: string;
  imagens: string[];
  estado?: string | null;
  createdAt: string; // ISO — formatted in the visitor's locale
};

// Muda o estado de uma ocorrência na própria página (modo de edição com o
// código). Devolve se ficou gravado.
export type MudarEstado = (messageId: string, estado: string) => Promise<boolean>;

// Os quatro estados como botões, para quem desbloqueou a edição da página.
// O ecrã muda logo; se o servidor recusar, volta ao que estava.
export function EstadoChips({
  messageId,
  atual,
  onMudar,
}: {
  messageId: string;
  atual: string | null | undefined;
  onMudar: MudarEstado;
}) {
  const t = useTranslations("Wall");
  const [valor, setValor] = useState(estadoManutencao(atual).valor);
  useEffect(() => setValor(estadoManutencao(atual).valor), [atual]);
  return (
    <div className="mt-2 flex flex-wrap gap-1.5">
      {ESTADOS_MANUTENCAO.map((e) => {
        const ativo = e.valor === valor;
        return (
          <button
            key={e.valor}
            type="button"
            onClick={async () => {
              if (ativo) return;
              const antes = valor;
              setValor(e.valor);
              if (!(await onMudar(messageId, e.valor))) setValor(antes);
            }}
            className="rounded-full border bg-white/80 px-2.5 py-1 text-xs font-medium"
            style={ativo ? { backgroundColor: e.cor, color: e.texto, borderColor: e.texto } : { color: "#52525b" }}
          >
            {t(`status_${e.valor}`)}
          </button>
        );
      })}
    </div>
  );
}

// Várias imagens ajudam a mostrar uma avaria de mais de um ângulo; mais do que
// isto já é um álbum, e cada uma é um envio à parte.
const MAX_IMAGENS = 5;

// A wall of messages left by visitors. Read-only when there is no codigo, which
// is how it appears in the dashboard preview.
export function MessageWall({
  blockId,
  titulo,
  descricao,
  mensagens,
  codigo,
  color,
  manutencao = false,
  onMudarEstado,
}: {
  blockId: string;
  titulo: string;
  descricao: string | null;
  mensagens: WallMessage[];
  codigo?: string;
  color: string;
  // No mural de manutenção cada participação tem estado, e é ele que lhe dá
  // a cor de fundo.
  manutencao?: boolean;
  // Presente quando quem vê desbloqueou a edição da página com o código.
  onMudarEstado?: MudarEstado;
}) {
  // A cor de cada ocorrência acompanha o estado escolhido aqui, sem esperar
  // pelo recarregar da página.
  const [estados, setEstados] = useState<Record<string, string>>({});
  const mudar: MudarEstado | undefined = onMudarEstado
    ? async (id, estado) => {
        const antes = estados[id];
        setEstados((s) => ({ ...s, [id]: estado }));
        const ok = await onMudarEstado(id, estado);
        if (!ok) setEstados((s) => ({ ...s, [id]: antes }));
        return ok;
      }
    : undefined;
  const router = useRouter();
  const t = useTranslations("Wall");
  const locale = useLocale();
  const fileInput = useRef<HTMLInputElement>(null);
  const [nome, setNome] = useState("");
  const [mensagem, setMensagem] = useState("");
  const [imagens, setImagens] = useState<{ file: File; preview: string }[]>([]);
  const [urgente, setUrgente] = useState(false);
  // O formulário só abre quando se pede: aberto, empurrava as mensagens para
  // baixo e a página parecia um formulário em vez de um mural.
  const [aberto, setAberto] = useState(false);
  const [sending, setSending] = useState(false);

  // O relógio só arranca depois de montar. Se a hora relativa fosse calculada
  // no servidor, o texto vinha de um instante e o cliente reescrevia-o noutro —
  // até lá mostra-se a data, que é igual dos dois lados.
  const [agora, setAgora] = useState<number | null>(null);
  useEffect(() => {
    setAgora(Date.now());
    const timer = setInterval(() => setAgora(Date.now()), 60_000);
    return () => clearInterval(timer);
  }, []);

  // Mensagens novas aparecem sozinhas: a cada 5 s (com a página à vista)
  // pergunta-se só se o mural mudou, e só então se volta a pedir a página.
  useEffect(() => {
    let versao: string | null = null;
    let parado = false;
    async function verificar() {
      if (parado || document.visibilityState !== "visible") return;
      try {
        const r = await fetch(`/api/qr/mural/${blockId}`, { cache: "no-store" });
        if (!r.ok) return;
        const { versao: nova } = (await r.json()) as { versao: string };
        if (versao !== null && nova !== versao) router.refresh();
        versao = nova;
      } catch {
        // sem rede: tenta na próxima volta
      }
    }
    verificar();
    const timer = setInterval(verificar, 5_000);
    document.addEventListener("visibilitychange", verificar);
    return () => {
      parado = true;
      clearInterval(timer);
      document.removeEventListener("visibilitychange", verificar);
    };
  }, [blockId, router]);

  function escolherImagens(files: File[]) {
    const cabem = files.slice(0, MAX_IMAGENS - imagens.length);
    if (cabem.length < files.length) toast.error(t("maxImages", { max: MAX_IMAGENS }));
    setImagens((atuais) => [
      ...atuais,
      ...cabem.map((file) => ({ file, preview: URL.createObjectURL(file) })),
    ]);
  }
  function removerImagem(preview: string) {
    URL.revokeObjectURL(preview);
    setImagens((atuais) => atuais.filter((i) => i.preview !== preview));
  }
  function limparImagens() {
    imagens.forEach((i) => URL.revokeObjectURL(i.preview));
    setImagens([]);
  }

  async function send() {
    if (!codigo || !nome.trim() || (!mensagem.trim() && imagens.length === 0)) return;
    setSending(true);
    try {
      // Uma de cada vez: em rede móvel, cinco envios em paralelo competem pela
      // mesma ligação e falham mais do que terminam.
      const urls: string[] = [];
      for (const i of imagens) {
        urls.push(
          await uploadFile(i.file, "image", (input) =>
            requestWallUpload({ ...input, codigo, blockId }),
          ),
        );
      }
      const r = await postWallMessage({
        codigo,
        blockId,
        nome,
        mensagem,
        imagens: urls,
        urgente: manutencao && urgente,
      });
      if (!r.ok) {
        toast.error(
          r.motivo === "muitas"
            ? t("tooMany")
            : r.motivo === "vazio"
              ? t("empty")
              : t("failed"),
        );
        return;
      }
      setMensagem("");
      setUrgente(false);
      limparImagens();
      setAberto(false);
      toast.success(t("posted"));
      router.refresh();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : t("failed"));
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="rounded-xl border bg-white p-4 text-left">
      <div className="font-medium text-zinc-900">{titulo || t("title")}</div>
      {descricao ? (
        <p className="mt-0.5 text-xs text-zinc-500">{descricao}</p>
      ) : null}

      {codigo && !aberto ? (
        <Button
          className="mt-3 w-full text-white"
          style={{ backgroundColor: color }}
          onClick={() => setAberto(true)}
        >
          <Plus />
          {t("add")}
        </Button>
      ) : null}

      {codigo && aberto ? (
        <div className="mt-3 space-y-2">
          <Input
            placeholder={t("yourName")}
            maxLength={40}
            value={nome}
            onChange={(e) => setNome(e.target.value)}
          />
          <textarea
            rows={2}
            maxLength={500}
            placeholder={t("yourMessage")}
            value={mensagem}
            onChange={(e) => setMensagem(e.target.value)}
            className="w-full rounded-lg border bg-transparent px-3 py-2 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
          />

          {imagens.length > 0 ? (
            <div className="flex flex-wrap gap-2 pt-1.5">
              {imagens.map((i) => (
                <div key={i.preview} className="relative">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={i.preview} alt="" className="size-20 rounded-lg object-cover" />
                  <button
                    type="button"
                    onClick={() => removerImagem(i.preview)}
                    disabled={sending}
                    className="absolute -right-1.5 -top-1.5 flex size-5 items-center justify-center rounded-full bg-zinc-900 text-white"
                  >
                    <X className="size-3" />
                  </button>
                </div>
              ))}
            </div>
          ) : null}
          {imagens.length < MAX_IMAGENS ? (
            <Button
              variant="outline"
              className="w-full"
              onClick={() => fileInput.current?.click()}
              disabled={sending}
            >
              <ImagePlus />
              {imagens.length > 0 ? t("addMoreImages", { max: MAX_IMAGENS }) : t("addImage")}
            </Button>
          ) : null}
          <input
            ref={fileInput}
            type="file"
            accept="image/jpeg,image/png,image/webp,image/gif"
            multiple
            className="hidden"
            onChange={(e) => {
              const files = Array.from(e.target.files ?? []);
              if (files.length > 0) escolherImagens(files);
              e.target.value = "";
            }}
          />

          {manutencao ? (
            <label className="flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-2 text-sm text-zinc-800 has-[:checked]:border-red-300 has-[:checked]:bg-red-50 has-[:checked]:text-red-800">
              <input
                type="checkbox"
                checked={urgente}
                onChange={(e) => setUrgente(e.target.checked)}
                className="size-4 accent-red-600"
              />
              {t("urgent")}
            </label>
          ) : null}

          <Button
            className="w-full text-white"
            style={{ backgroundColor: color }}
            onClick={send}
            disabled={sending || !nome.trim() || (!mensagem.trim() && imagens.length === 0)}
          >
            {sending ? <Loader2 className="animate-spin" /> : <Send />}
            {t("send")}
          </Button>
          <Button
            variant="ghost"
            className="w-full"
            onClick={() => setAberto(false)}
            disabled={sending}
          >
            {t("cancel")}
          </Button>
        </div>
      ) : null}

      <div className="mt-4 space-y-3">
        {mensagens.length === 0 ? (
          <p className="text-sm text-zinc-400">{t("empty")}</p>
        ) : (
          mensagens.map((m) => (
            <div
              key={m.id}
              className="rounded-lg px-3 py-2"
              style={
                manutencao
                  ? { backgroundColor: estadoManutencao(estados[m.id] ?? m.estado).cor }
                  : { backgroundColor: "#fafafa" }
              }
            >
              <div className="flex items-baseline justify-between gap-2">
                <span className="truncate text-sm font-medium text-zinc-900">
                  {m.nome}
                </span>
                {manutencao ? (
                  <span
                    className="shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold"
                    style={{
                      backgroundColor: "#ffffffcc",
                      color: estadoManutencao(estados[m.id] ?? m.estado).texto,
                    }}
                  >
                    {t(`status_${estadoManutencao(estados[m.id] ?? m.estado).valor}`)}
                  </span>
                ) : null}
                <span className="shrink-0 text-xs text-zinc-500">
                  {agora === null
                    ? new Date(m.createdAt).toLocaleDateString(locale)
                    : tempoRelativo(m.createdAt, agora, locale)}
                </span>
              </div>
              {m.mensagem ? (
                <p className="mt-0.5 whitespace-pre-line break-words text-sm text-zinc-800">
                  {m.mensagem}
                </p>
              ) : null}
              {m.imagens.length === 1 ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={m.imagens[0]}
                  alt=""
                  className="mt-2 max-h-72 w-full rounded-lg object-cover"
                />
              ) : m.imagens.length > 1 ? (
                <div className="mt-2 grid grid-cols-2 gap-1.5">
                  {m.imagens.map((src) => (
                    <a key={src} href={src} target="_blank" rel="noreferrer">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={src} alt="" className="aspect-square w-full rounded-lg object-cover" />
                    </a>
                  ))}
                </div>
              ) : null}
              {manutencao && mudar ? (
                <EstadoChips messageId={m.id} atual={estados[m.id] ?? m.estado} onMudar={mudar} />
              ) : null}
            </div>
          ))
        )}
      </div>
    </div>
  );
}
