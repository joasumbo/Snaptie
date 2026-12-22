import "server-only";

import { prisma } from "@/lib/prisma";

// O que os resultados reais dizem: por tipo de empresa e por produto, quantas
// oportunidades foram contactadas, quantas responderam, tiveram reunião e
// compraram. Só começa a influenciar o Scout com dados suficientes (MINIMO
// contactadas), para não tirar conclusões de dois ou três casos.

export const MINIMO = 15;

const CONTACTO = ["email", "chamada", "mensagem"];
const RESPOSTA = ["interessado", "pediu_informacao", "reuniao", "proposta", "venda", "recusou"];

export type Linha = { chave: string; contactadas: number; respostas: number; reunioes: number; vendas: number; valor: number };

export async function resultados(): Promise<{ porTipo: Linha[]; porProduto: Linha[]; total: Linha }> {
  const ops = await prisma.scoutOportunidade.findMany({
    where: { interacoes: { some: { tipo: { in: CONTACTO } } } },
    select: {
      estado: true,
      produto: { select: { nome: true } },
      empresa: { select: { subsetor: true, setor: true, tipoEmpresa: true } },
      interacoes: { select: { tipo: true, resultado: true, valorVenda: true } },
    },
  });
  const porTipo = new Map<string, Linha>();
  const porProduto = new Map<string, Linha>();
  const total: Linha = { chave: "Total", contactadas: 0, respostas: 0, reunioes: 0, vendas: 0, valor: 0 };
  const somar = (m: Map<string, Linha> | null, chave: string, d: Omit<Linha, "chave">) => {
    const alvo = m ? (m.get(chave) ?? { chave, contactadas: 0, respostas: 0, reunioes: 0, vendas: 0, valor: 0 }) : total;
    alvo.contactadas += d.contactadas;
    alvo.respostas += d.respostas;
    alvo.reunioes += d.reunioes;
    alvo.vendas += d.vendas;
    alvo.valor += d.valor;
    if (m) m.set(chave, alvo);
  };
  for (const o of ops) {
    const res = o.interacoes.map((i) => i.resultado ?? "");
    const d = {
      contactadas: 1,
      respostas: o.interacoes.some((i) => i.tipo === "resposta") || res.some((r) => RESPOSTA.includes(r)) ? 1 : 0,
      reunioes: o.interacoes.some((i) => i.tipo === "reuniao") || res.includes("reuniao") ? 1 : 0,
      vendas: o.estado === "ganha" || o.interacoes.some((i) => i.tipo === "venda") ? 1 : 0,
      valor: o.interacoes.reduce((s, i) => s + Number(i.valorVenda ?? 0), 0),
    };
    somar(porTipo, o.empresa.subsetor || o.empresa.setor || o.empresa.tipoEmpresa || "Sem tipo", d);
    somar(porProduto, o.produto.nome, d);
    somar(null, "", d);
  }
  const ordenar = (m: Map<string, Linha>) => [...m.values()].sort((a, b) => b.contactadas - a.contactadas);
  return { porTipo: ordenar(porTipo), porProduto: ordenar(porProduto), total };
}

const pct = (a: number, b: number) => (b ? `${Math.round((a / b) * 100)}%` : "-");

// O resumo que entra no pedido de avaliação, quando já há dados.
export async function resumoParaIa(): Promise<string> {
  const r = await resultados();
  if (r.total.contactadas < MINIMO) return "";
  const linha = (l: Linha) => `- ${l.chave}: ${l.contactadas} contactadas, respostas ${pct(l.respostas, l.contactadas)}, reuniões ${pct(l.reunioes, l.contactadas)}, vendas ${pct(l.vendas, l.contactadas)}`;
  return [
    `Resultados reais da prospeção até hoje (${r.total.contactadas} oportunidades contactadas). Usa-os para calibrar o potencial: tipos e produtos que respondem e compram valem mais; os que nunca respondem valem menos. Com menos de 5 casos num grupo, dá-lhe pouco peso.`,
    "Por tipo de empresa:",
    ...r.porTipo.slice(0, 12).map(linha),
    "Por produto:",
    ...r.porProduto.slice(0, 12).map(linha),
  ].join("\n");
}
