// O dia do Mirrory é o de Lisboa: o limite de testes e o sorteio mudam à
// meia-noite de Portugal, não à do servidor.
const FUSO = "Europe/Lisbon";

// "AAAA-MM-DD" em Lisboa.
export function diaLisboa(d: Date = new Date()): string {
  return new Intl.DateTimeFormat("sv-SE", { timeZone: FUSO }).format(d);
}

// Minutos que Lisboa está à frente de UTC nesse instante (0 ou 60).
function desvio(d: Date): number {
  const nome = new Intl.DateTimeFormat("en-GB", { timeZone: FUSO, timeZoneName: "shortOffset" })
    .formatToParts(d)
    .find((p) => p.type === "timeZoneName")?.value;
  const m = nome?.match(/GMT([+-])(\d{1,2})(?::(\d{2}))?/);
  if (!m) return 0;
  return (m[1] === "-" ? -1 : 1) * (Number(m[2]) * 60 + Number(m[3] ?? 0));
}

// O instante (UTC) em que começou hoje em Lisboa.
export function inicioDoDiaLisboa(agora: Date = new Date()): Date {
  const [a, m, d] = diaLisboa(agora).split("-").map(Number);
  const meiaNoiteUtc = Date.UTC(a, m - 1, d);
  // A mudança de hora em Portugal é à 1h/2h, por isso o desvio da meia-noite
  // é o de umas horas antes; medir a partir da meia-noite UTC chega.
  return new Date(meiaNoiteUtc - desvio(new Date(meiaNoiteUtc)) * 60_000);
}
