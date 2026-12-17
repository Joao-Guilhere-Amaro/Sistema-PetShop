import type {
  CompraEscalares,
  CompraRegistro,
  RecebimentoRegistro,
  StatusCompra,
} from "../dto/compra.dto";
import type { ItemCompraNormalizado } from "../../domain/compra.validacao";
import type { RecebimentoPlano } from "../../domain/recebimento.validacao";

export interface CompraFiltros {
  de?: Date;
  ate?: Date;
  fornecedorId?: number;
  status?: StatusCompra;
  page: number;
  limit: number;
}

export interface CompraPaginado {
  itens: CompraEscalares[];
  total: number;
}

/** Dados normalizados para criar uma compra (dentro de uma transação). */
export interface CompraCriacao {
  fornecedorId: number;
  numero: string | null;
  dataCompra: Date;
  usuarioId: number | null;
  desconto: string;
  acrescimo: string;
  valorTotal: string;
  observacoes: string | null;
  itens: ItemCompraNormalizado[];
}

/** Alteração parcial calculada pelo domínio. */
export interface CompraAtualizacao {
  fornecedorId?: number;
  desconto?: string;
  acrescimo?: string;
  valorTotal?: string;
  observacoes?: string | null;
  itens?: ItemCompraNormalizado[];
}

export interface IdempotenciaRequisicao {
  chave: string;
  operacao: string;
  escopo: string;
  hashRequisicao: string;
}

export interface OperacaoDeRecebimento {
  dataOperacao: Date;
  usuarioId: number | null;
}

/**
 * Porta de persistência do módulo Compras.
 *
 * As escritas recebem um planejador que roda **depois** do bloqueio da compra
 * na transação, para que a validação de status/recebimentos seja refeita sob
 * o lock e não apenas antes de abrir a transação.
 */
export interface CompraRepository {
  listar(filtros: CompraFiltros): Promise<CompraPaginado>;
  buscarPorId(id: number): Promise<CompraRegistro | null>;
  criar<T>(
    dados: CompraCriacao,
    serializar: (valor: CompraRegistro) => T,
    idempotencia?: IdempotenciaRequisicao,
  ): Promise<T>;
  atualizar(
    id: number,
    planejar: (compra: CompraRegistro) => CompraAtualizacao,
  ): Promise<CompraRegistro | null>;
  receber<T>(
    id: number,
    planejar: (compra: CompraRegistro) => RecebimentoPlano,
    operacao: OperacaoDeRecebimento,
    serializar: (valor: RecebimentoRegistro) => T,
    idempotencia?: IdempotenciaRequisicao,
  ): Promise<T>;
  cancelar<T>(
    id: number,
    planejar: (compra: CompraRegistro) => string,
    operacao: OperacaoDeRecebimento,
    serializar: (valor: CompraRegistro) => T,
    idempotencia?: IdempotenciaRequisicao,
  ): Promise<T>;
  listarRecebimentos(
    id: number,
    page: number,
    limit: number,
  ): Promise<{ itens: RecebimentoRegistro[]; total: number }>;
}
