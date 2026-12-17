import {
  CompraJaCanceladaError,
  CompraRecebidaNaoPodeSerCanceladaError,
  CompraSemItensError,
  DescontoCompraInvalidoError,
} from "../../../domain/compra/errors";
import { QuantidadeInvalidaError } from "../../../domain/produto/errors";
import {
  casasDecimaisDaUnidade,
  validarUnidadeMedida,
} from "../../../domain/produto/unidade-medida";
import type { UnidadeMedida } from "../../../domain/produto/unidade-medida";
import {
  TextoInvalidoError,
  ValorInvalidoError,
} from "../../../domain/shared/errors";
import {
  motivoObrigatorio,
  textoOpcional,
} from "../../../domain/shared/validacao";
import {
  decimalParaEscalado,
  escaladoParaDecimal,
  normalizarDecimal,
} from "../../produtos/produtos/domain/decimal";
import {
  CompraComRecebimentoNaoCancelavelError,
  CompraComRecebimentoNaoEditavelError,
  CompraNaoEditavelError,
  ProdutoInativoCompraError,
} from "./errors";

/** Máximo de `Decimal(precision: 12, scale: 2)` em centavos. */
const MAX_VALOR_TOTAL_CENTAVOS = 999_999_999_999n;

export interface ItemCompraEntrada {
  produtoId: number;
  quantidade: string;
  custoUnitario: string;
}

export interface ProdutoDaCompra {
  id: number;
  nome: string;
  unidade: UnidadeMedida;
  ativo: boolean;
}

export interface ItemCompraNormalizado {
  produtoId: number;
  quantidade: string;
  custoUnitario: string;
  unidade: UnidadeMedida;
  subtotalCentavos: bigint;
}

export interface ValoresFinanceirosNormalizados {
  desconto: string;
  acrescimo: string;
  descontoCentavos: bigint;
  acrescimoCentavos: bigint;
  subtotalCentavos: bigint;
  valorTotalCentavos: bigint;
  valorTotal: string;
}

export function validarNumeroCompra(valor: unknown): string | null {
  const numero = textoOpcional(valor, "numero");
  if (numero !== null && numero.length > 60) {
    throw new TextoInvalidoError("numero");
  }
  return numero;
}

export function validarObservacoesCompra(valor: unknown): string | null {
  const observacoes = textoOpcional(valor, "observacoes");
  if (observacoes !== null && observacoes.length > 1000) {
    throw new TextoInvalidoError("observacoes");
  }
  return observacoes;
}

export function calcularSubtotalItemCentavos(
  quantidade: string,
  custoUnitario: string,
): bigint {
  const quantidadeEscalada = decimalParaEscalado(quantidade, 3);
  const custoEscalado = decimalParaEscalado(custoUnitario, 2);
  return (quantidadeEscalada * custoEscalado + 500n) / 1000n;
}

export function subtotalItemParaSaida(
  quantidade: string,
  custoUnitario: string,
): string {
  return escaladoParaDecimal(
    calcularSubtotalItemCentavos(quantidade, custoUnitario),
    2,
  );
}

/**
 * Normaliza quantidade e custo do item, usando a unidade congelada do produto
 * no momento da compra e recusando produto inativo (D8).
 */
export function normalizarItemCompra(
  entrada: ItemCompraEntrada,
  produto: ProdutoDaCompra,
): ItemCompraNormalizado {
  if (!Number.isInteger(produto.id) || produto.id < 1) {
    throw new ValorInvalidoError("produtoId");
  }
  if (!produto.ativo) throw new ProdutoInativoCompraError();

  const unidade = validarUnidadeMedida(produto.unidade);
  const quantidade = normalizarDecimal(entrada.quantidade, 3, 9, "quantidade");
  const quantidadeEscalada = decimalParaEscalado(quantidade, 3);
  if (quantidadeEscalada <= 0n) {
    throw new QuantidadeInvalidaError(
      "a quantidade deve ser um número maior que zero.",
    );
  }
  const fracionada = quantidade.split(".")[1] ?? "";
  if (casasDecimaisDaUnidade(unidade) === 0 && fracionada !== "000") {
    throw new QuantidadeInvalidaError(
      `a unidade ${unidade} aceita quantidade inteira.`,
    );
  }

  const custoUnitario = normalizarDecimal(
    entrada.custoUnitario,
    2,
    8,
    "custoUnitario",
  );
  const custoEscalado = decimalParaEscalado(custoUnitario, 2);
  if (custoEscalado < 0n) {
    throw new ValorInvalidoError("custoUnitario");
  }

  const subtotalCentavos = calcularSubtotalItemCentavos(
    quantidade,
    custoUnitario,
  );

  return {
    produtoId: produto.id,
    quantidade,
    custoUnitario,
    unidade,
    subtotalCentavos,
  };
}

/** Normaliza desconto e acréscimo e calcula o total no servidor. */
export function calcularValoresFinanceiros(
  itens: readonly Pick<ItemCompraNormalizado, "subtotalCentavos">[],
  descontoEntrada: string | undefined,
  acrescimoEntrada: string | undefined,
): ValoresFinanceirosNormalizados {
  const subtotalCentavos = itens.reduce(
    (total, item) => total + item.subtotalCentavos,
    0n,
  );

  const desconto = normalizarDecimal(
    descontoEntrada ?? "0.00",
    2,
    10,
    "desconto",
  );
  const acrescimo = normalizarDecimal(
    acrescimoEntrada ?? "0.00",
    2,
    10,
    "acrescimo",
  );
  const descontoCentavos = decimalParaEscalado(desconto, 2);
  const acrescimoCentavos = decimalParaEscalado(acrescimo, 2);

  if (descontoCentavos < 0n) throw new ValorInvalidoError("desconto");
  if (acrescimoCentavos < 0n) throw new ValorInvalidoError("acrescimo");
  if (descontoCentavos > subtotalCentavos) {
    throw new DescontoCompraInvalidoError();
  }

  const valorTotalCentavos =
    subtotalCentavos - descontoCentavos + acrescimoCentavos;
  if (valorTotalCentavos > MAX_VALOR_TOTAL_CENTAVOS) {
    throw new ValorInvalidoError("valorTotal");
  }

  return {
    desconto,
    acrescimo,
    descontoCentavos,
    acrescimoCentavos,
    subtotalCentavos,
    valorTotalCentavos,
    valorTotal: escaladoParaDecimal(valorTotalCentavos, 2),
  };
}

export function validarItensCompra(
  itens: readonly ItemCompraEntrada[],
  produtosPorId: ReadonlyMap<number, ProdutoDaCompra>,
): ItemCompraNormalizado[] {
  if (!Array.isArray(itens) || itens.length === 0) {
    throw new CompraSemItensError();
  }

  return itens.map((item) => {
    if (!Number.isInteger(item.produtoId) || item.produtoId < 1) {
      throw new ValorInvalidoError("produtoId");
    }
    const produto = produtosPorId.get(item.produtoId);
    if (!produto) {
      throw new ValorInvalidoError("produtoId");
    }
    return normalizarItemCompra(item, produto);
  });
}

export function itemCompraTemRecebimento(item: {
  quantidadeRecebida: string;
}): boolean {
  return decimalParaEscalado(item.quantidadeRecebida, 3) > 0n;
}

export function validarEdicaoCompra(
  compra: {
    status: string;
    itens: readonly { quantidadeRecebida: string }[];
  },
  alteraItensOuValores: boolean,
): void {
  if (compra.status !== "PENDENTE") {
    throw new CompraNaoEditavelError(compra.status);
  }
  if (
    alteraItensOuValores &&
    compra.itens.some((item) => itemCompraTemRecebimento(item))
  ) {
    throw new CompraComRecebimentoNaoEditavelError();
  }
}

export function validarCancelamentoCompra(
  compra: {
    status: string;
    itens: readonly { quantidadeRecebida: string }[];
  },
  motivoEntrada: unknown,
): string {
  if (compra.status === "RECEBIDA") {
    throw new CompraRecebidaNaoPodeSerCanceladaError();
  }
  if (compra.status === "CANCELADA") {
    throw new CompraJaCanceladaError();
  }
  if (compra.itens.some((item) => itemCompraTemRecebimento(item))) {
    throw new CompraComRecebimentoNaoCancelavelError();
  }

  const motivo = motivoObrigatorio(motivoEntrada, "motivo");
  if (motivo.length > 500) throw new TextoInvalidoError("motivo");
  return motivo;
}
