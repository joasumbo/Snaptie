// Rótulos e listas do Scout, partilhados entre o servidor e a interface.

export const PAISES: Record<string, { nome: string; idioma: string; bandeira: string }> = {
  PT: { nome: "Portugal", idioma: "pt", bandeira: "🇵🇹" },
  ES: { nome: "Espanha", idioma: "es", bandeira: "🇪🇸" },
  FR: { nome: "França", idioma: "fr", bandeira: "🇫🇷" },
  IT: { nome: "Itália", idioma: "it", bandeira: "🇮🇹" },
};

export const IDIOMAS: Record<string, string> = { pt: "Português", es: "Espanhol", fr: "Francês", it: "Italiano", en: "Inglês" };

// Sugestões para o formulário de pesquisa (o Scout aceita qualquer texto).
export const SETORES_SUGERIDOS = [
  "Lojas de souvenirs",
  "Distribuidores de recordações turísticas",
  "Grossistas de artigos de oferta",
  "Hotéis",
  "Alojamento local",
  "Restaurantes",
  "Oficinas automóveis",
  "Stands de automóveis",
  "Agências de marketing",
  "Organizadores de eventos",
  "Condomínios e gestão de imóveis",
  "Escolas e centros de explicações",
  "Museus e atrações turísticas",
  "Fabricantes de brindes",
];

export const ESTADO_EMPRESA: Record<string, { nome: string; cor: string }> = {
  nova: { nome: "Nova", cor: "bg-sky-100 text-sky-800" },
  em_investigacao: { nome: "A investigar", cor: "bg-amber-100 text-amber-800" },
  investigada: { nome: "Investigada", cor: "bg-violet-100 text-violet-800" },
  qualificada: { nome: "Qualificada", cor: "bg-emerald-100 text-emerald-800" },
  cliente: { nome: "Cliente", cor: "bg-emerald-600 text-white" },
  descartada: { nome: "Descartada", cor: "bg-zinc-100 text-zinc-600" },
  nao_contactar: { nome: "Não contactar", cor: "bg-red-100 text-red-700" },
  sem_site: { nome: "Sem site", cor: "bg-zinc-100 text-zinc-600" },
};

export const ESTADO_OPORTUNIDADE: Record<string, { nome: string; cor: string }> = {
  por_avaliar: { nome: "Por avaliar", cor: "bg-zinc-100 text-zinc-700" },
  qualificada: { nome: "Qualificada", cor: "bg-sky-100 text-sky-800" },
  em_contacto: { nome: "Em contacto", cor: "bg-amber-100 text-amber-800" },
  proposta: { nome: "Proposta", cor: "bg-violet-100 text-violet-800" },
  ganha: { nome: "Ganha", cor: "bg-emerald-600 text-white" },
  perdida: { nome: "Perdida", cor: "bg-red-100 text-red-700" },
  descartada: { nome: "Descartada", cor: "bg-zinc-100 text-zinc-500" },
};
export const ORDEM_OPORTUNIDADE = ["qualificada", "em_contacto", "proposta", "ganha", "perdida", "por_avaliar", "descartada"];

export const PRIORIDADE: Record<string, { nome: string; cor: string }> = {
  alta: { nome: "Alta", cor: "bg-rose-100 text-rose-700" },
  media: { nome: "Média", cor: "bg-amber-100 text-amber-800" },
  baixa: { nome: "Baixa", cor: "bg-zinc-100 text-zinc-600" },
  por_avaliar: { nome: "Por avaliar", cor: "bg-zinc-100 text-zinc-500" },
};

export const CONCLUSAO: Record<string, { nome: string; cor: string; ajuda: string }> = {
  facto: { nome: "Facto", cor: "bg-emerald-100 text-emerald-800", ajuda: "Dito explicitamente pela fonte." },
  inferencia: { nome: "Inferência da IA", cor: "bg-violet-100 text-violet-800", ajuda: "Deduzido pela IA a partir das fontes." },
  por_confirmar: { nome: "Por confirmar", cor: "bg-amber-100 text-amber-800", ajuda: "Indício fraco, falta confirmar." },
};

export const TIPO_EMPRESA: Record<string, string> = {
  fabricante: "Fabricante",
  distribuidor: "Distribuidor",
  grossista: "Grossista",
  retalhista: "Loja (retalho)",
  cadeia: "Cadeia de lojas",
  servicos: "Prestador de serviços",
  hotelaria: "Hotelaria / alojamento",
  restauracao: "Restauração",
  outro: "Outro",
  desconhecido: "Desconhecido",
};

export const TIPO_TAREFA: Record<string, string> = {
  pesquisar: "Procurar empresas",
  investigar: "Investigar empresa",
  avaliar: "Avaliar produtos",
  mensagem: "Preparar mensagem",
  atualizar: "Atualizar dados",
  validar_contacto: "Validar contacto",
  seguimento: "Seguimento comercial",
};

export const ESTADO_TAREFA: Record<string, { nome: string; cor: string }> = {
  pendente: { nome: "Na fila", cor: "bg-zinc-100 text-zinc-700" },
  em_curso: { nome: "A correr", cor: "bg-sky-100 text-sky-800" },
  concluida: { nome: "Feita", cor: "bg-emerald-100 text-emerald-800" },
  falhou: { nome: "Falhou", cor: "bg-red-100 text-red-700" },
  cancelada: { nome: "Cancelada", cor: "bg-zinc-100 text-zinc-500" },
};

export const TIPO_INTERACAO: Record<string, string> = {
  email: "Email enviado",
  chamada: "Chamada",
  mensagem: "Mensagem (WhatsApp, etc.)",
  resposta: "Resposta recebida",
  reuniao: "Reunião",
  proposta: "Proposta enviada",
  encomenda: "Encomenda",
  venda: "Venda",
  recusa: "Recusou",
  nota: "Nota",
  pesquisa: "Descoberta",
  investigacao: "Investigação",
};

export const RESULTADO: Record<string, string> = {
  sem_resposta: "Sem resposta",
  interessado: "Interessado",
  pediu_informacao: "Pediu informação",
  reuniao: "Reunião marcada",
  proposta: "Proposta",
  venda: "Venda",
  recusou: "Recusou",
  nao_contactar: "Pediu para não contactar",
};

export const ESTADO_MENSAGEM: Record<string, { nome: string; cor: string }> = {
  rascunho: { nome: "Por aprovar", cor: "bg-amber-100 text-amber-800" },
  aprovada: { nome: "Aprovada", cor: "bg-sky-100 text-sky-800" },
  enviada: { nome: "Enviada", cor: "bg-emerald-100 text-emerald-800" },
  rejeitada: { nome: "Rejeitada", cor: "bg-zinc-100 text-zinc-500" },
};

export type Sinal = { sinal: string; tipo: "facto" | "inferencia"; evidencias: string[] };

export function eur(n: number, casas = 2) {
  return n.toLocaleString("pt-PT", { style: "currency", currency: "EUR", minimumFractionDigits: casas, maximumFractionDigits: casas });
}

export function listaTexto(v: unknown): string[] {
  return Array.isArray(v) ? v.filter((x): x is string => typeof x === "string" && x.trim() !== "") : [];
}
