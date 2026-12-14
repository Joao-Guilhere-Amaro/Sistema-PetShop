import { Preco as PrecoValor } from "../../../domain/shared/preco";
import { PrecoInvalidoError } from "../../../domain/shared/errors";
import { validarNome } from "../../../domain/shared/validacao";
import {
  DescricaoServicoInvalidaError,
  DuracaoServicoInvalidaError,
} from "../../../domain/servico/errors";

/** Decimal com ponto, no máximo 2 casas; o sinal é aceito para virar 422. */
const FORMATO_PRECO = /^-?\d+(\.\d{1,2})?$/;

/** Limite de aplicação proposto no contrato (24h). */
const DURACAO_MAXIMA_MINUTOS = 1440;

/**
 * Nome do serviço: 2..120, com `trim` (regra compartilhada de `validarNome`).
 */
export function normalizarNome(valor: string): string {
  return validarNome(valor, "nome");
}

/** Descrição obrigatória: 3..500, com `trim`. */
export function normalizarDescricao(valor: string): string {
  if (typeof valor !== "string") throw new DescricaoServicoInvalidaError();

  const descricao = valor.trim();
  if (descricao.length < 3 || descricao.length > 500) {
    throw new DescricaoServicoInvalidaError();
  }
  return descricao;
}

/**
 * Preço decimal não negativo, 2 casas, até a precisão de `Decimal(10,2)`.
 *
 * Reaproveita `Preco` (centavos, sem arredondamento de ponto flutuante) e
 * devolve a string normalizada com 2 casas.
 */
export function normalizarPreco(valor: string): string {
  if (typeof valor !== "string" || !FORMATO_PRECO.test(valor)) {
    throw new PrecoInvalidoError();
  }

  return PrecoValor.criar(Number(valor)).toString();
}

/** Duração inteira em minutos, 1..1440. */
export function normalizarDuracao(valor: number): number {
  if (
    typeof valor !== "number" ||
    !Number.isInteger(valor) ||
    valor <= 0 ||
    valor > DURACAO_MAXIMA_MINUTOS
  ) {
    throw new DuracaoServicoInvalidaError();
  }
  return valor;
}

/** Comparação de nome usada pela regra de unicidade (trim + caixa). */
export function mesmoNome(a: string, b: string): boolean {
  return (
    a.trim().toLocaleLowerCase("pt-BR") === b.trim().toLocaleLowerCase("pt-BR")
  );
}
