import { Cpf } from "../shared/cpf";
import { Email } from "../shared/email";
import { EmailInvalidoError } from "../shared/errors";
import { Telefone } from "../shared/telefone";
import {
  copiarData,
  motivoOpcional,
  validarData,
  validarId,
  validarNome,
} from "../shared/validacao";
import {
  ClienteInativoError,
  ClienteJaAtivoError,
  ClienteJaInativoError,
} from "./errors";
import { STATUS_CLIENTE } from "./status-cliente";
import type { StatusCliente } from "./status-cliente";

export interface ClienteCriacaoProps {
  id: string;
  nome: string;
  cpf: string;
  email?: string | null;
  telefone: string;
  criadoEm: Date;
}

export interface ClienteReconstituicaoProps {
  id: string;
  nome: string;
  cpf: string;
  email: string | null;
  telefone: string;
  status: StatusCliente;
  criadoEm: Date;
  atualizadoEm: Date;
  desativadoEm: Date | null;
  motivoDesativacao: string | null;
}

interface ClienteProps {
  id: string;
  nome: string;
  cpf: Cpf;
  email: Email | null;
  telefone: Telefone;
  status: StatusCliente;
  criadoEm: Date;
  atualizadoEm: Date;
  desativadoEm: Date | null;
  motivoDesativacao: string | null;
}

/**
 * Cliente (tutor). Desativar apenas altera status e metadados; nenhum dado
 * cadastral é removido, preservando o histórico das operações.
 */
export class Cliente {
  private readonly _id: string;
  private readonly _nome: string;
  private readonly _cpf: Cpf;
  private readonly _email: Email | null;
  private readonly _telefone: Telefone;
  private _status: StatusCliente;
  private readonly _criadoEm: Date;
  private _atualizadoEm: Date;
  private _desativadoEm: Date | null;
  private _motivoDesativacao: string | null;

  private constructor(props: ClienteProps) {
    this._id = props.id;
    this._nome = props.nome;
    this._cpf = props.cpf;
    this._email = props.email;
    this._telefone = props.telefone;
    this._status = props.status;
    this._criadoEm = props.criadoEm;
    this._atualizadoEm = props.atualizadoEm;
    this._desativadoEm = props.desativadoEm;
    this._motivoDesativacao = props.motivoDesativacao;
  }

  static criar(props: ClienteCriacaoProps): Cliente {
    const criadoEm = validarData(props.criadoEm, "criadoEm");

    return new Cliente({
      id: validarId(props.id, "id"),
      nome: validarNome(props.nome, "nome"),
      cpf: Cpf.criar(props.cpf),
      email: criarEmailOpcional(props.email),
      telefone: Telefone.criar(props.telefone),
      status: STATUS_CLIENTE.ATIVO,
      criadoEm,
      atualizadoEm: copiarData(criadoEm),
      desativadoEm: null,
      motivoDesativacao: null,
    });
  }

  static reconstituir(props: ClienteReconstituicaoProps): Cliente {
    return new Cliente({
      id: props.id,
      nome: props.nome,
      cpf: Cpf.reconstituir(props.cpf),
      email: reconstituirEmailOpcional(props.email),
      telefone: Telefone.reconstituir(props.telefone),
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

  get nome(): string {
    return this._nome;
  }

  get cpf(): Cpf {
    return this._cpf;
  }

  get email(): Email | null {
    return this._email;
  }

  get telefone(): Telefone {
    return this._telefone;
  }

  get status(): StatusCliente {
    return this._status;
  }

  get ativo(): boolean {
    return this._status === STATUS_CLIENTE.ATIVO;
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

  podeIniciarOperacao(): boolean {
    return this.ativo;
  }

  garantirAtivo(): void {
    if (!this.podeIniciarOperacao()) throw new ClienteInativoError();
  }

  desativar(data: Date, motivo: string | null = null): void {
    if (!this.ativo) throw new ClienteJaInativoError();

    // Valida tudo antes de mutar: uma operação rejeitada não pode deixar
    // o agregado em estado parcial.
    const quando = validarData(data, "data");
    const motivoValidado = motivoOpcional(motivo);

    this._status = STATUS_CLIENTE.INATIVO;
    this._desativadoEm = quando;
    this._motivoDesativacao = motivoValidado;
    this._atualizadoEm = copiarData(quando);
  }

  ativar(data: Date): void {
    if (this.ativo) throw new ClienteJaAtivoError();

    const quando = validarData(data, "data");
    this._status = STATUS_CLIENTE.ATIVO;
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
