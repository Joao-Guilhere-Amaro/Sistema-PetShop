import { Preco } from "../shared/preco";
import { ItemAgendamentoInvalidoError } from "./errors";

export interface ItemAgendamentoProps {
  servicoId: string;
  precoAplicado: number;
  duracaoMinutos: number;
}

interface ItemAgendamentoNormalizado {
  servicoId: string;
  precoAplicado: Preco;
  duracaoMinutos: number;
}

/**
 * Snapshot imutável de um serviço dentro de um agendamento.
 *
 * `precoAplicado` e `duracaoMinutos` são congelados no momento do
 * agendamento; reajustes futuros no catálogo não alteram este registro.
 */
export class ItemAgendamento {
  private readonly _servicoId: string;
  private readonly _precoAplicado: Preco;
  private readonly _duracaoMinutos: number;

  private constructor(props: ItemAgendamentoNormalizado) {
    this._servicoId = props.servicoId;
    this._precoAplicado = props.precoAplicado;
    this._duracaoMinutos = props.duracaoMinutos;
    Object.freeze(this);
  }

  static criar(props: ItemAgendamentoProps): ItemAgendamento {
    return new ItemAgendamento({
      servicoId: validarServicoId(props.servicoId),
      precoAplicado: validarPreco(props.precoAplicado),
      duracaoMinutos: validarDuracao(props.duracaoMinutos),
    });
  }

  static reconstituir(props: ItemAgendamentoProps): ItemAgendamento {
    return new ItemAgendamento({
      servicoId: props.servicoId,
      precoAplicado: Preco.reconstituir(props.precoAplicado),
      duracaoMinutos: props.duracaoMinutos,
    });
  }

  get servicoId(): string {
    return this._servicoId;
  }

  get precoAplicado(): Preco {
    return this._precoAplicado;
  }

  get duracaoMinutos(): number {
    return this._duracaoMinutos;
  }

  equals(outro: ItemAgendamento): boolean {
    return (
      outro instanceof ItemAgendamento &&
      outro._servicoId === this._servicoId &&
      outro._precoAplicado.equals(this._precoAplicado) &&
      outro._duracaoMinutos === this._duracaoMinutos
    );
  }
}

function validarServicoId(valor: unknown): string {
  if (typeof valor !== "string" || valor.trim().length === 0) {
    throw new ItemAgendamentoInvalidoError(
      "o serviço deve possuir identificação.",
    );
  }
  return valor.trim();
}

function validarPreco(valor: unknown): Preco {
  try {
    return Preco.criar(valor as number);
  } catch {
    throw new ItemAgendamentoInvalidoError(
      "o preço aplicado deve ser não negativo e com até duas casas decimais.",
    );
  }
}

function validarDuracao(valor: unknown): number {
  if (
    typeof valor !== "number" ||
    !Number.isInteger(valor) ||
    valor <= 0
  ) {
    throw new ItemAgendamentoInvalidoError(
      "a duração deve ser um número inteiro de minutos maior que zero.",
    );
  }
  return valor;
}
