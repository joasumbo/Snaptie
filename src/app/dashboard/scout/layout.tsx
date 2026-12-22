import { requireRole } from "@/lib/auth/dal";
import { prisma } from "@/lib/prisma";
import { garantirCatalogo } from "@/lib/scout/catalogo";
import { AoVivo, ScoutNav, TituloScout } from "@/components/scout/cabecalho";

export const dynamic = "force-dynamic";

export default async function ScoutLayout({ children }: { children: React.ReactNode }) {
  await requireRole(["ADMIN"]);
  await garantirCatalogo();
  const porAprovar = await prisma.scoutMensagem.count({ where: { estado: "rascunho" } });
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <TituloScout />
        <AoVivo />
      </div>
      <ScoutNav porAprovar={porAprovar} />
      {children}
    </div>
  );
}
