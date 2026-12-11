import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { EcraPerguntas } from "@/components/qr/diversao/ranking-perguntas";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Perguntas · Snaptie", robots: { index: false } };

// O ecrã das perguntas anónimas, para projetar numa sala: /ecra/<elemento>.
// Mostra só as perguntas aprovadas (as mesmas que a página mostra).
export default async function EcraPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const block = await prisma.qrBlock.findFirst({
    where: { id, tipo: "PERGUNTAS_ANONIMAS", ativo: true, qr: { publicado: true } },
    select: { id: true, titulo: true, cor: true, qr: { select: { codigo: true, corPrimaria: true, company: { select: { slug: true } } } } },
  });
  if (!block?.qr.codigo) notFound();
  const base = (process.env.APP_URL || "https://mysnaptie.com").replace(/^https?:\/\//, "").replace(/\/+$/, "");
  return (
    <EcraPerguntas
      blockId={block.id}
      codigo={block.qr.codigo}
      titulo={block.titulo}
      link={`${base}/${block.qr.company.slug}/${block.qr.codigo}`}
      cor={block.cor || block.qr.corPrimaria || "#6366f1"}
    />
  );
}
