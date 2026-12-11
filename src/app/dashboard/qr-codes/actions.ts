"use server";

import { revalidatePath } from "next/cache";
import { Prisma, type BlockType } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { prepararBanco } from "@/lib/diversao-servidor";
import { getCurrentUser } from "@/lib/auth/dal";
import { hashPassword } from "@/lib/auth/password";
import { uniqueQrCode, uniqueQrSlug } from "@/lib/qr-identity";
import { randomCode } from "@/lib/slug";
import {
  ACTION_TYPES,
  CONTENT_TYPES,
  DIVERSAO_TYPES,
  isContentBlock,
  isAccessMode,
  accessNeedsPin,
  ESTADOS_MANUTENCAO,
} from "@/lib/qr";
import { SUPPORTED_LOCALES } from "@/i18n/request";
import { validarCartaz } from "@/lib/cartaz";
import { imagemPermitida } from "@/lib/cartaz-render";
import { verificarFuncionalidade, verificarLimiteQrs } from "@/lib/planos-server";

export type ActionResult =
  | { ok: true; id?: string }
  | { ok: false; message: string };

// Turns an unexpected error (e.g. a database failure) into a result the UI can
// show, instead of letting the Server Action throw — a thrown action leaves the
// client spinner running forever. The detail is logged for the server logs.
function fail(context: string, error: unknown): ActionResult {
  console.error(`[qr-action:${context}]`, error);
  const message = error instanceof Error ? error.message : "Erro desconhecido.";
  return { ok: false, message: `Não foi possível guardar: ${message}` };
}

const QR_ROLES = ["ADMIN", "GESTOR_EMPRESA", "GESTOR_QR"] as const;
// Os tipos que se podem criar são exatamente os que o painel oferece. Uma
// lista à parte aqui ficava para trás sempre que se juntava um elemento novo
// (foi o que deu "Tipo inválido" no lembrete).
const BLOCK_TYPES: BlockType[] = [...ACTION_TYPES, ...CONTENT_TYPES, ...DIVERSAO_TYPES];

type PageFields = {
  logo?: string | null;
  imagemCapa?: string | null;
  logoTamanho?: string;
  logoForma?: string;
  nomeTamanho?: string;
  mostrarLogo?: boolean;
  mostrarNome?: boolean;
};

const SIZES = ["P", "M", "G"];
const SHAPES = ["quadrado", "circulo"];

// Only includes keys explicitly provided, so the basic QR form never overwrites
// the page customisation (and vice-versa).
function pageData(input: PageFields) {
  const data: Record<string, unknown> = {};
  if (input.logo !== undefined) data.logo = input.logo?.trim() || null;
  if (input.imagemCapa !== undefined) data.imagemCapa = input.imagemCapa?.trim() || null;
  if (input.logoTamanho !== undefined)
    data.logoTamanho = SIZES.includes(input.logoTamanho) ? input.logoTamanho : "M";
  if (input.logoForma !== undefined)
    data.logoForma = SHAPES.includes(input.logoForma) ? input.logoForma : "circulo";
  if (input.nomeTamanho !== undefined)
    data.nomeTamanho = SIZES.includes(input.nomeTamanho) ? input.nomeTamanho : "M";
  if (input.mostrarLogo !== undefined) data.mostrarLogo = input.mostrarLogo;
  if (input.mostrarNome !== undefined) data.mostrarNome = input.mostrarNome;
  return data;
}

async function requireQrManager() {
  const user = await getCurrentUser();
  if (!user || !QR_ROLES.includes(user.role as (typeof QR_ROLES)[number])) {
    return null;
  }
  return user;
}

// Loads a QR and checks the actor may manage it (same company, or admin).
async function ownedQr(actorId: string, isAdmin: boolean, companyId: string | null, qrId: string) {
  const qr = await prisma.qrCode.findUnique({ where: { id: qrId } });
  if (!qr) return null;
  if (!isAdmin && qr.companyId !== companyId) return null;
  return qr;
}

export async function createQrCode(input: {
  nome: string;
  descricao?: string;
  companyId?: string;
  corPrimaria?: string;
  corSecundaria?: string;
} & PageFields): Promise<ActionResult> {
  const actor = await requireQrManager();
  if (!actor) return { ok: false, message: "Sem permissão." };
  if (!input.nome?.trim()) return { ok: false, message: "O nome é obrigatório." };

  let companyId: string;
  if (actor.role === "ADMIN") {
    if (!input.companyId) return { ok: false, message: "Selecione uma empresa." };
    const company = await prisma.company.findFirst({
      where: { id: input.companyId, deletedAt: null },
    });
    if (!company) return { ok: false, message: "Empresa inválida." };
    companyId = company.id;
  } else {
    if (!actor.companyId) {
      return { ok: false, message: "A sua conta não está associada a uma empresa." };
    }
    companyId = actor.companyId;
  }

  const limite = await verificarLimiteQrs(actor.role, companyId, 1);
  if (limite) return { ok: false, message: limite };

  const qr = await prisma.qrCode.create({
    data: {
      nome: input.nome.trim(),
      descricao: input.descricao?.trim() || null,
      slug: await uniqueQrSlug(input.nome),
      codigo: await uniqueQrCode(),
      companyId,
      corPrimaria: input.corPrimaria?.trim() || null,
      corSecundaria: input.corSecundaria?.trim() || null,
      ...pageData(input),
    },
  });

  revalidatePath("/dashboard/qr-codes");
  return { ok: true, id: qr.id };
}

export async function updateQrCode(input: {
  id: string;
  nome: string;
  descricao?: string;
  corPrimaria?: string;
  corSecundaria?: string;
  edicaoPublica?: boolean;
  edicaoPersonalizacao?: boolean;
  novoPin?: string;
  acessoModo?: string;
  idioma?: string;
  novoAcessoPin?: string;
  reiniciarAtivacao?: boolean;
} & PageFields): Promise<ActionResult> {
  const actor = await requireQrManager();
  if (!actor) return { ok: false, message: "Sem permissão." };
  if (!input.nome?.trim()) return { ok: false, message: "O nome é obrigatório." };

  const qr = await ownedQr(actor.id, actor.role === "ADMIN", actor.companyId, input.id);
  if (!qr) return { ok: false, message: "QR não encontrado." };

  // The visitor may be allowed to edit the content, the appearance, or both.
  // Either one is gated by the same code, so turning either on without a code
  // already in place requires a new one.
  const editData: {
    edicaoPublica?: boolean;
    edicaoPersonalizacao?: boolean;
    edicaoPin?: string;
  } = {};
  const novoPin = input.novoPin?.trim();
  if (novoPin) editData.edicaoPin = await hashPassword(novoPin);

  const querEditar =
    (input.edicaoPublica ?? qr.edicaoPublica) ||
    (input.edicaoPersonalizacao ?? qr.edicaoPersonalizacao);
  if (querEditar && !novoPin && !qr.edicaoPin) {
    return { ok: false, message: "Defina um código para a edição pública." };
  }
  if (input.edicaoPublica !== undefined) editData.edicaoPublica = input.edicaoPublica;
  if (input.edicaoPersonalizacao !== undefined) {
    editData.edicaoPersonalizacao = input.edicaoPersonalizacao;
  }

  // How the visitor reaches the page. The activation and private modes are
  // meaningless without a PIN, so one must exist or be given.
  const acessoData: {
    acessoModo?: string;
    acessoPin?: string;
    ativadoEm?: Date | null;
  } = {};
  const novoAcessoPin = input.novoAcessoPin?.trim();
  if (novoAcessoPin) acessoData.acessoPin = await hashPassword(novoAcessoPin);

  if (input.acessoModo !== undefined) {
    if (!isAccessMode(input.acessoModo)) {
      return { ok: false, message: "Modo de acesso inválido." };
    }
    if (accessNeedsPin(input.acessoModo) && !novoAcessoPin && !qr.acessoPin) {
      return { ok: false, message: "Defina um PIN para este modo de acesso." };
    }
    acessoData.acessoModo = input.acessoModo;
    // Leaving the activation mode clears the stamp, so coming back to it asks
    // for the PIN again instead of silently staying open.
    if (input.acessoModo !== "ativacao") acessoData.ativadoEm = null;
  }
  if (input.reiniciarAtivacao) acessoData.ativadoEm = null;

  // Vazio quer dizer automático: a página segue o idioma de quem a abre.
  const idiomaData: { idioma?: string | null } = {};
  if (input.idioma !== undefined) {
    const escolhido = input.idioma.trim();
    if (escolhido && !(SUPPORTED_LOCALES as readonly string[]).includes(escolhido)) {
      return { ok: false, message: "Idioma inválido." };
    }
    // Só se trava quem escolhe um idioma novo: uma página que já o tinha
    // continua a poder ser gravada depois de a empresa descer de plano.
    if (escolhido && escolhido !== qr.idioma) {
      const bloqueio = await verificarFuncionalidade(actor.role, qr.companyId, "idiomaFixo");
      if (bloqueio) return { ok: false, message: bloqueio };
    }
    idiomaData.idioma = escolhido || null;
  }

  await prisma.qrCode.update({
    where: { id: qr.id },
    data: {
      nome: input.nome.trim(),
      descricao: input.descricao?.trim() || null,
      corPrimaria: input.corPrimaria?.trim() || null,
      corSecundaria: input.corSecundaria?.trim() || null,
      ...pageData(input),
      ...editData,
      ...acessoData,
      ...idiomaData,
    },
  });

  revalidatePath("/dashboard/qr-codes");
  revalidatePath(`/dashboard/qr-codes/${qr.id}`);
  return { ok: true };
}

export async function setQrPublished(
  id: string,
  publicado: boolean,
): Promise<ActionResult> {
  const actor = await requireQrManager();
  if (!actor) return { ok: false, message: "Sem permissão." };
  const qr = await ownedQr(actor.id, actor.role === "ADMIN", actor.companyId, id);
  if (!qr) return { ok: false, message: "QR não encontrado." };

  try {
    await prisma.qrCode.update({
      where: { id },
      data: { publicado, estado: publicado ? "ativo" : "rascunho" },
    });
  } catch (e) {
    return fail("setQrPublished", e);
  }

  revalidatePath("/dashboard/qr-codes");
  revalidatePath(`/dashboard/qr-codes/${id}`);
  return { ok: true };
}

export async function deleteQrCode(id: string): Promise<ActionResult> {
  const actor = await requireQrManager();
  if (!actor) return { ok: false, message: "Sem permissão." };
  const qr = await ownedQr(actor.id, actor.role === "ADMIN", actor.companyId, id);
  if (!qr) return { ok: false, message: "QR não encontrado." };

  await prisma.qrCode.delete({ where: { id } });
  revalidatePath("/dashboard/qr-codes");
  return { ok: true };
}

// ---------------------------------------------------------------------------
// Blocks (the buttons shown on the scan page)
// ---------------------------------------------------------------------------

type BlockFields = {
  titulo: string;
  cor?: string | null;
  descricao?: string | null;
  icone?: string | null;
  conteudo: Record<string, unknown>;
  editavelPublico?: boolean;
};

function blockData(input: BlockFields) {
  return {
    titulo: input.titulo?.trim() || "",
    cor: input.cor?.trim() || null,
    descricao: input.descricao?.trim() || null,
    icone: input.icone?.trim() || null,
    conteudo: (input.conteudo ?? {}) as Prisma.InputJsonValue,
    editavelPublico: input.editavelPublico ?? false,
  };
}

export async function addBlock(
  input: { qrId: string; tipo: BlockType } & BlockFields,
): Promise<ActionResult> {
  try {
    const actor = await requireQrManager();
    if (!actor) return { ok: false, message: "Sem permissão." };
    if (!BLOCK_TYPES.includes(input.tipo)) return { ok: false, message: "Tipo inválido." };
    if (!isContentBlock(input.tipo) && !input.titulo?.trim()) {
      return { ok: false, message: "O título é obrigatório." };
    }

    const qr = await ownedQr(actor.id, actor.role === "ADMIN", actor.companyId, input.qrId);
    if (!qr) return { ok: false, message: "QR não encontrado." };

    const last = await prisma.qrBlock.findFirst({
      where: { qrId: qr.id },
      orderBy: { ordem: "desc" },
    });

    const criado = await prisma.qrBlock.create({
      data: {
        qrId: qr.id,
        tipo: input.tipo,
        ordem: (last?.ordem ?? 0) + 1,
        ...blockData(input),
      },
    });
    if (input.tipo === "QUIZ") prepararBanco(criado.id, (input.conteudo ?? {}) as Record<string, unknown>);

    revalidatePath(`/dashboard/qr-codes/${qr.id}`);
    return { ok: true };
  } catch (e) {
    return fail("addBlock", e);
  }
}

export async function updateBlock(
  input: { id: string; ativo: boolean } & BlockFields,
): Promise<ActionResult> {
  try {
    const actor = await requireQrManager();
    if (!actor) return { ok: false, message: "Sem permissão." };

    const block = await prisma.qrBlock.findUnique({
      where: { id: input.id },
      include: { qr: true },
    });
    if (!block) return { ok: false, message: "Botão não encontrado." };
    if (actor.role !== "ADMIN" && block.qr.companyId !== actor.companyId) {
      return { ok: false, message: "Sem permissão." };
    }
    if (!isContentBlock(block.tipo) && !input.titulo?.trim()) {
      return { ok: false, message: "O título é obrigatório." };
    }

    await prisma.qrBlock.update({
      where: { id: input.id },
      data: {
        ativo: input.ativo,
        ...blockData(input),
      },
    });
    if (block.tipo === "QUIZ") prepararBanco(block.id, (input.conteudo ?? {}) as Record<string, unknown>);

    revalidatePath(`/dashboard/qr-codes/${block.qrId}`);
    return { ok: true };
  } catch (e) {
    return fail("updateBlock", e);
  }
}

export async function deleteBlock(id: string): Promise<ActionResult> {
  try {
    const actor = await requireQrManager();
    if (!actor) return { ok: false, message: "Sem permissão." };

    const block = await prisma.qrBlock.findUnique({
      where: { id },
      include: { qr: true },
    });
    if (!block) return { ok: false, message: "Botão não encontrado." };
    if (actor.role !== "ADMIN" && block.qr.companyId !== actor.companyId) {
      return { ok: false, message: "Sem permissão." };
    }

    await prisma.qrBlock.delete({ where: { id } });
    revalidatePath(`/dashboard/qr-codes/${block.qrId}`);
    return { ok: true };
  } catch (e) {
    return fail("deleteBlock", e);
  }
}

// The wall is written by visitors, so the owner needs a way to take a message
// down. Deleting the block itself removes them all, via the cascade.
export async function deleteWallMessage(id: string): Promise<ActionResult> {
  try {
    const actor = await requireQrManager();
    if (!actor) return { ok: false, message: "Sem permissão." };

    const message = await prisma.qrMessage.findUnique({
      where: { id },
      include: { block: { include: { qr: true } } },
    });
    if (!message) return { ok: false, message: "Mensagem não encontrada." };
    if (actor.role !== "ADMIN" && message.block.qr.companyId !== actor.companyId) {
      return { ok: false, message: "Sem permissão." };
    }

    await prisma.qrMessage.delete({ where: { id } });
    revalidatePath(`/dashboard/qr-codes/${message.block.qrId}`);
    return { ok: true };
  } catch (e) {
    return fail("deleteWallMessage", e);
  }
}

// Muda o estado de uma participação num mural de manutenção. Passa pelas mesmas
// verificações de dono que apagar, porque é a mesma mensagem e a mesma empresa.
export async function setWallMessageState(
  id: string,
  estado: string,
): Promise<ActionResult> {
  try {
    const actor = await requireQrManager();
    if (!actor) return { ok: false, message: "Sem permissão." };
    if (!ESTADOS_MANUTENCAO.some((e) => e.valor === estado)) {
      return { ok: false, message: "Estado inválido." };
    }

    const message = await prisma.qrMessage.findUnique({
      where: { id },
      include: { block: { include: { qr: { include: { company: true } } } } },
    });
    if (!message) return { ok: false, message: "Mensagem não encontrada." };
    if (actor.role !== "ADMIN" && message.block.qr.companyId !== actor.companyId) {
      return { ok: false, message: "Sem permissão." };
    }
    // Só as participações de manutenção têm estado; num mural normal a coluna
    // não quer dizer nada e não se mexe nela.
    if (message.block.tipo !== "MANUTENCAO") {
      return { ok: false, message: "Este elemento não tem estados." };
    }

    await prisma.qrMessage.update({ where: { id }, data: { estado } });
    revalidatePath(`/dashboard/qr-codes/${message.block.qrId}`);
    const { company, codigo } = message.block.qr;
    if (codigo) revalidatePath(`/${company.slug}/${codigo}`);
    return { ok: true };
  } catch (e) {
    return fail("setWallMessageState", e);
  }
}

export async function moveBlock(
  id: string,
  direction: "up" | "down",
): Promise<ActionResult> {
  const actor = await requireQrManager();
  if (!actor) return { ok: false, message: "Sem permissão." };

  const block = await prisma.qrBlock.findUnique({
    where: { id },
    include: { qr: true },
  });
  if (!block) return { ok: false, message: "Botão não encontrado." };
  if (actor.role !== "ADMIN" && block.qr.companyId !== actor.companyId) {
    return { ok: false, message: "Sem permissão." };
  }

  const neighbour = await prisma.qrBlock.findFirst({
    where: {
      qrId: block.qrId,
      ordem: direction === "up" ? { lt: block.ordem } : { gt: block.ordem },
    },
    orderBy: { ordem: direction === "up" ? "desc" : "asc" },
  });
  if (!neighbour) return { ok: true }; // already at the edge

  await prisma.$transaction([
    prisma.qrBlock.update({
      where: { id: block.id },
      data: { ordem: neighbour.ordem },
    }),
    prisma.qrBlock.update({
      where: { id: neighbour.id },
      data: { ordem: block.ordem },
    }),
  ]);

  revalidatePath(`/dashboard/qr-codes/${block.qrId}`);
  return { ok: true };
}

/**
 * Cria N cópias de um QR existente. Cada cópia é um QR único (slug e código
 * próprios), com os mesmos conteúdos e aparência do original. Todas partilham
 * um `lote`, o que permite depois exportá-las e imprimi-las como um conjunto.
 */
export async function duplicateQrCodeSeries(input: {
  sourceId: string;
  count: number;
}): Promise<ActionResult & { lote?: string; created?: number }> {
  const actor = await requireQrManager();
  if (!actor) return { ok: false, message: "Sem permissão." };

  const count = Math.floor(Number(input.count));
  if (!Number.isFinite(count) || count < 1 || count > 500) {
    return { ok: false, message: "A quantidade tem de ser entre 1 e 500." };
  }

  const source = await prisma.qrCode.findUnique({
    where: { id: input.sourceId },
    include: { blocks: true },
  });
  if (!source) return { ok: false, message: "QR de origem não encontrado." };
  if (actor.role !== "ADMIN" && source.companyId !== actor.companyId) {
    return { ok: false, message: "Sem permissão." };
  }

  const bloqueio =
    (await verificarFuncionalidade(actor.role, source.companyId, "serie")) ??
    (await verificarLimiteQrs(actor.role, source.companyId, count));
  if (bloqueio) return { ok: false, message: bloqueio };

  try {
    const lote = randomCode(12);

    // Códigos únicos — 10 caracteres aleatórios; deduplicados no próprio lote.
    const codigos = new Set<string>();
    while (codigos.size < count) codigos.add(randomCode(10));
    const codigoArr = [...codigos];
    const largura = String(count).length;

    const qrRows = codigoArr.map((codigo, i) => ({
      nome: `${source.nome} #${String(i + 1).padStart(largura, "0")}`,
      descricao: source.descricao,
      slug: `${source.slug}-${lote}-${i + 1}`,
      codigo,
      companyId: source.companyId,
      templateId: source.templateId,
      logo: source.logo,
      imagemCapa: source.imagemCapa,
      logoTamanho: source.logoTamanho,
      logoForma: source.logoForma,
      nomeTamanho: source.nomeTamanho,
      mostrarLogo: source.mostrarLogo,
      mostrarNome: source.mostrarNome,
      edicaoPublica: source.edicaoPublica,
      edicaoPersonalizacao: source.edicaoPersonalizacao,
      edicaoPin: source.edicaoPin,
      acessoModo: source.acessoModo,
      acessoPin: source.acessoPin,
      idioma: source.idioma,
      corPrimaria: source.corPrimaria,
      corSecundaria: source.corSecundaria,
      estado: source.estado,
      publicado: source.publicado,
      cartaz: source.cartaz === null ? Prisma.JsonNull : (source.cartaz as Prisma.InputJsonValue),
      lote,
    }));

    await prisma.qrCode.createMany({ data: qrRows });
    const criados = await prisma.qrCode.findMany({
      where: { lote },
      select: { id: true },
    });

    // Copiar os blocos (conteúdos/botões) para cada cópia.
    if (source.blocks.length > 0) {
      const blockRows = criados.flatMap((qr) =>
        source.blocks.map((b) => ({
          qrId: qr.id,
          tipo: b.tipo,
          titulo: b.titulo,
          icone: b.icone,
          cor: b.cor,
          descricao: b.descricao,
          conteudo: b.conteudo === null ? Prisma.JsonNull : (b.conteudo as Prisma.InputJsonValue),
          ordem: b.ordem,
          ativo: b.ativo,
          editavelPublico: b.editavelPublico,
        })),
      );
      const chunk = 1000;
      for (let i = 0; i < blockRows.length; i += chunk) {
        await prisma.qrBlock.createMany({ data: blockRows.slice(i, i + chunk) });
      }
    }

    revalidatePath("/dashboard/qr-codes");
    return { ok: true, lote, created: criados.length };
  } catch (error) {
    return fail("duplicateSeries", error);
  }
}

// Guarda o desenho do cartaz de um QR. Com "aplicarA", o mesmo desenho vai
// também para os outros QRs do lote ou da empresa — é assim que um cartaz
// desenhado uma vez serve as 40 lojas, cada uma com o seu QR e o seu nome.
export async function saveCartaz(input: {
  qrId: string;
  cartaz: unknown;
  aplicarA?: "lote" | "empresa";
}): Promise<ActionResult & { aplicados?: number }> {
  const actor = await requireQrManager();
  if (!actor) return { ok: false, message: "Sem permissão." };
  const qr = await ownedQr(actor.id, actor.role === "ADMIN", actor.companyId, input.qrId);
  if (!qr) return { ok: false, message: "QR não encontrado." };

  const cartaz = validarCartaz(input.cartaz, imagemPermitida);
  if (!cartaz) return { ok: false, message: "O cartaz não é válido." };

  try {
    await prisma.qrCode.update({ where: { id: qr.id }, data: { cartaz } });

    let aplicados = 0;
    if (input.aplicarA === "lote" && qr.lote) {
      const r = await prisma.qrCode.updateMany({
        where: { lote: qr.lote, companyId: qr.companyId, NOT: { id: qr.id } },
        data: { cartaz },
      });
      aplicados = r.count;
    } else if (input.aplicarA === "empresa") {
      const r = await prisma.qrCode.updateMany({
        where: { companyId: qr.companyId, NOT: { id: qr.id } },
        data: { cartaz },
      });
      aplicados = r.count;
    }

    revalidatePath(`/dashboard/qr-codes/${qr.id}/cartaz`);
    return { ok: true, aplicados };
  } catch (e) {
    return fail("saveCartaz", e);
  }
}

// Os QRs da mesma empresa que podem servir de demo no elemento Pagamento:
// quem paga recebe uma cópia do escolhido. Ficam de fora a própria página,
// as cópias em série e as cópias já entregues a clientes.
export async function qrsParaCopia(qrId: string): Promise<{ id: string; nome: string }[]> {
  const actor = await requireQrManager();
  if (!actor) return [];
  const qr = await ownedQr(actor.id, actor.role === "ADMIN", actor.companyId, qrId);
  if (!qr) return [];
  const entregues = await prisma.pagamento.findMany({
    where: { qrCompradoId: { not: null }, qrModeloId: { not: null } },
    select: { qrCompradoId: true },
  });
  const fora = new Set(entregues.map((e) => e.qrCompradoId));
  const lista = await prisma.qrCode.findMany({
    where: { companyId: qr.companyId, lote: null, id: { not: qr.id } },
    select: { id: true, nome: true },
    orderBy: { nome: "asc" },
  });
  return lista.filter((q) => !fora.has(q.id));
}

// Os produtos por correio que um elemento Pagamento pode vender.
export async function produtosParaPagamento(): Promise<{ id: string; nome: string; totalCentimos: number }[]> {
  const actor = await requireQrManager();
  if (!actor) return [];
  const l = await prisma.produtoEnvio.findMany({ where: { ativo: true }, orderBy: [{ ordem: "asc" }, { nome: "asc" }] });
  return l.map((p) => ({ id: p.id, nome: p.nome, totalCentimos: p.precoCentimos + p.portesCentimos }));
}
