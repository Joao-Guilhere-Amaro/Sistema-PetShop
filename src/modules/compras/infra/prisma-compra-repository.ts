import { and, type Condition } from "@prisma/orm-postgres/orm-client";

import { CompraNaoEncontradaError } from "../../../domain/compra/errors";
import { FornecedorNaoEncontradoError } from "../../../domain/fornecedor/errors";
import { ProdutoNaoEncontradoError } from "../../../domain/produto/errors";
import type { UnidadeMedida } from "../../../domain/produto/unidade-medida";
import { ehViolacaoDeUnicidade } from "../../../infra/prisma/unicidade";
import type {
  CompraRegistro,
  RecebimentoRegistro,
} from "../application/dto/compra.dto";
import type {
  CompraAtualizacao,
  CompraCriacao,
  CompraFiltros,
  CompraPaginado,
  CompraRepository,
  IdempotenciaRequisicao,
  OperacaoDeRecebimento,
} from "../application/ports/compra-repository";
import type { CompraData } from "../domain/compra.entity";
import type { ItemCompraData } from "../domain/item-compra.entity";
import { IdempotenciaConflitoError, NumeroCompraDuplicadoError } from "../domain/errors";
import type { RecebimentoPlano } from "../domain/recebimento.validacao";
import {
  paraAtualizacaoCompra,
  paraCompraEscalares,
  paraCompraRegistro,
  paraCriacaoCompra,
  paraCriacaoItem,
  paraFornecedorResumo,
  paraItemCompraRegistro,
  paraProdutoResumo,
  paraRecebimentoRegistro,
  type FornecedorLinha,
  type ProdutoLinha,
} from "./compra-mapper";
import { dbPadrao, type ComprasDatabase } from "./database";

type DbTransacao = Parameters<
  Parameters<ComprasDatabase["transaction"]>[0]
>[0];

type DbComOrm = { orm: ComprasDatabase["orm"] };

type ChaveIdempotenciaLinha = {
  chave: string;
  operacao: string;
  escopo: string | null;
  hashRequisicao: string;
  resposta: unknown;
};

/**
 * Repositório Prisma do módulo Compras.
 *
 * Toda escrita que depende do estado atual (editar, receber, cancelar) roda
 * em transação e bloqueia a linha da `Compra` com `FOR UPDATE`. Assim dois
 * recebimentos simultâneos serializam e o segundo relê as quantidades já
 * recebidas. O CHECK `item_compra_quantidade_recebida_valida` e a unicidade de
 * `itemRecebimentoId` são a última rede de proteção do banco.
 */
export class PrismaCompraRepository implements CompraRepository {
  constructor(private readonly db: ComprasDatabase = dbPadrao) {}

  async listar(filtros: CompraFiltros): Promise<CompraPaginado> {
    const colecao = this.db.orm.public.Compra.where((compra) => {
      const condicoes: Condition[] = [];
      if (filtros.de !== undefined) {
        condicoes.push(compra.dataCompra.gte(filtros.de));
      }
      if (filtros.ate !== undefined) {
        condicoes.push(compra.dataCompra.lte(filtros.ate));
      }
      if (filtros.fornecedorId !== undefined) {
        condicoes.push(compra.fornecedorId.eq(filtros.fornecedorId));
      }
      if (filtros.status !== undefined) {
        condicoes.push(compra.status.eq(filtros.status));
      }
      return and(...condicoes);
    });

    const { total } = await colecao.aggregate((agregado) => ({
      total: agregado.count(),
    }));

    const linhas = await colecao
      .orderBy([
        (compra) => compra.dataCompra.desc(),
        (compra) => compra.id.desc(),
      ])
      .limit(filtros.limit)
      .offset((filtros.page - 1) * filtros.limit)
      .all();

    return { itens: linhas.map(paraCompraEscalares), total };
  }

  async buscarPorId(id: number): Promise<CompraRegistro | null> {
    return this.buscarDetalhado(this.db, id);
  }

  async criar<T>(
    dados: CompraCriacao,
    serializar: (valor: CompraRegistro) => T,
    idempotencia?: IdempotenciaRequisicao,
  ): Promise<T> {
    const executar = async (tx: DbTransacao): Promise<T> => {
      if (idempotencia) {
        const existente = await this.lerIdempotencia<T>(tx, idempotencia);
        if (existente) return existente;
        await this.reservarIdempotencia(tx, idempotencia);
      }

      let linha: CompraData;
      try {
        linha = await tx.orm.public.Compra.create(paraCriacaoCompra(dados));
      } catch (erro) {
        if (ehViolacaoDeUnicidade(erro, "Compra_numero")) {
          throw new NumeroCompraDuplicadoError();
        }
        throw erro;
      }

      for (const item of dados.itens) {
        await tx.orm.public.ItemCompra.create(paraCriacaoItem(linha.id, item));
      }

      const registro = await this.buscarDetalhado(tx, linha.id);
      if (!registro) throw new Error("Compra recém-criada não encontrada.");
      const resultado = serializar(registro);
      if (idempotencia) {
        await this.salvarIdempotencia(tx, idempotencia, 201, resultado);
      }
      return resultado;
    };

    return this.executarComIdempotencia(executar, idempotencia);
  }

  async atualizar(
    id: number,
    planejar: (compra: CompraRegistro) => CompraAtualizacao,
  ): Promise<CompraRegistro | null> {
    return this.db.transaction(async (tx) => {
      const linha = await tx.orm.public.Compra.where((compra) =>
        compra.id.eq(id),
      )
        .forUpdate()
        .first();
      if (!linha) return null;

      const compra = await this.buscarDetalhado(tx, id);
      if (!compra) return null;
      const dados = planejar(compra);
      const atualizacao = paraAtualizacaoCompra(dados);

      if (Object.keys(atualizacao).length > 0) {
        await tx.orm.public.Compra.where((alvo) => alvo.id.eq(id)).update(
          atualizacao,
        );
      }

      if (dados.itens !== undefined) {
        await tx.orm.public.ItemCompra.where((item) =>
          item.compraId.eq(id),
        ).deleteAll();
        for (const item of dados.itens) {
          await tx.orm.public.ItemCompra.create(paraCriacaoItem(id, item));
        }
      }

      return this.buscarDetalhado(tx, id);
    });
  }

  async receber<T>(
    id: number,
    planejar: (compra: CompraRegistro) => RecebimentoPlano,
    operacao: OperacaoDeRecebimento,
    serializar: (valor: RecebimentoRegistro) => T,
    idempotencia?: IdempotenciaRequisicao,
  ): Promise<T> {
    const executar = async (tx: DbTransacao): Promise<T> => {
      if (idempotencia) {
        const existente = await this.lerIdempotencia<T>(tx, idempotencia);
        if (existente) return existente;
        await this.reservarIdempotencia(tx, idempotencia);
      }

      const linha = await tx.orm.public.Compra.where((compra) =>
        compra.id.eq(id),
      )
        .forUpdate()
        .first();
      if (!linha) throw new CompraNaoEncontradaError(String(id));

      const compra = await this.buscarDetalhado(tx, id);
      if (!compra) throw new CompraNaoEncontradaError(String(id));
      const plano = planejar(compra);

      const recebimento = await tx.orm.public.PurchaseReceipt.create({
        compraId: id,
        dataRecebimento: operacao.dataOperacao,
        usuarioId: operacao.usuarioId,
      });

      for (const item of plano.itens) {
        const itemRecebido =
          await tx.orm.public.PurchaseReceiptItem.create({
            recebimentoId: recebimento.id,
            itemCompraId: item.itemCompraId,
            quantidade: item.quantidade,
          });

        await tx.orm.public.ItemCompra.where((alvo) =>
          alvo.id.eq(item.itemCompraId),
        ).update({ quantidadeRecebida: item.quantidadeRecebidaDepois });

        await tx.orm.public.MovimentacaoEstoque.create({
          produtoId: item.produtoId,
          tipo: "ENTRADA",
          quantidade: item.quantidade,
          custoUnitario: item.custoUnitario,
          motivo: null,
          observacoes: null,
          dataHora: operacao.dataOperacao,
          usuarioId: operacao.usuarioId,
          compraId: id,
          recebimentoId: recebimento.id,
          itemRecebimentoId: itemRecebido.id,
        });
      }

      await tx.orm.public.Compra.where((alvo) => alvo.id.eq(id)).update({
        status: plano.statusCompra,
        dataRecebimento:
          plano.statusCompra === "RECEBIDA" ? plano.dataRecebimento : null,
      });

      const registro = await this.buscarRecebimento(tx, recebimento.id);
      if (!registro) throw new Error("Recebimento recém-criado não encontrado.");
      const resultado = serializar(registro);
      if (idempotencia) {
        await this.salvarIdempotencia(tx, idempotencia, 201, resultado);
      }
      return resultado;
    };

    return this.executarComIdempotencia(executar, idempotencia);
  }

  async cancelar<T>(
    id: number,
    planejar: (compra: CompraRegistro) => string,
    operacao: OperacaoDeRecebimento,
    serializar: (valor: CompraRegistro) => T,
    idempotencia?: IdempotenciaRequisicao,
  ): Promise<T> {
    const executar = async (tx: DbTransacao): Promise<T> => {
      if (idempotencia) {
        const existente = await this.lerIdempotencia<T>(tx, idempotencia);
        if (existente) return existente;
        await this.reservarIdempotencia(tx, idempotencia);
      }

      const linha = await tx.orm.public.Compra.where((compra) =>
        compra.id.eq(id),
      )
        .forUpdate()
        .first();
      if (!linha) throw new CompraNaoEncontradaError(String(id));

      const compra = await this.buscarDetalhado(tx, id);
      if (!compra) throw new CompraNaoEncontradaError(String(id));
      const motivo = planejar(compra);

      await tx.orm.public.Compra.where((alvo) => alvo.id.eq(id)).update({
        status: "CANCELADA",
        cancellationReason: motivo,
        cancelledAt: operacao.dataOperacao,
        cancelledById: operacao.usuarioId,
      });

      const registro = await this.buscarDetalhado(tx, id);
      if (!registro) throw new CompraNaoEncontradaError(String(id));
      const resultado = serializar(registro);
      if (idempotencia) {
        await this.salvarIdempotencia(tx, idempotencia, 200, resultado);
      }
      return resultado;
    };

    return this.executarComIdempotencia(executar, idempotencia);
  }

  async listarRecebimentos(
    id: number,
    page: number,
    limit: number,
  ): Promise<{ itens: RecebimentoRegistro[]; total: number }> {
    const colecao = this.db.orm.public.PurchaseReceipt.where((recebimento) =>
      recebimento.compraId.eq(id),
    );
    const { total } = await colecao.aggregate((agregado) => ({
      total: agregado.count(),
    }));
    const linhas = await colecao
      .orderBy([
        (recebimento) => recebimento.dataRecebimento.desc(),
        (recebimento) => recebimento.id.desc(),
      ])
      .limit(limit)
      .offset((page - 1) * limit)
      .all();

    return {
      itens: await this.montarRecebimentos(this.db, linhas),
      total,
    };
  }

  private async buscarDetalhado(
    origem: DbComOrm,
    id: number,
  ): Promise<CompraRegistro | null> {
    const linha = await origem.orm.public.Compra.where((compra) =>
      compra.id.eq(id),
    ).first();
    if (!linha) return null;

    const fornecedorLinha = await origem.orm.public.Fornecedor.where(
      (fornecedor) => fornecedor.id.eq(linha.fornecedorId),
    ).first();
    if (!fornecedorLinha) {
      throw new FornecedorNaoEncontradoError(String(linha.fornecedorId));
    }

    const itensLinha = await origem.orm.public.ItemCompra.where((item) =>
      item.compraId.eq(id),
    )
      .orderBy((item) => item.id.asc())
      .all();
    const produtoIds = [
      ...new Set(itensLinha.map((item) => item.produtoId)),
    ];
    const produtos =
      produtoIds.length === 0
        ? []
        : await origem.orm.public.Produto.where((produto) =>
            produto.id.in(produtoIds),
          ).all();
    const produtosPorId = new Map<number, ProdutoLinha>(
      produtos.map((produto) => [
        produto.id,
        {
          id: produto.id,
          nome: produto.nome,
          unidade: produto.unidade as UnidadeMedida,
        },
      ]),
    );

    const itens = itensLinha.map((item: ItemCompraData) => {
      const produto = produtosPorId.get(item.produtoId);
      if (!produto) throw new ProdutoNaoEncontradoError(String(item.produtoId));
      return paraItemCompraRegistro(item, paraProdutoResumo(produto));
    });

    const fornecedor = paraFornecedorResumo(
      fornecedorLinha as FornecedorLinha,
    );
    return paraCompraRegistro(linha, fornecedor, itens);
  }

  private async buscarRecebimento(
    origem: DbComOrm,
    id: number,
  ): Promise<RecebimentoRegistro | null> {
    const linha = await origem.orm.public.PurchaseReceipt.where((recebimento) =>
      recebimento.id.eq(id),
    ).first();
    if (!linha) return null;
    const [registro] = await this.montarRecebimentos(origem, [linha]);
    return registro ?? null;
  }

  private async montarRecebimentos(
    origem: DbComOrm,
    linhas: Array<{
      id: number;
      compraId: number;
      dataRecebimento: Date;
      usuarioId: number | null;
      createdAt: Date;
      updatedAt: Date;
    }>,
  ): Promise<RecebimentoRegistro[]> {
    if (linhas.length === 0) return [];

    const recebimentoIds = linhas.map((linha) => linha.id);
    const itensLinha = await origem.orm.public.PurchaseReceiptItem.where(
      (item) => item.recebimentoId.in(recebimentoIds),
    )
      .orderBy((item) => item.id.asc())
      .all();
    const itemCompraIds = [
      ...new Set(itensLinha.map((item) => item.itemCompraId)),
    ];
    const itensCompra =
      itemCompraIds.length === 0
        ? []
        : await origem.orm.public.ItemCompra.where((item) =>
            item.id.in(itemCompraIds),
          ).all();
    const itemCompraPorId = new Map(
      itensCompra.map((item) => [
        item.id,
        {
          id: item.id,
          produtoId: item.produtoId,
          custoUnitario: item.custoUnitario,
        },
      ]),
    );

    return linhas.map((linha) => {
      const itens = itensLinha
        .filter((item) => item.recebimentoId === linha.id)
        .map((item) => {
          const itemCompra = itemCompraPorId.get(item.itemCompraId);
          if (!itemCompra) {
            throw new Error(
              `Item de compra ${item.itemCompraId} do recebimento não encontrado.`,
            );
          }
          return { ...item, itemCompra };
        });
      return paraRecebimentoRegistro(linha, itens);
    });
  }

  private async lerIdempotencia<T>(
    origem: DbComOrm,
    requisicao: IdempotenciaRequisicao,
  ): Promise<T | null> {
    const existente = await origem.orm.public.ChaveIdempotencia.where((item) =>
      item.chave.eq(requisicao.chave),
    ).first();
    if (!existente) return null;

    return this.interpretarIdempotencia<T>(
      existente as ChaveIdempotenciaLinha,
      requisicao,
    );
  }

  private interpretarIdempotencia<T>(
    existente: ChaveIdempotenciaLinha,
    requisicao: IdempotenciaRequisicao,
  ): T {
    if (
      existente.operacao !== requisicao.operacao ||
      existente.escopo !== requisicao.escopo ||
      existente.hashRequisicao !== requisicao.hashRequisicao
    ) {
      throw new IdempotenciaConflitoError();
    }
    return existente.resposta as T;
  }

  private async salvarIdempotencia(
    tx: DbTransacao,
    requisicao: IdempotenciaRequisicao,
    statusCode: number,
    resultado: unknown,
  ): Promise<void> {
    const atualizada = await tx.orm.public.ChaveIdempotencia.where((item) =>
      item.chave.eq(requisicao.chave),
    ).update({
      statusCode,
      resposta: resultado as never,
    });
    if (!atualizada) {
      throw new Error("Registro de idempotência não encontrado.");
    }
  }

  /**
   * Reserva a chave com restrição única antes da operação de negócio.
   *
   * Se outra transação já reservou a mesma chave, o banco bloqueia até ela
   * terminar; ao liberar, esta transação recebe 23505 e o wrapper externo
   * reutiliza o resultado gravado pela vencedora. Se a operação falhar, o
   * rollback desfaz também a reserva.
   */
  private async reservarIdempotencia(
    tx: DbTransacao,
    requisicao: IdempotenciaRequisicao,
  ): Promise<void> {
    await tx.orm.public.ChaveIdempotencia.create({
      chave: requisicao.chave,
      operacao: requisicao.operacao,
      escopo: requisicao.escopo,
      hashRequisicao: requisicao.hashRequisicao,
      statusCode: 0,
      resposta: {},
    });
  }

  private async executarComIdempotencia<T>(
    executar: (tx: DbTransacao) => Promise<T>,
    requisicao?: IdempotenciaRequisicao,
  ): Promise<T> {
    try {
      return await this.db.transaction(executar);
    } catch (erro) {
      if (
        requisicao &&
        ehViolacaoDeUnicidade(erro, "ChaveIdempotencia")
      ) {
        const existente = await this.db.orm.public.ChaveIdempotencia.where(
          (item) => item.chave.eq(requisicao.chave),
        ).first();
        if (existente) {
          return this.interpretarIdempotencia<T>(
            existente as ChaveIdempotenciaLinha,
            requisicao,
          );
        }
      }
      throw erro;
    }
  }
}
