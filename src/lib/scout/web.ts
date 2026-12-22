import "server-only";

import { lookup } from "node:dns/promises";
import { isIP } from "node:net";

// Leitura dos sites das empresas. Os endereços chegam da internet (pesquisas),
// por isso só se abrem endereços públicos: nada de IPs internos, do servidor
// ou da rede dos contentores.

const AGENTE = "Mozilla/5.0 (compatible; SnaptieScout/1.0; +https://mysnaptie.com)";
const MAX_BYTES = 1_500_000;

function ipPrivado(ip: string): boolean {
  if (isIP(ip) === 6) {
    const l = ip.toLowerCase();
    if (l === "::1" || l === "::" || l.startsWith("fc") || l.startsWith("fd") || l.startsWith("fe80")) return true;
    const v4 = l.match(/::ffff:(\d+\.\d+\.\d+\.\d+)$/);
    return v4 ? ipPrivado(v4[1]) : false;
  }
  const [a, b] = ip.split(".").map(Number);
  return (
    a === 10 || a === 127 || a === 0 || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 168) || (a === 100 && b >= 64 && b <= 127) || a >= 224
  );
}

async function enderecoPublico(u: URL): Promise<boolean> {
  if (u.protocol !== "http:" && u.protocol !== "https:") return false;
  if (u.port && u.port !== "80" && u.port !== "443") return false;
  const host = u.hostname.replace(/^\[|\]$/g, "");
  if (!host.includes(".") || host.endsWith(".internal") || host.endsWith(".local") || host === "localhost") return false;
  try {
    const ips = isIP(host) ? [{ address: host }] : await lookup(host, { all: true });
    return ips.length > 0 && ips.every((x) => !ipPrivado(x.address));
  } catch {
    return false;
  }
}

export function normalizarUrl(s: string | null | undefined): string | null {
  if (!s) return null;
  let t = s.trim();
  if (!t || /\s/.test(t)) return null;
  if (!/^https?:\/\//i.test(t)) t = `https://${t}`;
  try {
    const u = new URL(t);
    if (!u.hostname.includes(".")) return null;
    u.hash = "";
    return u.toString();
  } catch {
    return null;
  }
}

export function dominioDe(url: string | null | undefined): string | null {
  const n = normalizarUrl(url);
  if (!n) return null;
  return new URL(n).hostname.toLowerCase().replace(/^www\./, "");
}

// Sites que não são da empresa (diretórios, redes sociais): não servem de chave.
const NAO_E_SITE_PROPRIO = /(^|\.)(facebook|instagram|linkedin|tripadvisor|google|goo\.gl|youtube|tiktok|twitter|x|booking|yelp|paginasamarelas|pai\.pt|einforma|racius|infoempresas|wikipedia|amazon|etsy|ebay|olx|airbnb)\./i;
export function dominioProprio(url: string | null | undefined): string | null {
  const d = dominioDe(url);
  return d && !NAO_E_SITE_PROPRIO.test(`${d}.`) ? d : null;
}

export type Pagina = {
  url: string;
  titulo: string;
  texto: string;
  links: { url: string; texto: string }[];
  emails: string[];
  telefones: string[];
};

async function obter(url: string): Promise<{ url: string; html: string } | null> {
  let atual = url;
  for (let salto = 0; salto < 4; salto++) {
    const u = new URL(atual);
    if (!(await enderecoPublico(u))) return null;
    const r = await fetch(atual, {
      redirect: "manual",
      headers: { "User-Agent": AGENTE, Accept: "text/html,application/xhtml+xml", "Accept-Language": "pt,es;q=0.9,en;q=0.8" },
      signal: AbortSignal.timeout(12_000),
    });
    if (r.status >= 300 && r.status < 400) {
      const destino = r.headers.get("location");
      if (!destino) return null;
      atual = new URL(destino, atual).toString();
      continue;
    }
    if (!r.ok) return null;
    const tipo = r.headers.get("content-type") ?? "";
    if (!tipo.includes("html")) return null;
    const leitor = r.body?.getReader();
    if (!leitor) return null;
    const partes: Uint8Array[] = [];
    let total = 0;
    while (total < MAX_BYTES) {
      const { done, value } = await leitor.read();
      if (done) break;
      partes.push(value);
      total += value.length;
    }
    leitor.cancel().catch(() => {});
    return { url: atual, html: new TextDecoder("utf-8", { fatal: false }).decode(Buffer.concat(partes)) };
  }
  return null;
}

const ENTIDADES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", eacute: "é", aacute: "á", oacute: "ó", iacute: "í", uacute: "ú", ccedil: "ç", atilde: "ã", otilde: "õ", ntilde: "ñ", ecirc: "ê", acirc: "â", ocirc: "ô", agrave: "à" };
function entidades(s: string) {
  return s
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&([a-z]+);/gi, (m, n) => ENTIDADES[n.toLowerCase()] ?? m);
}

export function lerHtml(url: string, html: string): Pagina {
  const titulo = entidades(html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] ?? "").replace(/\s+/g, " ").trim();
  const links: Pagina["links"] = [];
  const emails = new Set<string>();
  const telefones = new Set<string>();
  for (const m of html.matchAll(/<a\b[^>]*href\s*=\s*["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi)) {
    const href = entidades(m[1].trim());
    const texto = entidades(m[2].replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ").trim().slice(0, 80);
    if (/^mailto:/i.test(href)) emails.add(decodeURIComponent(href.slice(7).split("?")[0]).toLowerCase());
    else if (/^tel:/i.test(href)) telefones.add(href.slice(4).replace(/[^\d+]/g, ""));
    else {
      try {
        links.push({ url: new URL(href, url).toString().split("#")[0], texto });
      } catch {
        // link estragado
      }
    }
  }
  const texto = entidades(
    html
      .replace(/<(script|style|noscript|svg|iframe|template)[\s\S]*?<\/\1>/gi, " ")
      .replace(/<!--[\s\S]*?-->/g, " ")
      .replace(/<(br|p|div|li|h[1-6]|tr|section|article|footer|header)\b[^>]*>/gi, "\n")
      .replace(/<[^>]+>/g, " "),
  )
    .replace(/[ \t\f\v\r]+/g, " ")
    .replace(/\n\s*/g, "\n")
    .replace(/\n{2,}/g, "\n")
    .trim();
  for (const m of texto.matchAll(/[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/gi)) emails.add(m[0].toLowerCase());
  return {
    url,
    titulo,
    texto,
    links,
    emails: [...emails].filter((e) => !/\.(png|jpe?g|gif|webp|svg)$/.test(e) && !e.includes("example.")),
    telefones: [...telefones],
  };
}

export async function lerPagina(url: string): Promise<Pagina | null> {
  try {
    const r = await obter(url);
    return r ? lerHtml(r.url, r.html) : null;
  } catch {
    return null;
  }
}

// As páginas que mais dizem sobre o negócio, além da inicial.
const INTERESSANTES =
  /(sobre|about|quem-somos|quienes-somos|nosotros|empresa|historia|qui-sommes|chi-siamo|produt|product|catalog|cat[aá]logo|coleccion|colec[cç]|marcas|brands|lojas|tiendas|stores|negozi|boutiques|distribui|revend|wholesale|grosso|mayorista|parceir|socios|partners|servi[cç]|contact|contato|contacto|contatti|onde-estamos|localiza)/i;

export async function lerSite(website: string, maxPaginas = 5): Promise<Pagina[]> {
  const inicio = normalizarUrl(website);
  if (!inicio) return [];
  const primeira = await lerPagina(inicio);
  if (!primeira) return [];
  const dominio = dominioDe(primeira.url);
  const vistos = new Set([primeira.url.replace(/\/$/, "")]);
  const candidatos: { url: string; peso: number }[] = [];
  for (const l of primeira.links) {
    const limpo = l.url.replace(/\/$/, "");
    if (vistos.has(limpo) || dominioDe(l.url) !== dominio) continue;
    if (/\.(pdf|jpe?g|png|zip|docx?)$/i.test(limpo)) continue;
    const alvo = `${new URL(l.url).pathname} ${l.texto}`;
    if (!INTERESSANTES.test(alvo)) continue;
    vistos.add(limpo);
    candidatos.push({ url: l.url, peso: /contact|contato|contacto/i.test(alvo) ? 0 : /sobre|about|quem|nosotros|empresa/i.test(alvo) ? 1 : 2 });
  }
  candidatos.sort((a, b) => a.peso - b.peso);
  const outras = await Promise.all(candidatos.slice(0, maxPaginas - 1).map((c) => lerPagina(c.url)));
  return [primeira, ...outras.filter((p): p is Pagina => p !== null)];
}
