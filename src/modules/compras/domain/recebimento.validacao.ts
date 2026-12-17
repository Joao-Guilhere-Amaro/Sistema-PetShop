import {
  CompraCanceladaNaoPodeSerRecebidaError,
  CompraJaRecebidaError,
  TransicaoStatusCompraInvalidaError,
} from "../../../domain/compra/errors";
import { QuantidadeInvalidaError } from "../../../domain/produto/errors";
import {
  casasDecimaisDaUnidade,
  validarUnidadeMedida,
} from "../../../domain/produto/unidade-medida";
import type { UnidadeMedida } from "../../../domain/produto/unidade-medida";
import { ValorInvalidoError } from "../../../domain/shared/errors";
import { validarData } from "../../../domain/shared/validacao";
import {
  decimalParaEscalado,
  escaladoParaDecimal,
  normalizarDecimal,
} from "../../produtos/produtos/domain/decimal";
import {
  ItemCompraNaoPertenceACompraError,
  QuantidadeRecebidaExcedeCompraError,
  RecebimentoItemDuplicadoError,
  RecebimentoSemItensError,
} from "./errors";

export interface RecebimentoItemEntrada {
  itemCompraId: number;
  quantidade: string;
}

export interface ItemCompraParaRecebimento {
  id: number;
  produtoId: number;
  quantidade: string;
  quantidadeRecebida: string;
  custoUnitario: string;
  unidade: UnidadeMedida;
}

export interface CompraParaRecebimento {
  id: number;
  status: string;
  itens: readonly ItemCompraParaRecebimento[];
}

export interface RecebimentoItemPlano {
  itemCompraId: number;
  produtoId: number;
  quantidade: string;
  quantidadeRecebidaDepois: string;
  custoUnitario: string;
  unidade: UnidadeMedida;
}

export interface RecebimentoPlano {
  itens: RecebimentoItemPlano[];
  statusCompra: "PENDENTE" | "RECEBIDA";
  dataRecebimento: Date | null;
}

/**
 * Calcula o plano de recebimento a partir da compra já bloqueada na transação.
 *
 * Valida status, pertencimento dos itens, precisão pela unidade congelada no
 * item e o saldo restante de cada item. Não consulta o cadastro do produto:
 * produto posteriormente inativado continua recebível (D8).
 */
export function planejarRecebimento(
  compra: CompraParaRecebimento,
  itensEntrada: readonly RecebimentoItemEntrada[],
  agora: Date,
): RecebimentoPlano {
  if (compra.status === "CANCELADA") {
    throw new CompraCanceladaNaoPodeSerRecebidaError();
  }
  if (compra.status === "RECEBIDA") {
    throw new CompraJaRecebidaError();
  }
  if (compra.status !== "PENDENTE") {
    throw new TransicaoStatusCompraInvalidaError(
      compra.status,
      "RECEBIDA",
    );
  }
  if (!Array.isArray(itensEntrada) || itensEntrada.length === 0) {
    throw new RecebimentoSemItensError();
  }

  const dataRecebimento = validarData(agora, "dataRecebimento");
  const itensPorId = new Map(compra.itens.map((item) => [item.id, item]));
  const vistos = new Set<number>();
  const novosRecebidos = new Map<number, bigint>();
  const planoItens: RecebimentoItemPlano[] = [];

  for (const entrada of itensEntrada) {
    if (!Number.isInteger(entrada.itemCompraId) || entrada.itemCompraId < 1) {
      throw new ValorInvalidoError("itemCompraId");
    }
    if (vistos.has(entrada.itemCompraId)) {
      throw new RecebimentoItemDuplicadoError(entrada.itemCompraId);
    }
    vistos.add(entrada.itemCompraId);

    const item = itensPorId.get(entrada.itemCompraId);
    if (!item) {
      throw new ItemCompraNaoPertenceACompraError(entrada.itemCompraId);
    }

    const unidade = validarUnidadeMedida(item.unidade);
    const quantidade = normalizarDecimal(
      entrada.quantidade,
      3,
      9,
      "quantidade",
    );
    const quantidadeEscalada = decimalParaEscalado(quantidade, 3);
    if (quantidadeEscalada <= 0n) {
      throw new QuantidadeInvalidaError(
        "a quantidade recebida deve ser maior que zero.",
      );
    }
    const fracionada = quantidade.split(".")[1] ?? "";
    if (casasDecimaisDaUnidade(unidade) === 0 && fracionada !== "000") {
      throw new QuantidadeInvalidaError(
        `a unidade ${unidade} aceita quantidade inteira.`,
      );
    }

    const comprada = decimalParaEscalado(item.quantidade, 3);
    const recebida = decimalParaEscalado(item.quantidadeRecebida, 3);
    const recebidaDepois = recebida + quantidadeEscalada;
    if (recebidaDepois > comprada) {
      throw new QuantidadeRecebidaExcedeCompraError(item.id);
    }

    novosRecebidos.set(item.id, recebidaDepois);
    planoItens.push({
      itemCompraId: item.id,
      produtoId: item.produtoId,
      quantidade,
      quantidadeRecebidaDepois: escaladoParaDecimal(recebidaDepois, 3),
      custoUnitario: item.custoUnitario,
      unidade,
    });
  }

  const completa = compra.itens.every((item) => {
    const comprada = decimalParaEscalado(item.quantidade, 3);
    const recebida =
      novosRecebidos.get(item.id) ??
      decimalParaEscalado(item.quantidadeRecebida, 3);
    return recebida >= comprada;
  });

  return {
    itens: planoItens,
    statusCompra: completa ? "RECEBIDA" : "PENDENTE",
    dataRecebimento: completa ? dataRecebimento : null,
  };
}
