import { MENSAGENS_ERRO, type CodigoErro } from "@/lib/mirrory/erros";
import type { Lingua } from "@/lib/mirrory/tipos";

// Texto de um código de erro devolvido pelas ações.
export function msgErro(erro: string | undefined | null, lingua: Lingua): string | null {
  if (!erro) return null;
  return MENSAGENS_ERRO[erro as CodigoErro]?.[lingua] ?? MENSAGENS_ERRO.interno[lingua];
}
