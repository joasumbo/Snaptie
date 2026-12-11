import { cookies, headers } from "next/headers";
import { NextIntlClientProvider } from "next-intl";
import { SUPPORTED_LOCALES } from "@/i18n/request";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { imagensDaMensagem, MENSAGENS_PRIVADAS } from "@/lib/qr";
import { rodaPublica } from "@/lib/diversao";
import { accessCookieName, hasAccess } from "@/lib/auth/qr-access";
import { lerOcorrencias } from "@/lib/ocorrencias";
import { type QrPageBlock } from "@/components/qr/qr-page";
import PublicQrView from "@/components/qr/public-qr-view";
import QrGate from "@/components/qr/qr-gate";
import PaginaIndisponivel from "@/components/qr/pagina-indisponivel";

// A consulta que traz tudo o que uma página pública precisa. Exportada para que
// as rotas possam usar exatamente a mesma forma de dados.
export const qrScanInclude = {
  company: true,
  blocks: {
    where: { ativo: true },
    orderBy: { ordem: "asc" as const },
    include: {
      mensagens: { orderBy: { createdAt: "desc" as const }, take: 30 },
    },
  },
} as const;

export type QrComRelacoes = Prisma.QrCodeGetPayload<{
  include: typeof qrScanInclude;
}>;

function detectDevice(ua: string): string {
  return /mobile|android|iphone|ipad/i.test(ua) ? "Telemóvel" : "Computador";
}

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" ? (value as Record<string, unknown>) : {};
}

// Os emails para onde vão os avisos (lembrete, opiniões, manutenção) são do
// dono e nunca vão para o browser: tudo o que segue para a página, qualquer
// visitante consegue ler. Quem edita com o código recebe-os à parte, depois de
// o código ser verificado.
function semPrivados(conteudo: Record<string, unknown>): Record<string, unknown> {
  if (!("emails" in conteudo)) return conteudo;
  const { emails: _emails, ...resto } = conteudo;
  return resto;
}

// O que acontece quando alguém abre uma página de QR: barreira de acesso,
// registo do scan e render. Vive aqui, e não numa rota, porque duas rotas
// mostram a mesma página — /{empresa}/{codigo} e /{empresa}, esta última
// quando a empresa tem uma página principal.
export default async function QrScanPage({ qr }: { qr: QrComRelacoes }) {
  // Empresa suspensa por falta de pagamento: nada da página é mostrado, nem
  // o scan conta. Volta tudo assim que o pagamento entra.
  if (qr.company.suspensaPagamento) {
    return <PaginaIndisponivel />;
  }

  // Um QR fechado pára aqui: o visitante vê a barreira e o scan não é
  // registado, porque a página nunca chegou a ser mostrada.
  if (qr.acessoModo === "ativacao" && !qr.ativadoEm) {
    return <QrGate codigo={qr.codigo ?? ""} modo="ativacao" nome={qr.nome} />;
  }
  if (qr.acessoModo === "privado") {
    const token = (await cookies()).get(accessCookieName(qr.id))?.value;
    if (!(await hasAccess(token, qr.id))) {
      return <QrGate codigo={qr.codigo ?? ""} modo="privado" nome={qr.nome} />;
    }
  }

  // Registar o scan. Uma falha aqui não pode partir a página do visitante.
  const h = await headers();
  const ua = h.get("user-agent") ?? "";
  const ip = (h.get("x-forwarded-for") ?? "").split(",")[0]?.trim() || null;
  const idioma = (h.get("accept-language") ?? "").split(",")[0]?.trim() || null;
  try {
    await prisma.$transaction([
      prisma.qrCode.update({
        where: { id: qr.id },
        data: { scansTotal: { increment: 1 }, ultimoScan: new Date() },
      }),
      prisma.analytics.create({
        data: {
          qrId: qr.id,
          dispositivo: detectDevice(ua),
          navegador: ua.slice(0, 255) || null,
          idioma,
          ip,
        },
      }),
    ]);
  } catch {
    // analítica não é crítica
  }

  // A "Lista de ocorrências" mostra as de todas as lojas da empresa. Só se
  // lêem quando a página tem esse elemento; as 300 mais recentes chegam para
  // a página, e o Excel do elemento traz todas.
  const ocorrencias = qr.blocks.some((b) => b.tipo === "OCORRENCIAS")
    ? (await lerOcorrencias(qr.companyId, 300)).map((o) => ({
        id: o.id,
        data: o.data.toISOString(),
        loja: o.loja,
        nome: o.nome,
        mensagem: o.mensagem,
        estado: o.estado,
      }))
    : undefined;

  const blocks: QrPageBlock[] = qr.blocks.map((b) => ({
    ...(b.tipo === "OCORRENCIAS" ? { ocorrencias } : {}),
    id: b.id,
    tipo: b.tipo,
    titulo: b.titulo,
    cor: b.cor,
    descricao: b.descricao,
    // Da roda só seguem os nomes e as cores dos prémios: as probabilidades e o
    // stock ficam no servidor, que é quem sorteia.
    conteudo: b.tipo === "RODA_SORTE" ? rodaPublica(asRecord(b.conteudo)) : semPrivados(asRecord(b.conteudo)),
    editavelPublico: b.editavelPublico,
    // Opiniões privadas e envios de lembretes ficam fora da página pública.
    mensagens: (MENSAGENS_PRIVADAS.includes(b.tipo) ? [] : b.mensagens).map((m) => ({
      id: m.id,
      nome: m.nome,
      mensagem: m.mensagem,
      imagens: imagensDaMensagem(m),
      estado: m.estado,
      createdAt: m.createdAt.toISOString(),
    })),
  }));

  // Quando o dono fixou um idioma, é esse que manda. Sem isto, a página seguia
  // o telemóvel de quem a abre, e um mural interno de uma loja em Portugal
  // aparecia em alemão a quem tivesse o navegador assim configurado.
  const conteudo = (
    <main className="min-h-screen">
      <PublicQrView
        codigo={qr.codigo ?? ""}
        edicaoPublica={qr.edicaoPublica}
        edicaoPersonalizacao={qr.edicaoPersonalizacao}
        data={{
          nome: qr.nome,
          descricao: qr.descricao,
          logo: qr.logo ?? qr.company.logo,
          imagemCapa: qr.imagemCapa,
          logoTamanho: qr.logoTamanho,
          logoForma: qr.logoForma,
          nomeTamanho: qr.nomeTamanho,
          mostrarLogo: qr.mostrarLogo,
          mostrarNome: qr.mostrarNome,
          corPrimaria: qr.corPrimaria ?? qr.company.corPrimaria,
          companyNome: qr.company.nome,
          blocks,
        }}
      />
    </main>
  );

  const fixo = (SUPPORTED_LOCALES as readonly string[]).includes(qr.idioma ?? "")
    ? (qr.idioma as string)
    : null;
  if (!fixo) return conteudo;

  const mensagensFixas = (await import(`../../../messages/${fixo}.json`)).default;
  return (
    <NextIntlClientProvider locale={fixo} messages={mensagensFixas}>
      {conteudo}
    </NextIntlClientProvider>
  );
}
