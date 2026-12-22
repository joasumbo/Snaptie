import { prisma } from "@/lib/prisma";
import { CartaoProduto, NovoProduto } from "@/components/scout/produtos";
import { Item, Lista } from "@/components/scout/ui";

export const dynamic = "force-dynamic";

export default async function ProdutosPage() {
  const [produtos, contas] = await Promise.all([
    prisma.scoutProduto.findMany({ orderBy: [{ ativo: "desc" }, { nome: "asc" }] }),
    prisma.scoutOportunidade.groupBy({ by: ["produtoId", "estado"], _count: { _all: true } }),
  ]);
  const de = (id: string, f: (estado: string) => boolean) => contas.filter((c) => c.produtoId === id && f(c.estado)).reduce((s, c) => s + c._count._all, 0);

  return (
    <div className="space-y-4">
      <p className="max-w-3xl text-sm text-muted-foreground">
        É daqui que o Scout parte para decidir que produto oferecer a cada empresa. Quanto melhor a descrição do cliente ideal e dos sinais, melhores as oportunidades. Mudanças aqui valem para as avaliações seguintes; para
        reavaliar uma empresa já vista use o botão na própria empresa.
      </p>
      <Lista className="space-y-3">
        {produtos.map((p) => (
          <Item key={p.id}>
            <CartaoProduto
              p={{
                id: p.id,
                nome: p.nome,
                categoria: p.categoria,
                descricao: p.descricao,
                problema: p.problema,
                clienteIdeal: p.clienteIdeal,
                sinaisCompat: p.sinaisCompat,
                sinaisIncompat: p.sinaisIncompat,
                modeloComercial: p.modeloComercial,
                precoReferencia: p.precoReferencia,
                ativo: p.ativo,
                confirmado: p.confirmado,
                oportunidades: de(p.id, (e) => e !== "descartada"),
                qualificadas: de(p.id, (e) => ["qualificada", "em_contacto", "proposta", "ganha"].includes(e)),
                ganhas: de(p.id, (e) => e === "ganha"),
              }}
            />
          </Item>
        ))}
        <Item>
          <NovoProduto />
        </Item>
      </Lista>
    </div>
  );
}
