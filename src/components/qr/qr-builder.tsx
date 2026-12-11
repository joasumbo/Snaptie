"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { QRCodeCanvas } from "qrcode.react";
import { toast } from "sonner";
import { QrSeriesModal } from "./qr-series-modal";
import {
  ArrowLeft,
  ArrowUp,
  ArrowDown,
  Pencil,
  Trash2,
  Plus,
  Copy,
  Download,
  ExternalLink,
  Palette,
  Eye,
  MessagesSquare,
  Printer,
  BarChart3,
  Gamepad2,
} from "lucide-react";
import { useTranslations } from "next-intl";
import type { BlockType } from "@prisma/client";
import { BLOCK_TYPE_LABELS, parBotoes, isMural, isDiversao, emailsManutencao } from "@/lib/qr";
import { descreverRegra, lerLembrete } from "@/lib/lembrete";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { StatusBadge } from "@/components/ui/status-badge";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { QrPage, type QrPageData } from "./qr-page";
import { QrFormModal, type EditableQr } from "./qr-form-modal";
import { BlockFormModal, type EditableBlock } from "./block-form-modal";
import { PageSettingsModal, type PageSettings } from "./page-settings-modal";
import { WallMessagesModal } from "./wall-messages-modal";
import { DiversaoDados } from "./diversao/dados";
import { lerQuiz, lerMiniJogo, lerVotacao, lerRoda, lerPerguntas, NOME_JOGO } from "@/lib/diversao";
import type { WallMessage } from "./message-wall";
import {
  deleteBlock,
  moveBlock,
  setQrPublished,
} from "@/app/dashboard/qr-codes/actions";

type BuilderBlock = EditableBlock & { ordem: number; mensagens: WallMessage[] };

type Qr = {
  id: string;
  nome: string;
  slug: string;
  descricao: string | null;
  corPrimaria: string | null;
  corSecundaria: string | null;
  logo: string | null;
  imagemCapa: string | null;
  logoTamanho: string;
  logoForma: string;
  nomeTamanho: string;
  mostrarLogo: boolean;
  mostrarNome: boolean;
  edicaoPublica: boolean;
  edicaoPersonalizacao: boolean;
  temPin: boolean;
  acessoModo: string;
  idioma: string | null;
  temAcessoPin: boolean;
  ativado: boolean;
  publicado: boolean;
  scansTotal: number;
};

type Company = { nome: string; logo: string | null; corPrimaria: string | null };

function summary(b: BuilderBlock): string {
  const c = b.conteudo;
  const s = (k: string) => (typeof c[k] === "string" ? (c[k] as string) : "");
  if (b.tipo === "TEXTO" || b.tipo === "TITULO") return s("texto");
  if (b.tipo === "WHATSAPP" || b.tipo === "TELEFONE") return s("numero");
  if (b.tipo === "EMAIL") return s("email");
  if (b.tipo === "WIFI") return s("ssid");
  if (b.tipo === "CARROSSEL")
    return `${Array.isArray(c.imagens) ? (c.imagens as unknown[]).length : 0} imagens`;
  if (isMural(b.tipo)) {
    const n = b.mensagens.length;
    const contagem = n === 1 ? "1 mensagem" : `${n} mensagens`;
    if (b.tipo !== "MANUTENCAO") return contagem;
    const avisados = emailsManutencao(c);
    return avisados.length ? `${contagem} · avisa ${avisados.join(", ")}` : contagem;
  }
  if (b.tipo === "OPINIAO") {
    const n = b.mensagens.length;
    const contagem = n === 1 ? "1 opinião" : `${n} opiniões`;
    const avisados = emailsManutencao(c);
    return avisados.length ? `${contagem} · avisa ${avisados.join(", ")}` : contagem;
  }
  if (b.tipo === "LEMBRETE") {
    const l = lerLembrete(c);
    return `${descreverRegra(l)}${l.emails.length ? ` · para ${l.emails.join(", ")}` : ""}`;
  }
  if (b.tipo === "CHAT") {
    const n = Array.isArray(c.acoes) ? (c.acoes as unknown[]).length : 0;
    return n === 1 ? "1 ação" : `${n} ações`;
  }
  if (b.tipo === "QUIZ") {
    const q = lerQuiz(c);
    return `${q.temas.join(", ")} · ${q.perguntas} perguntas`;
  }
  if (b.tipo === "MINIJOGO") return lerMiniJogo(c).jogos.map((j) => NOME_JOGO[j]).join(" · ");
  if (b.tipo === "VOTACAO") {
    const v = lerVotacao(c);
    return `${v.pergunta}${v.fechada ? " (fechada)" : ""}`;
  }
  if (b.tipo === "RODA_SORTE") return lerRoda(c).premios.map((p) => p.nome).join(" · ");
  if (b.tipo === "RANKING") return "Melhores jogadores desta página";
  if (b.tipo === "PERGUNTAS_ANONIMAS") return lerPerguntas(c).moderar ? "Com aprovação antes do ecrã" : "Aparecem logo no ecrã";
  if (b.tipo === "BOTAO_IMAGEM") return s("url") || "sem link";
  if (b.tipo === "PAR_BOTOES") {
    return parBotoes(c)
      .map((x, i) => x.texto || `Botão ${i + 1}`)
      .join(" · ");
  }
  return s("url");
}

export default function QrBuilder({
  qr,
  company,
  blocks: initialBlocks,
  publicUrl,
}: {
  qr: Qr;
  company: Company;
  blocks: BuilderBlock[];
  publicUrl: string;
}) {
  const router = useRouter();
  const ts = useTranslations("Stats");
  // Kept in local state so deletions and reordering show instantly, before the
  // server round-trip and refresh complete.
  const [blocks, setBlocks] = useState(initialBlocks);
  useEffect(() => setBlocks(initialBlocks), [initialBlocks]);
  const [seriesOpen, setSeriesOpen] = useState(false);
  const [editingQr, setEditingQr] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [blockModal, setBlockModal] = useState<
    { mode: "create" } | { mode: "edit"; block: EditableBlock } | null
  >(null);
  const [deleteTarget, setDeleteTarget] = useState<BuilderBlock | null>(null);
  const [wallTarget, setWallTarget] = useState<BuilderBlock | null>(null);
  const [diversaoTarget, setDiversaoTarget] = useState<BuilderBlock | null>(null);
  const [busy, setBusy] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const qrColor = qr.corPrimaria || "#0f172a";

  const previewData: QrPageData = {
    nome: qr.nome,
    descricao: qr.descricao,
    logo: qr.logo ?? company.logo,
    imagemCapa: qr.imagemCapa,
    logoTamanho: qr.logoTamanho,
    logoForma: qr.logoForma,
    nomeTamanho: qr.nomeTamanho,
    mostrarLogo: qr.mostrarLogo,
    mostrarNome: qr.mostrarNome,
    corPrimaria: qr.corPrimaria ?? company.corPrimaria,
    companyNome: company.nome,
    blocks: blocks
      .filter((b) => b.ativo)
      .map((b) => ({
        id: b.id,
        tipo: b.tipo,
        titulo: b.titulo,
        cor: b.cor,
        descricao: b.descricao,
        conteudo: b.conteudo,
        mensagens: b.mensagens,
      })),
  };

  async function handlePublish() {
    setBusy(true);
    try {
      const r = await setQrPublished(qr.id, !qr.publicado);
      if (!r.ok) toast.error(r.message);
      else router.refresh();
    } catch {
      toast.error("Ocorreu um erro. Tente novamente.");
    } finally {
      setBusy(false);
    }
  }

  async function handleMove(id: string, direction: "up" | "down") {
    // Reorder locally first for an immediate response.
    setBlocks((arr) => {
      const idx = arr.findIndex((b) => b.id === id);
      const swap = direction === "up" ? idx - 1 : idx + 1;
      if (idx < 0 || swap < 0 || swap >= arr.length) return arr;
      const next = [...arr];
      [next[idx], next[swap]] = [next[swap], next[idx]];
      return next;
    });
    setBusy(true);
    try {
      const r = await moveBlock(id, direction);
      if (!r.ok) {
        toast.error(r.message);
        router.refresh(); // revert to the server order
      } else {
        router.refresh();
      }
    } catch {
      toast.error("Ocorreu um erro. Tente novamente.");
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  async function handleDelete() {
    if (!deleteTarget) return;
    const id = deleteTarget.id;
    // Remove it from the list immediately; restore on failure.
    setBlocks((arr) => arr.filter((b) => b.id !== id));
    setDeleteTarget(null);
    setBusy(true);
    try {
      const r = await deleteBlock(id);
      if (!r.ok) {
        toast.error(r.message);
        router.refresh();
        return;
      }
      router.refresh();
    } catch {
      toast.error("Ocorreu um erro. Tente novamente.");
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  function copyLink() {
    navigator.clipboard.writeText(publicUrl).then(
      () => toast.success("Ligação copiada."),
      () => toast.error("Não foi possível copiar."),
    );
  }

  function downloadQr(format: "png" | "svg" = "png") {
    // Descarrega pela rota do servidor: gera em alta resolucao e e fiavel em
    // todos os browsers (o canvas de 150px falhava e ficava pequeno para imprimir).
    const link = document.createElement("a");
    link.href = `/api/qr/${qr.id}?format=${format}&size=1024`;
    link.download = `${qr.slug}.${format}`;
    document.body.appendChild(link);
    link.click();
    link.remove();
  }

  const editableQr: EditableQr = {
    id: qr.id,
    nome: qr.nome,
    descricao: qr.descricao,
    corPrimaria: qr.corPrimaria,
    corSecundaria: qr.corSecundaria,
  };
  const pageSettings: PageSettings = { ...qr };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-2xl font-semibold tracking-tight">{qr.nome}</h1>
          <StatusBadge tone={qr.publicado ? "success" : "neutral"}>
            {qr.publicado ? "Publicado" : "Rascunho"}
          </StatusBadge>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-muted px-2.5 py-1 text-sm font-medium text-muted-foreground">
            <Eye className="size-4" />
            {qr.scansTotal} {ts("views")}
          </span>
        </div>
        <div className="flex flex-wrap gap-2 sm:shrink-0">
          <Button variant="outline" size="sm" nativeButton={false} render={<Link href="/dashboard/qr-codes" />}>
            <ArrowLeft />
            Voltar
          </Button>
          <Button variant="outline" size="sm" onClick={() => setEditingQr(true)}>
            Editar
          </Button>
          <Button variant="outline" size="sm" onClick={() => setSettingsOpen(true)}>
            <Palette />
            Personalizar
          </Button>
          <Button size="sm" onClick={handlePublish} disabled={busy}>
            {qr.publicado ? "Despublicar" : "Publicar"}
          </Button>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
        {/* min-w-0: sem isto, um texto comprido alargava a coluna para a direita. */}
        <div className="min-w-0 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-medium">Elementos</h2>
            <Button size="sm" onClick={() => setBlockModal({ mode: "create" })}>
              <Plus />
              Adicionar elemento
            </Button>
          </div>

          {blocks.length === 0 ? (
            <Card>
              <CardContent className="py-10 text-center text-sm text-muted-foreground">
                Ainda não há elementos. Adicione o primeiro.
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-2">
              {blocks.map((block, i) => (
                <Card key={block.id} className="transition-all hover:shadow-md">
                  <CardContent className="flex items-center gap-3">
                    <div className="flex shrink-0 flex-col">
                      <Button
                        variant="ghost"
                        size="icon-xs"
                        disabled={busy || i === 0}
                        onClick={() => handleMove(block.id, "up")}
                      >
                        <ArrowUp />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon-xs"
                        disabled={busy || i === blocks.length - 1}
                        onClick={() => handleMove(block.id, "down")}
                      >
                        <ArrowDown />
                      </Button>
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                        <span className="break-words font-medium">
                          {block.titulo || BLOCK_TYPE_LABELS[block.tipo]}
                        </span>
                        <Badge variant="secondary">
                          {BLOCK_TYPE_LABELS[block.tipo]}
                        </Badge>
                        {!block.ativo ? (
                          <StatusBadge tone="neutral">Inativo</StatusBadge>
                        ) : null}
                      </div>
                      {/* O resumo parte em várias linhas (até 3) em vez de esticar a linha. */}
                      <div className="line-clamp-3 whitespace-normal break-words text-sm text-muted-foreground">
                        {summary(block) || "—"}
                      </div>
                    </div>
                    <div className="flex gap-1">
                      {block.tipo === "MANUTENCAO" ? (
                        // Gerir ocorrências é a tarefa do dia a dia num mural de
                        // manutenção, não uma opção secundária: leva texto, ao
                        // contrário do mural de recados, onde é só consultar.
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => setWallTarget(block)}
                        >
                          <MessagesSquare />
                          Ocorrências
                          {block.mensagens.length > 0
                            ? ` (${block.mensagens.length})`
                            : ""}
                        </Button>
                      ) : isMural(block.tipo) || block.tipo === "OPINIAO" || block.tipo === "LEMBRETE" ? (
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          title={
                            block.tipo === "OPINIAO"
                              ? "Ver opiniões"
                              : block.tipo === "LEMBRETE"
                                ? "Ver lembretes enviados"
                                : "Ver mensagens"
                          }
                          onClick={() => setWallTarget(block)}
                        >
                          <MessagesSquare />
                        </Button>
                      ) : isDiversao(block.tipo) ? (
                        <Button variant="outline" size="sm" onClick={() => setDiversaoTarget(block)}>
                          <Gamepad2 />
                          {block.tipo === "PERGUNTAS_ANONIMAS" ? "Perguntas" : block.tipo === "RODA_SORTE" ? "Prémios" : block.tipo === "VOTACAO" ? "Votos" : "Pontuações"}
                        </Button>
                      ) : null}
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        onClick={() => setBlockModal({ mode: "edit", block })}
                      >
                        <Pencil />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        className="text-destructive hover:text-destructive"
                        onClick={() => setDeleteTarget(block)}
                      >
                        <Trash2 />
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </div>

        <div className="space-y-4">
          {/* Live preview */}
          <div>
            <h2 className="mb-2 font-medium">Pré-visualização</h2>
            <div className="mx-auto w-full max-w-[320px] overflow-hidden rounded-[2rem] border-4 border-foreground/80 bg-white shadow-xl">
              <div className="max-h-[560px] overflow-y-auto">
                <QrPage data={previewData} />
              </div>
            </div>
          </div>

          <Card className="h-fit">
            <CardContent className="space-y-3">
              <h2 className="font-medium">Código QR</h2>
              <div className="flex justify-center rounded-xl bg-white p-4 ring-1 ring-foreground/10">
                <QRCodeCanvas
                  ref={canvasRef}
                  value={publicUrl}
                  size={150}
                  fgColor={qrColor}
                  level="M"
                  marginSize={2}
                />
              </div>
              <div className="flex items-center gap-2">
                <code className="min-w-0 flex-1 truncate rounded-md bg-muted px-2 py-1 text-xs">
                  {publicUrl}
                </code>
                <Button variant="outline" size="icon-sm" onClick={copyLink}>
                  <Copy />
                </Button>
              </div>
              <div className="grid grid-cols-3 gap-2">
                <Button variant="outline" size="sm" onClick={() => downloadQr("png")}>
                  <Download />
                  PNG
                </Button>
                <Button variant="outline" size="sm" onClick={() => downloadQr("svg")}>
                  <Download />
                  SVG
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  nativeButton={false}
                  render={<a href={publicUrl} target="_blank" rel="noreferrer" />}
                >
                  <ExternalLink />
                  Abrir
                </Button>
              </div>
              <Button variant="outline" size="sm" className="w-full" onClick={() => setSeriesOpen(true)}>
                <Copy />
                Duplicar em série
              </Button>
              <Button
                size="sm"
                className="w-full"
                nativeButton={false}
                render={<Link href={`/dashboard/qr-codes/${qr.id}/cartaz`} />}
              >
                <Printer />
                Cartaz para imprimir
              </Button>
              <Button
                variant="outline"
                size="sm"
                className="w-full"
                nativeButton={false}
                render={<Link href={`/dashboard/estatisticas?qr=${qr.id}`} />}
              >
                <BarChart3 />
                Estatísticas deste QR
              </Button>
            </CardContent>
          </Card>
        </div>
      </div>

      {seriesOpen ? (
        <QrSeriesModal source={{ id: qr.id, nome: qr.nome }} onClose={() => setSeriesOpen(false)} />
      ) : null}

      {editingQr ? (
        <QrFormModal
          qr={editableQr}
          onClose={() => setEditingQr(false)}
          onSaved={() => setEditingQr(false)}
        />
      ) : null}

      {settingsOpen ? (
        <PageSettingsModal
          qr={pageSettings}
          onClose={() => setSettingsOpen(false)}
          onSaved={() => setSettingsOpen(false)}
        />
      ) : null}

      {blockModal ? (
        <BlockFormModal
          qrId={qr.id}
          block={blockModal.mode === "edit" ? blockModal.block : undefined}
          onClose={() => setBlockModal(null)}
          onSaved={(updated) => {
            if (updated) {
              setBlocks((arr) =>
                arr.map((b) => (b.id === updated.id ? { ...b, ...updated } : b)),
              );
            }
            setBlockModal(null);
          }}
        />
      ) : null}

      {wallTarget ? (
        <WallMessagesModal
          titulo={wallTarget.titulo || BLOCK_TYPE_LABELS[wallTarget.tipo]}
          manutencao={wallTarget.tipo === "MANUTENCAO"}
          mensagens={wallTarget.mensagens}
          onClose={() => setWallTarget(null)}
        />
      ) : null}

      {diversaoTarget ? (
        <DiversaoDados
          blockId={diversaoTarget.id}
          titulo={diversaoTarget.titulo || BLOCK_TYPE_LABELS[diversaoTarget.tipo]}
          onClose={() => setDiversaoTarget(null)}
        />
      ) : null}

      <ConfirmDialog
        open={deleteTarget !== null}
        title="Eliminar elemento"
        message={deleteTarget ? `Eliminar "${deleteTarget.titulo}"?` : ""}
        isLoading={busy}
        onConfirm={handleDelete}
        onClose={() => setDeleteTarget(null)}
      />
    </div>
  );
}
