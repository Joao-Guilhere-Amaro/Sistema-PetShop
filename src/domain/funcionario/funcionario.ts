import { Cpf } from "../shared/cpf";
import { Telefone } from "../shared/telefone";
import {
  copiarData,
  dataOpcional,
  motivoOpcional,
  textoOpcional,
  validarData,
  validarId,
  validarNome,
} from "../shared/validacao";
import {
  ComissaoInvalidaError,
  DataDesligamentoInvalidaError,
  FuncionarioDesligadoError,
  FuncionarioJaDesligadoError,
  FuncionarioJaPossuiUsuarioError,
} from "./errors";
import { STATUS_FUNCIONARIO } from "./status-funcionario";
import type { StatusFuncionario } from "./status-funcionario";

export interface FuncionarioCriacaoProps {
  id: string;
  nome: string;
  cpf?: string | null;
  cargo?: string | null;
  telefone?: string | null;
  comissao?: number;
  admissao?: Date | null;
  criadoEm: Date;
}

export interface FuncionarioReconstituicaoProps {
  id: string;
  nome: string;
  cpf: string | null;
  cargo: string | null;
  telefone: string | null;
  comissao: number;
  admissao: Date | null;
  desligamento: Date | null;
  status: StatusFuncionario;
  usuarioId: string | null;
  criadoEm: Date;
  atualizadoEm: Date;
  motivoDesligamento: string | null;
}

interface FuncionarioProps {
  id: string;
  nome: string;
  cpf: Cpf | null;
  cargo: string | null;
  telefone: Telefone | null;
  comissao: number;
  admissao: Date | null;
  desligamento: Date | null;
  status: StatusFuncionario;
  usuarioId: string | null;
  criadoEm: Date;
  atualizadoEm: Date;
  motivoDesligamento: string | null;
}

/**
 * Funcionário do petshop. O vínculo com usuário é opcional e único;
 * `vincularUsuario` é o único caminho para criá-lo.
 */
export class Funcionario {
  private readonly _id: string;
  private readonly _nome: string;
  private readonly _cpf: Cpf | null;
  private readonly _cargo: string | null;
  private readonly _telefone: Telefone | null;
  private readonly _comissao: number;
  private readonly _admissao: Date | null;
  private _desligamento: Date | null;
  private _status: StatusFuncionario;
  private _usuarioId: string | null;
  private readonly _criadoEm: Date;
  private _atualizadoEm: Date;
  private _motivoDesligamento: string | null;

  private constructor(props: FuncionarioProps) {
    this._id = props.id;
    this._nome = props.nome;
    this._cpf = props.cpf;
    this._cargo = props.cargo;
    this._telefone = props.telefone;
    this._comissao = props.comissao;
    this._admissao = props.admissao;
    this._desligamento = props.desligamento;
    this._status = props.status;
    this._usuarioId = props.usuarioId;
    this._criadoEm = props.criadoEm;
    this._atualizadoEm = props.atualizadoEm;
    this._motivoDesligamento = props.motivoDesligamento;
  }

  static criar(props: FuncionarioCriacaoProps): Funcionario {
    const criadoEm = validarData(props.criadoEm, "criadoEm");

    return new Funcionario({
      id: validarId(props.id, "id"),
      nome: validarNome(props.nome, "nome"),
      cpf: props.cpf ? Cpf.criar(props.cpf) : null,
      cargo: textoOpcional(props.cargo, "cargo"),
      telefone: props.telefone ? Telefone.criar(props.telefone) : null,
      comissao: validarComissao(props.comissao ?? 0),
      admissao: dataOpcional(props.admissao, "admissao"),
      desligamento: null,
      status: STATUS_FUNCIONARIO.ATIVO,
      usuarioId: null,
      criadoEm,
      atualizadoEm: copiarData(criadoEm),
      motivoDesligamento: null,
    });
  }

  static reconstituir(props: FuncionarioReconstituicaoProps): Funcionario {
    return new Funcionario({
      id: props.id,
      nome: props.nome,
      cpf: props.cpf ? Cpf.reconstituir(props.cpf) : null,
      cargo: props.cargo,
      telefone: props.telefone ? Telefone.reconstituir(props.telefone) : null,
      comissao: props.comissao,
      admissao: props.admissao ? copiarData(props.admissao) : null,
      desligamento: props.desligamento ? copiarData(props.desligamento) : null,
      status: props.status,
      usuarioId: props.usuarioId,
      criadoEm: copiarData(props.criadoEm),
      atualizadoEm: copiarData(props.atualizadoEm),
      motivoDesligamento: props.motivoDesligamento,
    });
  }

  get id(): string {
    return this._id;
  }

  get nome(): string {
    return this._nome;
  }

  get cpf(): Cpf | null {
    return this._cpf;
  }

  get cargo(): string | null {
    return this._cargo;
  }

  get telefone(): Telefone | null {
    return this._telefone;
  }

  get comissao(): number {
    return this._comissao;
  }

  get admissao(): Date | null {
    return this._admissao ? copiarData(this._admissao) : null;
  }

  get desligamento(): Date | null {
    return this._desligamento ? copiarData(this._desligamento) : null;
  }

  get status(): StatusFuncionario {
    return this._status;
  }

  get ativo(): boolean {
    return this._status === STATUS_FUNCIONARIO.ATIVO;
  }

  get usuarioId(): string | null {
    return this._usuarioId;
  }

  get criadoEm(): Date {
    return copiarData(this._criadoEm);
  }

  get atualizadoEm(): Date {
    return copiarData(this._atualizadoEm);
  }

  get motivoDesligamento(): string | null {
    return this._motivoDesligamento;
  }

  vincularUsuario(usuarioId: string, data: Date): void {
    if (this._usuarioId !== null) throw new FuncionarioJaPossuiUsuarioError();

    const id = validarId(usuarioId, "usuarioId");
    const quando = validarData(data, "data");
    this._usuarioId = id;
    this._atualizadoEm = quando;
  }

  desligar(data: Date, motivo: string | null = null): void {
    if (!this.ativo) throw new FuncionarioJaDesligadoError();

    // Valida tudo antes de mutar: uma operação rejeitada não pode deixar
    // o agregado em estado parcial.
    const quando = validarData(data, "dataDesligamento");
    const motivoValidado = motivoOpcional(motivo);
    if (
      this._admissao !== null &&
      quando.getTime() < this._admissao.getTime()
    ) {
      throw new DataDesligamentoInvalidaError();
    }

    this._status = STATUS_FUNCIONARIO.DESLIGADO;
    this._desligamento = quando;
    this._motivoDesligamento = motivoValidado;
    this._atualizadoEm = copiarData(quando);
  }

  podeSerAtribuido(): boolean {
    return this.ativo;
  }

  garantirAptoParaAtendimento(): void {
    if (!this.podeSerAtribuido()) throw new FuncionarioDesligadoError();
  }
}

function validarComissao(valor: number): number {
  if (
    typeof valor !== "number" ||
    !Number.isFinite(valor) ||
    valor < 0 ||
    valor > 100
  ) {
    throw new ComissaoInvalidaError();
  }
  return valor;
}
