import { Preco } from "../shared/preco";
import {
  copiarData,
  motivoOpcional,
  validarData,
  validarId,
  validarNome,
} from "../shared/validacao";
import {
  ProdutoInativoError,
  ProdutoJaAtivoError,
  ProdutoJaInativoError,
} from "./errors";
import { ItemVendaSnapshot } from "./item-venda-snapshot";
import { Quantidade } from "./quantidade";
import { STATUS_PRODUTO } from "./status-produto";
import type { StatusProduto } from "./status-produto";
import { validarUnidadeMedida } from "./unidade-medida";
import type { UnidadeMedida } from "./unidade-medida";

export interface ProdutoCriacaoProps {
  id: string;
  nome: string;
  unidade: UnidadeMedida;
  precoCusto: number;
  precoVenda: number;
  criadoEm: Date;
}

export interface ProdutoReconstituicaoProps {
  id: string;
  nome: string;
  unidade: UnidadeMedida;
  precoCusto: number;
  precoVenda: number;
  status: StatusProduto;
  criadoEm: Date;
  atualizadoEm: Date;
  desativadoEm: Date | null;
  motivoDesativacao: string | null;
}

export interface AlteracaoPrecosProduto {
  precoCusto?: number;
  precoVenda?: number;
}

interface ProdutoProps {
  id: string;
  nome: string;
  unidade: UnidadeMedida;
  precoCusto: Preco;
  precoVenda: Preco;
  status: StatusProduto;
  criadoEm: Date;
  atualizadoEm: Date;
  desativadoEm: Date | null;
  motivoDesativacao: string | null;
}

/**
 * Produto do catálogo. Preço de custo e de venda são valores correntes;
 * a venda congela esses dados em `ItemVendaSnapshot`.
 */
export class Produto {
  private readonly _id: string;
  private readonly _nome: string;
  private readonly _unidade: UnidadeMedida;
  private _precoCusto: Preco;
  private _precoVenda: Preco;
  private _status: StatusProduto;
  private readonly _criadoEm: Date;
  private _atualizadoEm: Date;
  private _desativadoEm: Date | null;
  private _motivoDesativacao: string | null;

  private constructor(props: ProdutoProps) {
    this._id = props.id;
    this._nome = props.nome;
    this._unidade = props.unidade;
    this._precoCusto = props.precoCusto;
    this._precoVenda = props.precoVenda;
    this._status = props.status;
    this._criadoEm = props.criadoEm;
    this._atualizadoEm = props.atualizadoEm;
    this._desativadoEm = props.desativadoEm;
    this._motivoDesativacao = props.motivoDesativacao;
  }

  static criar(props: ProdutoCriacaoProps): Produto {
    const criadoEm = validarData(props.criadoEm, "criadoEm");

    return new Produto({
      id: validarId(props.id, "id"),
      nome: validarNome(props.nome, "nome"),
      unidade: validarUnidadeMedida(props.unidade),
      precoCusto: Preco.criar(props.precoCusto),
      precoVenda: Preco.criar(props.precoVenda),
      status: STATUS_PRODUTO.ATIVO,
      criadoEm,
      atualizadoEm: copiarData(criadoEm),
      desativadoEm: null,
      motivoDesativacao: null,
    });
  }

  static reconstituir(props: ProdutoReconstituicaoProps): Produto {
    return new Produto({
      id: props.id,
      nome: props.nome,
      unidade: props.unidade,
      precoCusto: Preco.reconstituir(props.precoCusto),
      precoVenda: Preco.reconstituir(props.precoVenda),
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

  get unidade(): UnidadeMedida {
    return this._unidade;
  }

  get precoCusto(): Preco {
    return this._precoCusto;
  }

  get precoVenda(): Preco {
    return this._precoVenda;
  }

  get status(): StatusProduto {
    return this._status;
  }

  get ativo(): boolean {
    return this._status === STATUS_PRODUTO.ATIVO;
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

  alterarPrecos(novosPrecos: AlteracaoPrecosProduto, data: Date): void {
    const precoCusto =
      novosPrecos.precoCusto === undefined
        ? this._precoCusto
        : Preco.criar(novosPrecos.precoCusto);
    const precoVenda =
      novosPrecos.precoVenda === undefined
        ? this._precoVenda
        : Preco.criar(novosPrecos.precoVenda);
    const quando = validarData(data, "data");
    if (
      precoCusto.equals(this._precoCusto) &&
      precoVenda.equals(this._precoVenda)
    ) {
      return;
    }

    this._precoCusto = precoCusto;
    this._precoVenda = precoVenda;
    this._atualizadoEm = quando;
  }

  podeSerVendido(): boolean {
    return this.ativo;
  }

  garantirPodeSerVendido(): void {
    if (!this.podeSerVendido()) throw new ProdutoInativoError();
  }

  prepararVenda(quantidade: number, data: Date): ItemVendaSnapshot {
    this.garantirPodeSerVendido();

    const quantidadeValidada = Quantidade.criar(quantidade, this._unidade);
    const dataVenda = validarData(data, "dataVenda");

    return ItemVendaSnapshot.criar({
      produtoId: this._id,
      nomeProduto: this._nome,
      quantidade: quantidadeValidada,
      precoUnitario: this._precoVenda.valor,
      dataVenda,
    });
  }

  desativar(data: Date, motivo: string | null = null): void {
    if (!this.ativo) throw new ProdutoJaInativoError();

    const quando = validarData(data, "data");
    const motivoValidado = motivoOpcional(motivo);

    this._status = STATUS_PRODUTO.INATIVO;
    this._desativadoEm = quando;
    this._motivoDesativacao = motivoValidado;
    this._atualizadoEm = copiarData(quando);
  }

  ativar(data: Date): void {
    if (this.ativo) throw new ProdutoJaAtivoError();

    const quando = validarData(data, "data");
    this._status = STATUS_PRODUTO.ATIVO;
    this._desativadoEm = null;
    this._motivoDesativacao = null;
    this._atualizadoEm = copiarData(quando);
  }
}
