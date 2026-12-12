import { EmailInvalidoError } from "./errors";

const LIMITE_TOTAL = 254;
const LIMITE_LOCAL = 64;
const FORMATO = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/** E-mail imutável, normalizado para minúsculas e sem espaços nas bordas. */
export class Email {
  private readonly _valor: string;

  private constructor(valor: string) {
    this._valor = valor;
    Object.freeze(this);
  }

  static criar(valor: string): Email {
    const normalizado = Email.normalizar(valor);
    if (!Email.valido(normalizado)) throw new EmailInvalidoError();
    return new Email(normalizado);
  }

  /** Hidrata do banco sem reexecutar a regra de criação (formato). */
  static reconstituir(valor: string): Email {
    return new Email(Email.normalizar(valor));
  }

  get valor(): string {
    return this._valor;
  }

  get dominio(): string {
    const separador = this._valor.indexOf("@");
    return separador === -1 ? "" : this._valor.slice(separador + 1);
  }

  equals(outro: Email): boolean {
    return outro instanceof Email && outro._valor === this._valor;
  }

  toString(): string {
    return this._valor;
  }

  private static normalizar(valor: string): string {
    if (typeof valor !== "string") throw new EmailInvalidoError();
    return valor.trim().toLowerCase();
  }

  private static valido(valor: string): boolean {
    if (valor.length === 0 || valor.length > LIMITE_TOTAL) return false;
    if (valor.includes("..")) return false;

    const [local = ""] = valor.split("@");
    return local.length > 0 && local.length <= LIMITE_LOCAL && FORMATO.test(valor);
  }
}
