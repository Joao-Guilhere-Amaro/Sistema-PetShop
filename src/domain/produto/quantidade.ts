import { QuantidadeInvalidaError } from "./errors";

const MAX_ESCALADO = 999_999_999_999;
import {
  casasDecimaisDaUnidade,
  validarUnidadeMedida,
} from "./unidade-medida";
import type { UnidadeMedida } from "./unidade-medida";

/**
 * Quantidade imutável de produto, armazenada na menor precisão da unidade
 * (inteiro para unidades discretas; milésimos para massa/volume).
 */
export class Quantidade {
  private readonly _escalada: number;
  private readonly _unidade: UnidadeMedida;

  private constructor(escalada: number, unidade: UnidadeMedida) {
    this._escalada = escalada;
    this._unidade = unidade;
    Object.freeze(this);
  }

  static criar(valor: number, unidade: UnidadeMedida): Quantidade {
    const unidadeValida = validarUnidadeMedida(unidade);
    if (typeof valor !== "number" || !Number.isFinite(valor) || valor <= 0) {
      throw new QuantidadeInvalidaError(
        "a quantidade deve ser um número maior que zero.",
      );
    }

    const casas = casasDecimaisDaUnidade(unidadeValida);
    const fator = 10 ** casas;
    const escalado = valor * fator;
    const escalada = Math.round(escalado);
    const tolerancia = 1e-9 * Math.max(1, Math.abs(escalado));
    if (Math.abs(escalado - escalada) > tolerancia) {
      throw new QuantidadeInvalidaError(
        `a unidade ${unidadeValida} aceita no máximo ${casas} casa(s) decimal(is).`,
      );
    }
    if (escalada > MAX_ESCALADO) {
      throw new QuantidadeInvalidaError(
        "a quantidade excede o limite de 12 dígitos do contrato.",
      );
    }

    return new Quantidade(escalada, unidadeValida);
  }

  static reconstituir(valor: number, unidade: UnidadeMedida): Quantidade {
    const fator = 10 ** casasDecimaisDaUnidade(unidade);
    return new Quantidade(Math.round(valor * fator), unidade);
  }

  get valor(): number {
    return this._escalada / 10 ** casasDecimaisDaUnidade(this._unidade);
  }

  get unidade(): UnidadeMedida {
    return this._unidade;
  }

  equals(outro: Quantidade): boolean {
    return (
      outro instanceof Quantidade &&
      outro._escalada === this._escalada &&
      outro._unidade === this._unidade
    );
  }

  toString(): string {
    return `${this.valor} ${this._unidade}`;
  }
}
