"use client";

import { Plus, Trash2 } from "lucide-react";
import {
  CORES_RODA,
  DIFICULDADES,
  JOGOS,
  NOME_DIFICULDADE,
  NOME_JOGO,
  TEMAS_QUIZ,
  lerMiniJogo,
  lerPerguntas,
  lerQuiz,
  lerRanking,
  lerRoda,
  lerVotacao,
  type Dificuldade,
  type Jogo,
  type Premio,
} from "@/lib/diversao";
import { cn } from "@/lib/utils";

// O editor do dono para os elementos de Diversão, dentro do formulário de
// elemento do painel. Guarda tudo num objeto (o conteudo do elemento).

type Props = { tipo: string; valor: Record<string, unknown>; onChange: (v: Record<string, unknown>) => void; blockId?: string };

const campo = "h-9 w-full rounded-md border bg-transparent px-2 text-sm";
const rotulo = "mb-1.5 block text-sm font-medium";
const ajuda = "mt-1 text-xs text-muted-foreground";

function Chip({ ativo, onClick, children }: { ativo: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn("rounded-full border px-3 py-1 text-sm transition", ativo ? "border-foreground bg-foreground text-background" : "hover:bg-muted")}
    >
      {children}
    </button>
  );
}

function alternar<T>(lista: T[], x: T): T[] {
  return lista.includes(x) ? lista.filter((y) => y !== x) : [...lista, x];
}

export function DiversaoEditor({ tipo, valor, onChange, blockId }: Props) {
  const mudar = (k: string, v: unknown) => onChange({ ...valor, [k]: v });

  if (tipo === "QUIZ") {
    const q = lerQuiz(valor);
    const temasProprios = q.temas.filter((t) => !(TEMAS_QUIZ as readonly string[]).includes(t));
    return (
      <div className="space-y-4">
        <p className="rounded-lg bg-muted/50 px-3 py-2 text-sm text-muted-foreground">
          Perguntas de escolha múltipla feitas pela IA sobre os temas escolhidos, com relógio e pontuação automática (100 por
          resposta certa e até mais 50 pela rapidez). Quem joga entra no ranking da página.
        </p>
        <div>
          <span className={rotulo}>Temas (o jogador escolhe entre estes)</span>
          <div className="flex flex-wrap gap-1.5">
            {TEMAS_QUIZ.map((t) => (
              <Chip key={t} ativo={q.temas.includes(t)} onClick={() => mudar("temas", alternar(q.temas, t as string))}>
                {t}
              </Chip>
            ))}
          </div>
          <input
            className={cn(campo, "mt-2")}
            placeholder="Tema próprio, por exemplo: O nosso hotel, Vinhos do Douro"
            defaultValue={temasProprios.join(", ")}
            onBlur={(e) => {
              const proprios = e.target.value.split(",").map((s) => s.trim()).filter(Boolean).slice(0, 3);
              mudar("temas", [...q.temas.filter((t) => (TEMAS_QUIZ as readonly string[]).includes(t)), ...proprios]);
            }}
          />
          <p className={ajuda}>Temas próprios separados por vírgulas. A IA faz as perguntas a partir do nome do tema.</p>
        </div>
        <div>
          <span className={rotulo}>Dificuldades disponíveis</span>
          <div className="flex gap-1.5">
            {DIFICULDADES.map((d) => (
              <Chip key={d} ativo={q.dificuldades.includes(d)} onClick={() => mudar("dificuldades", alternar<Dificuldade>(q.dificuldades, d))}>
                {NOME_DIFICULDADE[d]}
              </Chip>
            ))}
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <label>
            <span className={rotulo}>Perguntas por jogo</span>
            <input type="number" min={5} max={20} className={campo} value={q.perguntas} onChange={(e) => mudar("perguntas", Number(e.target.value))} />
          </label>
          <label>
            <span className={rotulo}>Segundos por pergunta</span>
            <input type="number" min={10} max={60} className={campo} value={q.segundos} onChange={(e) => mudar("segundos", Number(e.target.value))} />
          </label>
        </div>
        {blockId ? null : <p className={ajuda}>As perguntas de cada tema são feitas na primeira vez que alguém o escolhe (uns segundos) e ficam guardadas.</p>}
      </div>
    );
  }

  if (tipo === "MINIJOGO") {
    const m = lerMiniJogo(valor);
    const dicas: Record<Jogo, string> = {
      memoria: "encontrar os pares de cartas",
      reflexos: "tocar assim que fica verde",
      logica: "repetir a sequência de cores",
      habilidade: "acertar nos alvos em 20 segundos",
    };
    return (
      <div className="space-y-3">
        <p className="rounded-lg bg-muted/50 px-3 py-2 text-sm text-muted-foreground">
          Jogos rápidos para o telemóvel. A pontuação de cada jogada pode entrar no ranking da página.
        </p>
        <span className={rotulo}>Jogos disponíveis</span>
        <div className="grid grid-cols-2 gap-2">
          {JOGOS.map((j) => (
            <label key={j} className="flex items-start gap-2 rounded-lg border p-2.5 text-sm">
              <input type="checkbox" className="mt-0.5 size-4" checked={m.jogos.includes(j)} onChange={() => mudar("jogos", alternar<Jogo>(m.jogos, j))} />
              <span>
                <span className="font-medium">{NOME_JOGO[j]}</span>
                <span className="block text-xs text-muted-foreground">{dicas[j]}</span>
              </span>
            </label>
          ))}
        </div>
      </div>
    );
  }

  if (tipo === "VOTACAO") {
    const v = lerVotacao(valor);
    const opcoes = Array.isArray(valor.opcoes) ? (valor.opcoes as string[]) : v.opcoes.length ? v.opcoes : ["", ""];
    return (
      <div className="space-y-4">
        <label className="block">
          <span className={rotulo}>Pergunta</span>
          <input className={campo} value={String(valor.pergunta ?? "")} onChange={(e) => mudar("pergunta", e.target.value)} placeholder="Qual é o melhor prato da noite?" />
        </label>
        <div>
          <span className={rotulo}>Opções</span>
          <div className="space-y-2">
            {opcoes.map((o, i) => (
              <div key={i} className="flex gap-2">
                <input className={campo} value={o} onChange={(e) => mudar("opcoes", opcoes.map((x, j) => (j === i ? e.target.value : x)))} placeholder={`Opção ${i + 1}`} />
                <button type="button" aria-label="Tirar opção" onClick={() => mudar("opcoes", opcoes.filter((_, j) => j !== i))} className="rounded-md border px-2 text-muted-foreground hover:text-red-600">
                  <Trash2 className="size-4" />
                </button>
              </div>
            ))}
          </div>
          {opcoes.length < 12 ? (
            <button type="button" onClick={() => mudar("opcoes", [...opcoes, ""])} className="mt-2 inline-flex items-center gap-1 text-sm text-indigo-600">
              <Plus className="size-4" /> Mais uma opção
            </button>
          ) : null}
        </div>
        <label className="block">
          <span className={rotulo}>Resultados</span>
          <select className={campo} value={v.resultados} onChange={(e) => mudar("resultados", e.target.value)}>
            <option value="depois">Aparecem a quem já votou</option>
            <option value="sempre">Aparecem sempre, ao vivo</option>
            <option value="nunca">Só eu vejo (no painel)</option>
          </select>
        </label>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" className="size-4" checked={v.fechada} onChange={(e) => mudar("fechada", e.target.checked)} />
          Votação fechada (já não aceita votos)
        </label>
      </div>
    );
  }

  if (tipo === "RODA_SORTE") {
    const r = lerRoda(valor);
    const premios: Premio[] = Array.isArray(valor.premios)
      ? (valor.premios as Premio[])
      : [
          { nome: "Desconto de 10%", peso: 3, stock: null, cor: CORES_RODA[0] },
          { nome: "Tente outra vez", peso: 5, stock: null, cor: CORES_RODA[1] },
        ];
    const somaPesos = premios.reduce((s, p) => s + (Number(p.peso) || 0), 0) || 1;
    const mudarPremio = (i: number, k: keyof Premio, v: unknown) => mudar("premios", premios.map((p, j) => (j === i ? { ...p, [k]: v } : p)));
    return (
      <div className="space-y-4">
        <p className="rounded-lg bg-muted/50 px-3 py-2 text-sm text-muted-foreground">
          Cada fatia é um prémio. O sorteio é feito no servidor, pela probabilidade de cada um, e um prémio com stock deixa de
          sair quando acaba. Os vencedores aparecem no painel.
        </p>
        <div className="space-y-2">
          {premios.map((p, i) => (
            <div key={i} className="grid grid-cols-[auto_1fr_4.5rem_4.5rem_auto] items-center gap-2">
              <input type="color" aria-label="Cor" value={p.cor} onChange={(e) => mudarPremio(i, "cor", e.target.value)} className="size-9 rounded-md border p-0.5" />
              <input className={campo} value={p.nome} onChange={(e) => mudarPremio(i, "nome", e.target.value)} placeholder="Prémio" />
              <input
                type="number"
                min={0}
                className={campo}
                title="Probabilidade relativa"
                value={p.peso}
                onChange={(e) => mudarPremio(i, "peso", Number(e.target.value))}
              />
              <input
                type="number"
                min={0}
                className={campo}
                title="Stock (vazio = sem limite)"
                placeholder="∞"
                value={p.stock ?? ""}
                onChange={(e) => mudarPremio(i, "stock", e.target.value === "" ? null : Number(e.target.value))}
              />
              <button type="button" aria-label="Tirar prémio" onClick={() => mudar("premios", premios.filter((_, j) => j !== i))} className="rounded-md border p-2 text-muted-foreground hover:text-red-600">
                <Trash2 className="size-4" />
              </button>
              <span className="col-span-5 -mt-1 pl-11 text-xs text-muted-foreground">
                {Math.round(((Number(p.peso) || 0) / somaPesos) * 100)}% de probabilidade{p.stock != null ? ` · ${p.stock} em stock` : ""}
              </span>
            </div>
          ))}
        </div>
        {premios.length < 12 ? (
          <button
            type="button"
            onClick={() => mudar("premios", [...premios, { nome: "", peso: 1, stock: null, cor: CORES_RODA[premios.length % CORES_RODA.length] }])}
            className="inline-flex items-center gap-1 text-sm text-indigo-600"
          >
            <Plus className="size-4" /> Mais um prémio
          </button>
        ) : null}
        <p className={ajuda}>Colunas: cor, prémio, probabilidade relativa, stock (vazio = sem limite).</p>
        <label className="block">
          <span className={rotulo}>Quantas vezes cada pessoa pode jogar</span>
          <select className={campo} value={r.limite} onChange={(e) => mudar("limite", e.target.value)}>
            <option value="pessoa">Uma vez</option>
            <option value="dia">Uma vez por dia</option>
            <option value="livre">Sem limite</option>
          </select>
        </label>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" className="size-4" checked={r.pedirNome} onChange={(e) => mudar("pedirNome", e.target.checked)} />
          Pedir nome e contacto antes de rodar (para entregar o prémio)
        </label>
      </div>
    );
  }

  if (tipo === "RANKING") {
    const k = lerRanking(valor);
    return (
      <div className="space-y-4">
        <p className="rounded-lg bg-muted/50 px-3 py-2 text-sm text-muted-foreground">
          A classificação ao vivo dos jogos desta página (quiz e mini-jogos). Cada nome aparece uma vez, com a melhor pontuação.
        </p>
        <label className="block">
          <span className={rotulo}>Jogo</span>
          <select className={campo} value={k.jogo} onChange={(e) => mudar("jogo", e.target.value)}>
            <option value="todos">Todos os jogos</option>
            <option value="quiz">Quiz</option>
            {JOGOS.map((j) => (
              <option key={j} value={j}>
                {NOME_JOGO[j]}
              </option>
            ))}
          </select>
        </label>
        <div className="grid grid-cols-2 gap-3">
          <label>
            <span className={rotulo}>Período</span>
            <select className={campo} value={k.periodo} onChange={(e) => mudar("periodo", e.target.value)}>
              <option value="sempre">Desde sempre</option>
              <option value="hoje">Só hoje</option>
            </select>
          </label>
          <label>
            <span className={rotulo}>Lugares a mostrar</span>
            <input type="number" min={3} max={50} className={campo} value={k.mostrar} onChange={(e) => mudar("mostrar", Number(e.target.value))} />
          </label>
        </div>
      </div>
    );
  }

  if (tipo === "PERGUNTAS_ANONIMAS") {
    const p = lerPerguntas(valor);
    return (
      <div className="space-y-4">
        <p className="rounded-lg bg-muted/50 px-3 py-2 text-sm text-muted-foreground">
          Quem visita envia perguntas ou mensagens sem nome. Aparecem na página e num ecrã para projetar
          {blockId ? (
            <>
              {" "}
              em{" "}
              <a href={`/ecra/${blockId}`} target="_blank" rel="noreferrer" className="text-indigo-600 underline">
                /ecra/{blockId}
              </a>
            </>
          ) : " (o link do ecrã aparece depois de guardar)"}
          .
        </p>
        <label className="block">
          <span className={rotulo}>Convite (opcional)</span>
          <input className={campo} value={String(valor.convite ?? "")} onChange={(e) => mudar("convite", e.target.value)} placeholder="Faça a sua pergunta ao orador" />
        </label>
        <label className="flex items-start gap-2 text-sm">
          <input type="checkbox" className="mt-0.5 size-4" checked={p.moderar} onChange={(e) => mudar("moderar", e.target.checked)} />
          <span>
            Aprovar antes de aparecer
            <span className="block text-xs text-muted-foreground">As perguntas ficam à espera até as aprovar no painel, no botão de mensagens do elemento.</span>
          </span>
        </label>
      </div>
    );
  }
  return null;
}
