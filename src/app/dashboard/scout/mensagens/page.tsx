import Link from "next/link";
import { MailOpen } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { ESTADO_MENSAGEM } from "@/lib/scout/tipos";
import { CartaoMensagem } from "@/components/scout/mensagem";
import { Item, Lista, Vazio } from "@/components/scout/ui";

export const dynamic = "force-dynamic";

const quando = (d: Date) => d.toLocaleString("pt-PT", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" });
const ESTADOS = ["rascunho", "aprovada", "enviada", "rejeitada"] as const;

export default async function MensagensPage({ searchParams }: { searchParams: Promise<{ estado?: string }> }) {
  const sp = await searchParams;
  const estado = ESTADOS.includes(sp.estado as (typeof ESTADOS)[number]) ? (sp.estado as string) : "rascunho";

  const [contagens, mensagens] = await Promise.all([
    prisma.scoutMensagem.groupBy({ by: ["estado"], _count: { _all: true } }),
    prisma.scoutMensagem.findMany({
      where: { estado },
      orderBy: estado === "enviada" ? { enviadaEm: "desc" } : { createdAt: estado === "rascunho" ? "asc" : "desc" },
      take: 60,
      include: { empresa: { select: { nome: true } }, contacto: true, oportunidade: { include: { produto: { select: { nome: true } } } } },
    }),
  ]);
  const conta = Object.fromEntries(contagens.map((c) => [c.estado, c._count._all]));

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-1.5">
        {ESTADOS.map((e) => (
          <Link
            key={e}
            href={`?estado=${e}`}
            scroll={false}
            className={`flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm transition ${e === estado ? "border-primary bg-primary text-primary-foreground" : "hover:bg-muted"}`}
          >
            {ESTADO_MENSAGEM[e].nome}
            <span className={`rounded-full px-1.5 text-xs ${e === estado ? "bg-white/20" : "bg-muted"}`}>{conta[e] ?? 0}</span>
          </Link>
        ))}
      </div>
      {estado === "rascunho" && mensagens.length ? (
        <p className="text-sm text-muted-foreground">Nada sai sem aprovação. Reveja, ajuste se for preciso e aprove; depois abra no email ou copie, e marque como enviada.</p>
      ) : null}

      {mensagens.length ? (
        <Lista className="space-y-3">
          {mensagens.map((m) => (
            <Item key={m.id}>
              <CartaoMensagem
                mostrarEmpresa
                m={{
                  id: m.id,
                  empresaId: m.empresaId,
                  empresa: m.empresa.nome,
                  produto: m.oportunidade?.produto.nome ?? null,
                  para: m.contacto?.email ?? null,
                  paraNome: m.contacto?.nome ?? null,
                  idioma: m.idioma,
                  assunto: m.assunto,
                  corpo: m.corpo,
                  porque: m.porque,
                  estado: m.estado,
                  criada: quando(m.enviadaEm ?? m.createdAt),
                }}
              />
            </Item>
          ))}
        </Lista>
      ) : (
        <Vazio
          icone={<MailOpen />}
          titulo={estado === "rascunho" ? "Nada por aprovar" : "Nenhuma mensagem aqui"}
          texto={estado === "rascunho" ? "O Scout prepara uma mensagem para cada empresa qualificada com contacto." : undefined}
        />
      )}
    </div>
  );
}
