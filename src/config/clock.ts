import type { Clock } from "../domain/shared/clock";

/** Relógio do processo; os testes injetam `RelogioFixo`/sequencial. */
export const relogioDoSistema: Clock = {
  agora: () => new Date(),
};
