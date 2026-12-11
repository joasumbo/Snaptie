// A configuração dos elementos de Diversão, partilhada pelo editor do dono,
// pela página pública e pelo servidor. Cada ler*() aceita o que estiver
// guardado (mesmo incompleto ou antigo) e devolve sempre valores válidos.

export const TEMAS_QUIZ = [
  "Cultura geral",
  "Portugal",
  "Geografia",
  "História",
  "Ciência",
  "Natureza e animais",
  "Desporto",
  "Futebol",
  "Música",
  "Cinema e séries",
  "Comida e bebida",
  "Tecnologia",
  "Arte e literatura",
  "Natal",
] as const;

export const DIFICULDADES = ["facil", "media", "dificil"] as const;
export type Dificuldade = (typeof DIFICULDADES)[number];
export const NOME_DIFICULDADE: Record<Dificuldade, string> = { facil: "Fácil", media: "Média", dificil: "Difícil" };

export const JOGOS = ["memoria", "reflexos", "logica", "habilidade"] as const;
export type Jogo = (typeof JOGOS)[number];
export const NOME_JOGO: Record<Jogo | "quiz", string> = {
  quiz: "Quiz",
  memoria: "Memória",
  reflexos: "Reflexos",
  logica: "Lógica",
  habilidade: "Habilidade",
};

// Pontuação máxima aceite por jogo: acima disto é batota ou erro.
export const PONTOS_MAXIMOS: Record<Jogo | "quiz", number> = {
  quiz: 20 * 150,
  memoria: 1000,
  reflexos: 3000,
  logica: 3000,
  habilidade: 2000,
};

const str = (v: unknown, max = 200) => (typeof v === "string" ? v.trim().slice(0, max) : "");
const int = (v: unknown, min: number, max: number, padrao: number) => {
  const n = Math.round(Number(v));
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : padrao;
};

// ---------- Quiz ----------

export type ConfigQuiz = {
  temas: string[]; // dos predefinidos e/ou um tema próprio
  dificuldades: Dificuldade[]; // as que o jogador pode escolher
  perguntas: number; // por jogo
  segundos: number; // por pergunta
};

export function lerQuiz(c: Record<string, unknown>): ConfigQuiz {
  const temas = (Array.isArray(c.temas) ? c.temas : []).map((t) => str(t, 60)).filter(Boolean).slice(0, 8);
  const dificuldades = (Array.isArray(c.dificuldades) ? c.dificuldades : []).filter((d): d is Dificuldade =>
    (DIFICULDADES as readonly string[]).includes(d as string),
  );
  return {
    temas: temas.length ? temas : ["Cultura geral"],
    dificuldades: dificuldades.length ? dificuldades : ["facil", "media", "dificil"],
    perguntas: int(c.perguntas, 5, 20, 10),
    segundos: int(c.segundos, 10, 60, 20),
  };
}

// ---------- Mini-jogos ----------

export type ConfigMiniJogo = { jogos: Jogo[] };

export function lerMiniJogo(c: Record<string, unknown>): ConfigMiniJogo {
  const jogos = (Array.isArray(c.jogos) ? c.jogos : []).filter((j): j is Jogo => (JOGOS as readonly string[]).includes(j as string));
  return { jogos: jogos.length ? jogos : [...JOGOS] };
}

// ---------- Votação ----------

export type ConfigVotacao = {
  pergunta: string;
  opcoes: string[];
  // Quando aparecem os resultados: logo, só depois de votar, ou nunca (só o dono).
  resultados: "sempre" | "depois" | "nunca";
  fechada: boolean;
};

export function lerVotacao(c: Record<string, unknown>): ConfigVotacao {
  const opcoes = (Array.isArray(c.opcoes) ? c.opcoes : []).map((o) => str(o, 100)).filter(Boolean).slice(0, 12);
  const r = c.resultados;
  return {
    pergunta: str(c.pergunta, 200),
    opcoes,
    resultados: r === "sempre" || r === "nunca" ? r : "depois",
    fechada: c.fechada === true,
  };
}

// ---------- Roda da sorte ----------

export type Premio = { nome: string; peso: number; stock: number | null; cor: string };
export type ConfigRoda = {
  premios: Premio[];
  limite: "pessoa" | "dia" | "livre";
  pedirNome: boolean;
};

export const CORES_RODA = ["#6366f1", "#f59e0b", "#10b981", "#ef4444", "#0ea5e9", "#ec4899", "#84cc16", "#8b5cf6", "#f97316", "#14b8a6"];

export function lerRoda(c: Record<string, unknown>): ConfigRoda {
  const premios = (Array.isArray(c.premios) ? c.premios : [])
    .map((p, i): Premio | null => {
      const r = p && typeof p === "object" ? (p as Record<string, unknown>) : {};
      const nome = str(r.nome, 60);
      if (!nome) return null;
      const stock = r.stock === null || r.stock === "" || r.stock === undefined ? null : int(r.stock, 0, 100000, 0);
      const cor = typeof r.cor === "string" && /^#[0-9a-fA-F]{6}$/.test(r.cor) ? r.cor : CORES_RODA[i % CORES_RODA.length];
      return { nome, peso: int(r.peso, 0, 1000, 1), stock, cor };
    })
    .filter((p): p is Premio => p !== null)
    .slice(0, 12);
  const l = c.limite;
  return { premios, limite: l === "dia" || l === "livre" ? l : "pessoa", pedirNome: c.pedirNome === true };
}

// O que a página pública recebe da roda: só os nomes e as cores. As
// probabilidades e o stock ficam no servidor.
export function rodaPublica(c: Record<string, unknown>) {
  const r = lerRoda(c);
  return { premios: r.premios.map((p) => ({ nome: p.nome, cor: p.cor })), limite: r.limite, pedirNome: r.pedirNome };
}

// ---------- Ranking ----------

export type ConfigRanking = { jogo: Jogo | "quiz" | "todos"; periodo: "hoje" | "sempre"; mostrar: number };

export function lerRanking(c: Record<string, unknown>): ConfigRanking {
  const j = c.jogo;
  const jogo = j === "quiz" || (JOGOS as readonly string[]).includes(j as string) ? (j as Jogo | "quiz") : "todos";
  return { jogo, periodo: c.periodo === "hoje" ? "hoje" : "sempre", mostrar: int(c.mostrar, 3, 50, 10) };
}

// ---------- Perguntas anónimas ----------

export type ConfigPerguntas = { moderar: boolean; convite: string };

export function lerPerguntas(c: Record<string, unknown>): ConfigPerguntas {
  return { moderar: c.moderar !== false, convite: str(c.convite, 200) };
}

// Normaliza o que o editor manda guardar, por tipo.
export function normalizarDiversao(tipo: string, c: Record<string, unknown>): Record<string, unknown> {
  switch (tipo) {
    case "QUIZ":
      return lerQuiz(c);
    case "MINIJOGO":
      return lerMiniJogo(c);
    case "VOTACAO":
      return lerVotacao(c);
    case "RODA_SORTE":
      return lerRoda(c);
    case "RANKING":
      return lerRanking(c);
    case "PERGUNTAS_ANONIMAS":
      return lerPerguntas(c);
    default:
      return c;
  }
}

// Erro a mostrar no editor antes de guardar, ou null.
export function validarDiversao(tipo: string, c: Record<string, unknown>): string | null {
  if (tipo === "VOTACAO") {
    const v = lerVotacao(c);
    if (!v.pergunta) return "Escreva a pergunta da votação.";
    if (v.opcoes.length < 2) return "A votação precisa de pelo menos duas opções.";
  }
  if (tipo === "RODA_SORTE") {
    const r = lerRoda(c);
    if (r.premios.length < 2) return "A roda precisa de pelo menos dois prémios (pode haver um \"Tente outra vez\").";
    if (!r.premios.some((p) => p.peso > 0)) return "Pelo menos um prémio tem de ter probabilidade acima de zero.";
  }
  if (tipo === "QUIZ" && !lerQuiz(c).temas.length) return "Escolha pelo menos um tema.";
  return null;
}
