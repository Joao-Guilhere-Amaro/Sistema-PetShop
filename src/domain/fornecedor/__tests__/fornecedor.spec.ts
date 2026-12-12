import { describe, expect, it } from "vitest";
import {
  AGORA,
  FakeFornecedorRepository,
  FakeProdutoRepository,
} from "../../__tests__/fakes";
import {
  CnpjInvalidoError,
  DadosObrigatoriosAusentesError,
  EmailInvalidoError,
  IdentificadorInvalidoError,
  MotivoInvalidoError,
  TelefoneInvalidoError,
} from "../../shared";
import { Produto } from "../../produto/produto";
import type { UnidadeMedida } from "../../produto/unidade-medida";
import {
  Fornecedor,
  FornecedorInativoError,
  FornecedorJaAtivoError,
  FornecedorJaInativoError,
  VinculoProdutoFornecedor,
  ehStatusFornecedor,
} from "../index";
import { ProdutoNaoEncontradoError } from "../../produto/errors";
import { FornecedorNaoEncontradoError } from "../errors";
import type { FornecedorCriacaoProps } from "../fornecedor";
import { VincularProdutoAoFornecedorService } from "../../services";

function umFornecedor(
  props: Partial<FornecedorCriacaoProps> = {},
): Fornecedor {
  return Fornecedor.criar({
    id: "f1",
    razaoSocial: "Distribuidora Pet Ltda",
    nomeFantasia: "Distribuidora Pet",
    cnpj: "11.222.333/0001-81",
    email: "contato@distribuidora.com",
    telefone: "81999999999",
    criadoEm: AGORA,
    ...props,
  });
}

function umProduto(unidade: UnidadeMedida = "QUILOGRAMA"): Produto {
  return Produto.criar({
    id: "p1",
    nome: "Ração",
    unidade,
    precoCusto: 10,
    precoVenda: 20,
    criadoEm: AGORA,
  });
}

describe("Fornecedor", () => {
  it("deve criar fornecedor ativo quando identificação e contatos são válidos", () => {
    const fornecedor = umFornecedor({
      razaoSocial: "  Distribuidora Pet Ltda  ",
      nomeFantasia: "  Distribuidora Pet  ",
      email: " CONTATO@DISTRIBUIDORA.COM ",
    });

    expect(fornecedor.razaoSocial).toBe("Distribuidora Pet Ltda");
    expect(fornecedor.nomeFantasia).toBe("Distribuidora Pet");
    expect(fornecedor.cnpj.valor).toBe("11222333000181");
    expect(fornecedor.email?.valor).toBe("contato@distribuidora.com");
    expect(fornecedor.telefone?.valor).toBe("81999999999");
    expect(fornecedor.ativo).toBe(true);
  });

  it("deve lançar CnpjInvalidoError quando o CNPJ é inválido", () => {
    expect(() => umFornecedor({ cnpj: "11222333000180" })).toThrow(
      CnpjInvalidoError,
    );
  });

  it("deve lançar DadosObrigatoriosAusentesError quando a razão social está vazia", () => {
    expect(() => umFornecedor({ razaoSocial: "  " })).toThrow(
      DadosObrigatoriosAusentesError,
    );
  });

  it("deve lançar EmailInvalidoError quando o e-mail é inválido", () => {
    expect(() => umFornecedor({ email: "fornecedor.com" })).toThrow(
      EmailInvalidoError,
    );
  });

  it("deve lançar TelefoneInvalidoError quando o telefone é inválido", () => {
    expect(() => umFornecedor({ telefone: "123" })).toThrow(
      TelefoneInvalidoError,
    );
  });

  it("deve bloquear novas compras quando o fornecedor está inativo", () => {
    const fornecedor = umFornecedor();
    fornecedor.desativar(AGORA, "Suspenso");

    expect(fornecedor.podeSerUsadoEmCompra()).toBe(false);
    expect(() => fornecedor.garantirAtivo()).toThrow(FornecedorInativoError);
  });

  it("deve preservar dados históricos quando o fornecedor é desativado", () => {
    const fornecedor = umFornecedor();
    const razaoSocial = fornecedor.razaoSocial;
    const cnpj = fornecedor.cnpj.valor;
    const email = fornecedor.email?.valor;
    const telefone = fornecedor.telefone?.valor;

    fornecedor.desativar(AGORA, "Suspenso");

    expect(fornecedor.razaoSocial).toBe(razaoSocial);
    expect(fornecedor.cnpj.valor).toBe(cnpj);
    expect(fornecedor.email?.valor).toBe(email);
    expect(fornecedor.telefone?.valor).toBe(telefone);
  });

  it("deve manter fornecedor ativo quando a desativação é rejeitada por motivo curto", () => {
    const fornecedor = umFornecedor();
    const depois = new Date("2026-03-01T00:00:00.000Z");

    expect(() => fornecedor.desativar(depois, "ab")).toThrow(
      MotivoInvalidoError,
    );
    expect(fornecedor.ativo).toBe(true);
    expect(fornecedor.desativadoEm).toBeNull();
    expect(fornecedor.atualizadoEm).toEqual(AGORA);
  });

  it("deve reativar fornecedor inativo quando recebe data", () => {
    const fornecedor = umFornecedor();
    fornecedor.desativar(AGORA, "Suspenso");

    fornecedor.ativar(AGORA);

    expect(fornecedor.ativo).toBe(true);
    expect(fornecedor.desativadoEm).toBeNull();
    expect(fornecedor.motivoDesativacao).toBeNull();
  });

  it("deve lançar erros de transição quando desativa duas vezes ou ativa já ativo", () => {
    const fornecedor = umFornecedor();
    fornecedor.desativar(AGORA);
    expect(() => fornecedor.desativar(AGORA)).toThrow(
      FornecedorJaInativoError,
    );
    expect(() => umFornecedor().ativar(AGORA)).toThrow(FornecedorJaAtivoError);
  });

  it("deve reconhecer status válidos quando usa a guarda", () => {
    expect(ehStatusFornecedor("ATIVO")).toBe(true);
    expect(ehStatusFornecedor("INATIVO")).toBe(true);
    expect(ehStatusFornecedor("BLOQUEADO")).toBe(false);
  });

  it("deve reconstituir fornecedor sem reexecutar regras de criação", () => {
    const fornecedor = Fornecedor.reconstituir({
      id: "f9",
      razaoSocial: "",
      nomeFantasia: null,
      cnpj: "00000000000000",
      email: "invalido",
      telefone: "123",
      status: "INATIVO",
      criadoEm: AGORA,
      atualizadoEm: AGORA,
      desativadoEm: AGORA,
      motivoDesativacao: "Bloqueio",
    });

    expect(fornecedor.ativo).toBe(false);
    expect(fornecedor.razaoSocial).toBe("");
    expect(fornecedor.cnpj.valor).toBe("00000000000000");
    expect(fornecedor.email?.valor).toBe("invalido");
  });
});

describe("VinculoProdutoFornecedor", () => {
  it("deve criar associação válida quando produto e fornecedor são identificados", () => {
    const vinculo = VinculoProdutoFornecedor.criar({
      produtoId: "p1",
      fornecedorId: "f1",
    });

    expect(vinculo.produtoId).toBe("p1");
    expect(vinculo.fornecedorId).toBe("f1");
    expect(Object.isFrozen(vinculo)).toBe(true);
    expect(
      vinculo.equals(
        VinculoProdutoFornecedor.criar({
          produtoId: "p1",
          fornecedorId: "f1",
        }),
      ),
    ).toBe(true);
  });

  it("deve lançar IdentificadorInvalidoError quando o identificador do vínculo está vazio", () => {
    expect(() =>
      VinculoProdutoFornecedor.criar({ produtoId: "", fornecedorId: "f1" }),
    ).toThrow(IdentificadorInvalidoError);
  });
});

describe("VincularProdutoAoFornecedorService", () => {
  function criarServico(overrides: {
    produtos?: FakeProdutoRepository;
    fornecedores?: FakeFornecedorRepository;
  } = {}): VincularProdutoAoFornecedorService {
    return new VincularProdutoAoFornecedorService(
      overrides.produtos ?? new FakeProdutoRepository(umProduto()),
      overrides.fornecedores ??
        new FakeFornecedorRepository(umFornecedor()),
    );
  }

  it("deve vincular produto a fornecedor ativo quando ambos existem", async () => {
    const vinculo = await criarServico().executar({
      produtoId: "p1",
      fornecedorId: "f1",
    });

    expect(vinculo.produtoId).toBe("p1");
    expect(vinculo.fornecedorId).toBe("f1");
  });

  it("deve lançar FornecedorInativoError quando o fornecedor está inativo", async () => {
    const fornecedor = umFornecedor();
    fornecedor.desativar(AGORA, "Suspenso");
    const service = criarServico({
      fornecedores: new FakeFornecedorRepository(fornecedor),
    });

    await expect(
      service.executar({ produtoId: "p1", fornecedorId: "f1" }),
    ).rejects.toBeInstanceOf(FornecedorInativoError);
  });

  it("deve lançar ProdutoNaoEncontradoError quando o produto não existe", async () => {
    await expect(
      criarServico({ produtos: new FakeProdutoRepository() }).executar({
        produtoId: "p9",
        fornecedorId: "f1",
      }),
    ).rejects.toBeInstanceOf(ProdutoNaoEncontradoError);
  });

  it("deve lançar FornecedorNaoEncontradoError quando o fornecedor não existe", async () => {
    await expect(
      criarServico({ fornecedores: new FakeFornecedorRepository() }).executar({
        produtoId: "p1",
        fornecedorId: "f9",
      }),
    ).rejects.toBeInstanceOf(FornecedorNaoEncontradoError);
  });
});
