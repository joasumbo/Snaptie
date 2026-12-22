import "server-only";

import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { gerar, lerDefinicoes, pesquisar, SemOrcamento } from "./ia";
import { dominioProprio, lerSite, normalizarUrl, type Pagina } from "./web";
import { garantirCatalogo } from "./catalogo";
import { resumoParaIa } from "./aprendizagem";
import { PAISES, type Sinal } from "./tipos";

// O motor do Scout: corre as tarefas da fila, umas atrás das outras.
//   pesquisar  -> encontra empresas novas e cria "investigar" para cada uma
//   investigar -> lê o site, guarda perfil, factos com fonte e contactos -> "avaliar"
//   avaliar    -> compara com o catálogo, cria oportunidades pontuadas -> "mensagem"
//   mensagem   -> prepara o primeiro contacto, que fica à espera de aprovação
// Regra de ouro: o que não está numa fonte fica desconhecido.

const REGRAS =
  "Regras que nunca quebras: só afirmas o que está nas fontes que te dou ou que encontras; o que não sabes fica desconhecido. " +
  "Nunca inventas nomes, emails, telefones, números de lojas, marcas ou clientes. Distingues sempre o que a fonte diz (facto) do que tu deduzes (inferência). " +
  "Escreves em português de Portugal.";

function chaveNome(nome: string, pais: string) {
  return `${pais}:${nome
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\b(lda|sa|sl|slu|unipessoal|limitada|srl|sas|sarl|spa)\b/g, "")
    .replace(/[^a-z0-9]+/g, "")}`;
}

const desconhecido = (s: unknown) =>
  typeof s !== "string" || !s.trim() || /^(desconhecid|n[aã]o (encontrad|indicad|dispon)|unknown|n\/a|-)/i.test(s.trim());
const texto = (s: unknown) => (desconhecido(s) ? null : String(s).trim());
const lista = (v: unknown) => (Array.isArray(v) ? v.map((x) => String(x).trim()).filter((x) => x && !desconhecido(x)) : []);

async function catalogoTexto() {
  await garantirCatalogo();
  const ps = await prisma.scoutProduto.findMany({ where: { ativo: true }, orderBy: { nome: "asc" } });
  return {
    produtos: ps,
    texto: ps
      .map(
        (p, i) =>
          `[${i + 1}] ${p.nome} (${p.categoria})\nO que é: ${p.descricao}\nProblema que resolve: ${p.problema}\nCliente ideal: ${p.clienteIdeal}\nSinais de compatibilidade: ${p.sinaisCompat}\nSinais de incompatibilidade: ${p.sinaisIncompat}\nModelo comercial: ${p.modeloComercial}${p.precoReferencia ? `\nPreço de referência: ${p.precoReferencia}` : ""}`,
      )
      .join("\n\n"),
  };
}

// ---------- Pesquisar ----------

type Encontrada = { nome: string; website: string; cidade: string; regiao: string; setor: string; subsetor: string; porque: string; fonte: string };

async function tarefaPesquisar(tarefaId: string, pesquisaId: string) {
  const p = await prisma.scoutPesquisa.findUniqueOrThrow({ where: { id: pesquisaId } });
  await prisma.scoutPesquisa.update({ where: { id: p.id }, data: { estado: "a_correr" } });
  const { texto: catalogo } = await catalogoTexto();
  const conhecidas = await prisma.scoutEmpresa.findMany({
    where: { pais: p.pais, ...(p.regiao ? { OR: [{ regiao: { contains: p.regiao, mode: "insensitive" } }, { regiao: null }] } : {}) },
    select: { nome: true, dominio: true },
    orderBy: { descobertaEm: "desc" },
    take: 150,
  });
  const pais = PAISES[p.pais]?.nome ?? p.pais;
  const zona = [p.cidade, p.regiao, pais].filter(Boolean).join(", ");
  const alvo = p.setor
    ? `empresas do setor "${p.setor}"`
    : "empresas de qualquer setor que possam comprar ou revender algum produto do catálogo (escolhe tu os tipos de negócio com mais potencial e varia)";
  const { dados, fontes } = await pesquisar<{ empresas: Encontrada[]; notas: string }>({
    tipo: "pesquisar",
    tarefaId,
    maxPesquisas: 10,
    sistema: `És o Snaptie Scout, um investigador comercial. Procuras na web empresas reais que possam ser clientes dos produtos Snaptie.\n${REGRAS}\n\nCatálogo Snaptie:\n${catalogo}`,
    pedido:
      `Procura ${alvo} em ${zona}.${p.consulta ? ` Indicações extra: ${p.consulta}.` : ""}\n` +
      "Quero até 15 empresas reais e ativas, cada uma confirmada por um resultado de pesquisa (site oficial, diretório ou mapa). Prefere as que têm site próprio. " +
      "Não incluas cadeias internacionais gigantes nem empresas fora da zona.\n" +
      (conhecidas.length ? `Já conheço estas, não as repitas:\n${conhecidas.map((c) => `- ${c.nome}${c.dominio ? ` (${c.dominio})` : ""}`).join("\n")}\n` : "") +
      'No fim responde só com JSON neste formato: {"empresas":[{"nome":"","website":"site oficial ou vazio","cidade":"","regiao":"","setor":"","subsetor":"tipo de negócio concreto","porque":"uma frase: porque pode interessar e a que produto","fonte":"url onde a confirmaste"}],"notas":"o que ficou por procurar nesta zona"}',
  });

  let novas = 0;
  let duplicadas = 0;
  const lidas = Array.isArray(dados.empresas) ? dados.empresas : [];
  for (const e of lidas) {
    const nome = texto(e.nome);
    if (!nome) continue;
    const site = normalizarUrl(e.website);
    const dominio = dominioProprio(site);
    const chave = chaveNome(nome, p.pais);
    const existe = await prisma.scoutEmpresa.findFirst({ where: dominio ? { OR: [{ dominio }, { chaveNome: chave }] } : { chaveNome: chave }, select: { id: true } });
    if (existe) {
      duplicadas++;
      continue;
    }
    const fonte = normalizarUrl(e.fonte) ?? site;
    const empresa = await prisma.scoutEmpresa.create({
      data: {
        nome,
        website: dominio ? site : null,
        dominio,
        chaveNome: chave,
        pais: p.pais,
        regiao: texto(e.regiao) ?? (p.regiao || null),
        cidade: texto(e.cidade) ?? (p.cidade || null),
        setor: texto(e.setor) ?? (p.setor || null),
        subsetor: texto(e.subsetor),
        motivoDescoberta: texto(e.porque),
        pesquisaId: p.id,
        estado: "nova",
      },
    });
    if (fonte) {
      await prisma.scoutEvidencia.create({
        data: {
          empresaId: empresa.id,
          tipo: "pesquisa",
          url: fonte,
          titulo: fontes.find((f) => f.url === fonte)?.titulo ?? null,
          campo: "descoberta",
          facto: `Encontrada na pesquisa por ${p.setor || "empresas"} em ${zona}.`,
          conclusao: "facto",
        },
      });
    }
    await prisma.scoutInteracao.create({ data: { empresaId: empresa.id, tipo: "pesquisa", resumo: `Descoberta: ${texto(e.porque) ?? "pesquisa por zona e setor"}` } });
    await prisma.scoutTarefa.create({ data: { tipo: "investigar", empresaId: empresa.id, pesquisaId: p.id, prioridade: 2, titulo: `Investigar ${nome}` } });
    novas++;
  }
  await prisma.scoutPesquisa.update({
    where: { id: p.id },
    data: {
      estado: "concluida",
      rondas: { increment: 1 },
      encontradas: { increment: lidas.length },
      novas: { increment: novas },
      duplicadas: { increment: duplicadas },
      notas: texto(dados.notas) ?? "",
      concluidaEm: new Date(),
    },
  });
  return `${novas} empresas novas, ${duplicadas} já conhecidas.`;
}

// ---------- Investigar ----------

type Investigacao = {
  eEmpresaAtiva: boolean;
  motivoSeNao: string;
  perfil: {
    nome: string;
    razaoSocial: string;
    setor: string;
    subsetor: string;
    descricao: string;
    tipoEmpresa: string;
    vendeA: string;
    produtos: string[];
    marcas: string[];
    tipoClientes: string[];
    numeroLojas: number;
    paisesOperacao: string[];
    dimensao: string;
    idioma: string;
    cidade: string;
    regiao: string;
    morada: string;
    sinaisExpansao: string;
  };
  factos: { campo: string; facto: string; citacao: string; pagina: number; conclusao: string; url?: string }[];
  contactos: { nome: string; cargo: string; papel: string; email: string; telefone: string; pagina: number; url?: string }[];
  desconhecidos: string[];
  // Só no modo web: o site oficial, se foi encontrado.
  site?: string;
};

const ESQUEMA_INVESTIGACAO = {
  type: "object",
  properties: {
    eEmpresaAtiva: { type: "boolean" },
    motivoSeNao: { type: "string" },
    perfil: {
      type: "object",
      properties: {
        nome: { type: "string" },
        razaoSocial: { type: "string" },
        setor: { type: "string" },
        subsetor: { type: "string" },
        descricao: { type: "string" },
        tipoEmpresa: { type: "string", enum: ["fabricante", "distribuidor", "grossista", "retalhista", "cadeia", "servicos", "hotelaria", "restauracao", "outro", "desconhecido"] },
        vendeA: { type: "string", enum: ["consumidor", "empresas", "ambos", "desconhecido"] },
        produtos: { type: "array", items: { type: "string" } },
        marcas: { type: "array", items: { type: "string" } },
        tipoClientes: { type: "array", items: { type: "string" } },
        numeroLojas: { type: "integer" },
        paisesOperacao: { type: "array", items: { type: "string" } },
        dimensao: { type: "string", enum: ["pequena", "media", "grande", "desconhecida"] },
        idioma: { type: "string", enum: ["pt", "es", "fr", "it", "en"] },
        cidade: { type: "string" },
        regiao: { type: "string" },
        morada: { type: "string" },
        sinaisExpansao: { type: "string" },
      },
      required: ["nome", "razaoSocial", "setor", "subsetor", "descricao", "tipoEmpresa", "vendeA", "produtos", "marcas", "tipoClientes", "numeroLojas", "paisesOperacao", "dimensao", "idioma", "cidade", "regiao", "morada", "sinaisExpansao"],
    },
    factos: {
      type: "array",
      items: {
        type: "object",
        properties: {
          campo: { type: "string" },
          facto: { type: "string" },
          citacao: { type: "string" },
          pagina: { type: "integer" },
          conclusao: { type: "string", enum: ["facto", "inferencia", "por_confirmar"] },
        },
        required: ["campo", "facto", "citacao", "pagina", "conclusao"],
      },
    },
    contactos: {
      type: "array",
      items: {
        type: "object",
        properties: {
          nome: { type: "string" },
          cargo: { type: "string" },
          papel: { type: "string", enum: ["geral", "compras", "comercial", "direcao", "parcerias", "outro"] },
          email: { type: "string" },
          telefone: { type: "string" },
          pagina: { type: "integer" },
        },
        required: ["nome", "cargo", "papel", "email", "telefone", "pagina"],
      },
    },
    desconhecidos: { type: "array", items: { type: "string" } },
  },
  required: ["eEmpresaAtiva", "motivoSeNao", "perfil", "factos", "contactos", "desconhecidos"],
};

const PEDIDO_INVESTIGACAO =
  "Investiga esta empresa a partir das páginas abaixo e preenche o perfil.\n" +
  "- Campos de texto sem informação: escreve \"desconhecido\". numeroLojas sem informação: -1. Listas sem informação: vazias.\n" +
  "- descricao: 2 a 3 frases sobre o que a empresa faz, só com o que as páginas dizem.\n" +
  "- factos: 6 a 15 afirmações importantes (atividade, produtos, marcas, clientes, lojas, países, expansão, contactos). Cada uma com a citação curta e literal da página e o número da página [P#]. " +
  "conclusao = facto se a página o diz; inferencia se és tu a deduzir; por_confirmar se é um indício fraco.\n" +
  "- contactos: só emails e telefones escritos nas páginas, copiados à letra. Pessoas só se o nome e o cargo aparecem. papel = quem trata de compras, comercial, direção, parcerias ou geral. Campos sem dados: string vazia.\n" +
  "- desconhecidos: os pontos importantes que não conseguiste saber (ex.: número de lojas, quem compra).\n" +
  "- eEmpresaAtiva = false se o site está desativado, à venda, ou não é de uma empresa.";

const MOLDE_WEB = JSON.stringify({
  eEmpresaAtiva: true,
  motivoSeNao: "",
  perfil: Object.fromEntries(
    Object.keys(ESQUEMA_INVESTIGACAO.properties.perfil.properties).map((k) => [k, ["produtos", "marcas", "tipoClientes", "paisesOperacao"].includes(k) ? [] : k === "numeroLojas" ? -1 : ""]),
  ),
  factos: [{ campo: "atividade", facto: "afirmação curta", citacao: "frase literal da fonte", conclusao: "facto", url: "https://...", pagina: 0 }],
  contactos: [{ nome: "", cargo: "", papel: "geral", email: "", telefone: "", url: "https://...", pagina: 0 }],
  desconhecidos: ["..."],
  site: "",
  fontes: ["https://..."],
});

// No modo web o JSON é escrito livremente: aceita pequenas variações de forma.
function normalizarInvestigacao(d: Investigacao & { fontes?: string[] }): Investigacao & { fontes?: string[] } {
  const txt = (v: unknown) => (typeof v === "string" ? v : typeof v === "number" ? String(v) : "");
  const obj = (v: unknown) => (v && typeof v === "object" ? (v as Record<string, unknown>) : {});
  const factos = (Array.isArray(d.factos) ? d.factos : []).map((f: unknown) => {
    if (typeof f === "string") return { campo: "", facto: f, citacao: "", pagina: 0, conclusao: "inferencia" };
    const o = obj(f);
    return {
      campo: txt(o.campo),
      facto: txt(o.facto ?? o.afirmacao ?? o.texto ?? o.descricao ?? o.fact),
      citacao: txt(o.citacao ?? o.quote),
      pagina: Number(o.pagina) || 0,
      conclusao: txt(o.conclusao ?? o.tipo) || "inferencia",
      url: txt(o.url ?? o.fonte ?? o.source),
    };
  });
  const contactos = (Array.isArray(d.contactos) ? d.contactos : []).map((c: unknown) => {
    const o = obj(c);
    return { nome: txt(o.nome), cargo: txt(o.cargo), papel: txt(o.papel) || "geral", email: txt(o.email), telefone: txt(o.telefone), pagina: Number(o.pagina) || 0, url: txt(o.url ?? o.fonte) };
  });
  return { ...d, eEmpresaAtiva: d.eEmpresaAtiva !== false, perfil: { ...obj(d.perfil), numeroLojas: Math.round(Number(obj(d.perfil).numeroLojas)) || -1 } as Investigacao["perfil"], factos, contactos, desconhecidos: Array.isArray(d.desconhecidos) ? d.desconhecidos : [] };
}

function paginasTexto(paginas: Pagina[]) {
  return paginas
    .map((p, i) => `[P${i + 1}] ${p.url}\nTítulo: ${p.titulo}\n${p.texto.slice(0, i === 0 ? 9000 : 6000)}${p.emails.length ? `\nEmails nesta página: ${p.emails.join(", ")}` : ""}${p.telefones.length ? `\nTelefones (links): ${p.telefones.join(", ")}` : ""}`)
    .join("\n\n---\n\n");
}

async function tarefaInvestigar(tarefaId: string, empresaId: string) {
  const e = await prisma.scoutEmpresa.findUniqueOrThrow({ where: { id: empresaId } });
  if (e.estado === "nao_contactar") return "Empresa marcada para não contactar.";
  await prisma.scoutEmpresa.update({ where: { id: e.id }, data: { estado: "em_investigacao", erro: null } });

  let paginas: Pagina[] = e.website ? await lerSite(e.website) : [];
  const fontesPesquisa: { url: string; titulo: string }[] = [];
  let investigacao: Investigacao;

  if (paginas.length) {
    investigacao = await gerar<Investigacao>({
      tipo: "investigar",
      esquema: ESQUEMA_INVESTIGACAO,
      tarefaId,
      sistema: `És o Snaptie Scout, um investigador comercial rigoroso.\n${REGRAS}`,
      pedido: `Empresa: ${e.nome} (${PAISES[e.pais]?.nome ?? e.pais}${e.cidade ? `, ${e.cidade}` : ""})\n\n${PEDIDO_INVESTIGACAO}\n\nPáginas:\n\n${paginasTexto(paginas)}`,
    });
  } else {
    // Sem site legível: investiga-se pela pesquisa web, com as fontes encontradas.
    const r = await pesquisar<Investigacao & { fontes: string[] }>({
      tipo: "investigar_web",
      tarefaId,
      maxPesquisas: 4,
      sistema: `És o Snaptie Scout, um investigador comercial rigoroso.\n${REGRAS}`,
      pedido:
        `Investiga na web a empresa "${e.nome}" (${PAISES[e.pais]?.nome ?? e.pais}${e.cidade ? `, ${e.cidade}` : ""}${e.website ? `, site ${e.website}` : ""}).\n${PEDIDO_INVESTIGACAO}\n` +
        "Em cada facto e em cada contacto põe também \"url\": o endereço exato da fonte onde o leste (e \"pagina\": 0).\n" +
        'Procura também o site oficial próprio da empresa (não Facebook, Instagram, guias ou diretórios) e põe-no em "site" (string vazia se não tiver).\n' +
        `Responde no fim só com JSON exatamente neste formato (mesmas chaves):\n${MOLDE_WEB}`,
    });
    investigacao = normalizarInvestigacao(r.dados);
    fontesPesquisa.push(...r.fontes);
    // As fontes: as que a IA diz ter usado, as dos factos e as citações da própria pesquisa.
    const urls = [
      ...(Array.isArray(r.dados.fontes) ? r.dados.fontes : []),
      ...(r.dados.factos ?? []).map((f) => f.url),
      ...(r.dados.contactos ?? []).map((c) => c.url),
      ...r.fontes.map((f) => f.url),
    ]
      .map((u) => (typeof u === "string" ? normalizarUrl(u) : null))
      .filter((u): u is string => !!u);
    paginas = [...new Set(urls)].map((url) => ({ url, titulo: r.fontes.find((f) => normalizarUrl(f.url) === url)?.titulo ?? "", texto: "", links: [], emails: [], telefones: [] }));
  }
  // A fonte de um facto ou contacto: o url que traz, senão o número da página.
  const fonteDe = (x: { url?: string; pagina: number }) => {
    const u = typeof x.url === "string" ? normalizarUrl(x.url) : null;
    return (u && paginas.find((p) => p.url === u)) || paginas[x.pagina - 1] || null;
  };

  const agora = new Date();
  if (!investigacao.eEmpresaAtiva) {
    await prisma.scoutEmpresa.update({ where: { id: e.id }, data: { estado: "descartada", erro: texto(investigacao.motivoSeNao) ?? "Não parece uma empresa ativa.", ultimaVerificacao: agora } });
    return `Descartada: ${investigacao.motivoSeNao}`;
  }

  // Emails e telefones só ficam se estiverem escritos numa fonte lida.
  const todoTexto = paginas.map((p) => `${p.texto} ${p.emails.join(" ")} ${p.telefones.join(" ")}`).join(" ").toLowerCase();
  const digitos = todoTexto.replace(/[^\d]/g, "");
  const viaWeb = fontesPesquisa.length > 0;
  const emailValido = (m: string) => /^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(m) && (viaWeb || todoTexto.includes(m.toLowerCase()));
  const telefoneValido = (t: string) => {
    const d = t.replace(/[^\d]/g, "");
    return d.length >= 9 && (viaWeb || digitos.includes(d.slice(-9)));
  };

  const pf = investigacao.perfil;
  let site = paginas[0]?.url && !viaWeb ? paginas[0].url : e.website;
  let dominio = e.dominio;
  if (viaWeb && !e.website && typeof investigacao.site === "string") {
    const achado = normalizarUrl(investigacao.site);
    const dom = dominioProprio(achado);
    if (achado && dom && !(await prisma.scoutEmpresa.findFirst({ where: { dominio: dom, id: { not: e.id } }, select: { id: true } }))) {
      site = achado;
      dominio = dom;
    }
  }
  await prisma.scoutEmpresa.update({
    where: { id: e.id },
    data: {
      razaoSocial: texto(pf.razaoSocial) ?? e.razaoSocial,
      setor: texto(pf.setor) ?? e.setor,
      subsetor: texto(pf.subsetor) ?? e.subsetor,
      descricao: texto(pf.descricao),
      tipoEmpresa: pf.tipoEmpresa,
      vendeA: pf.vendeA,
      produtos: lista(pf.produtos),
      marcas: lista(pf.marcas),
      tipoClientes: lista(pf.tipoClientes),
      numeroLojas: pf.numeroLojas > 0 ? pf.numeroLojas : null,
      paisesOperacao: lista(pf.paisesOperacao),
      dimensao: pf.dimensao,
      idioma: pf.idioma,
      cidade: texto(pf.cidade) ?? e.cidade,
      regiao: texto(pf.regiao) ?? e.regiao,
      morada: texto(pf.morada) ?? e.morada,
      sinaisExpansao: texto(pf.sinaisExpansao),
      desconhecidos: lista(investigacao.desconhecidos),
      website: site,
      dominio,
      estado: "investigada",
      ultimaVerificacao: agora,
    },
  });

  // Uma investigação nova substitui as evidências da anterior.
  await prisma.scoutEvidencia.deleteMany({ where: { empresaId: e.id, tipo: { not: "pesquisa" } } });
  const evidencias = investigacao.factos
    .filter((f) => texto(f.facto))
    .map((f) => {
      const pag = fonteDe(f);
      const conclusao = ["facto", "inferencia", "por_confirmar"].includes(f.conclusao) ? f.conclusao : "inferencia";
      return {
        empresaId: e.id,
        tipo: viaWeb ? "pesquisa" : /contact|contato|contacto/i.test(pag?.url ?? "") ? "contacto" : "site_oficial",
        url: pag?.url ?? site ?? "",
        titulo: pag?.titulo || null,
        campo: texto(f.campo),
        facto: f.facto.trim(),
        citacao: texto(f.citacao),
        // Sem fonte identificável, um "facto" passa a por confirmar.
        conclusao: !pag && conclusao === "facto" ? "por_confirmar" : conclusao,
        recolhidaEm: agora,
      };
    })
    .filter((x) => x.url);
  if (evidencias.length) await prisma.scoutEvidencia.createMany({ data: evidencias });

  let contactosNovos = 0;
  for (const c of investigacao.contactos) {
    const email = texto(c.email)?.toLowerCase() ?? null;
    const telefone = texto(c.telefone);
    const okEmail = email && emailValido(email) ? email : null;
    const okTel = telefone && telefoneValido(telefone) ? telefone : null;
    if (!okEmail && !okTel) continue;
    // O mesmo número escrito de outra forma (+351, espaços) é o mesmo contacto.
    const fim9 = okTel ? okTel.replace(/[^\d]/g, "").slice(-9) : null;
    const existentes = await prisma.scoutContacto.findMany({ where: { empresaId: e.id } });
    const ja = existentes.find((x) => (okEmail && x.email === okEmail) || (fim9 && x.telefone && x.telefone.replace(/[^\d]/g, "").slice(-9) === fim9));
    const pag = fonteDe(c);
    const dados = {
      nome: texto(c.nome) ?? ja?.nome ?? null,
      cargo: texto(c.cargo) ?? ja?.cargo ?? null,
      papel: c.papel,
      email: okEmail ?? ja?.email ?? null,
      telefone: okTel ?? ja?.telefone ?? null,
      paginaContacto: pag?.url ?? null,
      fonte: pag?.url ?? site ?? null,
      verificadoEm: agora,
      // Vindo só da pesquisa web (sem o site lido), fica por verificar.
      estado: viaWeb ? "por_verificar" : "valido",
    };
    if (ja) {
      if (ja.estado !== "nao_contactar") await prisma.scoutContacto.update({ where: { id: ja.id }, data: dados });
    } else {
      await prisma.scoutContacto.create({ data: { empresaId: e.id, ...dados } });
      contactosNovos++;
    }
  }
  // O contacto principal: quem trata de compras, depois comercial, parcerias, direção.
  const contactos = await prisma.scoutContacto.findMany({ where: { empresaId: e.id, estado: { not: "nao_contactar" } } });
  const ordem = ["compras", "comercial", "parcerias", "direcao", "geral", "outro"];
  const melhor = [...contactos].sort((a, b) => Number(!!b.email) - Number(!!a.email) || ordem.indexOf(a.papel) - ordem.indexOf(b.papel))[0];
  await prisma.scoutContacto.updateMany({ where: { empresaId: e.id }, data: { principal: false } });
  if (melhor) await prisma.scoutContacto.update({ where: { id: melhor.id }, data: { principal: true } });

  await prisma.scoutInteracao.create({
    data: { empresaId: e.id, tipo: "investigacao", resumo: `Investigada: ${paginas.length} fontes lidas, ${evidencias.length} factos, ${contactosNovos} contactos novos.` },
  });
  await prisma.scoutTarefa.create({ data: { tipo: "avaliar", empresaId: e.id, prioridade: 2, titulo: `Avaliar produtos para ${e.nome}` } });
  return `${paginas.length} fontes, ${evidencias.length} factos, ${contactosNovos} contactos.`;
}

// ---------- Avaliar ----------

type Avaliacao = {
  avaliacoes: {
    produto: number;
    relevante: boolean;
    necessidade: string;
    sinais: { sinal: string; tipo: "facto" | "inferencia"; evidencias: string[] }[];
    compatibilidade: number;
    potencial: number;
    momento: number;
    confianca: "alta" | "media" | "baixa";
    justificacao: string;
    lacunas: string[];
    valorEstimado: number;
    motivoValor: string;
  }[];
};

const ESQUEMA_AVALIACAO = {
  type: "object",
  properties: {
    avaliacoes: {
      type: "array",
      items: {
        type: "object",
        properties: {
          produto: { type: "integer" },
          relevante: { type: "boolean" },
          necessidade: { type: "string" },
          sinais: {
            type: "array",
            items: {
              type: "object",
              properties: { sinal: { type: "string" }, tipo: { type: "string", enum: ["facto", "inferencia"] }, evidencias: { type: "array", items: { type: "string" } } },
              required: ["sinal", "tipo", "evidencias"],
            },
          },
          compatibilidade: { type: "integer" },
          potencial: { type: "integer" },
          momento: { type: "integer" },
          confianca: { type: "string", enum: ["alta", "media", "baixa"] },
          justificacao: { type: "string" },
          lacunas: { type: "array", items: { type: "string" } },
          valorEstimado: { type: "number" },
          motivoValor: { type: "string" },
        },
        required: ["produto", "relevante", "necessidade", "sinais", "compatibilidade", "potencial", "momento", "confianca", "justificacao", "lacunas", "valorEstimado", "motivoValor"],
      },
    },
  },
  required: ["avaliacoes"],
};

const limitar = (n: number) => Math.max(0, Math.min(100, Math.round(n)));

// A prioridade é calculada, não adivinhada: pesa compatibilidade, potencial e
// momento, e exige confiança para ser alta.
export function calcularPrioridade(c: number, p: number, m: number, confianca: string) {
  const nota = 0.5 * c + 0.3 * p + 0.2 * m;
  if (nota >= 70 && confianca !== "baixa") return "alta";
  if (nota >= 50) return "media";
  return "baixa";
}

async function tarefaAvaliar(tarefaId: string, empresaId: string) {
  const e = await prisma.scoutEmpresa.findUniqueOrThrow({
    where: { id: empresaId },
    include: { evidencias: { orderBy: { recolhidaEm: "asc" } }, contactos: true, oportunidades: true },
  });
  const { produtos, texto: catalogo } = await catalogoTexto();
  if (!produtos.length) return "Catálogo vazio.";
  const aprendizagem = await resumoParaIa();
  const ids = e.evidencias.map((ev, i) => ({ ref: `E${i + 1}`, id: ev.id, ev }));
  const perfil = [
    `Empresa: ${e.nome} (${PAISES[e.pais]?.nome ?? e.pais}${e.cidade ? `, ${e.cidade}` : ""})`,
    `Atividade: ${e.descricao ?? "desconhecida"}`,
    `Setor: ${e.setor ?? "?"} / ${e.subsetor ?? "?"}; tipo: ${e.tipoEmpresa ?? "desconhecido"}; vende a: ${e.vendeA ?? "desconhecido"}; dimensão: ${e.dimensao ?? "desconhecida"}`,
    `Produtos que vende: ${(e.produtos as string[] | null)?.join(", ") || "desconhecido"}`,
    `Marcas: ${(e.marcas as string[] | null)?.join(", ") || "desconhecido"}`,
    `Clientes: ${(e.tipoClientes as string[] | null)?.join(", ") || "desconhecido"}`,
    `Lojas/unidades: ${e.numeroLojas ?? "desconhecido"}; países: ${(e.paisesOperacao as string[] | null)?.join(", ") || "desconhecido"}`,
    `Sinais de expansão: ${e.sinaisExpansao ?? "nenhum conhecido"}`,
    `Contactos conhecidos: ${e.contactos.length ? e.contactos.map((c) => c.papel).join(", ") : "nenhum"}`,
    `Por saber: ${(e.desconhecidos as string[] | null)?.join("; ") || "-"}`,
  ].join("\n");
  const evidenciasTexto = ids.map(({ ref, ev }) => `${ref} [${ev.conclusao}] ${ev.facto}${ev.citacao ? ` ("${ev.citacao}")` : ""} (${ev.url})`).join("\n");

  const r = await gerar<Avaliacao>({
    tipo: "avaliar",
    esquema: ESQUEMA_AVALIACAO,
    tarefaId,
    esforco: "medium",
    sistema: `És o Snaptie Scout, analista comercial. Avalias se cada produto Snaptie serve a uma empresa, com base em evidências concretas e não em palavras parecidas.\n${REGRAS}\n\nCatálogo Snaptie (número entre parênteses retos):\n${catalogo}`,
    pedido:
      `${perfil}\n\nEvidências (cita-as pelo código E#):\n${evidenciasTexto || "(nenhuma)"}\n\n` +
      (aprendizagem ? `${aprendizagem}\n\n` : "") +
      "Avalia TODOS os produtos do catálogo, um a um (campo produto = número do catálogo).\n" +
      "- compatibilidade (0-100): quanto o negócio encaixa no produto, segundo os sinais de compatibilidade e incompatibilidade.\n" +
      "- potencial (0-100): dimensão do negócio possível (lojas, volume, revenda, vários produtos).\n" +
      "- momento (0-100): sinais atuais (expansão, novidades, abertura de lojas). Não é intenção de compra: sem sinais, fica baixo.\n" +
      "- sinais: os motivos concretos, cada um com as evidências E# que o sustentam; tipo facto só se uma evidência o diz.\n" +
      "- confianca: alta só com vários factos; baixa se te apoias sobretudo em inferências.\n" +
      "- justificacao: 2 a 4 frases que expliquem as pontuações, citando as evidências.\n" +
      "- necessidade: o problema concreto desta empresa que o produto resolveria.\n" +
      "- lacunas: o que falta confirmar antes de contactar.\n" +
      "- valorEstimado: só com base clara (preço de referência e dimensão); senão -1, e motivoValor explica.\n" +
      "- relevante = false se não faz sentido abordar a empresa com este produto.",
  });

  const agora = new Date();
  let qualificadas = 0;
  const criadas: string[] = [];
  for (const a of r.avaliacoes) {
    const produto = produtos[a.produto - 1];
    if (!produto) continue;
    const existente = e.oportunidades.find((o) => o.produtoId === produto.id);
    const sinais: Sinal[] = (a.sinais ?? [])
      .filter((s) => texto(s.sinal))
      .map((s) => ({ sinal: s.sinal.trim(), tipo: s.tipo, evidencias: (s.evidencias ?? []).map((x) => ids.find((i) => i.ref === x.trim().toUpperCase())?.id).filter((x): x is string => !!x) }));
    // Sem nenhum facto com fonte, a compatibilidade fica limitada e a confiança baixa.
    const temFacto = sinais.some((s) => s.tipo === "facto" && s.evidencias.length);
    const compat = temFacto ? limitar(a.compatibilidade) : Math.min(60, limitar(a.compatibilidade));
    const confianca = temFacto ? a.confianca : "baixa";
    const potencial = limitar(a.potencial);
    const momento = limitar(a.momento);
    if (!a.relevante || compat < 35) {
      // Uma oportunidade que já avançou no processo não se apaga.
      if (existente && existente.estado === "por_avaliar") await prisma.scoutOportunidade.delete({ where: { id: existente.id } });
      continue;
    }
    const prioridade = calcularPrioridade(compat, potencial, momento, confianca);
    const dados = {
      necessidade: a.necessidade.trim(),
      sinais: sinais as unknown as Prisma.InputJsonValue,
      compatibilidade: compat,
      potencial,
      momento,
      confianca,
      justificacao: a.justificacao.trim(),
      lacunas: lista(a.lacunas),
      prioridade,
      valorEstimado: a.valorEstimado > 0 ? new Prisma.Decimal(a.valorEstimado.toFixed(2)) : null,
      motivoValor: texto(a.motivoValor),
    };
    const avancada = existente && !["por_avaliar", "qualificada", "descartada"].includes(existente.estado);
    const estado = avancada ? existente.estado : prioridade === "baixa" ? "por_avaliar" : "qualificada";
    const o = existente
      ? await prisma.scoutOportunidade.update({ where: { id: existente.id }, data: { ...dados, estado } })
      : await prisma.scoutOportunidade.create({ data: { ...dados, estado, empresaId: e.id, produtoId: produto.id } });
    if (estado === "qualificada") qualificadas++;
    criadas.push(`${produto.nome} (${compat})`);
    void o;
  }

  const ops = await prisma.scoutOportunidade.findMany({ where: { empresaId: e.id }, orderBy: [{ compatibilidade: "desc" }] });
  const boas = ops.filter((o) => o.prioridade === "alta" || o.prioridade === "media");
  if (e.estado !== "cliente" && e.estado !== "nao_contactar") {
    await prisma.scoutEmpresa.update({ where: { id: e.id }, data: { estado: boas.length ? "qualificada" : "investigada", ultimaVerificacao: agora } });
  }
  // A melhor oportunidade recebe uma mensagem preparada (se ainda não tem).
  const melhor = [...boas].sort((a, b) => (b.prioridade === "alta" ? 1 : 0) - (a.prioridade === "alta" ? 1 : 0) || b.compatibilidade - a.compatibilidade)[0];
  if (melhor && e.estado !== "nao_contactar") {
    const ja = await prisma.scoutMensagem.count({ where: { empresaId: e.id, estado: { in: ["rascunho", "aprovada", "enviada"] } } });
    if (!ja) {
      await prisma.scoutTarefa.create({
        data: { tipo: "mensagem", empresaId: e.id, oportunidadeId: melhor.id, prioridade: melhor.prioridade === "alta" ? 1 : 2, titulo: `Preparar mensagem para ${e.nome}` },
      });
    }
  }
  return criadas.length ? `${criadas.length} oportunidades (${qualificadas} qualificadas): ${criadas.join(", ")}` : "Nenhum produto encaixa.";
}

// ---------- Mensagem ----------

type Rascunho = { assunto: string; corpo: string; porque: string };
const ESQUEMA_MENSAGEM = {
  type: "object",
  properties: { assunto: { type: "string" }, corpo: { type: "string" }, porque: { type: "string" } },
  required: ["assunto", "corpo", "porque"],
};

const FECHO: Record<string, string> = {
  pt: "Se preferir não receber mais contactos nossos, basta responder a este email.",
  es: "Si prefiere no recibir más comunicaciones nuestras, basta con responder a este correo.",
  fr: "Si vous préférez ne plus recevoir nos messages, il suffit de répondre à cet e-mail.",
  it: "Se preferisce non ricevere altri messaggi, basta rispondere a questa email.",
  en: "If you'd rather not hear from us again, just reply to this email.",
};

async function tarefaMensagem(tarefaId: string, oportunidadeId: string) {
  const o = await prisma.scoutOportunidade.findUniqueOrThrow({
    where: { id: oportunidadeId },
    include: { produto: true, empresa: { include: { contactos: true, evidencias: { where: { conclusao: "facto" }, take: 20 } } } },
  });
  const e = o.empresa;
  if (e.estado === "nao_contactar") return "Empresa marcada para não contactar.";
  const contacto = e.contactos.filter((c) => c.estado !== "nao_contactar" && c.email).sort((a, b) => Number(b.principal) - Number(a.principal))[0] ?? null;
  const idioma = e.idioma && FECHO[e.idioma] ? e.idioma : (PAISES[e.pais]?.idioma ?? "pt");
  const defs = await lerDefinicoes();
  // As mensagens que tiveram resposta ensinam o tom.
  const comResposta = await prisma.scoutMensagem.findMany({
    where: { estado: "enviada", empresa: { interacoes: { some: { tipo: "resposta" } } } },
    select: { assunto: true },
    take: 5,
    orderBy: { enviadaEm: "desc" },
  });
  const r = await gerar<Rascunho>({
    tipo: "mensagem",
    esquema: ESQUEMA_MENSAGEM,
    tarefaId,
    esforco: "medium",
    sistema:
      `És quem escreve o primeiro contacto comercial da Snaptie. Escreves como uma pessoa, curto e concreto, sem exageros nem promessas, sem emojis.\n${REGRAS}\n` +
      "Nunca escrevas uma mensagem genérica: mostra que conheces o negócio citando um ou dois factos reais da empresa e liga-os ao benefício concreto do produto.",
    pedido:
      `Escreve um email de primeiro contacto em ${idioma === "pt" ? "português de Portugal" : `língua "${idioma}"`} para ${e.nome}${contacto?.nome ? `, ao cuidado de ${contacto.nome}${contacto.cargo ? ` (${contacto.cargo})` : ""}` : ""}.\n\n` +
      `O que sabemos da empresa: ${e.descricao ?? ""}\nFactos com fonte:\n${e.evidencias.map((x) => `- ${x.facto}`).join("\n")}\n\n` +
      `Produto a apresentar: ${o.produto.nome}. ${o.produto.descricao}\nPorque faz sentido: ${o.necessidade}\n${o.justificacao}\n\n` +
      (comResposta.length ? `Assuntos de mensagens que tiveram resposta (inspira-te no estilo): ${comResposta.map((m) => `"${m.assunto}"`).join(", ")}\n\n` : "") +
      "Regras: assunto com menos de 9 palavras, específico para a empresa. Corpo com 70 a 130 palavras, cumprimento simples, sem assinatura (é acrescentada depois) e sem frase de cancelamento (também é acrescentada). " +
      "Termina com uma pergunta simples (ex.: se faz sentido uma conversa de 15 minutos). Em \"porque\" explica em uma frase porque escolheste este ângulo.",
  });
  // "Equipa" na língua da mensagem.
  const equipa: Record<string, string> = { pt: "Equipa", es: "Equipo", fr: "L'équipe", it: "Il team", en: "The" };
  const assinatura = defs.assinatura.replace(/^Equipa Snaptie/, idioma === "en" ? "The Snaptie team" : `${equipa[idioma] ?? "Equipa"} Snaptie`);
  const corpo = `${r.corpo.trim()}\n\n${assinatura}\n\n${FECHO[idioma]}`;
  await prisma.scoutMensagem.create({
    data: { empresaId: e.id, oportunidadeId: o.id, contactoId: contacto?.id ?? null, idioma, assunto: r.assunto.trim(), corpo, porque: r.porque.trim() },
  });
  if (!contacto) {
    await prisma.scoutTarefa.create({
      data: { tipo: "validar_contacto", empresaId: e.id, oportunidadeId: o.id, automatica: false, prioridade: 2, titulo: `Encontrar um email de contacto para ${e.nome}` },
    });
  }
  return contacto ? `Mensagem para ${contacto.email}.` : "Mensagem preparada; falta um email de contacto.";
}

// ---------- A fila ----------

type Reclamada = { id: string; tipo: string; empresa_id: string | null; oportunidade_id: string | null; pesquisa_id: string | null; tentativas: number };

async function reclamar(): Promise<Reclamada | null> {
  const r = await prisma.$queryRaw<Reclamada[]>`
    UPDATE scout_tarefas SET estado = 'em_curso', iniciada_em = now(), tentativas = tentativas + 1
    WHERE id = (
      SELECT id FROM scout_tarefas
      WHERE estado = 'pendente' AND automatica = true
      ORDER BY prioridade ASC, created_at ASC
      LIMIT 1 FOR UPDATE SKIP LOCKED
    )
    RETURNING id, tipo, empresa_id, oportunidade_id, pesquisa_id, tentativas`;
  return r[0] ?? null;
}

async function correr(t: Reclamada): Promise<string> {
  switch (t.tipo) {
    case "pesquisar":
      return tarefaPesquisar(t.id, t.pesquisa_id!);
    case "investigar":
    case "atualizar":
      return tarefaInvestigar(t.id, t.empresa_id!);
    case "avaliar":
      return tarefaAvaliar(t.id, t.empresa_id!);
    case "mensagem":
      return tarefaMensagem(t.id, t.oportunidade_id!);
    default:
      return "Tipo de tarefa sem motor.";
  }
}

let emCurso: Promise<{ feitas: number; parou: string | null }> | null = null;

// Corre tarefas até acabar o tempo, com algumas em paralelo. Uma segunda
// chamada enquanto esta corre espera pela mesma.
export function processar(tempoMs = 50_000) {
  if (emCurso) return emCurso;
  emCurso = (async () => {
    const defs = await lerDefinicoes();
    if (defs.pausado) return { feitas: 0, parou: "pausado" };
    // Tarefas presas (o servidor reiniciou a meio) voltam para a fila.
    await prisma.scoutTarefa.updateMany({
      where: { estado: "em_curso", iniciadaEm: { lt: new Date(Date.now() - 10 * 60_000) } },
      data: { estado: "pendente" },
    });
    await agendarAtualizacoes();
    const fim = Date.now() + tempoMs;
    let feitas = 0;
    let parou: string | null = null;
    const trabalhador = async () => {
      while (Date.now() < fim && !parou) {
        const t = await reclamar();
        if (!t) return;
        try {
          const resultado = await correr(t);
          await prisma.scoutTarefa.update({ where: { id: t.id }, data: { estado: "concluida", resultado, concluidaEm: new Date() } });
          feitas++;
        } catch (err) {
          const msg = err instanceof Error ? err.message : String(err);
          if (err instanceof SemOrcamento) {
            parou = "orcamento";
            await prisma.scoutTarefa.update({ where: { id: t.id }, data: { estado: "pendente", tentativas: { decrement: 1 }, resultado: msg } });
            return;
          }
          console.error("[scout]", t.tipo, t.id, msg);
          const falhou = t.tentativas >= 3;
          await prisma.scoutTarefa.update({
            where: { id: t.id },
            data: { estado: falhou ? "falhou" : "pendente", resultado: msg.slice(0, 500), concluidaEm: falhou ? new Date() : null },
          });
          if (falhou && t.empresa_id) await prisma.scoutEmpresa.updateMany({ where: { id: t.empresa_id, estado: "em_investigacao" }, data: { estado: "nova", erro: msg.slice(0, 300) } });
          if (falhou && t.pesquisa_id && t.tipo === "pesquisar") await prisma.scoutPesquisa.update({ where: { id: t.pesquisa_id }, data: { estado: "falhou", notas: msg.slice(0, 300) } });
        }
      }
    };
    await Promise.all(Array.from({ length: Math.max(1, Math.min(6, defs.paralelo)) }, trabalhador));
    return { feitas, parou };
  })().finally(() => {
    emCurso = null;
  });
  return emCurso;
}

// Dados com mais de 120 dias nas empresas qualificadas voltam a ser verificados.
async function agendarAtualizacoes() {
  const velhas = await prisma.scoutEmpresa.findMany({
    where: {
      estado: { in: ["qualificada", "cliente"] },
      ultimaVerificacao: { lt: new Date(Date.now() - 120 * 86_400_000) },
      tarefas: { none: { tipo: "atualizar", estado: { in: ["pendente", "em_curso"] } } },
    },
    select: { id: true, nome: true },
    take: 5,
  });
  for (const v of velhas) await prisma.scoutTarefa.create({ data: { tipo: "atualizar", empresaId: v.id, prioridade: 3, titulo: `Atualizar dados de ${v.nome}` } });
}
