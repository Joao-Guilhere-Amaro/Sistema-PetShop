import { Email } from "../shared/email";
import {
  copiarData,
  motivoOpcional,
  validarData,
  validarId,
  validarNome,
} from "../shared/validacao";
import {
  UsuarioInativoError,
  UsuarioJaAtivoError,
  UsuarioJaInativoError,
} from "./errors";
import { validarPapel, validarTransicaoDePapel } from "./papel";
import type { Papel } from "./papel";
import { STATUS_USUARIO } from "./status-usuario";
import type { StatusUsuario } from "./status-usuario";

export interface UsuarioCriacaoProps {
  id: string;
  nome: string;
  email: string;
  papel: Papel;
  criadoEm: Date;
}

export interface UsuarioReconstituicaoProps {
  id: string;
  nome: string;
  email: string;
  papel: Papel;
  status: StatusUsuario;
  criadoEm: Date;
  atualizadoEm: Date;
  desativadoEm: Date | null;
  motivoDesativacao: string | null;
}

interface UsuarioProps {
  id: string;
  nome: string;
  email: Email;
  papel: Papel;
  status: StatusUsuario;
  criadoEm: Date;
  atualizadoEm: Date;
  desativadoEm: Date | null;
  motivoDesativacao: string | null;
}

/**
 * Usuário do sistema. Entidade rica: o estado só muda por métodos de negócio,
 * não há setters públicos.
 */
export class Usuario {
  private readonly _id: string;
  private readonly _nome: string;
  private readonly _email: Email;
  private _papel: Papel;
  private _status: StatusUsuario;
  private readonly _criadoEm: Date;
  private _atualizadoEm: Date;
  private _desativadoEm: Date | null;
  private _motivoDesativacao: string | null;

  private constructor(props: UsuarioProps) {
    this._id = props.id;
    this._nome = props.nome;
    this._email = props.email;
    this._papel = props.papel;
    this._status = props.status;
    this._criadoEm = props.criadoEm;
    this._atualizadoEm = props.atualizadoEm;
    this._desativadoEm = props.desativadoEm;
    this._motivoDesativacao = props.motivoDesativacao;
  }

  static criar(props: UsuarioCriacaoProps): Usuario {
    const criadoEm = validarData(props.criadoEm, "criadoEm");

    return new Usuario({
      id: validarId(props.id, "id"),
      nome: validarNome(props.nome, "nome"),
      email: Email.criar(props.email),
      papel: validarPapel(props.papel),
      status: STATUS_USUARIO.ATIVO,
      criadoEm,
      atualizadoEm: copiarData(criadoEm),
      desativadoEm: null,
      motivoDesativacao: null,
    });
  }

  /**
   * Hidrata o agregado a partir da persistência sem reexecutar as regras de
   * criação (nome, e-mail, papel, transição de status).
   */
  static reconstituir(props: UsuarioReconstituicaoProps): Usuario {
    return new Usuario({
      id: props.id,
      nome: props.nome,
      email: Email.reconstituir(props.email),
      papel: props.papel,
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

  get email(): Email {
    return this._email;
  }

  get papel(): Papel {
    return this._papel;
  }

  get status(): StatusUsuario {
    return this._status;
  }

  get ativo(): boolean {
    return this._status === STATUS_USUARIO.ATIVO;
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

  podeOperar(): boolean {
    return this.ativo;
  }

  garantirPodeOperar(): void {
    if (!this.podeOperar()) throw new UsuarioInativoError();
  }

  alterarPapel(novoPapel: unknown, data: Date): void {
    this.garantirPodeOperar();
    const destino = validarTransicaoDePapel(this._papel, novoPapel);
    const quando = validarData(data, "data");
    if (destino === this._papel) return;

    this._papel = destino;
    this._atualizadoEm = quando;
  }

  desativar(data: Date, motivo: string | null = null): void {
    if (!this.ativo) throw new UsuarioJaInativoError();

    // Valida tudo antes de mutar: uma operação rejeitada não pode deixar
    // o agregado em estado parcial.
    const quando = validarData(data, "data");
    const motivoValidado = motivoOpcional(motivo);

    this._status = STATUS_USUARIO.INATIVO;
    this._desativadoEm = quando;
    this._motivoDesativacao = motivoValidado;
    this._atualizadoEm = copiarData(quando);
  }

  ativar(data: Date): void {
    if (this.ativo) throw new UsuarioJaAtivoError();

    const quando = validarData(data, "data");
    this._status = STATUS_USUARIO.ATIVO;
    this._desativadoEm = null;
    this._motivoDesativacao = null;
    this._atualizadoEm = copiarData(quando);
  }
}
