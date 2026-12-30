"use client";

import { useEffect, useState } from "react";
import { useReducedMotion } from "motion/react";
import type { Lingua } from "@/lib/mirrory/tipos";
import { T } from "@/lib/mirrory/textos";
import { Radar } from "./radar";

// Radar de demonstração: o "tu" fica, o reflexo dos amigos vai mudando.
const ROTULOS: Record<Lingua, string[]> = {
  pt: ["Empatia", "Humor", "Confiança", "Generosidade", "Criatividade", "Calma", "Lealdade", "Curiosidade", "Honestidade", "Energia"],
  en: ["Empathy", "Humour", "Confidence", "Generosity", "Creativity", "Calm", "Loyalty", "Curiosity", "Honesty", "Energy"],
  es: ["Empatía", "Humor", "Confianza", "Generosidad", "Creatividad", "Calma", "Lealtad", "Curiosidad", "Honestidad", "Energía"],
  fr: ["Empathie", "Humour", "Confiance", "Générosité", "Créativité", "Calme", "Loyauté", "Curiosité", "Honnêteté", "Énergie"],
};

const EU = [72, 48, 55, 80, 66, 40, 85, 70, 78, 52];
const AMIGOS = [
  [84, 76, 70, 74, 58, 62, 90, 64, 72, 80],
  [66, 82, 48, 88, 74, 55, 80, 78, 84, 68],
  [90, 64, 78, 70, 80, 46, 86, 60, 76, 88],
];

export function RadarDemo({ lingua, compacto = false }: { lingua: Lingua; compacto?: boolean }) {
  const reduzir = useReducedMotion();
  const [k, setK] = useState(0);
  useEffect(() => {
    if (reduzir) return;
    const id = window.setInterval(() => setK((x) => (x + 1) % AMIGOS.length), 3200);
    return () => window.clearInterval(id);
  }, [reduzir]);
  const g = T[lingua].hero;
  const eixos = ROTULOS[lingua].map((rotulo, i) => ({ rotulo, eu: EU[i], amigos: AMIGOS[k][i] }));
  return <Radar eixos={eixos} rotuloEu={g.demoEu} rotuloAmigos={g.demoAmigos} legenda={!compacto} atraso={0.3} />;
}
