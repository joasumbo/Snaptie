"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, X, Upload, FileText, Film } from "lucide-react";
import type { BlockType } from "@prisma/client";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { uploadFile } from "@/lib/upload-client";
import type { UploadKind } from "@/lib/storage";
import {
  ACTION_TYPES,
  CONTENT_TYPES,
  DIVERSAO_TYPES,
  BLOCK_TYPE_LABELS,
  TYPE_FIELD,
  isContentBlock,
  temTitulo,
  BUTTON_SHAPES,
  BUTTON_WIDTH,
  buttonShape,
  parBotoes,
  emailsManutencao,
  type ParBotao,
} from "@/lib/qr";
import { addBlock, produtosParaPagamento, qrsParaCopia, updateBlock } from "@/app/dashboard/qr-codes/actions";
import { DiversaoEditor } from "@/components/qr/diversao/editor";
import { normalizarDiversao, validarDiversao } from "@/lib/diversao";
import { DIAS_SEMANA, lerLembrete, type RegraLembrete } from "@/lib/lembrete";
import { lerPagamento, PAGAMENTO_MAX_CENTIMOS, PAGAMENTO_MIN_CENTIMOS } from "@/lib/pagamentos";
import { Segmented } from "@/components/ui/segmented";

export type EditableBlock = {
  id: string;
  tipo: BlockType;
  titulo: string;
  cor: string | null;
  descricao: string | null;
  conteudo: Record<string, unknown>;
  ativo: boolean;
  editavelPublico: boolean;
};

type Props = {
  qrId: string;
  block?: EditableBlock;
  onClose: () => void;
  // On edit, receives the updated fields so the list can refresh instantly.
  onSaved: (updated?: Partial<EditableBlock> & { id: string }) => void;
};

const ACCEPT: Record<UploadKind, string> = {
  image: "image/*",
  video: "video/*",
  pdf: "application/pdf",
};

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1.5">
      <Label>{label}</Label>
      {children}
    </div>
  );
}

function str(c: Record<string, unknown>, k: string): string {
  return typeof c[k] === "string" ? (c[k] as string) : "";
}

// File chosen locally but not yet uploaded — keeps a preview URL for display.
type Pending = { file: File; preview: string };

export function BlockFormModal({ qrId, block, onClose, onSaved }: Props) {
  const router = useRouter();
  const isEdit = Boolean(block);
  const fileInput = useRef<HTMLInputElement>(null);

  const [tipo, setTipo] = useState<BlockType | null>(block?.tipo ?? null);
  const [titulo, setTitulo] = useState(block?.titulo ?? "");
  const [cor, setCor] = useState(block?.cor ?? "");
  const [descricao, setDescricao] = useState(block?.descricao ?? "");
  const [ativo, setAtivo] = useState(block?.ativo ?? true);
  const [editavelPublico, setEditavelPublico] = useState(
    block?.editavelPublico ?? false,
  );

  const c = block?.conteudo ?? {};
  // Os elementos de Diversão guardam a configuração toda num objeto.
  const [diversao, setDiversao] = useState<Record<string, unknown>>(c as Record<string, unknown>);
  const [url, setUrl] = useState(str(c, "url"));
  const [texto, setTexto] = useState(str(c, "texto"));
  const [numero, setNumero] = useState(str(c, "numero"));
  const [mensagem, setMensagem] = useState(str(c, "mensagem"));
  const [email, setEmail] = useState(str(c, "email"));
  const [ssid, setSsid] = useState(str(c, "ssid"));
  const [password, setPassword] = useState(str(c, "password"));
  const [imagens, setImagens] = useState<string[]>(
    Array.isArray(c.imagens) ? (c.imagens as string[]) : [],
  );
  const [orientacao, setOrientacao] = useState<string>(
    typeof c.orientacao === "string" ? (c.orientacao as string) : "vertical",
  );
  // As ações do bloco de registo, uma por linha — é a forma mais direta de
  // editar uma lista curta sem inventar um construtor.
  const [acoes, setAcoes] = useState<string>(
    Array.isArray(c.acoes) ? (c.acoes as string[]).join("\n") : "",
  );
  // O botão com imagem guarda a imagem à parte do link: `url` é para onde leva,
  // `imagem` é o que se vê.
  const [imagem, setImagem] = useState(str(c, "imagem"));
  // Os dois endereços avisados a cada participação. O primeiro é obrigatório,
  // o segundo é uma cortesia para quem quer um substituto em cópia.
  const [emails, setEmails] = useState<string[]>(() => {
    const lista = emailsManutencao(c);
    return [lista[0] ?? "", lista[1] ?? ""];
  });
  // O lembrete do dono: quando é enviado e se aparece na página.
  const lembreteInicial = lerLembrete(c);
  const [regra, setRegra] = useState<RegraLembrete>(lembreteInicial.regra);
  const [dataLembrete, setDataLembrete] = useState(lembreteInicial.data);
  const [diaMes, setDiaMes] = useState(String(lembreteInicial.diaMes));
  const [diaSemana, setDiaSemana] = useState(String(lembreteInicial.diaSemana));
  const [hora, setHora] = useState(lembreteInicial.hora);
  const [mostrarLembrete, setMostrarLembrete] = useState(lembreteInicial.mostrar);
  // O pagamento: valor fixo em euros, ou o visitante escolhe quanto.
  const pagamentoInicial = lerPagamento(c);
  const [valorPagamento, setValorPagamento] = useState(
    pagamentoInicial.valorCentimos ? String(pagamentoInicial.valorCentimos / 100).replace(".", ",") : "",
  );
  const [valorLivre, setValorLivre] = useState(pagamentoInicial.valorLivre);
  const [textoBotao, setTextoBotao] = useState(pagamentoInicial.textoBotao);
  // O QR demo a enviar a quem paga ("" = nenhum) e a lista para escolher.
  const [copiaQrId, setCopiaQrId] = useState(pagamentoInicial.copiaQrId);
  const [qrsCopia, setQrsCopia] = useState<{ id: string; nome: string }[] | null>(null);
  useEffect(() => {
    if (tipo !== "PAGAMENTO" || qrsCopia !== null) return;
    qrsParaCopia(qrId)
      .then(setQrsCopia)
      .catch(() => setQrsCopia([]));
  }, [tipo, qrId, qrsCopia]);
  // Produto por correio vendido pelo botão ("" = nenhum).
  const [produtoId, setProdutoId] = useState(pagamentoInicial.produtoId);
  const [produtos, setProdutos] = useState<{ id: string; nome: string; totalCentimos: number }[] | null>(null);
  useEffect(() => {
    if (tipo !== "PAGAMENTO" || produtos !== null) return;
    produtosParaPagamento()
      .then(setProdutos)
      .catch(() => setProdutos([]));
  }, [tipo, produtos]);
  // Os dois botões lado a lado. São sempre dois, por isso o estado tem sempre
  // dois lugares — nunca se acrescenta nem se tira nenhum.
  const [par, setPar] = useState<ParBotao[]>(() => parBotoes(c));
  const [parFiles, setParFiles] = useState<(Pending | null)[]>([null, null]);
  const parInputs = [
    useRef<HTMLInputElement>(null),
    useRef<HTMLInputElement>(null),
  ];
  const [forma, setForma] = useState<string>(buttonShape(c.forma));
  const [tamanho, setTamanho] = useState<string>(
    BUTTON_WIDTH[String(c.tamanho)] ? String(c.tamanho) : "5",
  );

  // Files picked but not yet uploaded. Only sent to R2 on submit.
  const [single, setSingle] = useState<Pending | null>(null);
  const [novas, setNovas] = useState<Pending[]>([]);

  // Vídeo: a imagem que aparece antes de carregar no play. Sem ela, mostra-se
  // o primeiro fotograma do próprio vídeo.
  const [capa, setCapa] = useState(str(c, "capa"));
  const [capaNova, setCapaNova] = useState<Pending | null>(null);
  const capaInput = useRef<HTMLInputElement>(null);
  // Carrossel de imagens: passar sozinho, de quantos em quantos segundos.
  const [automatico, setAutomatico] = useState(c.automatico === true);
  const [intervalo, setIntervalo] = useState(String([3, 4, 6, 8].includes(Number(c.intervalo)) ? c.intervalo : 4));
  // Carrossel de vídeos: os já guardados e os escolhidos agora.
  const [videos, setVideos] = useState<string[]>(
    Array.isArray(c.videos) ? (c.videos as unknown[]).filter((v): v is string => typeof v === "string") : [],
  );
  const [videosNovos, setVideosNovos] = useState<Pending[]>([]);
  const videosInput = useRef<HTMLInputElement>(null);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const field = tipo ? TYPE_FIELD[tipo] : null;
  const singleKind: UploadKind | null =
    field === "imagem" || field === "botaoImagem"
      ? "image"
      : field === "video"
        ? "video"
        : field === "pdf"
          ? "pdf"
          : null;
  // No botão com imagem o ficheiro carregado é a imagem de fundo, não o `url` —
  // esse fica reservado para o destino do link.
  const ficheiroEmImagem = field === "botaoImagem";

  function pickSingle(file: File) {
    setSingle({ file, preview: URL.createObjectURL(file) });
  }
  function clearSingle() {
    if (single) URL.revokeObjectURL(single.preview);
    setSingle(null);
    // also drops a previously saved file (on edit)
    if (ficheiroEmImagem) setImagem("");
    else setUrl("");
  }
  function setParCampo(i: number, key: keyof ParBotao, value: string) {
    setPar((arr) => arr.map((b, j) => (j === i ? { ...b, [key]: value } : b)));
  }
  function pickPar(i: number, file: File) {
    setParFiles((arr) =>
      arr.map((p, j) => (j === i ? { file, preview: URL.createObjectURL(file) } : p)),
    );
  }
  function clearPar(i: number) {
    setParFiles((arr) => {
      const alvo = arr[i];
      if (alvo) URL.revokeObjectURL(alvo.preview);
      return arr.map((p, j) => (j === i ? null : p));
    });
    setParCampo(i, "imagem", "");
  }
  function addCarouselFiles(files: FileList) {
    const next = Array.from(files).map((file) => ({
      file,
      preview: URL.createObjectURL(file),
    }));
    setNovas((arr) => [...arr, ...next]);
  }
  function removeNova(i: number) {
    setNovas((arr) => {
      const target = arr[i];
      if (target) URL.revokeObjectURL(target.preview);
      return arr.filter((_, j) => j !== i);
    });
  }

  async function handleSubmit() {
    if (!tipo) return;
    setError(null);
    setSubmitting(true);
    try {
      let conteudo: Record<string, unknown>;
      switch (field) {
        case "url":
          conteudo = { url };
          break;
        case "texto":
        case "titulo":
          conteudo = { texto };
          break;
        case "telefone":
          conteudo = { numero };
          break;
        case "email":
          conteudo = { email };
          break;
        case "whatsapp":
          conteudo = { numero, mensagem };
          break;
        case "wifi":
          conteudo = { ssid, password };
          break;
        case "imagem":
        case "video":
        case "pdf": {
          // Upload the picked file now (only on confirm); keep the existing one otherwise.
          const finalUrl = single ? await uploadFile(single.file, singleKind!) : url;
          if (field === "video") {
            const finalCapa = capaNova ? await uploadFile(capaNova.file, "image") : capa;
            conteudo = { url: finalUrl, capa: finalCapa };
          } else {
            conteudo = { url: finalUrl };
          }
          break;
        }
        case "carrossel": {
          const uploaded: string[] = [];
          for (const p of novas) uploaded.push(await uploadFile(p.file, "image"));
          conteudo = {
            imagens: [...imagens, ...uploaded],
            orientacao,
            automatico,
            intervalo: Number(intervalo),
          };
          break;
        }
        case "videos": {
          const enviados: string[] = [];
          for (const p of videosNovos) enviados.push(await uploadFile(p.file, "video"));
          conteudo = { videos: [...videos, ...enviados] };
          break;
        }
        case "botaoImagem": {
          const finalImagem = single ? await uploadFile(single.file, "image") : imagem;
          conteudo = { imagem: finalImagem, url, forma, tamanho };
          break;
        }
        case "parBotoes": {
          const botoes: ParBotao[] = [];
          for (let i = 0; i < par.length; i++) {
            const escolhido = parFiles[i];
            botoes.push({
              ...par[i]!,
              imagem: escolhido
                ? await uploadFile(escolhido.file, "image")
                : par[i]!.imagem,
            });
          }
          conteudo = { botoes };
          break;
        }
        case "manutencao":
        case "opiniao":
          conteudo = { emails: emails.map((e) => e.trim()).filter(Boolean) };
          break;
        case "googleReview":
          conteudo = { url: url.trim() };
          break;
        case "pagamento": {
          const centimos = Math.round(Number(valorPagamento.replace(",", ".")) * 100);
          conteudo = {
            valorCentimos: Number.isFinite(centimos) && centimos > 0 ? centimos : 0,
            valorLivre,
            textoBotao: textoBotao.trim(),
            copiaQrId: produtoId ? "" : copiaQrId,
            produtoId,
          };
          break;
        }
        case "diversao": {
          const problema = validarDiversao(tipo, diversao);
          if (problema) {
            setError(problema);
            return;
          }
          conteudo = normalizarDiversao(tipo, diversao);
          break;
        }
        case "lembrete":
          conteudo = {
            regra,
            data: dataLembrete,
            diaMes: Number(diaMes),
            diaSemana: Number(diaSemana),
            hora,
            mensagem,
            emails: emails.map((e) => e.trim()).filter(Boolean),
            mostrar: mostrarLembrete,
          };
          break;
        case "registo":
          conteudo = {
            acoes: acoes
              .split("\n")
              .map((a) => a.trim())
              .filter(Boolean),
          };
          break;
        default:
          conteudo = {};
      }

      if ((field === "manutencao" || field === "opiniao" || field === "lembrete") && !emails[0]?.trim()) {
        setError("Indique o email que recebe os avisos.");
        return;
      }
      if (field === "googleReview" && !/^https:\/\//.test(url.trim())) {
        setError("Cole o link de avaliação da ficha Google (começa por https://).");
        return;
      }
      if (field === "pagamento") {
        const v = Number(conteudo.valorCentimos);
        if (!produtoId && !valorLivre && (v < PAGAMENTO_MIN_CENTIMOS || v > PAGAMENTO_MAX_CENTIMOS)) {
          setError("Indique o valor a pagar, entre 1 € e 10 000 €.");
          return;
        }
      }
      if (field === "lembrete" && regra === "data" && !dataLembrete) {
        setError("Escolha a data do lembrete.");
        return;
      }

      const payload = {
        titulo,
        cor: isContentBlock(tipo) ? null : cor,
        descricao: isContentBlock(tipo) ? null : descricao,
        conteudo,
        editavelPublico,
      };
      const result = isEdit
        ? await updateBlock({ id: block!.id, ativo, ...payload })
        : await addBlock({ qrId, tipo, ...payload });
      if (!result.ok) {
        setError(result.message);
        return;
      }
      onSaved(
        isEdit
          ? {
              id: block!.id,
              titulo,
              cor: payload.cor,
              descricao: payload.descricao,
              conteudo,
              ativo,
              editavelPublico,
            }
          : undefined,
      );
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Ocorreu um erro. Tente novamente.");
    } finally {
      setSubmitting(false);
    }
  }

  const singlePreview =
    single?.preview ?? ((ficheiroEmImagem ? imagem : url) || null);

  return (
    <Dialog
      open
      onOpenChange={(next) => {
        if (!next && !submitting) onClose();
      }}
    >
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>
            {isEdit ? `Editar ${BLOCK_TYPE_LABELS[tipo!]}` : "Novo elemento"}
          </DialogTitle>
        </DialogHeader>

        {error ? (
          <div className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">
            {error}
          </div>
        ) : null}

        {/* Type picker (create only) */}
        {!isEdit && !tipo ? (
          <div className="space-y-4">
            <div>
              <p className="mb-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">
                Ação
              </p>
              <div className="grid grid-cols-3 gap-2">
                {ACTION_TYPES.map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setTipo(t)}
                    className="rounded-lg border px-3 py-2 text-sm transition-colors hover:bg-muted"
                  >
                    {BLOCK_TYPE_LABELS[t]}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <p className="mb-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">
                Diversão
              </p>
              <div className="grid grid-cols-3 gap-2">
                {DIVERSAO_TYPES.map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setTipo(t)}
                    className="rounded-lg border px-3 py-2 text-sm transition-colors hover:bg-muted"
                  >
                    {BLOCK_TYPE_LABELS[t]}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <p className="mb-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">
                Conteúdo
              </p>
              <div className="grid grid-cols-3 gap-2">
                {CONTENT_TYPES.map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setTipo(t)}
                    className="rounded-lg border px-3 py-2 text-sm transition-colors hover:bg-muted"
                  >
                    {BLOCK_TYPE_LABELS[t]}
                  </button>
                ))}
              </div>
            </div>
          </div>
        ) : null}

        {/* Fields (once a type is chosen) */}
        {tipo ? (
          <div className="max-h-[60vh] space-y-4 overflow-y-auto pr-1">
            {/* The wall is a content element, but it is the one the owner names. */}
            {!isContentBlock(tipo) || temTitulo(tipo) ? (
              <Field label="Título">
                <Input value={titulo} onChange={(e) => setTitulo(e.target.value)} />
              </Field>
            ) : null}

            {field === "mural" ? (
              <p className="rounded-lg bg-muted/50 px-3 py-2 text-sm text-muted-foreground">
                São os visitantes que escrevem aqui: cada um deixa o nome e uma
                mensagem, e as mais recentes aparecem primeiro. Pode apagar
                qualquer mensagem a partir desta página.
              </p>
            ) : null}

            {field === "registo" ? (
              <Field label="Ações (uma por linha)">
                <textarea
                  value={acoes}
                  onChange={(e) => setAcoes(e.target.value)}
                  rows={5}
                  placeholder={"Entrou no transporte\nSaiu do transporte\nEntrou na escola\nSaiu da escola"}
                  className="w-full rounded-lg border border-input bg-transparent px-3 py-2 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
                />
                <p className="text-xs text-muted-foreground">
                  Cada linha vira um botão. O visitante toca e fica registado
                  com a data e a hora — não escreve texto.
                </p>
              </Field>
            ) : null}

            {field === "url" ? (
              <Field label={tipo === "MAPA" ? "Link do Google Maps" : "URL"}>
                <Input
                  placeholder="https://"
                  value={url}
                  onChange={(e) => setUrl(e.target.value)}
                />
              </Field>
            ) : null}

            {field === "texto" ? (
              <Field label="Texto">
                <textarea
                  rows={3}
                  value={texto}
                  onChange={(e) => setTexto(e.target.value)}
                  className="w-full rounded-lg border bg-transparent px-3 py-2 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
                />
              </Field>
            ) : null}

            {field === "titulo" ? (
              <Field label="Título">
                <Input
                  placeholder="Escreva o título"
                  value={texto}
                  onChange={(e) => setTexto(e.target.value)}
                />
              </Field>
            ) : null}

            {field === "telefone" ? (
              <Field label="Número de telefone">
                <Input
                  placeholder="+351 ..."
                  value={numero}
                  onChange={(e) => setNumero(e.target.value)}
                />
              </Field>
            ) : null}

            {field === "email" ? (
              <Field label="Email">
                <Input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </Field>
            ) : null}

            {field === "whatsapp" ? (
              <>
                <Field label="Número (com indicativo)">
                  <Input
                    placeholder="351912345678"
                    value={numero}
                    onChange={(e) => setNumero(e.target.value)}
                  />
                </Field>
                <Field label="Mensagem inicial (opcional)">
                  <Input
                    value={mensagem}
                    onChange={(e) => setMensagem(e.target.value)}
                  />
                </Field>
              </>
            ) : null}

            {field === "wifi" ? (
              <>
                <Field label="Nome da rede (SSID)">
                  <Input value={ssid} onChange={(e) => setSsid(e.target.value)} />
                </Field>
                <Field label="Palavra-passe">
                  <Input
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                  />
                </Field>
              </>
            ) : null}

            {/* Single file: image, video or pdf — preview only, uploaded on save */}
            {singleKind ? (
              <Field
                label={
                  tipo === "LOGO"
                    ? "Logótipo"
                    : field === "botaoImagem"
                      ? "Imagem de fundo"
                      : field === "imagem"
                        ? "Imagem"
                        : field === "video"
                          ? "Vídeo"
                          : "Ficheiro PDF"
                }
              >
                {singlePreview ? (
                  <div className="flex items-center gap-3 rounded-lg border p-2">
                    {singleKind === "image" ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={singlePreview}
                        alt=""
                        className="size-14 rounded-md object-cover"
                      />
                    ) : (
                      <div className="flex size-14 items-center justify-center rounded-md bg-muted text-muted-foreground">
                        {field === "video" ? (
                          <Film className="size-5" />
                        ) : (
                          <FileText className="size-5" />
                        )}
                      </div>
                    )}
                    <span className="min-w-0 flex-1 truncate text-sm text-muted-foreground">
                      {single ? single.file.name : "Ficheiro carregado"}
                    </span>
                    <Button type="button" variant="ghost" size="icon-sm" onClick={clearSingle}>
                      <X />
                    </Button>
                  </div>
                ) : (
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => fileInput.current?.click()}
                  >
                    <Upload />
                    Carregar ficheiro
                  </Button>
                )}
                <input
                  ref={fileInput}
                  type="file"
                  accept={ACCEPT[singleKind]}
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) pickSingle(f);
                    e.target.value = "";
                  }}
                />
              </Field>
            ) : null}

            {field === "video" ? (
              <Field label="Imagem de capa (opcional)">
                {capaNova || capa ? (
                  <div className="flex items-center gap-3 rounded-lg border p-2">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={capaNova?.preview ?? capa} alt="" className="h-14 w-24 rounded-md object-cover" />
                    <span className="min-w-0 flex-1 text-sm text-muted-foreground">
                      Aparece antes de carregar no play.
                    </span>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      onClick={() => {
                        if (capaNova) URL.revokeObjectURL(capaNova.preview);
                        setCapaNova(null);
                        setCapa("");
                      }}
                    >
                      <X />
                    </Button>
                  </div>
                ) : (
                  <>
                    <Button type="button" variant="outline" onClick={() => capaInput.current?.click()}>
                      <Upload />
                      Escolher imagem
                    </Button>
                    <p className="text-xs text-muted-foreground">
                      Sem imagem de capa, a página mostra o primeiro fotograma do vídeo.
                    </p>
                  </>
                )}
                <input
                  ref={capaInput}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    e.target.value = "";
                    if (f) setCapaNova({ file: f, preview: URL.createObjectURL(f) });
                  }}
                />
              </Field>
            ) : null}

            {field === "videos" ? (
              <Field label="Vídeos">
                <div className="space-y-2">
                  {videos.length > 0 || videosNovos.length > 0 ? (
                    <ul className="space-y-1.5">
                      {videos.map((v, i) => (
                        <li key={`v${i}`} className="flex items-center gap-2 rounded-lg border px-2 py-1.5 text-sm">
                          <Film className="size-4 shrink-0 text-muted-foreground" />
                          <span className="min-w-0 flex-1 truncate">Vídeo {i + 1}</span>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon-sm"
                            onClick={() => setVideos((arr) => arr.filter((_, j) => j !== i))}
                          >
                            <X />
                          </Button>
                        </li>
                      ))}
                      {videosNovos.map((p, i) => (
                        <li key={`n${i}`} className="flex items-center gap-2 rounded-lg border border-primary/40 px-2 py-1.5 text-sm">
                          <Film className="size-4 shrink-0 text-muted-foreground" />
                          <span className="min-w-0 flex-1 truncate">{p.file.name}</span>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon-sm"
                            onClick={() => setVideosNovos((arr) => arr.filter((_, j) => j !== i))}
                          >
                            <X />
                          </Button>
                        </li>
                      ))}
                    </ul>
                  ) : null}
                  <Button type="button" variant="outline" onClick={() => videosInput.current?.click()}>
                    <Upload />
                    Adicionar vídeos
                  </Button>
                  <input
                    ref={videosInput}
                    type="file"
                    accept="video/*"
                    multiple
                    className="hidden"
                    onChange={(e) => {
                      const fs = Array.from(e.target.files ?? []);
                      e.target.value = "";
                      setVideosNovos((arr) => [...arr, ...fs.map((file) => ({ file, preview: "" }))]);
                    }}
                  />
                  <p className="text-xs text-muted-foreground">
                    Na página aparecem lado a lado; ao tocar num, abre em ecrã inteiro e passa-se para o
                    seguinte deslizando.
                  </p>
                </div>
              </Field>
            ) : null}

            {field === "descarregarQr" ? (
              <p className="rounded-lg bg-muted/50 px-3 py-2 text-sm text-muted-foreground">
                Mostra o QR code desta página com botões para o descarregar em PNG ou SVG, para quem o
                quiser imprimir ou partilhar.
              </p>
            ) : null}

            {field === "botaoImagem" ? (
              <>
                <Field label="Link de destino">
                  <Input
                    placeholder="https://"
                    value={url}
                    onChange={(e) => setUrl(e.target.value)}
                  />
                  <p className="text-xs text-muted-foreground">
                    Deixe vazio para a imagem aparecer sem levar a lado nenhum.
                  </p>
                </Field>

                <Field label="Texto por cima (opcional)">
                  <Input
                    value={titulo}
                    onChange={(e) => setTitulo(e.target.value)}
                    placeholder="Sem texto, mostra só a imagem"
                  />
                </Field>

                <Field label="Forma">
                  <div className="grid grid-cols-2 gap-2">
                    {BUTTON_SHAPES.map((f) => (
                      <button
                        key={f.valor}
                        type="button"
                        onClick={() => setForma(f.valor)}
                        className={cn(
                          "rounded-lg border px-3 py-2 text-sm transition-colors",
                          forma === f.valor
                            ? "border-foreground bg-foreground text-background"
                            : "hover:bg-muted",
                        )}
                      >
                        {f.nome}
                      </button>
                    ))}
                  </div>
                </Field>

                <Field label="Tamanho">
                  <div className="inline-flex rounded-lg border p-0.5">
                    {Object.keys(BUTTON_WIDTH).map((n) => (
                      <button
                        key={n}
                        type="button"
                        onClick={() => setTamanho(n)}
                        className={cn(
                          "w-10 rounded-md py-1 text-sm transition-colors",
                          tamanho === n
                            ? "bg-foreground text-background"
                            : "text-muted-foreground hover:text-foreground",
                        )}
                      >
                        {n}
                      </button>
                    ))}
                  </div>
                  <p className="text-xs text-muted-foreground">
                    1 é o mais pequeno, 5 ocupa a largura toda. Abaixo de 5 o
                    botão fica centrado na página.
                  </p>
                </Field>
              </>
            ) : null}

            {field === "manutencao" ? (
              <>
                <p className="rounded-lg bg-muted/50 px-3 py-2 text-sm text-muted-foreground">
                  Funciona como o mural: os visitantes escrevem e podem juntar
                  uma imagem. A diferença é que cada participação avisa por email
                  e fica com um estado, que gere a partir daqui.
                </p>
                <Field label="Email avisado (obrigatório)">
                  <Input
                    type="email"
                    placeholder="manutencao@empresa.com"
                    value={emails[0]}
                    onChange={(e) =>
                      setEmails((arr) => [e.target.value, arr[1] ?? ""])
                    }
                  />
                </Field>
                <Field label="Segundo email (opcional)">
                  <Input
                    type="email"
                    value={emails[1]}
                    onChange={(e) =>
                      setEmails((arr) => [arr[0] ?? "", e.target.value])
                    }
                  />
                </Field>
              </>
            ) : null}

            {field === "ocorrencias" ? (
              <p className="rounded-lg bg-muted/50 px-3 py-2 text-sm text-muted-foreground">
                Mostra nesta página as ocorrências de manutenção de todas as
                lojas da empresa, com filtro por estado, e um botão para
                descarregar a lista em Excel. Quem abrir a página vê a lista:
                se for só para a equipa, proteja a página com PIN.
              </p>
            ) : null}

            {field === "diversao" ? (
              <DiversaoEditor tipo={tipo} valor={diversao} onChange={setDiversao} blockId={block?.id} />
            ) : null}

            {field === "pagamento" ? (
              <>
                <p className="rounded-lg bg-muted/50 px-3 py-2 text-sm text-muted-foreground">
                  Um botão que abre o pagamento seguro do Stripe (cartão, MB Way e
                  outros métodos ativos na conta). O valor recebido entra na conta
                  Stripe do Snaptie e aparece em Pagamentos.
                </p>
                <Field label="Vender um produto por correio">
                  <select
                    value={produtoId}
                    onChange={(e) => {
                      const id = e.target.value;
                      setProdutoId(id);
                      const pr = (produtos ?? []).find((x) => x.id === id);
                      if (pr) {
                        setValorPagamento((pr.totalCentimos / 100).toFixed(2).replace(".", ","));
                        setValorLivre(false);
                      }
                    }}
                    className="h-9 w-full rounded-md border bg-transparent px-2 text-sm"
                  >
                    <option value="">Nenhum (pagamento de um valor)</option>
                    {(produtos ?? []).map((pr) => (
                      <option key={pr.id} value={pr.id}>
                        {pr.nome} · {(pr.totalCentimos / 100).toFixed(2).replace(".", ",")} €
                      </option>
                    ))}
                    {produtoId && !(produtos ?? []).some((pr) => pr.id === produtoId) ? (
                      <option value={produtoId}>Produto escolhido (escondido ou apagado)</option>
                    ) : null}
                  </select>
                </Field>
                {produtoId ? (
                  <p className="rounded-lg bg-indigo-50 px-3 py-2 text-sm text-indigo-800 dark:bg-indigo-500/10 dark:text-indigo-200">
                    O botão vende este produto pelo preço com portes. Quem paga indica a morada de entrega e o telefone, e a
                    encomenda aparece em Pagamentos, Encomendas, como as da loja.
                  </p>
                ) : null}
                {produtoId ? null : (
                  <>
                <Field label={valorLivre ? "Valor sugerido (€, opcional)" : "Valor (€)"}>
                  <Input
                    inputMode="decimal"
                    placeholder="10,00"
                    value={valorPagamento}
                    onChange={(e) => setValorPagamento(e.target.value)}
                  />
                </Field>
                <label className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={valorLivre}
                    onChange={(e) => setValorLivre(e.target.checked)}
                  />
                  O visitante escolhe o valor (entre 1 € e 10 000 €)
                </label>
                  </>
                )}
                <Field label="Texto do botão (opcional)">
                  <Input
                    placeholder="Pagar"
                    value={textoBotao}
                    onChange={(e) => setTextoBotao(e.target.value)}
                  />
                </Field>
                {produtoId ? null : (
                <Field label="Ao pagar, enviar ao cliente uma cópia de">
                  <select
                    value={copiaQrId}
                    onChange={(e) => setCopiaQrId(e.target.value)}
                    className="h-9 w-full rounded-md border bg-transparent px-2 text-sm"
                  >
                    <option value="">Nada (só o pagamento)</option>
                    {(qrsCopia ?? []).map((q) => (
                      <option key={q.id} value={q.id}>
                        {q.nome}
                      </option>
                    ))}
                    {copiaQrId && !(qrsCopia ?? []).some((q) => q.id === copiaQrId) ? (
                      <option value={copiaQrId}>QR escolhido</option>
                    ) : null}
                  </select>
                </Field>
                )}
                {copiaQrId && !produtoId ? (
                  <p className="rounded-lg bg-indigo-50 px-3 py-2 text-sm text-indigo-800 dark:bg-indigo-500/10 dark:text-indigo-200">
                    Quando o pagamento entra, o sistema cria uma cópia desse QR para quem pagou e envia-lhe por email
                    a imagem do QR, o link da página e o código para editar as fotos e os textos.
                  </p>
                ) : null}
              </>
            ) : null}

            {field === "googleReview" ? (
              <>
                <p className="rounded-lg bg-muted/50 px-3 py-2 text-sm text-muted-foreground">
                  Mostra cinco estrelas e um botão que abre o ecrã do Google para
                  deixar a avaliação. O link encontra-se no Perfil da Empresa no
                  Google, em &quot;Pedir avaliações&quot; (é do género
                  https://g.page/r/…/review).
                </p>
                <Field label="Link de avaliação do Google">
                  <Input
                    placeholder="https://g.page/r/.../review"
                    value={url}
                    onChange={(e) => setUrl(e.target.value)}
                  />
                </Field>
              </>
            ) : null}

            {field === "opiniao" || field === "lembrete" ? (
              <>
                {field === "opiniao" ? (
                  <p className="rounded-lg bg-muted/50 px-3 py-2 text-sm text-muted-foreground">
                    O visitante dá estrelas e escreve a opinião. Não aparece na
                    página: segue por email e fica guardada aqui, no botão de
                    mensagens deste elemento.
                  </p>
                ) : (
                  <p className="rounded-lg bg-muted/50 px-3 py-2 text-sm text-muted-foreground">
                    Na altura marcada, o Snaptie envia este lembrete por email.
                    É para si: o visitante só o vê se escolher mostrá-lo na
                    página.
                  </p>
                )}
                <Field label="Email avisado (obrigatório)">
                  <Input
                    type="email"
                    placeholder="geral@empresa.com"
                    value={emails[0]}
                    onChange={(e) => setEmails((arr) => [e.target.value, arr[1] ?? ""])}
                  />
                </Field>
                <Field label="Segundo email (opcional)">
                  <Input
                    type="email"
                    value={emails[1]}
                    onChange={(e) => setEmails((arr) => [arr[0] ?? "", e.target.value])}
                  />
                </Field>
              </>
            ) : null}

            {field === "lembrete" ? (
              <>
                <Field label="Quando">
                  <Segmented
                    value={regra}
                    onChange={setRegra}
                    options={[
                      { label: "Numa data", value: "data" },
                      { label: "Todos os meses", value: "mes" },
                      { label: "Todas as semanas", value: "semana" },
                    ]}
                  />
                </Field>
                <div className="grid grid-cols-2 gap-3">
                  {regra === "data" ? (
                    <Field label="Data">
                      <Input type="date" value={dataLembrete} onChange={(e) => setDataLembrete(e.target.value)} />
                    </Field>
                  ) : regra === "mes" ? (
                    <Field label="Dia do mês">
                      <select
                        value={diaMes}
                        onChange={(e) => setDiaMes(e.target.value)}
                        className="h-8 w-full rounded-lg border border-input bg-transparent px-2 text-sm"
                      >
                        {Array.from({ length: 31 }, (_, i) => (
                          <option key={i + 1} value={i + 1}>
                            Dia {i + 1}
                          </option>
                        ))}
                      </select>
                    </Field>
                  ) : (
                    <Field label="Dia da semana">
                      <select
                        value={diaSemana}
                        onChange={(e) => setDiaSemana(e.target.value)}
                        className="h-8 w-full rounded-lg border border-input bg-transparent px-2 text-sm"
                      >
                        {DIAS_SEMANA.map((d, i) => (
                          <option key={d} value={i}>
                            {d}
                          </option>
                        ))}
                      </select>
                    </Field>
                  )}
                  <Field label="Hora">
                    <Input type="time" value={hora} onChange={(e) => setHora(e.target.value)} />
                  </Field>
                </div>
                {regra === "mes" && Number(diaMes) > 28 ? (
                  <p className="text-xs text-muted-foreground">
                    Nos meses que não têm o dia {diaMes}, o lembrete vai no último dia do mês.
                  </p>
                ) : null}
                <Field label="Texto do lembrete">
                  <textarea
                    value={mensagem}
                    onChange={(e) => setMensagem(e.target.value)}
                    rows={3}
                    placeholder="Ex.: mudar o óleo do Jaguar"
                    className="w-full rounded-lg border border-input bg-transparent px-3 py-2 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
                  />
                </Field>
                <label className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={mostrarLembrete}
                    onChange={(e) => setMostrarLembrete(e.target.checked)}
                    className="size-4"
                  />
                  Mostrar na página quando é o próximo lembrete
                </label>
              </>
            ) : null}

            {field === "parBotoes" ? (
              <div className="space-y-3">
                <p className="rounded-lg bg-muted/50 px-3 py-2 text-sm text-muted-foreground">
                  São sempre dois, lado a lado, com metade da largura cada. Não
                  há tamanho a escolher.
                </p>
                {par.map((botao, i) => {
                  const previa = parFiles[i]?.preview ?? (botao.imagem || null);
                  return (
                    <div key={i} className="space-y-2 rounded-lg border p-3">
                      <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                        Botão {i + 1}
                      </p>
                      {previa ? (
                        <div className="flex items-center gap-3">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={previa}
                            alt=""
                            className="size-14 rounded-md border bg-white object-contain p-1"
                          />
                          <span className="min-w-0 flex-1 truncate text-sm text-muted-foreground">
                            {parFiles[i]?.file.name ?? "Imagem carregada"}
                          </span>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon-sm"
                            onClick={() => clearPar(i)}
                          >
                            <X />
                          </Button>
                        </div>
                      ) : (
                        <Button
                          type="button"
                          variant="outline"
                          onClick={() => parInputs[i]!.current?.click()}
                        >
                          <Upload />
                          Carregar imagem
                        </Button>
                      )}
                      <input
                        ref={parInputs[i]}
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          if (f) pickPar(i, f);
                          e.target.value = "";
                        }}
                      />
                      <Input
                        placeholder="Legenda (aparece sobre a imagem)"
                        value={botao.texto}
                        onChange={(e) => setParCampo(i, "texto", e.target.value)}
                      />
                      <Input
                        placeholder="https://"
                        value={botao.url}
                        onChange={(e) => setParCampo(i, "url", e.target.value)}
                      />
                    </div>
                  );
                })}
              </div>
            ) : null}

            {field === "carrossel" ? (
              <Field label="Imagens">
                <div className="space-y-2">
                  {imagens.length > 0 || novas.length > 0 ? (
                    <div className="flex flex-wrap gap-2">
                      {imagens.map((src, i) => (
                        <div key={`u${i}`} className="relative">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img src={src} alt="" className="size-16 rounded-md object-cover" />
                          <button
                            type="button"
                            onClick={() => setImagens((arr) => arr.filter((_, j) => j !== i))}
                            className="absolute -right-1.5 -top-1.5 flex size-5 items-center justify-center rounded-full bg-foreground text-background"
                          >
                            <X className="size-3" />
                          </button>
                        </div>
                      ))}
                      {novas.map((p, i) => (
                        <div key={`n${i}`} className="relative">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={p.preview}
                            alt=""
                            className="size-16 rounded-md object-cover ring-2 ring-primary/40"
                          />
                          <button
                            type="button"
                            onClick={() => removeNova(i)}
                            className="absolute -right-1.5 -top-1.5 flex size-5 items-center justify-center rounded-full bg-foreground text-background"
                          >
                            <X className="size-3" />
                          </button>
                        </div>
                      ))}
                    </div>
                  ) : null}
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => fileInput.current?.click()}
                  >
                    <Upload />
                    Carregar ficheiro
                  </Button>
                  <input
                    ref={fileInput}
                    type="file"
                    accept="image/*"
                    multiple
                    className="hidden"
                    onChange={(e) => {
                      if (e.target.files?.length) addCarouselFiles(e.target.files);
                      e.target.value = "";
                    }}
                  />
                  <label className="flex items-center gap-2 pt-1 text-sm">
                    <input
                      type="checkbox"
                      checked={automatico}
                      onChange={(e) => setAutomatico(e.target.checked)}
                      className="size-4"
                    />
                    Passar sozinho
                  </label>
                  {automatico ? (
                    <div className="flex items-center gap-2 text-sm text-muted-foreground">
                      A cada
                      <select
                        value={intervalo}
                        onChange={(e) => setIntervalo(e.target.value)}
                        className="h-8 rounded-lg border bg-transparent px-2 text-sm text-foreground"
                      >
                        {[3, 4, 6, 8].map((s) => (
                          <option key={s} value={s}>
                            {s}
                          </option>
                        ))}
                      </select>
                      segundos. Pára enquanto o visitante desliza.
                    </div>
                  ) : null}
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <span className="text-sm text-muted-foreground">
                      Formato das imagens:
                    </span>
                    <div className="inline-flex rounded-lg border p-0.5">
                      {[
                        { label: "Vertical", value: "vertical" },
                        { label: "Horizontal", value: "horizontal" },
                      ].map((o) => (
                        <button
                          key={o.value}
                          type="button"
                          onClick={() => setOrientacao(o.value)}
                          className={cn(
                            "rounded-md px-3 py-1 text-sm transition-colors",
                            orientacao === o.value
                              ? "bg-foreground text-background"
                              : "text-muted-foreground hover:text-foreground",
                          )}
                        >
                          {o.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </Field>
            ) : null}

            {/* Colour and description only apply to action elements */}
            {!isContentBlock(tipo) ? (
              <>
                <Field label="Cor (opcional)">
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={cor || "#6366f1"}
                      onChange={(e) => setCor(e.target.value)}
                      className="size-9 cursor-pointer rounded-md border bg-transparent p-1"
                    />
                    <Input
                      placeholder="Cor primária do QR"
                      value={cor}
                      onChange={(e) => setCor(e.target.value)}
                    />
                    {cor ? (
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-sm"
                        onClick={() => setCor("")}
                      >
                        <X />
                      </Button>
                    ) : null}
                  </div>
                </Field>
                <Field label="Descrição (opcional)">
                  <Input
                    value={descricao}
                    onChange={(e) => setDescricao(e.target.value)}
                  />
                </Field>
              </>
            ) : null}

            <label className="flex items-center gap-2 rounded-lg border p-3 text-sm">
              <input
                type="checkbox"
                checked={editavelPublico}
                onChange={(e) => setEditavelPublico(e.target.checked)}
                className="size-4"
              />
              <span>
                Permitir edição pelo visitante
                <span className="block text-xs text-muted-foreground">
                  O visitante (com código) pode alterar este elemento na página pública.
                </span>
              </span>
            </label>

            {isEdit ? (
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={ativo}
                  onChange={(e) => setAtivo(e.target.checked)}
                  className="size-4"
                />
                Ativo
              </label>
            ) : null}
          </div>
        ) : null}

        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={submitting}>
            Cancelar
          </Button>
          <Button
            onClick={handleSubmit}
            disabled={submitting || !tipo}
            className={cn(!tipo && "hidden")}
          >
            {submitting ? <Loader2 className="animate-spin" /> : null}
            {isEdit ? "Guardar" : "Adicionar"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
