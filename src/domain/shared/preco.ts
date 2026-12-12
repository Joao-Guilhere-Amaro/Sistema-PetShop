import { PrecoInvalidoError } from "./errors";

const CENTAVOS_POR_REAL = 100;
const MAX_CENTAVOS = 9_999_999_999;

/**
 * Valor monetário imutável, armazenado em centavos para não sofrer com
 * arredondamento de ponto flutuante. Aceita apenas valores não negativos com
 * até duas casas decimais.
 */
export class Preco {
  private readonly _centavos: number;

  private constructor(centavos: number) {
    this._centavos = centavos;
    Object.freeze(this);
  }

  static criar(valor: number): Preco {
    if (typeof valor !== "number" || !Number.isFinite(valor) || valor < 0) {
      throw new PrecoInvalidoError();
    }

    const escalado = valor * CENTAVOS_POR_REAL;
    const centavos = Math.round(escalado);
    const tolerancia = 1e-9 * Math.max(1, Math.abs(escalado));
    if (Math.abs(escalado - centavos) > tolerancia) {
      throw new PrecoInvalidoError();
    }
    if (centavos > MAX_CENTAVOS) throw new PrecoInvalidoError();

    return new Preco(centavos);
  }

  static zero(): Preco {
    return new Preco(0);
  }

  /** Hidrata do banco sem reexecutar a regra de criação. */
  static reconstituir(valor: number): Preco {
    return new Preco(Math.round(valor * CENTAVOS_POR_REAL));
  }

  get centavos(): number {
    return this._centavos;
  }

  get valor(): number {
    return this._centavos / CENTAVOS_POR_REAL;
  }

  adicionar(outro: Preco): Preco {
    const centavos = this._centavos + outro._centavos;
    if (centavos > MAX_CENTAVOS) throw new PrecoInvalidoError();
    return new Preco(centavos);
  }

  subtrair(outro: Preco): Preco {
    const centavos = this._centavos - outro._centavos;
    if (centavos < 0) throw new PrecoInvalidoError();
    return new Preco(centavos);
  }

  multiplicarPor(quantidade: number): Preco {
    if (
      typeof quantidade !== "number" ||
      !Number.isFinite(quantidade) ||
      quantidade < 0
    ) {
      throw new PrecoInvalidoError();
    }

    const centavos = Math.round(this._centavos * quantidade);
    if (centavos > MAX_CENTAVOS) throw new PrecoInvalidoError();
    return new Preco(centavos);
  }

  equals(outro: Preco): boolean {
    return outro instanceof Preco && outro._centavos === this._centavos;
  }

  toString(): string {
    return this.valor.toFixed(2);
  }
}
