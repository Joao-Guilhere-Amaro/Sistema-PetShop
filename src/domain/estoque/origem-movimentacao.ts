import { motivoObrigatorio, validarId } from "../shared/validacao";
import { OrigemMovimentacaoInvalidaError } from "./errors";

/** Origem identificável de uma movimentação de estoque. */
export const TIPOS_ORIGEM_MOVIMENTACAO = [
  "COMPRA",
  "VENDA",
  "AJUSTE",
  "DEVOLUCAO",
] as const;

export type TipoOrigemMovimentacao =
  (typeof TIPOS_ORIGEM_MOVIMENTACAO)[number];

export interface OrigemMovimentacaoProps {
  tipo: TipoOrigemMovimentacao;
  documentoId?: string | null;
  motivo?: string | null;
  recebimentoConfirmado?: boolean;
}

interface OrigemNormalizada {
  tipo: TipoOrigemMovimentacao;
  documentoId: string | null;
  motivo: string | null;
  recebimentoConfirmado: boolean;
}

/**
 * Origem imutável: compra, venda, ajuste manual ou devolução.
 * Entradas e saídas normais exigem documento; ajustes exigem justificativa.
 */
export class OrigemMovimentacao {
  private readonly _tipo: TipoOrigemMovimentacao;
  private readonly _documentoId: string | null;
  private readonly _motivo: string | null;
  private readonly _recebimentoConfirmado: boolean;

  private constructor(props: OrigemNormalizada) {
    this._tipo = props.tipo;
    this._documentoId = props.documentoId;
    this._motivo = props.motivo;
    this._recebimentoConfirmado = props.recebimentoConfirmado;
    Object.freeze(this);
  }

  static compra(compraId: string): OrigemMovimentacao {
    return OrigemMovimentacao.criar({
      tipo: "COMPRA",
      documentoId: compraId,
    });
  }

  static venda(vendaId: string): OrigemMovimentacao {
    return OrigemMovimentacao.criar({ tipo: "VENDA", documentoId: vendaId });
  }

  static ajuste(motivo: string): OrigemMovimentacao {
    return OrigemMovimentacao.criar({ tipo: "AJUSTE", motivo });
  }

  static devolucao(
    documentoId: string,
    recebimentoConfirmado: boolean,
  ): OrigemMovimentacao {
    return OrigemMovimentacao.criar({
      tipo: "DEVOLUCAO",
      documentoId,
      recebimentoConfirmado,
    });
  }

  static criar(props: OrigemMovimentacaoProps): OrigemMovimentacao {
    if (
      !(TIPOS_ORIGEM_MOVIMENTACAO as readonly string[]).includes(props.tipo)
    ) {
      throw new OrigemMovimentacaoInvalidaError(
        "o tipo de origem não é válido.",
      );
    }

    if (props.tipo === "AJUSTE") {
      return new OrigemMovimentacao({
        tipo: props.tipo,
        documentoId: null,
        motivo: motivoObrigatorio(props.motivo, "motivo"),
        recebimentoConfirmado: false,
      });
    }

    return new OrigemMovimentacao({
      tipo: props.tipo,
      documentoId: validarId(props.documentoId, "documentoId"),
      motivo: null,
      recebimentoConfirmado:
        props.tipo === "DEVOLUCAO"
          ? props.recebimentoConfirmado === true
          : false,
    });
  }

  static reconstituir(
    props: OrigemMovimentacaoProps,
  ): OrigemMovimentacao {
    if (
      !(TIPOS_ORIGEM_MOVIMENTACAO as readonly string[]).includes(props.tipo)
    ) {
      throw new OrigemMovimentacaoInvalidaError(
        "o tipo de origem não é válido.",
      );
    }

    return new OrigemMovimentacao({
      tipo: props.tipo,
      documentoId: props.documentoId ?? null,
      motivo: props.motivo ?? null,
      recebimentoConfirmado: props.recebimentoConfirmado === true,
    });
  }

  get tipo(): TipoOrigemMovimentacao {
    return this._tipo;
  }

  get documentoId(): string | null {
    return this._documentoId;
  }

  get motivo(): string | null {
    return this._motivo;
  }

  get recebimentoConfirmado(): boolean {
    return this._recebimentoConfirmado;
  }

  equals(outro: OrigemMovimentacao): boolean {
    return (
      outro instanceof OrigemMovimentacao &&
      outro._tipo === this._tipo &&
      outro._documentoId === this._documentoId &&
      outro._motivo === this._motivo &&
      outro._recebimentoConfirmado === this._recebimentoConfirmado
    );
  }
}
