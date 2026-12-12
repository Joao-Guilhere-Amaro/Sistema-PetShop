import { Cnpj } from "../shared/cnpj";
import { Email } from "../shared/email";
import { EmailInvalidoError, TelefoneInvalidoError } from "../shared/errors";
import { Telefone } from "../shared/telefone";
import {
  copiarData,
  motivoOpcional,
  textoOpcional,
  validarData,
  validarId,
  validarNome,
} from "../shared/validacao";
import {
  FornecedorInativoError,
  FornecedorJaAtivoError,
  FornecedorJaInativoError,
} from "./errors";
import { STATUS_FORNECEDOR } from "./status-fornecedor";
import type { StatusFornecedor } from "./status-fornecedor";

export interface FornecedorCriacaoProps {
  id: string;
  razaoSocial: string;
  nomeFantasia?: string | null;
  cnpj: string;
  email?: string | null;
  telefone?: string | null;
  criadoEm: Date;
}

export interface FornecedorReconstituicaoProps {
  id: string;
  razaoSocial: string;
  nomeFantasia: string | null;
  cnpj: string;
  email: string | null;
  telefone: string | null;
  status: StatusFornecedor;
  criadoEm: Date;
  atualizadoEm: Date;
  desativadoEm: Date | null;
  motivoDesativacao: string | null;
}

interface FornecedorProps {
  id: string;
  razaoSocial: string;
  nomeFantasia: string | null;
  cnpj: Cnpj;
  email: Email | null;
  telefone: Telefone | null;
  status: StatusFornecedor;
  criadoEm: Date;
  atualizadoEm: Date;
  desativadoEm: Date | null;
  motivoDesativacao: string | null;
}

/**
 * Fornecedor de produtos. Desativar preserva todos os dados e o histórico de
 * compras; apenas impede novas compras.
 */
export class Fornecedor {
  private readonly _id: string;
  private readonly _razaoSocial: string;
  private readonly _nomeFantasia: string | null;
  private readonly _cnpj: Cnpj;
  private readonly _email: Email | null;
  private readonly _telefone: Telefone | null;
  private _status: StatusFornecedor;
  private readonly _criadoEm: Date;
  private _atualizadoEm: Date;
  private _desativadoEm: Date | null;
  private _motivoDesativacao: string | null;

  private constructor(props: FornecedorProps) {
    this._id = props.id;
    this._razaoSocial = props.razaoSocial;
    this._nomeFantasia = props.nomeFantasia;
    this._cnpj = props.cnpj;
    this._email = props.email;
    this._telefone = props.telefone;
    this._status = props.status;
    this._criadoEm = props.criadoEm;
    this._atualizadoEm = props.atualizadoEm;
    this._desativadoEm = props.desativadoEm;
    this._motivoDesativacao = props.motivoDesativacao;
  }

  static criar(props: FornecedorCriacaoProps): Fornecedor {
    const criadoEm = validarData(props.criadoEm, "criadoEm");

    return new Fornecedor({
      id: validarId(props.id, "id"),
      razaoSocial: validarNome(props.razaoSocial, "razaoSocial"),
      nomeFantasia: textoOpcional(props.nomeFantasia, "nomeFantasia"),
      cnpj: Cnpj.criar(props.cnpj),
      email: criarEmailOpcional(props.email),
      telefone: criarTelefoneOpcional(props.telefone),
      status: STATUS_FORNECEDOR.ATIVO,
      criadoEm,
      atualizadoEm: copiarData(criadoEm),
      desativadoEm: null,
      motivoDesativacao: null,
    });
  }

  static reconstituir(props: FornecedorReconstituicaoProps): Fornecedor {
    return new Fornecedor({
      id: props.id,
      razaoSocial: props.razaoSocial,
      nomeFantasia: props.nomeFantasia,
      cnpj: Cnpj.reconstituir(props.cnpj),
      email: reconstituirEmailOpcional(props.email),
      telefone: props.telefone ? Telefone.reconstituir(props.telefone) : null,
      status: props.status,
      criadoEm: copiarData(props.criadoEm),
      atualizadoEm: copiarData(props.atualizadoEm),
      desativadoEm: props.desativadoEm ? copiarData(props.desativadoEm) : null,
      motivoDesativacao: props.motivoDesativacao,
    });
  }

  get id(): string {
    return this._id;
  }

  get razaoSocial(): string {
    return this._razaoSocial;
  }

  get nomeFantasia(): string | null {
    return this._nomeFantasia;
  }

  get cnpj(): Cnpj {
    return this._cnpj;
  }

  get email(): Email | null {
    return this._email;
  }

  get telefone(): Telefone | null {
    return this._telefone;
  }

  get status(): StatusFornecedor {
    return this._status;
  }

  get ativo(): boolean {
    return this._status === STATUS_FORNECEDOR.ATIVO;
  }

  get criadoEm(): Date {
    return copiarData(this._criadoEm);
  }

  get atualizadoEm(): Date {
    return copiarData(this._atualizadoEm);
  }

  get desativadoEm(): Date | null {
    return this._desativadoEm ? copiarData(this._desativadoEm) : null;
  }

  get motivoDesativacao(): string | null {
    return this._motivoDesativacao;
  }

  podeSerUsadoEmCompra(): boolean {
    return this.ativo;
  }

  garantirAtivo(): void {
    if (!this.podeSerUsadoEmCompra()) throw new FornecedorInativoError();
  }

  desativar(data: Date, motivo: string | null = null): void {
    if (!this.ativo) throw new FornecedorJaInativoError();

    const quando = validarData(data, "data");
    const motivoValidado = motivoOpcional(motivo);

    this._status = STATUS_FORNECEDOR.INATIVO;
    this._desativadoEm = quando;
    this._motivoDesativacao = motivoValidado;
    this._atualizadoEm = copiarData(quando);
  }

  ativar(data: Date): void {
    if (this.ativo) throw new FornecedorJaAtivoError();

    const quando = validarData(data, "data");
    this._status = STATUS_FORNECEDOR.ATIVO;
    this._desativadoEm = null;
    this._motivoDesativacao = null;
    this._atualizadoEm = copiarData(quando);
  }
}

function criarEmailOpcional(valor: unknown): Email | null {
  if (valor === null || valor === undefined) return null;
  if (typeof valor !== "string") throw new EmailInvalidoError();

  const texto = valor.trim();
  return texto.length === 0 ? null : Email.criar(texto);
}

function reconstituirEmailOpcional(valor: string | null): Email | null {
  if (valor === null) return null;
  const texto = valor.trim();
  return texto.length === 0 ? null : Email.reconstituir(texto);
}

function criarTelefoneOpcional(valor: unknown): Telefone | null {
  if (valor === null || valor === undefined) return null;
  if (typeof valor !== "string") throw new TelefoneInvalidoError();

  const texto = valor.trim();
  return texto.length === 0 ? null : Telefone.criar(texto);
}
