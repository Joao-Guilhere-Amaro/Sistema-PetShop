import { TelefoneInvalidoError } from "./errors";

const NAO_DIGITOS = /\D/g;
const PRIMEIROS_DIGITOS_FIXO = ["2", "3", "4", "5"];

/**
 * Telefone brasileiro imutável. Aceita fixo (10 dígitos) ou celular
 * (11 dígitos, iniciado por 9) e valida DDD entre 11 e 99.
 */
export class Telefone {
  private readonly _valor: string;

  private constructor(valor: string) {
    this._valor = valor;
    Object.freeze(this);
  }

  static criar(valor: string): Telefone {
    const digitos = Telefone.normalizar(valor);
    if (!Telefone.digitosValidos(digitos)) throw new TelefoneInvalidoError();
    return new Telefone(digitos);
  }

  /** Hidrata do banco sem reexecutar a regra de criação (formato). */
  static reconstituir(valor: string): Telefone {
    return new Telefone(Telefone.normalizar(valor));
  }

  get valor(): string {
    return this._valor;
  }

  get ddd(): string {
    return this._valor.slice(0, 2);
  }

  get formatado(): string {
    if (this._valor.length !== 10 && this._valor.length !== 11) {
      return this._valor;
    }

    const assinante = this._valor.slice(2);
    const corte = this._valor.length === 11 ? 5 : 4;
    return `(${this._valor.slice(0, 2)}) ${assinante.slice(0, corte)}-${assinante.slice(corte)}`;
  }

  equals(outro: Telefone): boolean {
    return outro instanceof Telefone && outro._valor === this._valor;
  }

  toString(): string {
    return this._valor;
  }

  private static normalizar(valor: string): string {
    if (typeof valor !== "string") throw new TelefoneInvalidoError();
    return valor.replace(NAO_DIGITOS, "");
  }

  private static digitosValidos(digitos: string): boolean {
    if (digitos.length !== 10 && digitos.length !== 11) return false;

    const ddd = Number(digitos.slice(0, 2));
    if (!Number.isInteger(ddd) || ddd < 11 || ddd > 99) return false;

    if (digitos.length === 11) return digitos[2] === "9";
    return PRIMEIROS_DIGITOS_FIXO.includes(digitos[2]);
  }
}
