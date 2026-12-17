import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";

import { db } from "../../../../../prisma/db";
import { AGORA, RelogioFixo } from "../../../../domain/__tests__/tempo";
import {
  CompraCanceladaNaoPodeSerRecebidaError,
  CompraJaRecebidaError,
  CompraJaCanceladaError,
} from "../../../../domain/compra/errors";
import {
  IdempotenciaConflitoError,
  NumeroCompraDuplicadoError,
  QuantidadeRecebidaExcedeCompraError,
} from "../../domain/errors";
import { AtualizarCompra } from "../../application/use-cases/atualizar-compra";
import { CancelarCompra } from "../../application/use-cases/cancelar-compra";
import { CriarCompra } from "../../application/use-cases/criar-compra";
import { ListarCompras } from "../../application/use-cases/listar-compras";
import { ListarRecebimentosCompra } from "../../application/use-cases/listar-recebimentos-compra";
import { ReceberCompra } from "../../application/use-cases/receber-compra";
import { paraRecebimentoSaida } from "../../application/dto/compra.dto";
import { PrismaCompraRepository } from "../prisma-compra-repository";
import { PrismaReferenciasDaCompraRepository } from "../prisma-referencias-da-compra-repository";

vi.mock("../../../../../prisma/db", async () => {
  const { contract, criarClienteDeTeste } = await import(
    "../../../../infra/prisma/test-database"
  );
  return { contract, db: criarClienteDeTeste() };
});

const RELOGIO = new RelogioFixo(AGORA);
const ATOR = { usuarioId: 0 };

const usuariosCriados: number[] = [];
const fornecedoresCriados: number[] = [];
const produtosCriados: number[] = [];
const chavesCriadas: string[] = [];
let marca: string;
let usuarioId: number;
let fornecedorId: number;
let produtoUnidadeId: number;
let produtoPesoId: number;

const repositorio = new PrismaCompraRepository();
const referencias = new PrismaReferenciasDaCompraRepository();
const criar = new CriarCompra(repositorio, referencias, RELOGIO);
const atualizar = new AtualizarCompra(repositorio, referencias);
const receber = new ReceberCompra(repositorio, RELOGIO);
const cancelar = new CancelarCompra(repositorio, RELOGIO);
const listar = new ListarCompras(repositorio);
const listarRecebimentos = new ListarRecebimentosCompra(repositorio);

beforeEach(async () => {
  marca = `ComprasIntegracao-${Date.now()}-${Math.random()
    .toString(36)
    .slice(2, 8)}`;

  const usuario = await db.orm.public.User.create({
    email: `${marca}@teste.com`,
    papel: "ADMIN",
    ativo: true,
  });
  usuarioId = usuario.id;
  ATOR.usuarioId = usuarioId;
  usuariosCriados.push(usuarioId);

  const fornecedor = await db.orm.public.Fornecedor.create({
    razaoSocial: `${marca} Fornecedor`,
    ativo: true,
  });
  fornecedorId = fornecedor.id;
  fornecedoresCriados.push(fornecedorId);

  const produtoUnidade = await db.orm.public.Produto.create({
    nome: `${marca} Ração`,
    unidade: "UNIDADE",
    ativo: true,
  });
  produtoUnidadeId = produtoUnidade.id;
  produtosCriados.push(produtoUnidadeId);

  const produtoPeso = await db.orm.public.Produto.create({
    nome: `${marca} Ração a granel`,
    unidade: "QUILOGRAMA",
    ativo: true,
  });
  produtoPesoId = produtoPeso.id;
  produtosCriados.push(produtoPesoId);
});

afterAll(async () => {
  const compras = await db.orm.public.Compra.where((compra) =>
    compra.fornecedorId.in(fornecedoresCriados),
  ).all();
  const compraIds = compras.map((compra) => compra.id);
  if (compraIds.length > 0) {
    await db.orm.public.MovimentacaoEstoque.where((movimentacao) =>
      movimentacao.compraId.in(compraIds),
    ).deleteAll();
    const recebimentos = await db.orm.public.PurchaseReceipt.where(
      (recebimento) => recebimento.compraId.in(compraIds),
    ).all();
    const recebimentoIds = recebimentos.map((recebimento) => recebimento.id);
    if (recebimentoIds.length > 0) {
      await db.orm.public.PurchaseReceiptItem.where((item) =>
        item.recebimentoId.in(recebimentoIds),
      ).deleteAll();
    }
    await db.orm.public.PurchaseReceipt.where((recebimento) =>
      recebimento.compraId.in(compraIds),
    ).deleteAll();
    await db.orm.public.ItemCompra.where((item) =>
      item.compraId.in(compraIds),
    ).deleteAll();
    await db.orm.public.Compra.where((compra) =>
      compra.id.in(compraIds),
    ).deleteAll();
  }
  if (chavesCriadas.length > 0) {
    await db.orm.public.ChaveIdempotencia.where((chave) =>
      chave.chave.in(chavesCriadas),
    ).deleteAll();
  }
  if (produtosCriados.length > 0) {
    await db.orm.public.Produto.where((produto) =>
      produto.id.in(produtosCriados),
    ).deleteAll();
  }
  if (fornecedoresCriados.length > 0) {
    await db.orm.public.Fornecedor.where((fornecedor) =>
      fornecedor.id.in(fornecedoresCriados),
    ).deleteAll();
  }
  if (usuariosCriados.length > 0) {
    await db.orm.public.User.where((usuario) =>
      usuario.id.in(usuariosCriados),
    ).deleteAll();
  }
  await db.close();
});

function chave(sufixo: string): string {
  const valor = `${marca}-${sufixo}`;
  chavesCriadas.push(valor);
  return valor;
}

async function criarCompra(
  overrides: Partial<Parameters<CriarCompra["executar"]>[0]> = {},
) {
  return criar.executar(
    {
      fornecedorId,
      itens: [
        { produtoId: produtoUnidadeId, quantidade: "2", custoUnitario: "10.00" },
        { produtoId: produtoPesoId, quantidade: "1.500", custoUnitario: "4.00" },
      ],
      ...overrides,
    },
    ATOR,
  );
}

describe("PrismaCompraRepository (integração)", () => {
  it("cria compra com múltiplos itens, snaps a unidade e calcula totais", async () => {
    const compra = await criarCompra({
      numero: `${marca}-NF-1`,
      desconto: "2.00",
      acrescimo: "1.00",
      observacoes: "Reposição",
    });

    expect(compra).toMatchObject({
      fornecedorId,
      status: "PENDENTE",
      valorTotal: "25.00",
      desconto: "2.00",
      acrescimo: "1.00",
      observacoes: "Reposição",
      usuarioId,
    });
    expect(compra.itens).toHaveLength(2);
    expect(compra.itens[0]).toMatchObject({
      produtoId: produtoUnidadeId,
      quantidade: "2.000",
      custoUnitario: "10.00",
      subtotal: "20.00",
      unidade: "UNIDADE",
      quantidadeRecebida: "0.000",
    });
    expect(compra.itens[1]).toMatchObject({
      produtoId: produtoPesoId,
      quantidade: "1.500",
      custoUnitario: "4.00",
      subtotal: "6.00",
      unidade: "QUILOGRAMA",
    });

    const linha = await db.orm.public.Compra.where((alvo) =>
      alvo.id.eq(compra.id),
    ).first();
    expect(linha).not.toBeNull();
    expect(Number(linha?.valorTotal)).toBe(25);
    expect(Number(linha?.discountAmount)).toBe(2);
    expect(Number(linha?.additionAmount)).toBe(1);

    const itens = await db.orm.public.ItemCompra.where((item) =>
      item.compraId.eq(compra.id),
    )
      .orderBy((item) => item.id.asc())
      .all();
    expect(itens).toHaveLength(2);
    expect(itens[0]?.unidade).toBe("UNIDADE");
    expect(itens[1]?.unidade).toBe("QUILOGRAMA");
    expect(Number(itens[0]?.quantidadeRecebida)).toBe(0);
  });

  it("é idempotente na criação e traduz número duplicado do banco", async () => {
    const input = {
      fornecedorId,
      itens: [
        { produtoId: produtoUnidadeId, quantidade: "2", custoUnitario: "10.00" },
      ],
      numero: `${marca}-NF-IDEMP`,
      desconto: "0.00",
      acrescimo: "0.00",
    };
    const chaveIdempotencia = chave("criar");
    const primeira = await criar.executar(input, {
      ...ATOR,
      chaveIdempotencia,
    });
    const segunda = await criar.executar(input, {
      ...ATOR,
      chaveIdempotencia,
    });
    expect(segunda).toEqual(primeira);
    expect((await listar.executar({ fornecedorId })).meta.total).toBe(1);

    await expect(
      criar.executar(input, {
        ...ATOR,
        chaveIdempotencia: chave("criar-outra"),
      }),
    ).rejects.toBeInstanceOf(NumeroCompraDuplicadoError);
  });

  it("requisições concorrentes de criação com a mesma chave criam uma única compra", async () => {
    const input = {
      fornecedorId,
      itens: [
        { produtoId: produtoUnidadeId, quantidade: "1", custoUnitario: "10.00" },
      ],
    };
    const chaveIdempotencia = chave("criar-concorrente");
    const resultados = await Promise.all([
      criar.executar(input, { ...ATOR, chaveIdempotencia }),
      criar.executar(input, { ...ATOR, chaveIdempotencia }),
    ]);

    expect(resultados[0]).toEqual(resultados[1]);
    const compras = await db.orm.public.Compra.where((compra) =>
      compra.fornecedorId.eq(fornecedorId),
    ).all();
    expect(compras).toHaveLength(1);
  });

  it("recebe parcialmente, registra histórico e movimentações e completa depois", async () => {
    const compra = await criarCompra();
    const [itemUnidade, itemPeso] = compra.itens;

    const parcial = await receber.executar(
      compra.id,
      { itens: [{ itemCompraId: itemUnidade.id, quantidade: "1.000" }] },
      { ...ATOR, chaveIdempotencia: chave("recebimento-1") },
    );
    expect(parcial.itens).toHaveLength(1);
    expect(parcial.itens[0]).toMatchObject({
      itemCompraId: itemUnidade.id,
      produtoId: produtoUnidadeId,
      quantidade: "1.000",
      custoUnitario: "10.00",
    });
    expect(parcial.usuarioId).toBe(usuarioId);

    let linhaCompra = await db.orm.public.Compra.where((alvo) =>
      alvo.id.eq(compra.id),
    ).first();
    expect(linhaCompra?.status).toBe("PENDENTE");
    expect(linhaCompra?.dataRecebimento).toBeNull();
    const itemAposParcial = await db.orm.public.ItemCompra.where((item) =>
      item.id.eq(itemUnidade.id),
    ).first();
    expect(Number(itemAposParcial?.quantidadeRecebida)).toBe(1);

    const movimentosParciais = await db.orm.public.MovimentacaoEstoque.where(
      (movimentacao) => movimentacao.compraId.eq(compra.id),
    ).all();
    expect(movimentosParciais).toHaveLength(1);
    expect(movimentosParciais[0]).toMatchObject({
      produtoId: produtoUnidadeId,
      tipo: "ENTRADA",
      compraId: compra.id,
      recebimentoId: parcial.id,
      usuarioId,
    });
    expect(Number(movimentosParciais[0]?.quantidade)).toBe(1);
    expect(Number(movimentosParciais[0]?.custoUnitario)).toBe(10);
    expect(movimentosParciais[0]?.itemRecebimentoId).toBe(
      parcial.itens[0]!.id,
    );

    const final = await receber.executar(
      compra.id,
      {
        itens: [
          { itemCompraId: itemUnidade.id, quantidade: "1.000" },
          { itemCompraId: itemPeso.id, quantidade: "1.500" },
        ],
      },
      { ...ATOR, chaveIdempotencia: chave("recebimento-2") },
    );
    expect(final.itens).toHaveLength(2);

    linhaCompra = await db.orm.public.Compra.where((alvo) =>
      alvo.id.eq(compra.id),
    ).first();
    expect(linhaCompra?.status).toBe("RECEBIDA");
    expect(linhaCompra?.dataRecebimento).toBeInstanceOf(Date);

    const itens = await db.orm.public.ItemCompra.where((item) =>
      item.compraId.eq(compra.id),
    )
      .orderBy((item) => item.id.asc())
      .all();
    expect(Number(itens[0]?.quantidadeRecebida)).toBe(2);
    expect(Number(itens[1]?.quantidadeRecebida)).toBe(1.5);

    const recebimentos = await db.orm.public.PurchaseReceipt.where(
      (recebimento) => recebimento.compraId.eq(compra.id),
    ).all();
    expect(recebimentos).toHaveLength(2);
    const movimentos = await db.orm.public.MovimentacaoEstoque.where(
      (movimentacao) => movimentacao.compraId.eq(compra.id),
    ).all();
    expect(movimentos).toHaveLength(3);

    const historico = await listarRecebimentos.executar(compra.id);
    expect(historico.meta.total).toBe(2);
    expect(historico.itens).toHaveLength(2);
  });

  it("recusa quantidade acima da comprada e permite receber produto inativado depois da compra", async () => {
    const compra = await criarCompra();
    const itemId = compra.itens[0].id;

    await expect(
      receber.executar(
        compra.id,
        { itens: [{ itemCompraId: itemId, quantidade: "3.000" }] },
        ATOR,
      ),
    ).rejects.toBeInstanceOf(QuantidadeRecebidaExcedeCompraError);

    await db.orm.public.Produto.where((produto) =>
      produto.id.eq(produtoUnidadeId),
    ).update({ ativo: false });

    await expect(
      receber.executar(
        compra.id,
        { itens: [{ itemCompraId: itemId, quantidade: "2.000" }] },
        { ...ATOR, chaveIdempotencia: chave("recebimento-inativo") },
      ),
    ).resolves.toMatchObject({ compraId: compra.id });

    const item = await db.orm.public.ItemCompra.where((alvo) =>
      alvo.id.eq(itemId),
    ).first();
    expect(Number(item?.quantidadeRecebida)).toBe(2);
  });

  it("é idempotente no recebimento e recusa mesma chave com payload diferente", async () => {
    const compra = await criarCompra();
    const itemId = compra.itens[0].id;
    const chaveIdempotencia = chave("recebimento-idempotente");
    const input = { itens: [{ itemCompraId: itemId, quantidade: "1.000" }] };

    const primeira = await receber.executar(compra.id, input, {
      ...ATOR,
      chaveIdempotencia,
    });
    const segunda = await receber.executar(compra.id, input, {
      ...ATOR,
      chaveIdempotencia,
    });
    expect(segunda).toEqual(primeira);

    const recebimentos = await db.orm.public.PurchaseReceipt.where(
      (recebimento) => recebimento.compraId.eq(compra.id),
    ).all();
    expect(recebimentos).toHaveLength(1);
    const movimentos = await db.orm.public.MovimentacaoEstoque.where(
      (movimentacao) => movimentacao.compraId.eq(compra.id),
    ).all();
    expect(movimentos).toHaveLength(1);

    await expect(
      receber.executar(
        compra.id,
        { itens: [{ itemCompraId: itemId, quantidade: "2.000" }] },
        { ...ATOR, chaveIdempotencia },
      ),
    ).rejects.toBeInstanceOf(IdempotenciaConflitoError);
  });

  it("requisições concorrentes com a mesma chave executam uma única vez", async () => {
    const compra = await criarCompra();
    const itemId = compra.itens[0].id;
    const chaveIdempotencia = chave("recebimento-concorrente-idempotente");
    const input = { itens: [{ itemCompraId: itemId, quantidade: "1.000" }] };

    const resultados = await Promise.all([
      receber.executar(compra.id, input, { ...ATOR, chaveIdempotencia }),
      receber.executar(compra.id, input, { ...ATOR, chaveIdempotencia }),
    ]);
    expect(resultados[0]).toEqual(resultados[1]);

    const recebimentos = await db.orm.public.PurchaseReceipt.where(
      (recebimento) => recebimento.compraId.eq(compra.id),
    ).all();
    expect(recebimentos).toHaveLength(1);
    const movimentos = await db.orm.public.MovimentacaoEstoque.where(
      (movimentacao) => movimentacao.compraId.eq(compra.id),
    ).all();
    expect(movimentos).toHaveLength(1);
  });

  it("recebimentos concorrentes não ultrapassam a quantidade comprada", async () => {
    const compra = await criarCompra({
      itens: [
        { produtoId: produtoUnidadeId, quantidade: "2", custoUnitario: "10.00" },
      ],
    });
    const itemId = compra.itens[0].id;
    const input = { itens: [{ itemCompraId: itemId, quantidade: "2.000" }] };

    const resultados = await Promise.allSettled([
      receber.executar(compra.id, input, {
        ...ATOR,
        chaveIdempotencia: chave("concorrente-a"),
      }),
      receber.executar(compra.id, input, {
        ...ATOR,
        chaveIdempotencia: chave("concorrente-b"),
      }),
    ]);

    const sucessos = resultados.filter((r) => r.status === "fulfilled");
    const falhas = resultados.filter((r) => r.status === "rejected");
    expect(sucessos).toHaveLength(1);
    expect(falhas).toHaveLength(1);
    expect(
      (falhas[0] as PromiseRejectedResult).reason,
    ).toBeInstanceOf(CompraJaRecebidaError);

    const item = await db.orm.public.ItemCompra.where((alvo) =>
      alvo.id.eq(itemId),
    ).first();
    expect(Number(item?.quantidadeRecebida)).toBe(2);
    const recebimentos = await db.orm.public.PurchaseReceipt.where(
      (recebimento) => recebimento.compraId.eq(compra.id),
    ).all();
    expect(recebimentos).toHaveLength(1);
    const movimentos = await db.orm.public.MovimentacaoEstoque.where(
      (movimentacao) => movimentacao.compraId.eq(compra.id),
    ).all();
    expect(movimentos).toHaveLength(1);
  });

  it("faz rollback integral quando uma falha acontece no meio do recebimento", async () => {
    const compra = await criarCompra();
    const itemId = compra.itens[0].id;

    await expect(
      repositorio.receber(
        compra.id,
        () => ({
          itens: [
            {
              itemCompraId: itemId,
              produtoId: 999_999_999,
              quantidade: "1.000",
              quantidadeRecebidaDepois: "1.000",
              custoUnitario: "10.00",
              unidade: "UNIDADE",
            },
          ],
          statusCompra: "PENDENTE",
          dataRecebimento: null,
        }),
        { dataOperacao: AGORA, usuarioId },
        paraRecebimentoSaida,
      ),
    ).rejects.toBeTruthy();

    const recebimentos = await db.orm.public.PurchaseReceipt.where(
      (recebimento) => recebimento.compraId.eq(compra.id),
    ).all();
    expect(recebimentos).toHaveLength(0);
    const movimentos = await db.orm.public.MovimentacaoEstoque.where(
      (movimentacao) => movimentacao.compraId.eq(compra.id),
    ).all();
    expect(movimentos).toHaveLength(0);
    const item = await db.orm.public.ItemCompra.where((alvo) =>
      alvo.id.eq(itemId),
    ).first();
    expect(Number(item?.quantidadeRecebida)).toBe(0);
    const linhaCompra = await db.orm.public.Compra.where((alvo) =>
      alvo.id.eq(compra.id),
    ).first();
    expect(linhaCompra?.status).toBe("PENDENTE");
    expect(linhaCompra?.dataRecebimento).toBeNull();
  });

  it("o CHECK do banco impede quantidadeRecebida maior que a comprada", async () => {
    const compra = await criarCompra();
    const itemId = compra.itens[0].id;

    await expect(
      db.orm.public.ItemCompra.where((item) => item.id.eq(itemId)).update({
        quantidadeRecebida: "99.000",
      }),
    ).rejects.toBeTruthy();

    const item = await db.orm.public.ItemCompra.where((alvo) =>
      alvo.id.eq(itemId),
    ).first();
    expect(Number(item?.quantidadeRecebida)).toBe(0);
  });

  it("cancela preservando histórico, exige motivo e impede recebimento", async () => {
    const compra = await criarCompra();
    const chaveCancelamento = chave("cancelamento");
    const cancelada = await cancelar.executar(
      compra.id,
      { motivo: "Fornecedor sem estoque" },
      { ...ATOR, chaveIdempotencia: chaveCancelamento },
    );
    expect(cancelada).toMatchObject({
      status: "CANCELADA",
      motivoCancelamento: "Fornecedor sem estoque",
      canceladoPorId: usuarioId,
    });
    expect(cancelada.itens).toHaveLength(2);

    const linha = await db.orm.public.Compra.where((alvo) =>
      alvo.id.eq(compra.id),
    ).first();
    expect(linha?.status).toBe("CANCELADA");
    expect(linha?.cancellationReason).toBe("Fornecedor sem estoque");
    expect(linha?.cancelledAt).toBeInstanceOf(Date);
    expect(linha?.cancelledById).toBe(usuarioId);
    const itens = await db.orm.public.ItemCompra.where((item) =>
      item.compraId.eq(compra.id),
    ).all();
    expect(itens).toHaveLength(2);

    await expect(
      cancelar.executar(
        compra.id,
        { motivo: "Outro motivo" },
        { ...ATOR, chaveIdempotencia: chave("cancelar-outro") },
      ),
    ).rejects.toBeInstanceOf(CompraJaCanceladaError);

    await expect(
      receber.executar(
        compra.id,
        {
          itens: [
            { itemCompraId: compra.itens[0].id, quantidade: "1.000" },
          ],
        },
        ATOR,
      ),
    ).rejects.toBeInstanceOf(CompraCanceladaNaoPodeSerRecebidaError);
  });

  it("bloqueia edição de itens e valores após o primeiro recebimento no banco", async () => {
    const compra = await criarCompra();
    await receber.executar(
      compra.id,
      { itens: [{ itemCompraId: compra.itens[0].id, quantidade: "1.000" }] },
      ATOR,
    );

    await expect(
      atualizar.executar(compra.id, { desconto: "1.00" }),
    ).rejects.toBeTruthy();
    const atualizada = await atualizar.executar(compra.id, {
      observacoes: "Ainda editável",
    });
    expect(atualizada.observacoes).toBe("Ainda editável");
  });
});
