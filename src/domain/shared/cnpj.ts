import { CnpjInvalidoError } from "./errors";

const NAO_DIGITOS = /\D/g;

/**
 * CNPJ imutável. Normaliza para 14 dígitos e valida os dois dígitos
 * verificadores; a máscara é apenas de apresentação.
 */
export class Cnpj {
  private readonly _valor: string;

  private constructor(valor: string) {
    this._valor = valor;
    Object.freeze(this);
  }

  static criar(valor: string): Cnpj {
    const digitos = Cnpj.normalizar(valor);
    if (!Cnpj.digitosValidos(digitos)) throw new CnpjInvalidoError();
    return new Cnpj(digitos);
  }

  /** Hidrata do banco sem reexecutar a regra de criação (dígitos). */
  static reconstituir(valor: string): Cnpj {
    return new Cnpj(Cnpj.normalizar(valor));
  }

  get valor(): string {
    return this._valor;
  }

  get formatado(): string {
    if (this._valor.length !== 14) return this._valor;
    return (
      `${this._valor.slice(0, 2)}.${this._valor.slice(2, 5)}.${this._valor.slice(5, 8)}` +
      `/${this._valor.slice(8, 12)}-${this._valor.slice(12)}`
    );
  }

  equals(outro: Cnpj): boolean {
    return outro instanceof Cnpj && outro._valor === this._valor;
  }

  toString(): string {
    return this._valor;
  }

  private static normalizar(valor: string): string {
    if (typeof valor !== "string") throw new CnpjInvalidoError();
    return valor.replace(NAO_DIGITOS, "");
  }

  private static digitosValidos(digitos: string): boolean {
    if (digitos.length !== 14 || /^(\d)\1{13}$/.test(digitos)) return false;

    const pesos = [
      [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2],
      [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2],
    ];

    for (let posicao = 12; posicao < 14; posicao += 1) {
      const peso = pesos[posicao - 12];
      let soma = 0;
      for (let indice = 0; indice < posicao; indice += 1) {
        soma += Number(digitos[indice]) * peso[indice];
      }
      const resto = soma % 11;
      const digito = resto < 2 ? 0 : 11 - resto;
      if (digito !== Number(digitos[posicao])) return false;
    }

    return true;
  }
}
