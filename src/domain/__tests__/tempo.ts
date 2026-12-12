import type { Clock } from "../shared/clock";

/** Data fixa usada por todos os testes; nunca depende do relógio real. */
export const AGORA = new Date("2026-01-15T12:00:00.000Z");

export class RelogioFixo implements Clock {
  private readonly data: Date;

  constructor(data: Date) {
    this.data = new Date(data.getTime());
  }

  agora(): Date {
    return new Date(this.data.getTime());
  }
}
