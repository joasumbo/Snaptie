// Miniatura do radar de uma área (sem rótulos nem interação). Sem hooks:
// serve no servidor. Valores 0..100 ou null; sem valores mostra só o contorno.
const AZUL = "#1F5BFF";
const ROSA = "#EC4899";

function pontos(vals: (number | null)[], r: number, c: number) {
  const n = vals.length;
  return vals
    .map((v, i) => {
      const a = -Math.PI / 2 + (i * 2 * Math.PI) / n;
      const rr = ((v ?? 0) / 100) * r;
      return `${(c + rr * Math.cos(a)).toFixed(1)},${(c + rr * Math.sin(a)).toFixed(1)}`;
    })
    .join(" ");
}

export function RadarMini({ eu, amigos, className, tamanho = 64 }: { eu: (number | null)[]; amigos?: (number | null)[]; className?: string; tamanho?: number }) {
  const n = Math.max(eu.length, 3);
  const c = 50;
  const r = 44;
  const contorno = (k: number) => pontos(Array.from({ length: n }, () => k), r, c);
  const temEu = eu.some((v) => v != null);
  const temAmigos = !!amigos && amigos.some((v) => v != null);
  return (
    <svg viewBox="0 0 100 100" width={tamanho} height={tamanho} className={className} aria-hidden>
      <polygon points={contorno(100)} fill="none" stroke="#0F1222" strokeOpacity={0.12} strokeWidth={1} />
      <polygon points={contorno(50)} fill="none" stroke="#0F1222" strokeOpacity={0.07} strokeWidth={1} />
      {temAmigos ? <polygon points={pontos(amigos!, r, c)} fill={ROSA} fillOpacity={0.14} stroke={ROSA} strokeWidth={1.5} strokeLinejoin="round" /> : null}
      {temEu ? <polygon points={pontos(eu, r, c)} fill={AZUL} fillOpacity={0.12} stroke={AZUL} strokeWidth={1.5} strokeLinejoin="round" /> : null}
    </svg>
  );
}
