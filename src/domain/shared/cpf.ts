import { CpfInvalidoError } from "./errors";

const NAO_DIGITOS = /\D/g;

/**
 * CPF imutável. Normaliza para 11 dígitos e valida os dois dígitos
 * verificadores; a máscara é apenas de apresentação.
 */
export class Cpf {
  private readonly _valor: string;

  private constructor(valor: string) {
    this._valor = valor;
    Object.freeze(this);
  }

  static criar(valor: string): Cpf {
    const digitos = Cpf.normalizar(valor);
    if (!Cpf.digitosValidos(digitos)) throw new CpfInvalidoError();
    return new Cpf(digitos);
  }

  /** Hidrata do banco sem reexecutar a regra de criação (dígitos). */
  static reconstituir(valor: string): Cpf {
    return new Cpf(Cpf.normalizar(valor));
  }

  get valor(): string {
    return this._valor;
  }

  get formatado(): string {
    if (this._valor.length !== 11) return this._valor;
    return [
      this._valor.slice(0, 3),
      this._valor.slice(3, 6),
      this._valor.slice(6, 9),
    ].join(".") + `-${this._valor.slice(9)}`;
  }

  equals(outro: Cpf): boolean {
    return outro instanceof Cpf && outro._valor === this._valor;
  }

  toString(): string {
    return this._valor;
  }

  private static normalizar(valor: string): string {
    if (typeof valor !== "string") throw new CpfInvalidoError();
    return valor.replace(NAO_DIGITOS, "");
  }

  private static digitosValidos(digitos: string): boolean {
    if (digitos.length !== 11 || /^(\d)\1{10}$/.test(digitos)) return false;

    for (let posicao = 9; posicao < 11; posicao += 1) {
      let soma = 0;
      for (let indice = 0; indice < posicao; indice += 1) {
        soma += Number(digitos[indice]) * (posicao + 1 - indice);
      }
      const digito = ((soma * 10) % 11) % 10;
      if (digito !== Number(digitos[posicao])) return false;
    }

    return true;
  }
}
