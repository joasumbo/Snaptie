"use server";

import { revalidatePath } from "next/cache";
import { Prisma } from "@prisma/client";
import { getCurrentUser } from "@/lib/auth/dal";
import { prisma } from "@/lib/prisma";
import { processar } from "@/lib/scout/motor";
import { dominioProprio, normalizarUrl } from "@/lib/scout/web";
import { PAISES } from "@/lib/scout/tipos";

type R = { ok: true; id?: string } | { ok: false; message: string };
const SEM: R = { ok: false, message: "Sem permissão." };

async function admin() {
  const u = await getCurrentUser();
  return u && u.role === "ADMIN" ? u : null;
}

function atualizar() {
  revalidatePath("/dashboard/scout", "layout");
}

// O motor corre em segundo plano; a página não espera por ele.
function acordarMotor() {
  void processar(50_000).catch((e) => console.error("[scout] motor", e));
}

const limpo = (s: unknown, max = 300) => (typeof s === "string" ? s.trim().slice(0, max) : "");

// ---------- Pesquisas ----------

export async function novaPesquisa(d: { pais: string; regiao: string; cidade: string; setor: string; consulta: string }): Promise<R> {
  if (!(await admin())) return SEM;
  if (!PAISES[d.pais]) return { ok: false, message: "Escolha o país." };
  const p = await prisma.scoutPesquisa.create({
    data: { pais: d.pais, regiao: limpo(d.regiao, 80), cidade: limpo(d.cidade, 80), setor: limpo(d.setor, 120), consulta: limpo(d.consulta, 400) },
  });
  await prisma.scoutTarefa.create({ data: { tipo: "pesquisar", pesquisaId: p.id, prioridade: 1, titulo: `Procurar ${p.setor || "empresas"} em ${p.cidade || p.regiao || PAISES[p.pais].nome}` } });
  acordarMotor();
  atualizar();
  return { ok: true, id: p.id };
}

export async function maisResultados(pesquisaId: string): Promise<R> {
  if (!(await admin())) return SEM;
  const p = await prisma.scoutPesquisa.findUnique({ where: { id: pesquisaId } });
  if (!p) return { ok: false, message: "Pesquisa não encontrada." };
  const ja = await prisma.scoutTarefa.count({ where: { pesquisaId, tipo: "pesquisar", estado: { in: ["pendente", "em_curso"] } } });
  if (!ja) {
    await prisma.scoutPesquisa.update({ where: { id: p.id }, data: { estado: "pendente" } });
    await prisma.scoutTarefa.create({ data: { tipo: "pesquisar", pesquisaId, prioridade: 1, titulo: `Procurar mais ${p.setor || "empresas"} em ${p.cidade || p.regiao || PAISES[p.pais]?.nome}` } });
  }
  acordarMotor();
  atualizar();
  return { ok: true };
}

// ---------- Empresas ----------

export async function adicionarEmpresa(d: { nome: string; website: string; pais: string; cidade: string }): Promise<R> {
  if (!(await admin())) return SEM;
  const nome = limpo(d.nome, 160);
  if (!nome || !PAISES[d.pais]) return { ok: false, message: "Indique o nome e o país." };
  const site = normalizarUrl(d.website);
  const dominio = dominioProprio(site);
  if (dominio) {
    const ja = await prisma.scoutEmpresa.findUnique({ where: { dominio } });
    if (ja) return { ok: true, id: ja.id };
  }
  const chave = `${d.pais}:${nome.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "")}`;
  const e = await prisma.scoutEmpresa.create({
    data: { nome, website: dominio ? site : null, dominio, chaveNome: chave, pais: d.pais, cidade: limpo(d.cidade, 80) || null, motivoDescoberta: "Adicionada à mão." },
  });
  await prisma.scoutTarefa.create({ data: { tipo: "investigar", empresaId: e.id, prioridade: 1, titulo: `Investigar ${nome}` } });
  acordarMotor();
  atualizar();
  return { ok: true, id: e.id };
}

export async function reinvestigar(empresaId: string): Promise<R> {
  if (!(await admin())) return SEM;
  const e = await prisma.scoutEmpresa.findUnique({ where: { id: empresaId }, select: { nome: true } });
  if (!e) return { ok: false, message: "Empresa não encontrada." };
  await prisma.scoutTarefa.create({ data: { tipo: "atualizar", empresaId, prioridade: 1, titulo: `Atualizar dados de ${e.nome}` } });
  acordarMotor();
  atualizar();
  return { ok: true };
}

export async function reavaliar(empresaId: string): Promise<R> {
  if (!(await admin())) return SEM;
  const e = await prisma.scoutEmpresa.findUnique({ where: { id: empresaId }, select: { nome: true } });
  if (!e) return { ok: false, message: "Empresa não encontrada." };
  await prisma.scoutTarefa.create({ data: { tipo: "avaliar", empresaId, prioridade: 1, titulo: `Avaliar produtos para ${e.nome}` } });
  acordarMotor();
  atualizar();
  return { ok: true };
}

export async function mudarEstadoEmpresa(empresaId: string, estado: string): Promise<R> {
  if (!(await admin())) return SEM;
  if (!["qualificada", "investigada", "cliente", "descartada", "nao_contactar"].includes(estado)) return { ok: false, message: "Estado inválido." };
  await prisma.scoutEmpresa.update({ where: { id: empresaId }, data: { estado } });
  if (estado === "nao_contactar") {
    // Pedido de oposição: ninguém volta a contactar esta empresa.
    await prisma.scoutContacto.updateMany({ where: { empresaId }, data: { estado: "nao_contactar" } });
    await prisma.scoutMensagem.updateMany({ where: { empresaId, estado: { in: ["rascunho", "aprovada"] } }, data: { estado: "rejeitada" } });
    await prisma.scoutTarefa.updateMany({ where: { empresaId, estado: "pendente" }, data: { estado: "cancelada" } });
    await prisma.scoutInteracao.create({ data: { empresaId, tipo: "nota", resultado: "nao_contactar", resumo: "Marcada para não contactar." } });
  }
  atualizar();
  return { ok: true };
}

export async function adicionarContacto(empresaId: string, d: { nome: string; cargo: string; papel: string; email: string; telefone: string }): Promise<R> {
  if (!(await admin())) return SEM;
  const email = limpo(d.email, 160).toLowerCase() || null;
  const telefone = limpo(d.telefone, 40) || null;
  if (!email && !telefone) return { ok: false, message: "Indique um email ou telefone." };
  if (email && !/^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(email)) return { ok: false, message: "Email inválido." };
  await prisma.scoutContacto.create({
    data: { empresaId, nome: limpo(d.nome, 120) || null, cargo: limpo(d.cargo, 120) || null, papel: d.papel || "geral", email, telefone, fonte: "Adicionado à mão", verificadoEm: new Date(), estado: "valido" },
  });
  atualizar();
  return { ok: true };
}

export async function mudarEstadoContacto(contactoId: string, estado: string): Promise<R> {
  if (!(await admin())) return SEM;
  if (!["por_verificar", "valido", "invalido", "nao_contactar"].includes(estado)) return { ok: false, message: "Estado inválido." };
  await prisma.scoutContacto.update({ where: { id: contactoId }, data: { estado, verificadoEm: new Date() } });
  atualizar();
  return { ok: true };
}

// ---------- Oportunidades e histórico ----------

export async function mudarEstadoOportunidade(id: string, estado: string): Promise<R> {
  if (!(await admin())) return SEM;
  if (!["por_avaliar", "qualificada", "em_contacto", "proposta", "ganha", "perdida", "descartada"].includes(estado)) return { ok: false, message: "Estado inválido." };
  const o = await prisma.scoutOportunidade.update({ where: { id }, data: { estado } });
  if (estado === "ganha") await prisma.scoutEmpresa.update({ where: { id: o.empresaId }, data: { estado: "cliente" } });
  atualizar();
  return { ok: true };
}

export async function prepararMensagem(oportunidadeId: string): Promise<R> {
  if (!(await admin())) return SEM;
  const o = await prisma.scoutOportunidade.findUnique({ where: { id: oportunidadeId }, include: { empresa: { select: { nome: true, estado: true } } } });
  if (!o) return { ok: false, message: "Oportunidade não encontrada." };
  if (o.empresa.estado === "nao_contactar") return { ok: false, message: "Esta empresa pediu para não ser contactada." };
  await prisma.scoutTarefa.create({ data: { tipo: "mensagem", empresaId: o.empresaId, oportunidadeId, prioridade: 1, titulo: `Preparar mensagem para ${o.empresa.nome}` } });
  acordarMotor();
  atualizar();
  return { ok: true };
}

const ESTADO_POR_RESULTADO: Record<string, string> = { interessado: "em_contacto", pediu_informacao: "em_contacto", reuniao: "em_contacto", proposta: "proposta", venda: "ganha", recusou: "perdida" };

export async function registarInteracao(
  empresaId: string,
  d: { tipo: string; canal: string; resumo: string; resultado: string; oportunidadeId: string; contactoId: string; valorVenda: string; proximaAcao: string; proximaData: string },
): Promise<R> {
  const u = await admin();
  if (!u) return SEM;
  const resumo = limpo(d.resumo, 2000);
  if (!resumo) return { ok: false, message: "Escreva um resumo." };
  const valor = Number(String(d.valorVenda).replace(",", "."));
  const proxima = d.proximaData ? new Date(d.proximaData) : null;
  await prisma.scoutInteracao.create({
    data: {
      empresaId,
      oportunidadeId: d.oportunidadeId || null,
      contactoId: d.contactoId || null,
      tipo: d.tipo,
      canal: d.canal || null,
      resumo,
      resultado: d.resultado || null,
      valorVenda: valor > 0 ? new Prisma.Decimal(valor.toFixed(2)) : null,
      moeda: valor > 0 ? "EUR" : null,
      proximaAcao: limpo(d.proximaAcao, 300) || null,
      proximaData: proxima && !isNaN(proxima.getTime()) ? proxima : null,
      responsavel: u.nome,
    },
  });
  const novoEstado = ESTADO_POR_RESULTADO[d.resultado] ?? (d.tipo === "venda" ? "ganha" : d.tipo === "proposta" ? "proposta" : ["email", "chamada", "mensagem", "reuniao"].includes(d.tipo) ? "em_contacto" : null);
  if (d.oportunidadeId && novoEstado) await prisma.scoutOportunidade.update({ where: { id: d.oportunidadeId }, data: { estado: novoEstado } });
  if (novoEstado === "ganha") await prisma.scoutEmpresa.update({ where: { id: empresaId }, data: { estado: "cliente" } });
  if (d.resultado === "nao_contactar") await mudarEstadoEmpresa(empresaId, "nao_contactar");
  if (proxima && limpo(d.proximaAcao)) {
    await prisma.scoutTarefa.create({
      data: { tipo: "seguimento", empresaId, oportunidadeId: d.oportunidadeId || null, automatica: false, prioridade: 2, limite: proxima, titulo: limpo(d.proximaAcao, 200) },
    });
  }
  atualizar();
  return { ok: true };
}

// ---------- Mensagens ----------

export async function guardarMensagem(id: string, assunto: string, corpo: string): Promise<R> {
  if (!(await admin())) return SEM;
  if (!limpo(assunto) || !limpo(corpo, 8000)) return { ok: false, message: "Assunto e texto não podem ficar vazios." };
  await prisma.scoutMensagem.update({ where: { id }, data: { assunto: limpo(assunto, 200), corpo: limpo(corpo, 8000) } });
  atualizar();
  return { ok: true };
}

export async function mudarEstadoMensagem(id: string, estado: "aprovada" | "rejeitada" | "rascunho"): Promise<R> {
  if (!(await admin())) return SEM;
  await prisma.scoutMensagem.update({ where: { id }, data: { estado, aprovadaEm: estado === "aprovada" ? new Date() : null } });
  atualizar();
  return { ok: true };
}

// Enviada à mão (pelo email de quem aprova): fica no histórico, a oportunidade
// passa a "em contacto" e cria-se o seguimento para daqui a 5 dias.
export async function marcarEnviada(id: string): Promise<R> {
  const u = await admin();
  if (!u) return SEM;
  const m = await prisma.scoutMensagem.findUnique({ where: { id }, include: { empresa: { select: { nome: true, estado: true } }, contacto: true } });
  if (!m) return { ok: false, message: "Mensagem não encontrada." };
  if (m.empresa.estado === "nao_contactar") return { ok: false, message: "Esta empresa pediu para não ser contactada." };
  const agora = new Date();
  await prisma.scoutMensagem.update({ where: { id }, data: { estado: "enviada", enviadaEm: agora, aprovadaEm: m.aprovadaEm ?? agora } });
  await prisma.scoutInteracao.create({
    data: {
      empresaId: m.empresaId,
      oportunidadeId: m.oportunidadeId,
      contactoId: m.contactoId,
      tipo: "email",
      canal: m.canal,
      resumo: `Primeiro contacto: ${m.assunto}`,
      mensagem: m.corpo,
      resultado: "sem_resposta",
      proximaAcao: "Seguimento se não houver resposta",
      proximaData: new Date(agora.getTime() + 5 * 86_400_000),
      responsavel: u.nome,
    },
  });
  if (m.oportunidadeId) await prisma.scoutOportunidade.update({ where: { id: m.oportunidadeId }, data: { estado: "em_contacto" } });
  await prisma.scoutTarefa.create({
    data: {
      tipo: "seguimento",
      empresaId: m.empresaId,
      oportunidadeId: m.oportunidadeId,
      automatica: false,
      prioridade: 2,
      limite: new Date(agora.getTime() + 5 * 86_400_000),
      titulo: `Seguimento: ${m.empresa.nome}${m.contacto?.email ? ` (${m.contacto.email})` : ""}`,
    },
  });
  atualizar();
  return { ok: true };
}

// ---------- Produtos ----------

export type ProdutoForm = {
  id?: string;
  nome: string;
  categoria: string;
  descricao: string;
  problema: string;
  clienteIdeal: string;
  sinaisCompat: string;
  sinaisIncompat: string;
  modeloComercial: string;
  precoReferencia: string;
  ativo: boolean;
  confirmado: boolean;
};

export async function guardarProduto(d: ProdutoForm): Promise<R> {
  if (!(await admin())) return SEM;
  if (!limpo(d.nome) || !limpo(d.categoria) || !limpo(d.descricao, 3000)) return { ok: false, message: "Nome, categoria e descrição são obrigatórios." };
  const dados = {
    nome: limpo(d.nome, 120),
    categoria: limpo(d.categoria, 80),
    descricao: limpo(d.descricao, 3000),
    problema: limpo(d.problema, 2000),
    clienteIdeal: limpo(d.clienteIdeal, 2000),
    sinaisCompat: limpo(d.sinaisCompat, 2000),
    sinaisIncompat: limpo(d.sinaisIncompat, 2000),
    modeloComercial: limpo(d.modeloComercial, 500),
    precoReferencia: limpo(d.precoReferencia, 200),
    ativo: !!d.ativo,
    confirmado: !!d.confirmado,
  };
  if (d.id) await prisma.scoutProduto.update({ where: { id: d.id }, data: dados });
  else await prisma.scoutProduto.create({ data: dados });
  atualizar();
  return { ok: true };
}

export async function apagarProduto(id: string): Promise<R> {
  if (!(await admin())) return SEM;
  const usadas = await prisma.scoutOportunidade.count({ where: { produtoId: id, estado: { notIn: ["por_avaliar", "descartada"] } } });
  if (usadas) {
    await prisma.scoutProduto.update({ where: { id }, data: { ativo: false } });
    atualizar();
    return { ok: false, message: "Tem oportunidades em curso: foi desativado em vez de apagado." };
  }
  await prisma.scoutProduto.delete({ where: { id } });
  atualizar();
  return { ok: true };
}

// ---------- Tarefas e definições ----------

export async function concluirTarefa(id: string, resultado: string): Promise<R> {
  if (!(await admin())) return SEM;
  await prisma.scoutTarefa.update({ where: { id }, data: { estado: "concluida", resultado: limpo(resultado, 500) || "Feito.", concluidaEm: new Date() } });
  atualizar();
  return { ok: true };
}

export async function cancelarTarefa(id: string): Promise<R> {
  if (!(await admin())) return SEM;
  await prisma.scoutTarefa.updateMany({ where: { id, estado: { in: ["pendente", "falhou"] } }, data: { estado: "cancelada" } });
  atualizar();
  return { ok: true };
}

export async function tentarDeNovo(id: string): Promise<R> {
  if (!(await admin())) return SEM;
  await prisma.scoutTarefa.updateMany({ where: { id, estado: { in: ["falhou", "cancelada"] } }, data: { estado: "pendente", tentativas: 0, resultado: null } });
  acordarMotor();
  atualizar();
  return { ok: true };
}

export async function correrAgora(): Promise<R> {
  if (!(await admin())) return SEM;
  acordarMotor();
  return { ok: true };
}

export async function guardarDefinicoes(d: { pausado?: boolean; limiteDiaEur?: number; assinatura?: string; paralelo?: number }): Promise<R> {
  if (!(await admin())) return SEM;
  const pares: [string, Prisma.InputJsonValue][] = [];
  if (typeof d.pausado === "boolean") pares.push(["pausado", d.pausado]);
  if (typeof d.limiteDiaEur === "number" && d.limiteDiaEur >= 0 && d.limiteDiaEur <= 500) pares.push(["limiteDiaEur", Math.round(d.limiteDiaEur * 100) / 100]);
  if (typeof d.assinatura === "string") pares.push(["assinatura", d.assinatura.trim().slice(0, 500)]);
  if (typeof d.paralelo === "number" && d.paralelo >= 1 && d.paralelo <= 6) pares.push(["paralelo", Math.round(d.paralelo)]);
  for (const [chave, valor] of pares) await prisma.scoutDefinicao.upsert({ where: { chave }, create: { chave, valor }, update: { valor } });
  if (d.pausado === false) acordarMotor();
  atualizar();
  return { ok: true };
}
