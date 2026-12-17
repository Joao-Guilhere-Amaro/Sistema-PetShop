import { CompraNaoEncontradaError } from "../../../../domain/compra/errors";
import type { Clock } from "../../../../domain/shared/clock";
import type {
  CompraEscalares,
  CompraRegistro,
  RecebimentoRegistro,
} from "../dto/compra.dto";
import type {
  CompraAtualizacao,
  CompraCriacao,
  CompraFiltros,
  CompraPaginado,
  CompraRepository,
  IdempotenciaRequisicao,
  OperacaoDeRecebimento,
} from "../ports/compra-repository";
import type { RecebimentoPlano } from "../../domain/recebimento.validacao";
import {
  IdempotenciaConflitoError,
  NumeroCompraDuplicadoError,
} from "../../domain/errors";
import type { ReferenciasDaCompraEmMemoria } from "./referencias-da-compra-em-memoria";

interface ItemLinha {
  id: number;
  compraId: number;
  produtoId: number;
  quantidade: string;
  custoUnitario: string;
  unidade: string;
  quantidadeRecebida: string;
  createdAt: Date;
  updatedAt: Date;
}

interface CompraLinha {
  id: number;
  numero: string | null;
  fornecedorId: number;
  dataCompra: Date;
  dataRecebimento: Date | null;
  status: "PENDENTE" | "RECEBIDA" | "CANCELADA";
  valorTotal: string;
  discountAmount: string;
  additionAmount: string;
  observacoes: string | null;
  usuarioId: number | null;
  cancellationReason: string | null;
  cancelledAt: Date | null;
  cancelledById: number | null;
  createdAt: Date;
  updatedAt: Date;
  itens: ItemLinha[];
}

interface RecebimentoItemLinha {
  id: number;
  recebimentoId: number;
  itemCompraId: number;
  quantidade: string;
  createdAt: Date;
  updatedAt: Date;
}

interface RecebimentoLinha {
  id: number;
  compraId: number;
  dataRecebimento: Date;
  usuarioId: number | null;
  createdAt: Date;
  updatedAt: Date;
  itens: RecebimentoItemLinha[];
}

interface RegistroIdempotencia {
  requisicao: IdempotenciaRequisicao;
  resultado: unknown;
}

/**
 * Fake em memória do repositório de Compras.
 *
 * Reproduz autoincremento, timestamps pelo `Clock`, unicidade de `numero`,
 * paginação, recebimento parcial/total, cancelamento e idempotência.
 */
export class CompraRepositorioEmMemoria implements CompraRepository {
  private compras: CompraLinha[] = [];
  private recebimentos: RecebimentoLinha[] = [];
  private idempotencias = new Map<string, RegistroIdempotencia>();
  private proximoCompraId = 1;
  private proximoItemId = 1;
  private proximoRecebimentoId = 1;
  private proximoRecebimentoItemId = 1;
  readonly movimentacoes: Array<{
    compraId: number;
    produtoId: number;
    quantidade: string;
    custoUnitario: string;
    recebimentoId: number;
    itemRecebimentoId: number;
  }> = [];

  constructor(
    private readonly referencias: ReferenciasDaCompraEmMemoria,
    private readonly clock: Clock,
  ) {}

  async listar(filtros: CompraFiltros): Promise<CompraPaginado> {
    const filtradas = this.compras
      .filter(
        (compra) =>
          (filtros.de === undefined ||
            compra.dataCompra.getTime() >= filtros.de.getTime()) &&
          (filtros.ate === undefined ||
            compra.dataCompra.getTime() <= filtros.ate.getTime()) &&
          (filtros.fornecedorId === undefined ||
            compra.fornecedorId === filtros.fornecedorId) &&
          (filtros.status === undefined || compra.status === filtros.status),
      )
      .sort((a, b) => {
        const data = b.dataCompra.getTime() - a.dataCompra.getTime();
        return data !== 0 ? data : b.id - a.id;
      });
    const inicio = (filtros.page - 1) * filtros.limit;
    return {
      itens: filtradas
        .slice(inicio, inicio + filtros.limit)
        .map((compra) => this.paraEscalares(compra)),
      total: filtradas.length,
    };
  }

  async buscarPorId(id: number): Promise<CompraRegistro | null> {
    const compra = this.compras.find((item) => item.id === id);
    return compra ? this.montarDetalhe(compra) : null;
  }

  async criar<T>(
    dados: CompraCriacao,
    serializar: (valor: CompraRegistro) => T,
    idempotencia?: IdempotenciaRequisicao,
  ): Promise<T> {
    const existente = this.lerIdempotencia<T>(idempotencia);
    if (existente !== null) return existente;

    if (
      dados.numero !== null &&
      this.compras.some((compra) => compra.numero === dados.numero)
    ) {
      throw new NumeroCompraDuplicadoError();
    }

    const agora = this.clock.agora();
    const id = this.proximoCompraId++;
    const compra: CompraLinha = {
      id,
      numero: dados.numero,
      fornecedorId: dados.fornecedorId,
      dataCompra: dados.dataCompra,
      dataRecebimento: null,
      status: "PENDENTE",
      valorTotal: dados.valorTotal,
      discountAmount: dados.desconto,
      additionAmount: dados.acrescimo,
      observacoes: dados.observacoes,
      usuarioId: dados.usuarioId,
      cancellationReason: null,
      cancelledAt: null,
      cancelledById: null,
      createdAt: agora,
      updatedAt: agora,
      itens: dados.itens.map((item) =>
        this.montarItem(id, item, agora),
      ),
    };
    this.compras.push(compra);
    const registro = await this.montarDetalhe(compra);
    const resultado = serializar(registro);
    this.salvarIdempotencia(idempotencia, resultado);
    return resultado;
  }

  async atualizar(
    id: number,
    planejar: (compra: CompraRegistro) => CompraAtualizacao,
  ): Promise<CompraRegistro | null> {
    const compra = this.compras.find((item) => item.id === id);
    if (!compra) return null;
    const detalhe = await this.montarDetalhe(compra);
    const dados = planejar(detalhe);
    const agora = this.clock.agora();

    if (dados.fornecedorId !== undefined) compra.fornecedorId = dados.fornecedorId;
    if (dados.desconto !== undefined) compra.discountAmount = dados.desconto;
    if (dados.acrescimo !== undefined) compra.additionAmount = dados.acrescimo;
    if (dados.valorTotal !== undefined) compra.valorTotal = dados.valorTotal;
    if (dados.observacoes !== undefined) compra.observacoes = dados.observacoes;
    if (dados.itens !== undefined) {
      compra.itens = dados.itens.map((item) => this.montarItem(id, item, agora));
    }
    compra.updatedAt = agora;
    return this.montarDetalhe(compra);
  }

  async receber<T>(
    id: number,
    planejar: (compra: CompraRegistro) => RecebimentoPlano,
    operacao: OperacaoDeRecebimento,
    serializar: (valor: RecebimentoRegistro) => T,
    idempotencia?: IdempotenciaRequisicao,
  ): Promise<T> {
    const existente = this.lerIdempotencia<T>(idempotencia);
    if (existente !== null) return existente;

    const compra = this.compras.find((item) => item.id === id);
    if (!compra) throw new CompraNaoEncontradaError(String(id));
    const plano = planejar(await this.montarDetalhe(compra));
    const agora = this.clock.agora();
    const recebimentoId = this.proximoRecebimentoId++;
    const recebimento: RecebimentoLinha = {
      id: recebimentoId,
      compraId: id,
      dataRecebimento: operacao.dataOperacao,
      usuarioId: operacao.usuarioId,
      createdAt: agora,
      updatedAt: agora,
      itens: [],
    };
    for (const itemPlano of plano.itens) {
      const item = compra.itens.find(
        (alvo) => alvo.id === itemPlano.itemCompraId,
      );
      if (!item) throw new CompraNaoEncontradaError(String(id));
      const itemRecebido: RecebimentoItemLinha = {
        id: this.proximoRecebimentoItemId++,
        recebimentoId,
        itemCompraId: item.id,
        quantidade: itemPlano.quantidade,
        createdAt: agora,
        updatedAt: agora,
      };
      recebimento.itens.push(itemRecebido);
      item.quantidadeRecebida = itemPlano.quantidadeRecebidaDepois;
      item.updatedAt = agora;
      this.movimentacoes.push({
        compraId: id,
        produtoId: itemPlano.produtoId,
        quantidade: itemPlano.quantidade,
        custoUnitario: itemPlano.custoUnitario,
        recebimentoId,
        itemRecebimentoId: itemRecebido.id,
      });
    }
    this.recebimentos.push(recebimento);
    compra.status = plano.statusCompra;
    compra.dataRecebimento = plano.dataRecebimento;
    compra.updatedAt = agora;
    const registro = this.montarRecebimento(recebimento);
    const resultado = serializar(registro);
    this.salvarIdempotencia(idempotencia, resultado);
    return resultado;
  }

  async cancelar<T>(
    id: number,
    planejar: (compra: CompraRegistro) => string,
    operacao: OperacaoDeRecebimento,
    serializar: (valor: CompraRegistro) => T,
    idempotencia?: IdempotenciaRequisicao,
  ): Promise<T> {
    const existente = this.lerIdempotencia<T>(idempotencia);
    if (existente !== null) return existente;

    const compra = this.compras.find((item) => item.id === id);
    if (!compra) throw new CompraNaoEncontradaError(String(id));
    const motivo = planejar(await this.montarDetalhe(compra));
    const agora = this.clock.agora();
    compra.status = "CANCELADA";
    compra.cancellationReason = motivo;
    compra.cancelledAt = operacao.dataOperacao;
    compra.cancelledById = operacao.usuarioId;
    compra.updatedAt = agora;
    const registro = await this.montarDetalhe(compra);
    const resultado = serializar(registro);
    this.salvarIdempotencia(idempotencia, resultado);
    return resultado;
  }

  async listarRecebimentos(
    id: number,
    page: number,
    limit: number,
  ): Promise<{ itens: RecebimentoRegistro[]; total: number }> {
    const filtrados = this.recebimentos
      .filter((recebimento) => recebimento.compraId === id)
      .sort((a, b) => {
        const data = b.dataRecebimento.getTime() - a.dataRecebimento.getTime();
        return data !== 0 ? data : b.id - a.id;
      });
    const inicio = (page - 1) * limit;
    return {
      itens: filtrados
        .slice(inicio, inicio + limit)
        .map((recebimento) => this.montarRecebimento(recebimento)),
      total: filtrados.length,
    };
  }

  private paraEscalares(compra: CompraLinha): CompraEscalares {
    return {
      id: compra.id,
      numero: compra.numero,
      fornecedorId: compra.fornecedorId,
      dataCompra: compra.dataCompra,
      dataRecebimento: compra.dataRecebimento,
      status: compra.status,
      valorTotal: compra.valorTotal,
      discountAmount: compra.discountAmount,
      additionAmount: compra.additionAmount,
      observacoes: compra.observacoes,
      usuarioId: compra.usuarioId,
      cancellationReason: compra.cancellationReason,
      cancelledAt: compra.cancelledAt,
      cancelledById: compra.cancelledById,
      createdAt: compra.createdAt,
      updatedAt: compra.updatedAt,
    };
  }

  private async montarDetalhe(compra: CompraLinha): Promise<CompraRegistro> {
    const fornecedor =
      (await this.referencias.buscarFornecedor(compra.fornecedorId)) ?? {
        id: compra.fornecedorId,
        razaoSocial: `Fornecedor ${compra.fornecedorId}`,
        nomeFantasia: null,
        cnpj: null,
        ativo: true,
      };
    const produtoIds = [...new Set(compra.itens.map((item) => item.produtoId))];
    const produtos = await this.referencias.buscarProdutos(produtoIds);
    const porId = new Map(produtos.map((produto) => [produto.id, produto]));
    return {
      ...this.paraEscalares(compra),
      fornecedor,
      itens: compra.itens.map((item) => {
        const produto = porId.get(item.produtoId);
        return {
          ...item,
          unidade: item.unidade as CompraRegistro["itens"][number]["unidade"],
          produto: {
            id: item.produtoId,
            nome: produto?.nome ?? `Produto ${item.produtoId}`,
            unidade:
              produto?.unidade ??
              (item.unidade as CompraRegistro["itens"][number]["unidade"]),
          },
        };
      }),
    };
  }

  private montarItem(
    compraId: number,
    item: CompraCriacao["itens"][number],
    agora: Date,
  ): ItemLinha {
    return {
      id: this.proximoItemId++,
      compraId,
      produtoId: item.produtoId,
      quantidade: item.quantidade,
      custoUnitario: item.custoUnitario,
      unidade: item.unidade,
      quantidadeRecebida: "0.000",
      createdAt: agora,
      updatedAt: agora,
    };
  }

  private montarRecebimento(
    recebimento: RecebimentoLinha,
  ): RecebimentoRegistro {
    return {
      id: recebimento.id,
      compraId: recebimento.compraId,
      dataRecebimento: recebimento.dataRecebimento,
      usuarioId: recebimento.usuarioId,
      createdAt: recebimento.createdAt,
      updatedAt: recebimento.updatedAt,
      itens: recebimento.itens.map((item) => {
        const compra = this.compras.find(
          (alvo) => alvo.id === recebimento.compraId,
        );
        const itemCompra = compra?.itens.find(
          (alvo) => alvo.id === item.itemCompraId,
        );
        return {
          ...item,
          itemCompra: {
            id: item.itemCompraId,
            produtoId: itemCompra?.produtoId ?? 0,
            custoUnitario: itemCompra?.custoUnitario ?? "0.00",
          },
        };
      }),
    };
  }

  private lerIdempotencia<T>(requisicao?: IdempotenciaRequisicao): T | null {
    if (!requisicao) return null;
    const registro = this.idempotencias.get(requisicao.chave);
    if (!registro) return null;
    const existente = registro.requisicao;
    if (
      existente.operacao !== requisicao.operacao ||
      existente.escopo !== requisicao.escopo ||
      existente.hashRequisicao !== requisicao.hashRequisicao
    ) {
      throw new IdempotenciaConflitoError();
    }
    return registro.resultado as T;
  }

  private salvarIdempotencia(
    requisicao: IdempotenciaRequisicao | undefined,
    resultado: unknown,
  ): void {
    if (!requisicao) return;
    this.idempotencias.set(requisicao.chave, { requisicao, resultado });
  }
}
