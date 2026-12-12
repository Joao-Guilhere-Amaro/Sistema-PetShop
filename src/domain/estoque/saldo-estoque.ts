import { casasDecimaisDaUnidade, validarUnidadeMedida } from "../produto/unidade-medida";
import type { UnidadeMedida } from "../produto/unidade-medida";
import {
  SaldoEstoqueInvalidoError,
  SaldoEstoqueNegativoError,
  UnidadeSaldoIncompativelError,
} from "./errors";
import { efeitoNoSaldo } from "./tipo-movimentacao-estoque";
import type { MovimentacaoEstoque } from "./movimentacao-estoque";

const MAX_ESCALADO = 999_999_999_999;

/**
 * Saldo de estoque como value object. A política adotada é não negativa.
 *
 * Consultar o saldo real, bloquear concorrência e executar a transação são
 * responsabilidades da Application; aqui só se valida e projeta o novo saldo.
 */
export class SaldoEstoque {
  private readonly _escalado: number;
  private readonly _unidade: UnidadeMedida;

  private constructor(escalado: number, unidade: UnidadeMedida) {
    this._escalado = escalado;
    this._unidade = unidade;
    Object.freeze(this);
  }

  static criar(valor: number, unidade: UnidadeMedida): SaldoEstoque {
    const unidadeValida = validarUnidadeMedida(unidade);
    if (typeof valor !== "number" || !Number.isFinite(valor) || valor < 0) {
      throw new SaldoEstoqueInvalidoError(
        "o saldo deve ser um número maior ou igual a zero.",
      );
    }

    const fator = 10 ** casasDecimaisDaUnidade(unidadeValida);
    const escalado = valor * fator;
    const arredondado = Math.round(escalado);
    const tolerancia = 1e-9 * Math.max(1, Math.abs(escalado));
    if (Math.abs(escalado - arredondado) > tolerancia) {
      throw new SaldoEstoqueInvalidoError(
        `a unidade ${unidadeValida} não aceita a precisão informada.`,
      );
    }
    if (arredondado > MAX_ESCALADO) {
      throw new SaldoEstoqueInvalidoError(
        "o saldo excede o limite de 12 dígitos do contrato.",
      );
    }

    return new SaldoEstoque(arredondado, unidadeValida);
  }

  static zero(unidade: UnidadeMedida): SaldoEstoque {
    return SaldoEstoque.criar(0, unidade);
  }

  static reconstituir(valor: number, unidade: UnidadeMedida): SaldoEstoque {
    const fator = 10 ** casasDecimaisDaUnidade(unidade);
    return new SaldoEstoque(Math.round(valor * fator), unidade);
  }

  get valor(): number {
    return this._escalado / 10 ** casasDecimaisDaUnidade(this._unidade);
  }

  get unidade(): UnidadeMedida {
    return this._unidade;
  }

  aplicar(movimentacao: MovimentacaoEstoque): SaldoEstoque {
    if (movimentacao.quantidade.unidade !== this._unidade) {
      throw new UnidadeSaldoIncompativelError();
    }

    const fator = 10 ** casasDecimaisDaUnidade(this._unidade);
    const quantidadeEscalada = Math.round(
      movimentacao.quantidade.valor * fator,
    );
    const novoSaldo =
      this._escalado + quantidadeEscalada * efeitoNoSaldo(movimentacao.tipo);

    if (novoSaldo < 0) {
      throw new SaldoEstoqueNegativoError(
        this.valor,
        movimentacao.quantidade.valor,
        movimentacao.tipo,
      );
    }
    if (novoSaldo > MAX_ESCALADO) {
      throw new SaldoEstoqueInvalidoError(
        "o saldo resultante excede o limite de 12 dígitos do contrato.",
      );
    }

    return new SaldoEstoque(novoSaldo, this._unidade);
  }

  equals(outro: SaldoEstoque): boolean {
    return (
      outro instanceof SaldoEstoque &&
      outro._escalado === this._escalado &&
      outro._unidade === this._unidade
    );
  }
}
