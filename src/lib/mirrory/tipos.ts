// Snaptie Mirrory: tipos e regras partilhadas (servidor e cliente).
// Contrato comum: os dados dos testes, o motor e o frontend seguem isto.

export const LINGUAS = ["pt", "en", "es", "fr"] as const;
export type Lingua = (typeof LINGUAS)[number];
export type Texto = Record<Lingua, string>;

export function eLingua(x: unknown): x is Lingua {
  return typeof x === "string" && (LINGUAS as readonly string[]).includes(x);
}

// Uma afirmação respondida de 1 (discordo totalmente) a 5 (concordo totalmente).
// `eu` é para a própria pessoa ("Costumo falar mais de mim do que dos outros").
// `outro` é para os amigos e usa {nome} ("{nome} costuma falar mais de si do que
// dos outros"). Sem adjetivos com género: frases de comportamento.
// `inv` = true quando concordar significa MENOS do traço (a pontuação inverte).
export type Pergunta = { eu: Texto; outro: Texto; inv?: boolean };

export type Teste = {
  id: number; // 1 a 100, igual ao número do documento do Pedro
  grupo: number; // 1 a 10
  titulo: Texto; // "Sou narcisista?"
  traco: Texto; // nome curto do traço, para o gráfico: "Narcisismo"
  // true se ter muito do traço é bom (empatia), false se é mau (narcisismo),
  // null se é neutro (extroversão). A IA usa isto para o tom.
  positivo: boolean | null;
  descricao: Texto; // uma frase que explica o que o teste mede
  perguntas: Pergunta[]; // exatamente 20
};

export type Grupo = {
  id: number; // 1 a 10
  titulo: Texto; // "Personalidade e ego"
  testes: Teste[]; // exatamente 10
};

// ---------------------------------------------------------------- pontuação

export const N_PERGUNTAS = 20;
export const MIN_AMIGOS = 3;

// Respostas: 1..5 por pergunta, null se saltada. Devolve 0..100 (percentagem do
// traço) ou null se nenhuma foi respondida. As saltadas não contam.
export function pontuar(teste: Pick<Teste, "perguntas">, respostas: (number | null)[]): number | null {
  let soma = 0;
  let n = 0;
  teste.perguntas.forEach((p, i) => {
    const r = respostas[i];
    if (typeof r !== "number" || r < 1 || r > 5) return;
    soma += (p.inv ? 6 - r : r) - 1; // 0..4
    n++;
  });
  if (n === 0) return null;
  return Math.round((soma / (n * 4)) * 100);
}

// Mínimo de perguntas respondidas para o teste contar.
export const MIN_RESPONDIDAS = 15;

// ---------------------------------------------------------------- planos

export const PLANOS = ["gratis", "intermedio", "completo"] as const;
export type Plano = (typeof PLANOS)[number];

export const PRECO_CENTIMOS: Record<Exclude<Plano, "gratis">, number> = {
  intermedio: 500,
  completo: 2000,
};

// Testes por dia (null = sem limite) e se a pessoa escolhe o teste.
export const REGRAS_PLANO: Record<Plano, { porDia: number | null; escolhe: boolean }> = {
  gratis: { porDia: 1, escolhe: false }, // um teste aleatório por dia
  intermedio: { porDia: 2, escolhe: true },
  completo: { porDia: null, escolhe: true },
};

// Quanto custa passar para `alvo` vindo de `atual` (paga-se a diferença).
export function precoUpgrade(atual: Plano, alvo: Exclude<Plano, "gratis">): number | null {
  const ordem = PLANOS.indexOf(alvo) - PLANOS.indexOf(atual);
  if (ordem <= 0) return null;
  const jaPago = atual === "gratis" ? 0 : PRECO_CENTIMOS[atual];
  return PRECO_CENTIMOS[alvo] - jaPago;
}

// ---------------------------------------------------------------- IA

// O que a IA devolve sobre um teste (nunca inventa números: recebe-os).
export type Conclusao = {
  resumo: string;
  diferencas: string; // vazio se ainda não há amigos suficientes
  fortes: string[];
  melhorar: string[];
  conselho: string;
};

// Cores da marca (logo Snaptie): azul, roxo, rosa. Azul = eu, rosa = amigos.
export const CORES = {
  azul: "#1F5BFF",
  roxo: "#A23BEF",
  rosa: "#EC4899",
  tinta: "#0F1222",
} as const;
