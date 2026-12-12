import { DomainError } from "./domain-error";

/** Campo obrigatório ausente na criação de um objeto de domínio. */
export class DadosObrigatoriosAusentesError extends DomainError {
  readonly campo: string;

  constructor(campo: string) {
    super(`O campo obrigatório "${campo}" não foi informado.`);
    this.campo = campo;
  }
}

/** Identificador vazio ou de tipo inválido. */
export class IdentificadorInvalidoError extends DomainError {
  readonly campo: string;

  constructor(campo: string) {
    super(`O identificador "${campo}" é obrigatório e deve ser um texto não vazio.`);
    this.campo = campo;
  }
}

/** Nome fora dos limites aceitos pelo domínio. */
export class NomeInvalidoError extends DomainError {
  readonly campo: string;

  constructor(campo = "nome") {
    super(`O nome "${campo}" deve ter entre 2 e 120 caracteres.`);
    this.campo = campo;
  }
}

/** Atributo recebido com tipo ou valor inválido. */
export class ValorInvalidoError extends DomainError {
  readonly campo: string;

  constructor(campo: string) {
    super(`O valor informado em "${campo}" é inválido.`);
    this.campo = campo;
  }
}

/** Texto opcional recebido com tipo inválido. */
export class TextoInvalidoError extends DomainError {
  readonly campo: string;

  constructor(campo: string) {
    super(`O texto informado em "${campo}" é inválido.`);
    this.campo = campo;
  }
}

/** Motivo obrigatório (ou opcional preenchido) abaixo do tamanho mínimo. */
export class MotivoInvalidoError extends DomainError {
  readonly campo: string;

  constructor(campo = "motivo") {
    super(`O motivo "${campo}" deve ter pelo menos 3 caracteres.`);
    this.campo = campo;
  }
}

/** Data ausente, inválida ou não instanciada como `Date`. */
export class DataInvalidaError extends DomainError {
  readonly campo: string;

  constructor(campo = "data") {
    super(`A data "${campo}" informada é inválida.`);
    this.campo = campo;
  }
}

export class CpfInvalidoError extends DomainError {
  constructor() {
    super("O CPF informado é inválido.");
  }
}

export class CnpjInvalidoError extends DomainError {
  constructor() {
    super("O CNPJ informado é inválido.");
  }
}

export class EmailInvalidoError extends DomainError {
  constructor() {
    super("O e-mail informado é inválido.");
  }
}

export class TelefoneInvalidoError extends DomainError {
  constructor() {
    super("O telefone informado é inválido.");
  }
}

export class PrecoInvalidoError extends DomainError {
  constructor() {
    super(
      "O preço informado é inválido. Use um valor não negativo com até duas casas decimais.",
    );
  }
}
