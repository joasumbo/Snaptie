// Os 100 testes do Mirrory, em 10 grupos. Cada grupo vive no seu ficheiro.
import type { Grupo, Teste } from "../tipos";
import { GRUPO_01 } from "./grupo-01";
import { GRUPO_02 } from "./grupo-02";
import { GRUPO_03 } from "./grupo-03";
import { GRUPO_04 } from "./grupo-04";
import { GRUPO_05 } from "./grupo-05";
import { GRUPO_06 } from "./grupo-06";
import { GRUPO_07 } from "./grupo-07";
import { GRUPO_08 } from "./grupo-08";
import { GRUPO_09 } from "./grupo-09";
import { GRUPO_10 } from "./grupo-10";

export const GRUPOS: Grupo[] = [GRUPO_01, GRUPO_02, GRUPO_03, GRUPO_04, GRUPO_05, GRUPO_06, GRUPO_07, GRUPO_08, GRUPO_09, GRUPO_10];

const POR_ID = new Map<number, Teste>(GRUPOS.flatMap((g) => g.testes.map((t) => [t.id, t] as const)));

export function teste(id: number): Teste | undefined {
  return POR_ID.get(id);
}

export function grupo(id: number): Grupo | undefined {
  return GRUPOS.find((g) => g.id === id);
}

export const TODOS_OS_TESTES: Teste[] = GRUPOS.flatMap((g) => g.testes);
