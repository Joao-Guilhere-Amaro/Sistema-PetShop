import { validarId } from "../shared/validacao";

export interface VinculoProdutoFornecedorProps {
  produtoId: string;
  fornecedorId: string;
}

/**
 * Associação imutável produto ↔ fornecedor. A existência e o status ativo do
 * fornecedor são validados pelo domain service antes da criação.
 */
export class VinculoProdutoFornecedor {
  private readonly _produtoId: string;
  private readonly _fornecedorId: string;

  private constructor(produtoId: string, fornecedorId: string) {
    this._produtoId = produtoId;
    this._fornecedorId = fornecedorId;
    Object.freeze(this);
  }

  static criar(props: VinculoProdutoFornecedorProps): VinculoProdutoFornecedor {
    return new VinculoProdutoFornecedor(
      validarId(props.produtoId, "produtoId"),
      validarId(props.fornecedorId, "fornecedorId"),
    );
  }

  static reconstituir(
    props: VinculoProdutoFornecedorProps,
  ): VinculoProdutoFornecedor {
    return new VinculoProdutoFornecedor(
      props.produtoId,
      props.fornecedorId,
    );
  }

  get produtoId(): string {
    return this._produtoId;
  }

  get fornecedorId(): string {
    return this._fornecedorId;
  }

  equals(outro: VinculoProdutoFornecedor): boolean {
    return (
      outro instanceof VinculoProdutoFornecedor &&
      outro._produtoId === this._produtoId &&
      outro._fornecedorId === this._fornecedorId
    );
  }
}
