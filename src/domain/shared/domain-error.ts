/**
 * Erro base do domínio.
 *
 * Toda violação de regra de negócio deve ser representada por uma subclasse
 * específica. O domínio nunca lança `Error` genérico.
 */
export abstract class DomainError extends Error {
  protected constructor(message: string) {
    super(message);
    this.name = new.target.name;
    Object.setPrototypeOf(this, new.target.prototype);
  }
}
