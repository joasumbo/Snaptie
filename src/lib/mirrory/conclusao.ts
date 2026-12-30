import "server-only";

import { joasPedir } from "@/lib/study/ia";
import type { Conclusao, Lingua, Teste } from "./tipos";

// A conclusão escrita pela IA (JOAs). Os números vêm todos daqui: a IA só os
// interpreta. Se a JOAs não responder, há um texto feito a partir dos números.

export type DadosConclusao = {
  teste: Teste;
  lingua: Lingua;
  eu: number; // 0..100
  amigos: number | null; // média 0..100, só com MIN_AMIGOS
  nAmigos: number;
  // as maiores diferenças eu vs amigos, por afirmação (escala 1..5)
  diferencas: Array<{ afirmacao: string; eu: number; amigos: number }>;
};

const NOME_LINGUA: Record<Lingua, string> = {
  pt: "português de Portugal",
  en: "English",
  es: "español",
  fr: "français",
};

const ESQUEMA = {
  type: "object",
  properties: {
    resumo: { type: "string" },
    diferencas: { type: "string" },
    fortes: { type: "array", items: { type: "string" } },
    melhorar: { type: "array", items: { type: "string" } },
    conselho: { type: "string" },
  },
  required: ["resumo", "diferencas", "fortes", "melhorar", "conselho"],
};

function sistema(l: Lingua, comAmigos: boolean) {
  return (
    "És o Mirrory, um espelho gentil para autoconhecimento. Recebes os resultados de um teste de personalidade " +
    "(pontuações de 0 a 100 já calculadas e médias por afirmação de 1 a 5) e escreves uma conclusão curta. " +
    "Regras que nunca quebras: não fazes diagnósticos nem usas termos clínicos (perturbação, patologia, transtorno, doença); " +
    "não inventas números nem percentagens: só usas os que te dou; não julgas, és gentil, concreto e honesto; " +
    "falas diretamente com a pessoa (tu/you); não mencionas que és uma IA. " +
    "O resumo tem no máximo 120 palavras. " +
    (comAmigos
      ? "'diferencas' compara a visão da pessoa com a dos amigos. "
      : "Só tens a visão da própria pessoa: nunca fales de amigos, de outras pessoas a avaliar nem de dados em falta; 'diferencas' é uma string vazia. ") +
    "'fortes' tem 2 a 3 pontos curtos, 'melhorar' 2 a 3 pontos curtos, 'conselho' é um único conselho prático. " +
    `Escreves tudo em ${NOME_LINGUA[l]}. Respondes só com o JSON pedido.`
  );
}

function pedido(d: DadosConclusao) {
  const l = d.lingua;
  const t = d.teste;
  const tom =
    t.positivo === true ? "ter muito deste traço é bom" : t.positivo === false ? "ter muito deste traço é desfavorável" : "este traço é neutro";
  const linhas = [
    `Teste: ${t.titulo[l]}`,
    `Traço medido: ${t.traco[l]} (${tom})`,
    `O que mede: ${t.descricao[l]}`,
    `Pontuação da própria pessoa: ${d.eu}/100`,
  ];
  if (d.amigos !== null) linhas.push(`Média dos ${d.nAmigos} amigos: ${d.amigos}/100`);
  if (d.amigos !== null && d.diferencas.length) {
    linhas.push("Maiores diferenças por afirmação (1 = discordo totalmente, 5 = concordo totalmente):");
    for (const x of d.diferencas) linhas.push(`- "${x.afirmacao}": a pessoa ${x.eu}, os amigos ${x.amigos}`);
  }
  return linhas.join("\n");
}

const texto = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");
const lista = (v: unknown) =>
  (Array.isArray(v) ? v : []).map((x) => texto(x, 200)).filter(Boolean).slice(0, 3);

export function lerConclusao(bruto: string): Conclusao | null {
  try {
    const j = JSON.parse(bruto.replace(/^```(?:json)?\s*|\s*```$/g, "")) as Record<string, unknown>;
    const c: Conclusao = {
      resumo: texto(j.resumo, 1200),
      diferencas: texto(j.diferencas, 800),
      fortes: lista(j.fortes),
      melhorar: lista(j.melhorar),
      conselho: texto(j.conselho, 400),
    };
    return c.resumo && c.conselho && c.fortes.length && c.melhorar.length ? c : null;
  } catch {
    return null;
  }
}

// Sem respostas dos amigos, a conclusão não pode falar deles. O modelo às
// vezes fala na mesma, por isso as frases que os mencionam saem.
const FALA_DE_AMIGOS = /\b(amig[oa]s?|friends?|ami[e]?s?|amistades?|outr[oa]s pessoas|other people|los demás|les autres)\b/i;
function limparFrases(s: string) {
  const frases = s.match(/[^.!?]+[.!?]*/g) ?? [];
  return frases.filter((x) => !FALA_DE_AMIGOS.test(x)).join("").trim();
}
function semAmigos(c: Conclusao) {
  c.diferencas = "";
  c.resumo = limparFrases(c.resumo);
  c.conselho = limparFrases(c.conselho);
  c.fortes = c.fortes.filter((x) => !FALA_DE_AMIGOS.test(x));
  c.melhorar = c.melhorar.filter((x) => !FALA_DE_AMIGOS.test(x));
}

// Pede à JOAs, com 90 s de paciência. Null se falhar por qualquer motivo.
export async function conclusaoIa(d: DadosConclusao): Promise<Conclusao | null> {
  let relogio: ReturnType<typeof setTimeout> | undefined;
  try {
    const bruto = await Promise.race([
      joasPedir({ sistema: sistema(d.lingua, d.amigos !== null), pedido: pedido(d), esquema: ESQUEMA, temperatura: 0.4 }),
      new Promise<never>((_, rej) => {
        relogio = setTimeout(() => rej(new Error("JOAs demorou demasiado")), 90_000);
      }),
    ]);
    const c = lerConclusao(bruto);
    if (!c) console.warn("[mirrory] conclusão da JOAs ilegível");
    if (c && d.amigos === null) semAmigos(c);
    return c && c.resumo && c.conselho ? c : null;
  } catch (e) {
    console.warn("[mirrory] JOAs indisponível:", e instanceof Error ? e.message : e);
    return null;
  } finally {
    clearTimeout(relogio);
  }
}

// ---------------------------------------------------------------- reserva

type Nivel = "baixo" | "medio" | "alto";
const nivel = (p: number): Nivel => (p < 35 ? "baixo" : p < 65 ? "medio" : "alto");

const R = {
  pt: {
    nivel: { baixo: "baixo", medio: "moderado", alto: "elevado" },
    resumo: (t: string, p: number, n: string) =>
      `No teste "${t}" tiveste ${p} em 100, um nível ${n}. Este resultado é um retrato de como te vês neste momento, não um rótulo: olha para as afirmações onde respondeste com mais força para perceber o que pesa mais.`,
    sem: (f: number) => `Ainda não há respostas suficientes dos amigos. Faltam ${f} para veres como os outros te veem.`,
    dif: (a: number, e: number) =>
      a === e
        ? `Os teus amigos veem-te da mesma forma: em média deram ${a} em 100.`
        : `Os teus amigos deram em média ${a} em 100, ${a > e ? "mais" : "menos"} ${Math.abs(a - e)} pontos do que a tua própria avaliação.`,
    fortes: ["Tiveste a coragem de olhar para ti com honestidade.", "Sabes agora onde estás neste traço, com números concretos."],
    melhorar: ["Revê as afirmações com que concordaste ou discordaste totalmente.", "Pede a opinião de alguém de confiança sobre um exemplo concreto."],
    conselho: "Escolhe uma situação desta semana em que este traço aparece e observa-a com calma, sem te julgares.",
  },
  en: {
    nivel: { baixo: "low", medio: "moderate", alto: "high" },
    resumo: (t: string, p: number, n: string) =>
      `In the test "${t}" you scored ${p} out of 100, a ${n} level. This result is a snapshot of how you see yourself right now, not a label: look at the statements you answered most strongly to see what weighs the most.`,
    sem: (f: number) => `There are not enough answers from friends yet. ${f} more needed to see how others see you.`,
    dif: (a: number, e: number) =>
      a === e
        ? `Your friends see you the same way: on average they gave ${a} out of 100.`
        : `Your friends gave you ${a} out of 100 on average, ${Math.abs(a - e)} points ${a > e ? "more" : "less"} than your own rating.`,
    fortes: ["You had the courage to look at yourself honestly.", "You now know where you stand on this trait, with concrete numbers."],
    melhorar: ["Review the statements you fully agreed or disagreed with.", "Ask someone you trust for their view on a concrete example."],
    conselho: "Pick one situation this week where this trait shows up and observe it calmly, without judging yourself.",
  },
  es: {
    nivel: { baixo: "bajo", medio: "moderado", alto: "alto" },
    resumo: (t: string, p: number, n: string) =>
      `En el test "${t}" obtuviste ${p} de 100, un nivel ${n}. Este resultado es un retrato de cómo te ves ahora, no una etiqueta: fíjate en las afirmaciones que respondiste con más fuerza para entender qué pesa más.`,
    sem: (f: number) => `Todavía no hay suficientes respuestas de amigos. Faltan ${f} para ver cómo te ven los demás.`,
    dif: (a: number, e: number) =>
      a === e
        ? `Tus amigos te ven igual: de media dieron ${a} de 100.`
        : `Tus amigos te dieron de media ${a} de 100, ${Math.abs(a - e)} puntos ${a > e ? "más" : "menos"} que tu propia valoración.`,
    fortes: ["Tuviste el valor de mirarte con honestidad.", "Ahora sabes dónde estás en este rasgo, con números concretos."],
    melhorar: ["Revisa las afirmaciones con las que estuviste totalmente de acuerdo o en desacuerdo.", "Pide la opinión de alguien de confianza sobre un ejemplo concreto."],
    conselho: "Elige una situación de esta semana en la que aparezca este rasgo y obsérvala con calma, sin juzgarte.",
  },
  fr: {
    nivel: { baixo: "faible", medio: "modéré", alto: "élevé" },
    resumo: (t: string, p: number, n: string) =>
      `Au test « ${t} », vous avez obtenu ${p} sur 100, un niveau ${n}. Ce résultat est un portrait de la façon dont vous vous voyez aujourd'hui, pas une étiquette : regardez les affirmations auxquelles vous avez répondu le plus fermement pour voir ce qui pèse le plus.`,
    sem: (f: number) => `Il n'y a pas encore assez de réponses d'amis. Il en manque ${f} pour voir comment les autres vous perçoivent.`,
    dif: (a: number, e: number) =>
      a === e
        ? `Vos amis vous voient de la même façon : en moyenne, ${a} sur 100.`
        : `Vos amis vous ont donné en moyenne ${a} sur 100, soit ${Math.abs(a - e)} points de ${a > e ? "plus" : "moins"} que votre propre évaluation.`,
    fortes: ["Vous avez eu le courage de vous regarder avec honnêteté.", "Vous savez maintenant où vous vous situez sur ce trait, chiffres à l'appui."],
    melhorar: ["Relisez les affirmations avec lesquelles vous étiez tout à fait d'accord ou pas du tout.", "Demandez l'avis d'une personne de confiance sur un exemple concret."],
    conselho: "Choisissez une situation cette semaine où ce trait apparaît et observez-la calmement, sans vous juger.",
  },
} as const;

export function conclusaoReserva(d: DadosConclusao, faltam: number): Conclusao {
  const r = R[d.lingua];
  return {
    resumo: r.resumo(d.teste.titulo[d.lingua], d.eu, r.nivel[nivel(d.eu)]),
    diferencas: d.amigos === null ? r.sem(faltam) : r.dif(d.amigos, d.eu),
    fortes: [...r.fortes],
    melhorar: [...r.melhorar],
    conselho: r.conselho,
  };
}
