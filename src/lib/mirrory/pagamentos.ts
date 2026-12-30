import "server-only";

import { prisma } from "@/lib/prisma";
import { PLANOS, type Plano } from "./tipos";
import { planoValido } from "./sessao";

// Compras de plano do Mirrory. Usado pelo webhook do Stripe e pela página que
// confirma ao voltar do pagamento: o que chegar primeiro aplica, e repetir não
// muda nada. Não cria Pagamento do Snaptie, nem fatura Moloni, nem emails.

const acima = (a: Plano, b: Plano) => (PLANOS.indexOf(a) >= PLANOS.indexOf(b) ? a : b);

// Marca a compra como paga e sobe o plano (nunca desce). Devolve o plano com
// que a pessoa fica, ou null se o intent não é de nenhuma compra nossa.
export async function aplicarCompraMirrory(intentId: string): Promise<Plano | null> {
  return prisma.$transaction(async (tx) => {
    const c = await tx.mirroryCompra.findUnique({ where: { stripeIntent: intentId } });
    if (!c) return null;
    if (c.estado !== "pago") {
      await tx.mirroryCompra.update({ where: { id: c.id }, data: { estado: "pago", pagoEm: new Date() } });
    }
    const u = await tx.mirroryUtilizador.findUnique({ where: { id: c.utilizadorId }, select: { plano: true } });
    if (!u) return null;
    const novo = acima(planoValido(u.plano), planoValido(c.plano));
    if (novo !== u.plano) await tx.mirroryUtilizador.update({ where: { id: c.utilizadorId }, data: { plano: novo } });
    return novo;
  });
}

export async function compraMirroryFalhou(intentId: string): Promise<void> {
  await prisma.mirroryCompra.updateMany({ where: { stripeIntent: intentId, estado: "pendente" }, data: { estado: "falhou" } });
}
