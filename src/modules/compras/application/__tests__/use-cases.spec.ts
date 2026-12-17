import { beforeEach, describe, expect, it } from "vitest";

import { AGORA, RelogioFixo } from "../../../../domain/__tests__/tempo";
import {
  CompraCanceladaNaoPodeSerRecebidaError,
  CompraJaCanceladaError,
  CompraJaRecebidaError,
  CompraNaoEncontradaError,
  CompraRecebidaNaoPodeSerCanceladaError,
  CompraSemItensError,
  DescontoCompraInvalidoError,
} from "../../../../domain/compra/errors";
import {
  FornecedorInativoError,
  FornecedorNaoEncontradoError,
} from "../../../../domain/fornecedor/errors";
import {
  ProdutoNaoEncontradoError,
  QuantidadeInvalidaError,
} from "../../../../domain/produto/errors";
import {
  MotivoInvalidoError,
  ValorInvalidoError,
} from "../../../../domain/shared/errors";
import {
  CompraComRecebimentoNaoCancelavelError,
  CompraComRecebimentoNaoEditavelError,
  CompraNaoEditavelError,
  IdempotenciaConflitoError,
  ItemCompraNaoPertenceACompraError,
  NumeroCompraDuplicadoError,
  ProdutoInativoCompraError,
  QuantidadeRecebidaExcedeCompraError,
  RecebimentoItemDuplicadoError,
  RecebimentoSemItensError,
} from "../../domain/errors";
import { AtualizarCompra } from "../use-cases/atualizar-compra";
import { BuscarCompra } from "../use-cases/buscar-compra";
import { CancelarCompra } from "../use-cases/cancelar-compra";
import { CriarCompra } from "../use-cases/criar-compra";
import { ListarCompras } from "../use-cases/listar-compras";
import { ListarRecebimentosCompra } from "../use-cases/listar-recebimentos-compra";
import { ReceberCompra } from "../use-cases/receber-compra";
import { CompraRepositorioEmMemoria } from "./compra-repositorio-em-memoria";
import { ReferenciasDaCompraEmMemoria } from "./referencias-da-compra-em-memoria";

const RELOGIO = new RelogioFixo(AGORA);
const ATOR = { usuarioId: 9 };

describe("Compras — casos de uso com repositório em memória", () => {
  let referencias: ReferenciasDaCompraEmMemoria;
  let repositorio: CompraRepositorioEmMemoria;
  let criar: CriarCompra;
  let buscar: BuscarCompra;
  let listar: ListarCompras;
  let atualizar: AtualizarCompra;
  let receber: ReceberCompra;
  let cancelar: CancelarCompra;
  let listarRecebimentos: ListarRecebimentosCompra;

  beforeEach(() => {
    referencias = new ReferenciasDaCompraEmMemoria();
    referencias.adicionarFornecedor({ id: 1, razaoSocial: "Fornecedor Ativo" });
    referencias.adicionarFornecedor({ id: 2, razaoSocial: "Fornecedor Inativo", ativo: false });
    referencias.adicionarProduto({ id: 10, nome: "Ração", unidade: "UNIDADE" });
    referencias.adicionarProduto({ id: 11, nome: "Ração a granel", unidade: "QUILOGRAMA" });
    referencias.adicionarProduto({ id: 12, nome: "Produto Inativo", unidade: "UNIDADE", ativo: false });

    repositorio = new CompraRepositorioEmMemoria(referencias, RELOGIO);
    criar = new CriarCompra(repositorio, referencias, RELOGIO);
    buscar = new BuscarCompra(repositorio);
    listar = new ListarCompras(repositorio);
    atualizar = new AtualizarCompra(repositorio, referencias);
    receber = new ReceberCompra(repositorio, RELOGIO);
    cancelar = new CancelarCompra(repositorio, RELOGIO);
    listarRecebimentos = new ListarRecebimentosCompra(repositorio);
  });

  async function criarCompra(
    overrides: Partial<Parameters<CriarCompra["executar"]>[0]> = {},
  ) {
    return criar.executar(
      {
        fornecedorId: 1,
        itens: [
          { produtoId: 10, quantidade: "2", custoUnitario: "10.00" },
          { produtoId: 11, quantidade: "1.500", custoUnitario: "4.00" },
        ],
        ...overrides,
      },
      ATOR,
    );
  }

  describe("criação e cálculo", () => {
    it("cria compra com múltiplos itens e calcula total, desconto e acréscimo no servidor", async () => {
      const compra = await criarCompra({
        numero: "  NF-1  ",
        desconto: "2.00",
        acrescimo: "1.00",
        observacoes: "  Reposição  ",
      });

      expect(compra).toMatchObject({
        id: 1,
        numero: "NF-1",
        fornecedorId: 1,
        status: "PENDENTE",
        dataCompra: AGORA.toISOString(),
        dataRecebimento: null,
        valorTotal: "25.00",
        desconto: "2.00",
        acrescimo: "1.00",
        observacoes: "Reposição",
        usuarioId: 9,
      });
      expect(compra.itens).toHaveLength(2);
      expect(compra.itens[0]).toMatchObject({
        produtoId: 10,
        quantidade: "2.000",
        custoUnitario: "10.00",
        subtotal: "20.00",
        unidade: "UNIDADE",
        quantidadeRecebida: "0.000",
      });
      expect(compra.itens[1]).toMatchObject({
        produtoId: 11,
        quantidade: "1.500",
        custoUnitario: "4.00",
        subtotal: "6.00",
        unidade: "QUILOGRAMA",
      });
    });

    it("recusa compra sem itens, fornecedor inativo/inexistente e produto inexistente", async () => {
      await expect(
        criar.executar({ fornecedorId: 1, itens: [] }, ATOR),
      ).rejects.toBeInstanceOf(CompraSemItensError);
      await expect(
        criar.executar(
          {
            fornecedorId: 2,
            itens: [{ produtoId: 10, quantidade: "1", custoUnitario: "10.00" }],
          },
          ATOR,
        ),
      ).rejects.toBeInstanceOf(FornecedorInativoError);
      await expect(
        criar.executar(
          {
            fornecedorId: 99,
            itens: [{ produtoId: 10, quantidade: "1", custoUnitario: "10.00" }],
          },
          ATOR,
        ),
      ).rejects.toBeInstanceOf(FornecedorNaoEncontradoError);
      await expect(
        criar.executar(
          {
            fornecedorId: 1,
            itens: [{ produtoId: 99, quantidade: "1", custoUnitario: "10.00" }],
          },
          ATOR,
        ),
      ).rejects.toBeInstanceOf(ProdutoNaoEncontradoError);
    });

    it("recusa produto inativo, quantidade inválida e desconto maior que o subtotal", async () => {
      await expect(
        criar.executar(
          {
            fornecedorId: 1,
            itens: [{ produtoId: 12, quantidade: "1", custoUnitario: "10.00" }],
          },
          ATOR,
        ),
      ).rejects.toBeInstanceOf(ProdutoInativoCompraError);
      await expect(
        criar.executar(
          {
            fornecedorId: 1,
            itens: [{ produtoId: 10, quantidade: "1.500", custoUnitario: "10.00" }],
          },
          ATOR,
        ),
      ).rejects.toBeInstanceOf(QuantidadeInvalidaError);
      await expect(
        criar.executar(
          {
            fornecedorId: 1,
            itens: [{ produtoId: 10, quantidade: "1", custoUnitario: "10.00" }],
            desconto: "11.00",
          },
          ATOR,
        ),
      ).rejects.toBeInstanceOf(DescontoCompraInvalidoError);
      await expect(
        criar.executar(
          {
            fornecedorId: 1,
            itens: [{ produtoId: 10, quantidade: "1", custoUnitario: "10.00" }],
            desconto: "-1.00",
          },
          ATOR,
        ),
      ).rejects.toBeInstanceOf(ValorInvalidoError);
    });

    it("recusa número de compra duplicado", async () => {
      await criarCompra({ numero: "NF-9" });
      await expect(criarCompra({ numero: "NF-9" })).rejects.toBeInstanceOf(
        NumeroCompraDuplicadoError,
      );
    });

    it("é idempotente na criação com a mesma chave e payload", async () => {
      const input = {
        fornecedorId: 1,
        itens: [{ produtoId: 10, quantidade: "1", custoUnitario: "10.00" }],
      };
      const primeira = await criar.executar(input, {
        ...ATOR,
        chaveIdempotencia: "criar-1",
      });
      const segunda = await criar.executar(input, {
        ...ATOR,
        chaveIdempotencia: "criar-1",
      });

      expect(segunda).toEqual(primeira);
      expect((await listar.executar()).meta.total).toBe(1);

      await expect(
        criar.executar(
          { ...input, observacoes: "outro payload" },
          { ...ATOR, chaveIdempotencia: "criar-1" },
        ),
      ).rejects.toBeInstanceOf(IdempotenciaConflitoError);
    });
  });

  describe("listagem e busca", () => {
    it("filtra por período, fornecedor, status e pagina", async () => {
      referencias.adicionarFornecedor({ id: 3, razaoSocial: "Outro Fornecedor" });
      const primeira = await criarCompra();
      await criarCompra({ fornecedorId: 3, numero: "NF-3" });
      await cancelar.executar(
        primeira.id,
        { motivo: "Desistiu do pedido" },
        ATOR,
      );

      expect((await listar.executar({ fornecedorId: 3 })).meta.total).toBe(1);
      expect((await listar.executar({ status: "CANCELADA" })).meta.total).toBe(1);
      expect(
        (
          await listar.executar({
            de: AGORA.toISOString(),
            ate: AGORA.toISOString(),
          })
        ).meta.total,
      ).toBe(2);
      const pagina = await listar.executar({ page: 1, limit: 1 });
      expect(pagina.itens).toHaveLength(1);
      expect(pagina.meta).toMatchObject({ page: 1, limit: 1, total: 2, totalPages: 2 });

      await expect(
        listar.executar({
          de: new Date(AGORA.getTime() + 1000).toISOString(),
          ate: AGORA.toISOString(),
        }),
      ).rejects.toBeInstanceOf(ValorInvalidoError);
    });

    it("devolve 404 de domínio quando a compra não existe", async () => {
      await expect(buscar.executar(999)).rejects.toBeInstanceOf(
        CompraNaoEncontradaError,
      );
    });
  });

  describe("edição", () => {
    it("edita fornecedor, itens, desconto, acréscimo e observações enquanto PENDENTE", async () => {
      const compra = await criarCompra();
      referencias.adicionarFornecedor({ id: 3, razaoSocial: "Novo Fornecedor" });

      const atualizada = await atualizar.executar(compra.id, {
        fornecedorId: 3,
        itens: [{ produtoId: 11, quantidade: "2.000", custoUnitario: "5.00" }],
        desconto: "1.00",
        acrescimo: "0.50",
        observacoes: "Alterada",
      });

      expect(atualizada).toMatchObject({
        fornecedorId: 3,
        valorTotal: "9.50",
        desconto: "1.00",
        acrescimo: "0.50",
        observacoes: "Alterada",
      });
      expect(atualizada.itens).toHaveLength(1);
      expect(atualizada.itens[0]).toMatchObject({
        produtoId: 11,
        quantidade: "2.000",
        custoUnitario: "5.00",
        subtotal: "10.00",
      });
    });

    it("bloqueia itens e valores financeiros após o primeiro recebimento, mas permite observações", async () => {
      const compra = await criarCompra();
      const itemId = compra.itens[0].id;
      await receber.executar(
        compra.id,
        { itens: [{ itemCompraId: itemId, quantidade: "1.000" }] },
        ATOR,
      );

      await expect(
        atualizar.executar(compra.id, { desconto: "1.00" }),
      ).rejects.toBeInstanceOf(CompraComRecebimentoNaoEditavelError);
      await expect(
        atualizar.executar(compra.id, {
          itens: [{ produtoId: 10, quantidade: "1", custoUnitario: "10.00" }],
        }),
      ).rejects.toBeInstanceOf(CompraComRecebimentoNaoEditavelError);

      const soObservacoes = await atualizar.executar(compra.id, {
        observacoes: "Ainda editável",
      });
      expect(soObservacoes.observacoes).toBe("Ainda editável");
    });

    it("bloqueia qualquer edição após RECEBIDA ou CANCELADA", async () => {
      const recebida = await criarCompra();
      await receber.executar(
        recebida.id,
        {
          itens: recebida.itens.map((item) => ({
            itemCompraId: item.id,
            quantidade: item.quantidade,
          })),
        },
        ATOR,
      );
      await expect(
        atualizar.executar(recebida.id, { observacoes: "x" }),
      ).rejects.toBeInstanceOf(CompraNaoEditavelError);

      const cancelada = await criarCompra({ numero: "NF-C" });
      await cancelar.executar(
        cancelada.id,
        { motivo: "Sem estoque" },
        ATOR,
      );
      await expect(
        atualizar.executar(cancelada.id, { observacoes: "x" }),
      ).rejects.toBeInstanceOf(CompraNaoEditavelError);
    });

    it("recusa produto inativo na edição e corpo vazio", async () => {
      const compra = await criarCompra();
      await expect(
        atualizar.executar(compra.id, {
          itens: [{ produtoId: 12, quantidade: "1", custoUnitario: "10.00" }],
        }),
      ).rejects.toBeInstanceOf(ProdutoInativoCompraError);
      await expect(atualizar.executar(compra.id, {})).rejects.toBeInstanceOf(
        ValorInvalidoError,
      );
    });
  });

  describe("recebimento", () => {
    it("recebe parcialmente, preserva status PENDENTE e completa em outra operação", async () => {
      const compra = await criarCompra();
      const [itemUnidade, itemPeso] = compra.itens;

      const parcial = await receber.executar(
        compra.id,
        { itens: [{ itemCompraId: itemUnidade.id, quantidade: "1.000" }] },
        ATOR,
      );
      expect(parcial).toMatchObject({
        compraId: compra.id,
        usuarioId: ATOR.usuarioId,
        dataRecebimento: AGORA.toISOString(),
      });
      expect(parcial.itens).toEqual([
        expect.objectContaining({
          itemCompraId: itemUnidade.id,
          produtoId: 10,
          quantidade: "1.000",
          custoUnitario: "10.00",
        }),
      ]);

      const aposParcial = await buscar.executar(compra.id);
      expect(aposParcial.status).toBe("PENDENTE");
      expect(aposParcial.dataRecebimento).toBeNull();
      expect(aposParcial.itens[0].quantidadeRecebida).toBe("1.000");
      expect(aposParcial.itens[1].quantidadeRecebida).toBe("0.000");

      const final = await receber.executar(
        compra.id,
        {
          itens: [
            { itemCompraId: itemUnidade.id, quantidade: "1.000" },
            { itemCompraId: itemPeso.id, quantidade: "1.500" },
          ],
        },
        ATOR,
      );
      expect(final.itens).toHaveLength(2);

      const completa = await buscar.executar(compra.id);
      expect(completa.status).toBe("RECEBIDA");
      expect(completa.dataRecebimento).toBe(AGORA.toISOString());
      expect(completa.itens[0].quantidadeRecebida).toBe("2.000");
      expect(completa.itens[1].quantidadeRecebida).toBe("1.500");

      const historico = await listarRecebimentos.executar(compra.id);
      expect(historico.meta).toMatchObject({ total: 2, totalPages: 1 });
      expect(historico.itens).toHaveLength(2);
      expect(repositorio.movimentacoes).toHaveLength(3);
      expect(repositorio.movimentacoes[0]).toMatchObject({
        compraId: compra.id,
        produtoId: 10,
        quantidade: "1.000",
        custoUnitario: "10.00",
      });
    });

    it("recusa quantidade acima da comprada, item inválido, duplicado ou lista vazia", async () => {
      const compra = await criarCompra();
      const itemId = compra.itens[0].id;

      await expect(
        receber.executar(
          compra.id,
          { itens: [{ itemCompraId: itemId, quantidade: "3.000" }] },
          ATOR,
        ),
      ).rejects.toBeInstanceOf(QuantidadeRecebidaExcedeCompraError);
      await expect(
        receber.executar(
          compra.id,
          { itens: [{ itemCompraId: 99999, quantidade: "1.000" }] },
          ATOR,
        ),
      ).rejects.toBeInstanceOf(ItemCompraNaoPertenceACompraError);
      await expect(
        receber.executar(
          compra.id,
          {
            itens: [
              { itemCompraId: itemId, quantidade: "1.000" },
              { itemCompraId: itemId, quantidade: "1.000" },
            ],
          },
          ATOR,
        ),
      ).rejects.toBeInstanceOf(RecebimentoItemDuplicadoError);
      await expect(
        receber.executar(compra.id, { itens: [] }, ATOR),
      ).rejects.toBeInstanceOf(RecebimentoSemItensError);
      await expect(
        receber.executar(
          compra.id,
          { itens: [{ itemCompraId: itemId, quantidade: "1.500" }] },
          ATOR,
        ),
      ).rejects.toBeInstanceOf(QuantidadeInvalidaError);
    });

    it("permite receber produto inativado depois da compra e bloqueia compra cancelada/recebida", async () => {
      const compra = await criarCompra();
      const paraCancelar = await criarCompra({ numero: "NF-CANCELADA" });
      referencias.desativarProduto(10);
      await receber.executar(
        compra.id,
        { itens: [{ itemCompraId: compra.itens[0].id, quantidade: "2.000" }] },
        ATOR,
      );
      const final = await receber.executar(
        compra.id,
        { itens: [{ itemCompraId: compra.itens[1].id, quantidade: "1.500" }] },
        ATOR,
      );
      expect(final.itens).toHaveLength(1);
      expect((await buscar.executar(compra.id)).status).toBe("RECEBIDA");
      await expect(
        receber.executar(
          compra.id,
          { itens: [{ itemCompraId: compra.itens[0].id, quantidade: "1.000" }] },
          ATOR,
        ),
      ).rejects.toBeInstanceOf(CompraJaRecebidaError);

      await cancelar.executar(
        paraCancelar.id,
        { motivo: "Cancelada antes de receber" },
        ATOR,
      );
      await expect(
        receber.executar(
          paraCancelar.id,
          {
            itens: [
              { itemCompraId: paraCancelar.itens[0].id, quantidade: "1.000" },
            ],
          },
          ATOR,
        ),
      ).rejects.toBeInstanceOf(CompraCanceladaNaoPodeSerRecebidaError);
    });

    it("não recebe de novo a compra já recebida", async () => {
      const compra = await criarCompra();
      const itens = compra.itens.map((item) => ({
        itemCompraId: item.id,
        quantidade: item.quantidade,
      }));
      await receber.executar(compra.id, { itens }, ATOR);
      await expect(
        receber.executar(compra.id, { itens }, ATOR),
      ).rejects.toBeInstanceOf(CompraJaRecebidaError);
    });

    it("é idempotente no recebimento e recusa mesma chave com payload diferente", async () => {
      const compra = await criarCompra();
      const input = {
        itens: [{ itemCompraId: compra.itens[0].id, quantidade: "1.000" }],
      };
      const contexto = { ...ATOR, chaveIdempotencia: "rec-1" };
      const primeira = await receber.executar(compra.id, input, contexto);
      const segunda = await receber.executar(compra.id, input, contexto);

      expect(segunda).toEqual(primeira);
      expect((await listarRecebimentos.executar(compra.id)).meta.total).toBe(1);
      expect(repositorio.movimentacoes).toHaveLength(1);

      await expect(
        receber.executar(
          compra.id,
          { itens: [{ itemCompraId: compra.itens[0].id, quantidade: "2.000" }] },
          contexto,
        ),
      ).rejects.toBeInstanceOf(IdempotenciaConflitoError);
    });
  });

  describe("cancelamento", () => {
    it("cancela compra PENDENTE com motivo obrigatório e preserva histórico", async () => {
      const compra = await criarCompra();
      const cancelada = await cancelar.executar(
        compra.id,
        { motivo: "  Fornecedor sem estoque  " },
        ATOR,
      );

      expect(cancelada).toMatchObject({
        status: "CANCELADA",
        motivoCancelamento: "Fornecedor sem estoque",
        canceladaEm: AGORA.toISOString(),
        canceladoPorId: ATOR.usuarioId,
        valorTotal: "26.00",
      });
      expect(cancelada.itens).toHaveLength(2);
    });

    it("exige motivo, recusa cancelar duas vezes, compra recebida ou com recebimento parcial", async () => {
      const compra = await criarCompra();
      await expect(
        cancelar.executar(compra.id, { motivo: "ab" }, ATOR),
      ).rejects.toBeInstanceOf(MotivoInvalidoError);

      const parcial = await criarCompra({ numero: "NF-P" });
      await receber.executar(
        parcial.id,
        { itens: [{ itemCompraId: parcial.itens[0].id, quantidade: "1.000" }] },
        ATOR,
      );
      await expect(
        cancelar.executar(parcial.id, { motivo: "Motivo válido" }, ATOR),
      ).rejects.toBeInstanceOf(CompraComRecebimentoNaoCancelavelError);

      const recebida = await criarCompra({ numero: "NF-R" });
      await receber.executar(
        recebida.id,
        {
          itens: recebida.itens.map((item) => ({
            itemCompraId: item.id,
            quantidade: item.quantidade,
          })),
        },
        ATOR,
      );
      await expect(
        cancelar.executar(recebida.id, { motivo: "Motivo válido" }, ATOR),
      ).rejects.toBeInstanceOf(CompraRecebidaNaoPodeSerCanceladaError);

      await cancelar.executar(compra.id, { motivo: "Motivo válido" }, ATOR);
      await expect(
        cancelar.executar(compra.id, { motivo: "Outro motivo" }, ATOR),
      ).rejects.toBeInstanceOf(CompraJaCanceladaError);
    });

    it("é idempotente no cancelamento com a mesma chave", async () => {
      const compra = await criarCompra();
      const contexto = { ...ATOR, chaveIdempotencia: "cancelar-1" };
      const primeira = await cancelar.executar(
        compra.id,
        { motivo: "Motivo válido" },
        contexto,
      );
      const segunda = await cancelar.executar(
        compra.id,
        { motivo: "Motivo válido" },
        contexto,
      );
      expect(segunda).toEqual(primeira);
      await expect(
        cancelar.executar(compra.id, { motivo: "Outro motivo" }, contexto),
      ).rejects.toBeInstanceOf(IdempotenciaConflitoError);
    });
  });

  describe("histórico de recebimentos", () => {
    it("lista vazio para compra existente e 404 para compra inexistente", async () => {
      const compra = await criarCompra();
      const vazio = await listarRecebimentos.executar(compra.id);
      expect(vazio.itens).toEqual([]);
      expect(vazio.meta).toEqual({ page: 1, limit: 20, total: 0, totalPages: 0 });

      await expect(listarRecebimentos.executar(999)).rejects.toBeInstanceOf(
        CompraNaoEncontradaError,
      );
    });
  });
});
