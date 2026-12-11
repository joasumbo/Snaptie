"use client";

import { useTranslations } from "next-intl";
import Link from "next/link";
import {
  Globe,
  Phone,
  Mail,
  MapPin,
  Wifi,
  FileText,
  MessageCircle,
  Type,
  type LucideIcon,
} from "lucide-react";
import type { BlockType } from "@prisma/client";
import {
  DEFAULT_ICON,
  isContentBlock,
  actionHref,
  BUTTON_ASPECT,
  buttonShape,
  buttonWidth,
  parBotoes,
} from "@/lib/qr";
import { WifiCard } from "./wifi-card";
import { MessageWall, type MudarEstado, type WallMessage } from "./message-wall";
import { EventLog } from "./event-log";
import { QuizElemento } from "./diversao/quiz";
import { MiniJogosElemento } from "./diversao/minijogos";
import { RodaElemento, VotacaoElemento } from "./diversao/votacao-roda";
import { PerguntasElemento, RankingElemento } from "./diversao/ranking-perguntas";
import { GoogleReview, LembreteCard, OcorrenciasLista, OpiniaoForm, PagamentoBotao } from "./extra-elements";
import { CarrosselImagens, CarrosselVideos, DescarregarQr, videoComFotograma } from "./carrossel";

const ICONS: Record<string, LucideIcon> = {
  Globe,
  Phone,
  Mail,
  MapPin,
  Wifi,
  FileText,
  MessageCircle,
  Type,
};

export type QrPageBlock = {
  id: string;
  tipo: BlockType;
  titulo: string;
  cor: string | null;
  descricao: string | null;
  conteudo: Record<string, unknown>;
  editavelPublico?: boolean;
  mensagens?: WallMessage[]; // só nos murais (FEED e MANUTENCAO)
  // Só na "Lista de ocorrências" da página publicada: as de todas as lojas.
  ocorrencias?: OcorrenciaPublica[];
};

export type OcorrenciaPublica = {
  id: string;
  data: string; // ISO
  loja: string;
  nome: string;
  mensagem: string;
  estado: string;
};

export type QrPageData = {
  nome: string;
  descricao: string | null;
  logo: string | null;
  imagemCapa: string | null;
  logoTamanho: string;
  logoForma: string;
  nomeTamanho: string;
  mostrarLogo: boolean;
  mostrarNome: boolean;
  corPrimaria: string | null;
  companyNome: string;
  blocks: QrPageBlock[];
};

const LOGO_SIZE: Record<string, number> = { P: 48, M: 64, G: 88 };
const NAME_SIZE: Record<string, string> = {
  P: "text-lg",
  M: "text-xl",
  G: "text-2xl",
};

function str(c: Record<string, unknown>, k: string): string {
  return typeof c[k] === "string" ? (c[k] as string) : "";
}

function list(c: Record<string, unknown>, k: string): string[] {
  return Array.isArray(c[k]) ? (c[k] as unknown[]).filter((v): v is string => typeof v === "string") : [];
}

function ActionButton({
  block,
  primary,
}: {
  block: QrPageBlock;
  primary: string;
}) {
  const color = block.cor || primary;
  const Icon = ICONS[DEFAULT_ICON[block.tipo] ?? ""] ?? Globe;
  const inner = (
    <div className="flex items-center gap-3">
      <Icon className="size-5 shrink-0 opacity-90" />
      <div className="min-w-0 text-left">
        <div className="truncate font-medium leading-tight">{block.titulo}</div>
        {block.descricao ? (
          <div className="truncate text-xs opacity-80">{block.descricao}</div>
        ) : null}
      </div>
    </div>
  );

  // Wi-Fi and plain text do not navigate; render as a card.
  if (block.tipo === "WIFI") {
    return (
      <WifiCard
        titulo={block.titulo}
        descricao={block.descricao}
        ssid={str(block.conteudo, "ssid")}
        password={str(block.conteudo, "password")}
        color={color}
      />
    );
  }
  if (block.tipo === "TEXTO") {
    return (
      <div className="rounded-xl border bg-white px-4 py-3 text-left">
        <div className="font-medium">{block.titulo}</div>
        <p className="mt-1 whitespace-pre-line text-sm text-zinc-600">
          {str(block.conteudo, "texto")}
        </p>
      </div>
    );
  }

  const href = actionHref(block.tipo, block.conteudo);
  return (
    <a
      href={href ?? "#"}
      className="block rounded-xl px-4 py-3 text-white shadow-sm transition-transform hover:scale-[1.02]"
      style={{ backgroundColor: color }}
    >
      {inner}
    </a>
  );
}

function ContentElement({
  block,
  codigo,
  primary,
  onMudarEstado,
}: {
  block: QrPageBlock;
  codigo?: string;
  primary: string;
  onMudarEstado?: MudarEstado;
}) {
  if (block.tipo === "CHAT") {
    // Registo: o visitante não escreve, escolhe uma das ações configuradas e
    // fica a marca com a hora.
    const acoes = Array.isArray(block.conteudo.acoes)
      ? (block.conteudo.acoes as unknown[]).filter(
          (a): a is string => typeof a === "string",
        )
      : [];
    return (
      <EventLog
        blockId={block.id}
        titulo={block.titulo}
        descricao={block.descricao}
        acoes={acoes}
        mensagens={block.mensagens ?? []}
        codigo={codigo}
        color={block.cor || primary}
      />
    );
  }
  if (block.tipo === "AVALIACAO_GOOGLE") {
    return (
      <GoogleReview
        titulo={block.titulo}
        url={typeof block.conteudo.url === "string" ? block.conteudo.url : ""}
        color={block.cor || primary}
      />
    );
  }
  if (block.tipo === "PAGAMENTO") {
    return (
      <PagamentoBotao
        blockId={block.id}
        titulo={block.titulo}
        codigo={codigo}
        conteudo={block.conteudo}
        color={block.cor || primary}
      />
    );
  }
  if (block.tipo === "OPINIAO") {
    return (
      <OpiniaoForm blockId={block.id} titulo={block.titulo} codigo={codigo} color={block.cor || primary} />
    );
  }
  if (block.tipo === "OCORRENCIAS") {
    return (
      <OcorrenciasLista
        blockId={block.id}
        titulo={block.titulo}
        codigo={codigo}
        ocorrencias={block.ocorrencias}
        color={block.cor || primary}
        onMudarEstado={onMudarEstado}
      />
    );
  }
  if (block.tipo === "QUIZ") {
    return <QuizElemento blockId={block.id} codigo={codigo} titulo={block.titulo} conteudo={block.conteudo} cor={block.cor || primary} />;
  }
  if (block.tipo === "MINIJOGO") {
    return <MiniJogosElemento blockId={block.id} codigo={codigo} titulo={block.titulo} conteudo={block.conteudo} cor={block.cor || primary} />;
  }
  if (block.tipo === "VOTACAO") {
    return <VotacaoElemento blockId={block.id} codigo={codigo} titulo={block.titulo} conteudo={block.conteudo} cor={block.cor || primary} />;
  }
  if (block.tipo === "RODA_SORTE") {
    const premios = Array.isArray(block.conteudo.premios) ? (block.conteudo.premios as { nome: string; cor: string }[]) : [];
    return (
      <RodaElemento
        blockId={block.id}
        codigo={codigo}
        titulo={block.titulo}
        premios={premios}
        limite={String(block.conteudo.limite ?? "pessoa")}
        pedirNome={block.conteudo.pedirNome === true}
        cor={block.cor || primary}
      />
    );
  }
  if (block.tipo === "RANKING") {
    return <RankingElemento blockId={block.id} codigo={codigo} titulo={block.titulo} cor={block.cor || primary} />;
  }
  if (block.tipo === "PERGUNTAS_ANONIMAS") {
    return <PerguntasElemento blockId={block.id} codigo={codigo} titulo={block.titulo} conteudo={block.conteudo} cor={block.cor || primary} />;
  }
  if (block.tipo === "LEMBRETE") {
    return <LembreteCard titulo={block.titulo} conteudo={block.conteudo} color={block.cor || primary} />;
  }
  if (block.tipo === "FEED" || block.tipo === "MANUTENCAO") {
    return (
      <MessageWall
        // O mural de manutenção é o mesmo mural, com estado em cada
        // participação e um aviso por email do lado do servidor.
        manutencao={block.tipo === "MANUTENCAO"}
        onMudarEstado={onMudarEstado}
        blockId={block.id}
        titulo={block.titulo}
        descricao={block.descricao}
        mensagens={block.mensagens ?? []}
        codigo={codigo}
        color={block.cor || primary}
      />
    );
  }
  if (block.tipo === "TITULO") {
    const texto = str(block.conteudo, "texto");
    if (!texto) return null;
    return (
      <h2 className="text-center text-xl font-semibold text-zinc-900">{texto}</h2>
    );
  }
  if (block.tipo === "LOGO") {
    const url = str(block.conteudo, "url");
    if (!url) return null;
    return (
      <div className="flex justify-center">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={url} alt="" className="size-24 rounded-full object-cover shadow-sm" />
      </div>
    );
  }
  if (block.tipo === "PAR_BOTOES") {
    const botoes = parBotoes(block.conteudo);
    // Um botão sem imagem nem texto não tem nada para mostrar; o par continua a
    // ocupar as duas colunas para o que sobra não saltar para o meio.
    if (botoes.every((b) => !b.imagem && !b.texto)) return null;
    return (
      <div className="grid grid-cols-2 gap-3">
        {botoes.map((botao, i) => {
          const dentro = (
            <>
              <span className="flex flex-1 items-center justify-center p-4">
                {botao.imagem ? (
                  // object-contain porque isto costuma levar ícones e
                  // logótipos: cortá-los para encher o quadrado estragava-os.
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={botao.imagem}
                    alt={botao.texto}
                    className="size-full object-contain"
                  />
                ) : null}
              </span>
              {botao.texto ? (
                botao.imagem ? (
                  // Com imagem, a legenda vai numa faixa sobre o rodapé da
                  // imagem — assim nunca desaparece por a imagem encher o botão.
                  <span className="absolute inset-x-0 bottom-0 bg-black/55 px-2 py-1.5 text-center text-sm font-semibold text-white">
                    {botao.texto}
                  </span>
                ) : (
                  // Sem imagem, o texto ocupa o botão, centrado.
                  <span className="absolute inset-0 flex items-center justify-center px-3 text-center font-semibold text-zinc-900">
                    {botao.texto}
                  </span>
                )
              ) : null}
            </>
          );
          const classe =
            "relative flex aspect-square flex-col overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-sm";
          return botao.url ? (
            <a
              key={i}
              href={botao.url}
              className={`${classe} transition-transform hover:scale-[1.02]`}
            >
              {dentro}
            </a>
          ) : (
            <div key={i} className={classe}>
              {dentro}
            </div>
          );
        })}
      </div>
    );
  }
  if (block.tipo === "BOTAO_IMAGEM") {
    const url = str(block.conteudo, "url");
    const imagem = str(block.conteudo, "imagem");
    if (!imagem) return null;
    const forma = buttonShape(block.conteudo.forma);
    const largura = buttonWidth(block.conteudo.tamanho);
    const redondo = forma === "redondo";
    const classe = `relative block w-full overflow-hidden shadow-sm ${BUTTON_ASPECT[forma]} ${redondo ? "rounded-full" : "rounded-2xl"}`;
    const dentro = (
      <>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={imagem} alt={block.titulo} className="size-full object-cover" />
        {/* O título só se sobrepõe se existir — uma imagem sozinha fica limpa. */}
        {block.titulo ? (
          <span className="absolute inset-0 flex items-center justify-center bg-black/35 p-3 text-center font-semibold text-white">
            {block.titulo}
          </span>
        ) : null}
      </>
    );
    return (
      // Centrado à sua largura: nos tamanhos abaixo de 5 o botão não enche a
      // coluna, senão um redondo pequeno esticava e deixava de ser redondo.
      <div className="flex justify-center" style={{ width: "100%" }}>
        <div style={{ width: largura }}>
          {url ? (
            <a
              href={url}
              className={`${classe} transition-transform hover:scale-[1.02]`}
            >
              {dentro}
            </a>
          ) : (
            <div className={classe}>{dentro}</div>
          )}
        </div>
      </div>
    );
  }
  if (block.tipo === "IMAGEM") {
    const url = str(block.conteudo, "url");
    if (!url) return null;
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img src={url} alt={block.titulo} className="w-full rounded-xl object-cover" />
    );
  }
  if (block.tipo === "VIDEO") {
    const url = str(block.conteudo, "url");
    if (!url) return null;
    // Antes do play mostra a capa escolhida, ou o primeiro fotograma do vídeo:
    // sem isto, a caixa ficava branca até se carregar.
    const capa = str(block.conteudo, "capa");
    return (
      <video
        src={videoComFotograma(url)}
        poster={capa || undefined}
        preload="metadata"
        playsInline
        controls
        className="w-full rounded-xl bg-zinc-900"
      />
    );
  }
  if (block.tipo === "CARROSSEL_VIDEOS") {
    const videos = list(block.conteudo, "videos");
    if (videos.length === 0) return null;
    return <CarrosselVideos videos={videos} titulo={block.titulo} />;
  }
  if (block.tipo === "DESCARREGAR_QR") {
    return <DescarregarQr titulo={block.titulo} codigo={codigo} />;
  }
  if (block.tipo === "CARROSSEL") {
    const imgs = list(block.conteudo, "imagens");
    if (imgs.length === 0) return null;
    // Always swipes horizontally; the orientation only controls the image shape
    // (landscape rectangle vs portrait rectangle).
    const landscape = str(block.conteudo, "orientacao") === "horizontal";
    const aspect = landscape ? "aspect-[4/3]" : "aspect-[3/4]";
    return (
      <CarrosselImagens
        imagens={imgs}
        titulo={block.titulo}
        aspect={aspect}
        automatico={block.conteudo.automatico === true}
        intervalo={Number(block.conteudo.intervalo) || 4}
      />
    );
  }
  return null;
}

export function QrPage({
  data,
  footer,
  codigo,
  onMudarEstado,
}: {
  data: QrPageData;
  footer?: React.ReactNode;
  // Só com a edição da página desbloqueada: muda o estado das ocorrências.
  onMudarEstado?: MudarEstado;
  // Present on the real page, absent in the dashboard preview — which is what
  // makes the message wall read-only there.
  codigo?: string;
}) {
  const t = useTranslations("Elementos");
  const primary = data.corPrimaria || "#6366f1";
  const logo = data.logo;
  const logoSize = LOGO_SIZE[data.logoTamanho] ?? 64;
  const logoRounded = data.logoForma === "quadrado" ? "rounded-2xl" : "rounded-full";
  const nameClass = NAME_SIZE[data.nomeTamanho] ?? "text-xl";

  // Um clique num link de um elemento conta como interação. sendBeacon segue
  // mesmo que a página mude a seguir, e não atrasa o visitante. Na
  // pré-visualização do painel (sem código) não se regista nada.
  function registarClique(e: React.MouseEvent<HTMLDivElement>) {
    if (!codigo) return;
    const alvo = e.target as HTMLElement;
    if (!alvo.closest("a[href]")) return;
    const bloco = alvo.closest<HTMLElement>("[data-bloco]")?.dataset.bloco;
    if (!bloco || typeof navigator === "undefined" || !navigator.sendBeacon) return;
    navigator.sendBeacon(
      "/api/interacao",
      new Blob([JSON.stringify({ codigo, blockId: bloco })], { type: "text/plain" }),
    );
  }

  return (
    <div
      className="min-h-full bg-white"
      onClickCapture={registarClique}
      style={{
        background: `radial-gradient(120% 55% at 50% 0%, ${primary}22, #ffffff 60%)`,
      }}
    >
      {data.imagemCapa ? (
        // eslint-disable-next-line @next/next/no-img-element
        // A capa guarda a proporção (5:2) em vez de uma altura fixa: com 160 px
        // de altura e a largura do ecrã inteiro, no PC só se via uma tira do
        // meio da imagem. Também deixa de passar dos 768 px de largura.
        <img
          src={data.imagemCapa}
          alt=""
          className="mx-auto block aspect-[5/2] w-full max-w-3xl object-cover md:rounded-b-2xl"
        />
      ) : null}

      <div className="mx-auto flex max-w-md flex-col items-center px-5 py-8 text-center">
        {data.mostrarLogo ? (
          logo ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={logo}
              alt={data.companyNome}
              className={`${logoRounded} object-cover shadow-sm`}
              style={{ width: logoSize, height: logoSize }}
            />
          ) : (
            <div
              className={`${logoRounded} flex items-center justify-center font-bold text-white shadow-sm`}
              style={{ width: logoSize, height: logoSize, backgroundColor: primary }}
            >
              {data.companyNome.charAt(0)}
            </div>
          )
        ) : null}

        {data.mostrarNome ? (
          <h1 className={`mt-3 font-semibold text-zinc-900 ${nameClass}`}>
            {data.nome}
          </h1>
        ) : null}
        {data.descricao ? (
          <p className="mt-1 text-sm text-zinc-500">{data.descricao}</p>
        ) : null}

        <div className="mt-6 flex w-full flex-col gap-3">
          {data.blocks.length === 0 ? (
            <p className="text-sm text-zinc-400">{t("semConteudos")}</p>
          ) : (
            data.blocks.map((block) => (
              // "contents" não mexe no layout; só marca de que elemento vem
              // um clique, para as estatísticas.
              <div key={block.id} data-bloco={block.id} className="contents">
                {isContentBlock(block.tipo) ? (
                  <ContentElement block={block} codigo={codigo} primary={primary} onMudarEstado={onMudarEstado} />
                ) : (
                  <ActionButton block={block} primary={primary} />
                )}
              </div>
            ))
          )}
        </div>

        {footer ? <div className="mt-8 w-full">{footer}</div> : null}

        {/* Na página real a assinatura leva ao Snaptie; na pré-visualização do
            dashboard fica texto simples, para não tirar quem está a editar
            de dentro do editor. */}
        {codigo ? (
          <Link
            href="/produtos"
            className="mt-10 text-xs text-zinc-400 underline-offset-4 hover:text-zinc-600 hover:underline"
          >
            Powered by Snaptie
          </Link>
        ) : (
          <p className="mt-10 text-xs text-zinc-400">Powered by Snaptie</p>
        )}
      </div>
    </div>
  );
}
