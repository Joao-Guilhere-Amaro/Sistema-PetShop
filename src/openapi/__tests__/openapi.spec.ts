import { describe, expect, it } from "vitest";

import { API_PREFIX } from "../../config/api";
import { ROTAS_PUBLICAS, gerarDocumentoOpenApi } from "../document";

type Caminhos = Record<string, any>;

describe("documento OpenAPI", () => {
  const documento = gerarDocumentoOpenApi();
  const caminhos = (documento.paths ?? {}) as Caminhos;
  const schemas = (documento.components?.schemas ?? {}) as Record<
    string,
    unknown
  >;

  it("gera OpenAPI 3.0.3 com info", () => {
    expect(documento.openapi).toBe("3.0.3");
    expect(documento.info.title).toBe("PetManager API");
  });

  it("declara o esquema bearerAuth", () => {
    const seguranca = (documento.components as any)?.securitySchemes
      ?.bearerAuth;

    expect(seguranca).toMatchObject({ type: "http", scheme: "bearer" });
  });

  it("exige bearer e documenta 401/403 em toda operação protegida", () => {
    const metodos = [
      "get",
      "post",
      "patch",
      "put",
      "delete",
      "head",
      "options",
    ] as const;
    let operacoes = 0;
    let publicas = 0;

    for (const [caminho, item] of Object.entries(caminhos)) {
      for (const metodo of metodos) {
        const operacao = (item as any)?.[metodo];
        if (!operacao) continue;

        operacoes += 1;

        if (ROTAS_PUBLICAS.has(caminho)) {
          publicas += 1;
          expect(operacao.security, `${metodo} ${caminho}`).toEqual([]);
          expect(
            operacao.responses?.["401"].content["application/json"].example
              .error.code,
            `${metodo} ${caminho}:401`,
          ).toBe("CREDENCIAIS_INVALIDAS");
          continue;
        }

        expect(operacao.security, `${metodo} ${caminho}`).toEqual([
          { bearerAuth: [] },
        ]);
        expect(operacao.responses?.["401"], `${metodo} ${caminho}:401`)
          .toBeDefined();
        expect(operacao.responses?.["403"], `${metodo} ${caminho}:403`)
          .toBeDefined();

        expect(
          operacao.responses["401"].content["application/json"].example.error
            .code,
          `${metodo} ${caminho}:401`,
        ).toBe("NAO_AUTENTICADO");
        expect(
          operacao.responses["403"].content["application/json"].example.error
            .code,
          `${metodo} ${caminho}:403`,
        ).toBe("SEM_PERMISSAO");
      }
    }

    expect(publicas).toBe(1);
    // 73 operações: login + 5 de Clientes + 6 de Animais + 4 de Serviços +
    // 5 de Funcionários + 6 de Usuários + Empresa/configurações/horários +
    // 5 de Fornecedores + 4 de Categorias + 6 de Produtos +
    // 13 de Agendamentos/bloqueios + 7 de Compras.
    expect(operacoes).toBe(73);
  });

  it("documenta o login como rota pública com token de saída", () => {
    const login = caminhos[`${API_PREFIX}/auth/login`]?.post;

    expect(login).toBeDefined();
    expect(login.security).toEqual([]);
    expect(login.responses?.["200"]?.content?.["application/json"]?.schema?.$ref)
      .toBe("#/components/schemas/RespostaLogin");
    expect(login.responses?.["400"]).toBeDefined();
    expect(login.responses?.["429"]).toBeDefined();
    expect(
      login.responses?.["429"]?.headers?.["Retry-After"],
    ).toBeDefined();
    expect(
      login.responses?.["429"]?.content?.["application/json"]?.example?.error
        ?.code,
    ).toBe("RATE_LIMITED");
    expect(
      login.responses?.["200"]?.content?.["application/json"]?.example?.data
        ?.token,
    ).toEqual(expect.any(String));
  });

  it("inclui os códigos de autorização no enum compartilhado", () => {
    const codigoErro = schemas.CodigoErro as { enum?: string[] };

    expect(codigoErro.enum).toContain("NAO_AUTENTICADO");
    expect(codigoErro.enum).toContain("CREDENCIAIS_INVALIDAS");
    expect(codigoErro.enum).toContain("RATE_LIMITED");
    expect(codigoErro.enum).toContain("SEM_PERMISSAO");
    expect(codigoErro.enum).toContain("ULTIMO_ADMIN");
    expect(codigoErro.enum).toContain("FUNCIONARIO_JA_VINCULADO");
  });

  it("registra as cinco rotas de Clientes", () => {
    expect(caminhos[`${API_PREFIX}/clientes`]?.get).toBeDefined();
    expect(caminhos[`${API_PREFIX}/clientes`]?.post).toBeDefined();
    expect(caminhos[`${API_PREFIX}/clientes/{id}`]?.get).toBeDefined();
    expect(caminhos[`${API_PREFIX}/clientes/{id}`]?.patch).toBeDefined();
    expect(caminhos[`${API_PREFIX}/clientes/{id}/status`]?.patch).toBeDefined();
  });

  it("registra as seis rotas de Animais", () => {
    expect(caminhos[`${API_PREFIX}/animais`]?.get).toBeDefined();
    expect(caminhos[`${API_PREFIX}/animais`]?.post).toBeDefined();
    expect(caminhos[`${API_PREFIX}/animais/{id}`]?.get).toBeDefined();
    expect(caminhos[`${API_PREFIX}/animais/{id}`]?.patch).toBeDefined();
    expect(caminhos[`${API_PREFIX}/animais/{id}/status`]?.patch).toBeDefined();
    expect(
      caminhos[`${API_PREFIX}/clientes/{id}/animais`]?.get,
    ).toBeDefined();
  });

  it("reutiliza componentes em vez de repetir as formas", () => {
    for (const nome of [
      "ClienteSaida",
      "MetaPaginacao",
      "RespostaCliente",
      "RespostaListaClientes",
      "RespostaStatusCliente",
      "RespostaErro",
      "DetalheErro",
      "CodigoErro",
      "AnimalSaida",
      "RespostaAnimal",
      "RespostaListaAnimais",
      "RespostaStatusAnimal",
    ]) {
      expect(schemas[nome], nome).toBeDefined();
    }
  });

  it("inclui os códigos de erro de Animais no enum compartilhado", () => {
    const codigoErro = schemas.CodigoErro as { enum?: string[] };

    expect(codigoErro.enum).toContain("ANIMAL_NAO_ENCONTRADO");
    expect(codigoErro.enum).toContain("ANIMAL_INATIVO");
  });

  it("documenta 400, 404 e 422 no PATCH de animal", () => {
    const respostas =
      caminhos[`${API_PREFIX}/animais/{id}`]?.patch?.responses ?? {};

    expect(respostas["400"]).toBeDefined();
    expect(respostas["404"]).toBeDefined();
    expect(respostas["422"]).toBeDefined();
  });

  it("inclui exemplo de animal e de erro", () => {
    const exemplo200 =
      caminhos[`${API_PREFIX}/animais/{id}`]?.get?.responses?.["200"]
        ?.content?.["application/json"]?.example;
    const exemplo404 =
      caminhos[`${API_PREFIX}/animais/{id}`]?.get?.responses?.["404"]
        ?.content?.["application/json"]?.example;

    expect(exemplo200?.data?.nome).toBe("Thor");
    expect(exemplo404?.error?.code).toBe("ANIMAL_NAO_ENCONTRADO");
  });

  it("documenta 400, 404, 409 e 422 no PATCH de cliente", () => {
    const respostas = caminhos[`${API_PREFIX}/clientes/{id}`]?.patch?.responses ?? {};

    expect(respostas["400"]).toBeDefined();
    expect(respostas["404"]).toBeDefined();
    expect(respostas["409"]).toBeDefined();
    expect(respostas["422"]).toBeDefined();
  });

  it("inclui exemplos de sucesso e de erro", () => {
    const exemplo200 =
      caminhos[`${API_PREFIX}/clientes/{id}`]?.get?.responses?.["200"]?.content?.[
        "application/json"
      ]?.example;
    const exemplo404 =
      caminhos[`${API_PREFIX}/clientes/{id}`]?.get?.responses?.["404"]?.content?.[
        "application/json"
      ]?.example;

    expect(exemplo200?.data?.nome).toBe("Marina Souza");
    expect(exemplo404?.error?.code).toBe("CLIENTE_NAO_ENCONTRADO");
  });

  it("referencia o schema de resposta em vez de inlinar", () => {
    const schema200 =
      caminhos[`${API_PREFIX}/clientes/{id}`]?.get?.responses?.["200"]?.content?.[
        "application/json"
      ]?.schema;

    expect(schema200?.$ref).toBe("#/components/schemas/RespostaCliente");
  });
  it("registra as cinco rotas de Serviços", () => {
    expect(caminhos[`${API_PREFIX}/servicos`]?.get).toBeDefined();
    expect(caminhos[`${API_PREFIX}/servicos`]?.post).toBeDefined();
    expect(caminhos[`${API_PREFIX}/servicos/{id}`]?.get).toBeDefined();
    expect(caminhos[`${API_PREFIX}/servicos/{id}`]?.patch).toBeDefined();
    expect(caminhos[`${API_PREFIX}/servicos/{id}/status`]?.patch).toBeDefined();
  });

  it("reutiliza os componentes de Serviços", () => {
    for (const nome of [
      "ServicoSaida",
      "AlterarStatusServicoSaida",
      "RespostaServico",
      "RespostaListaServicos",
      "RespostaStatusServico",
    ]) {
      expect(schemas[nome], nome).toBeDefined();
    }
  });

  it("inclui os códigos de erro de Serviços no enum compartilhado", () => {
    const codigoErro = schemas.CodigoErro as { enum?: string[] };

    expect(codigoErro.enum).toContain("SERVICO_NAO_ENCONTRADO");
    expect(codigoErro.enum).toContain("SERVICO_NOME_DUPLICADO");
    expect(codigoErro.enum).toContain("SERVICO_INATIVO");
  });

  it("documenta 400, 404, 409 e 422 no PATCH de serviço", () => {
    const respostas =
      caminhos[`${API_PREFIX}/servicos/{id}`]?.patch?.responses ?? {};

    expect(respostas["400"]).toBeDefined();
    expect(respostas["404"]).toBeDefined();
    expect(respostas["409"]).toBeDefined();
    expect(respostas["422"]).toBeDefined();
  });

  it("inclui exemplos de sucesso e de erro em Serviços", () => {
    const exemplo200 =
      caminhos[`${API_PREFIX}/servicos/{id}`]?.get?.responses?.["200"]?.content?.[
        "application/json"
      ]?.example;
    const exemplo404 =
      caminhos[`${API_PREFIX}/servicos/{id}`]?.get?.responses?.["404"]?.content?.[
        "application/json"
      ]?.example;

    expect(exemplo200?.data?.preco).toBe("90.00");
    expect(exemplo404?.error?.code).toBe("SERVICO_NAO_ENCONTRADO");
  });

  it("registra as cinco rotas de Fornecedores", () => {
    expect(caminhos[`${API_PREFIX}/fornecedores`]?.get).toBeDefined();
    expect(caminhos[`${API_PREFIX}/fornecedores`]?.post).toBeDefined();
    expect(caminhos[`${API_PREFIX}/fornecedores/{id}`]?.get).toBeDefined();
    expect(caminhos[`${API_PREFIX}/fornecedores/{id}`]?.patch).toBeDefined();
    expect(
      caminhos[`${API_PREFIX}/fornecedores/{id}/status`]?.patch,
    ).toBeDefined();
  });

  it("reutiliza os componentes de Fornecedores", () => {
    for (const nome of [
      "FornecedorSaida",
      "AlterarStatusFornecedorSaida",
      "RespostaFornecedor",
      "RespostaListaFornecedores",
      "RespostaStatusFornecedor",
    ]) {
      expect(schemas[nome], nome).toBeDefined();
    }
  });

  it("inclui os códigos de erro de Fornecedores no enum compartilhado", () => {
    const codigoErro = schemas.CodigoErro as { enum?: string[] };

    expect(codigoErro.enum).toContain("FORNECEDOR_NAO_ENCONTRADO");
    expect(codigoErro.enum).toContain("DOCUMENTO_DUPLICADO");
  });

  it("documenta 400, 404, 409 e 422 no PATCH de fornecedor", () => {
    const respostas =
      caminhos[`${API_PREFIX}/fornecedores/{id}`]?.patch?.responses ?? {};

    expect(respostas["400"]).toBeDefined();
    expect(respostas["404"]).toBeDefined();
    expect(respostas["409"]).toBeDefined();
    expect(respostas["422"]).toBeDefined();
  });

  it("registra as quatro rotas de Categorias e as seis de Produtos", () => {
    expect(caminhos[`${API_PREFIX}/categorias-produtos`]?.get).toBeDefined();
    expect(caminhos[`${API_PREFIX}/categorias-produtos`]?.post).toBeDefined();
    expect(
      caminhos[`${API_PREFIX}/categorias-produtos/{id}`]?.get,
    ).toBeDefined();
    expect(
      caminhos[`${API_PREFIX}/categorias-produtos/{id}`]?.patch,
    ).toBeDefined();

    expect(caminhos[`${API_PREFIX}/produtos`]?.get).toBeDefined();
    expect(caminhos[`${API_PREFIX}/produtos`]?.post).toBeDefined();
    expect(caminhos[`${API_PREFIX}/produtos/{id}`]?.get).toBeDefined();
    expect(caminhos[`${API_PREFIX}/produtos/{id}`]?.patch).toBeDefined();
    expect(
      caminhos[`${API_PREFIX}/produtos/{id}/status`]?.patch,
    ).toBeDefined();
    expect(
      caminhos[`${API_PREFIX}/produtos/{id}/movimentacoes`]?.get,
    ).toBeDefined();
    expect(
      caminhos[`${API_PREFIX}/produtos/{id}/fornecedores`],
    ).toBeUndefined();
  });

  it("reutiliza os componentes e códigos de erro de Categorias e Produtos", () => {
    for (const nome of [
      "CategoriaProdutoSaida",
      "RespostaCategoriaProduto",
      "RespostaListaCategoriasProdutos",
      "ProdutoSaida",
      "AlterarStatusProdutoSaida",
      "MovimentacaoEstoqueSaida",
      "RespostaProduto",
      "RespostaListaProdutos",
      "RespostaStatusProduto",
      "RespostaListaMovimentacoesProduto",
      "CategoriaResumoProduto",
      "FornecedorResumoProduto",
    ]) {
      expect(schemas[nome], nome).toBeDefined();
    }

    const codigoErro = schemas.CodigoErro as { enum?: string[] };
    for (const codigo of [
      "CATEGORIA_NAO_ENCONTRADA",
      "CATEGORIA_INATIVA",
      "CATEGORIA_NOME_DUPLICADO",
      "PRODUTO_NAO_ENCONTRADO",
      "PRODUTO_SKU_DUPLICADO",
      "PRODUTO_CODIGO_BARRAS_DUPLICADO",
      "PRODUTO_INATIVO",
      "FORNECEDOR_INATIVO",
    ]) {
      expect(codigoErro.enum, codigo).toContain(codigo);
    }
  });

  it("documenta 400, 404, 409 e 422 no PATCH de produto e o histórico de movimentações", () => {
    const patchProduto =
      caminhos[`${API_PREFIX}/produtos/{id}`]?.patch?.responses ?? {};
    expect(patchProduto["400"]).toBeDefined();
    expect(patchProduto["404"]).toBeDefined();
    expect(patchProduto["409"]).toBeDefined();
    expect(patchProduto["422"]).toBeDefined();

    const movimentacoes =
      caminhos[`${API_PREFIX}/produtos/{id}/movimentacoes`]?.get
        ?.responses ?? {};
    expect(movimentacoes["400"]).toBeDefined();
    expect(movimentacoes["404"]).toBeDefined();
    expect(movimentacoes["422"]).toBeDefined();
  });

  it("inclui exemplos de sucesso e de erro em Fornecedores", () => {
    const exemplo200 =
      caminhos[`${API_PREFIX}/fornecedores/{id}`]?.get?.responses?.["200"]
        ?.content?.["application/json"]?.example;
    const exemplo404 =
      caminhos[`${API_PREFIX}/fornecedores/{id}`]?.get?.responses?.["404"]
        ?.content?.["application/json"]?.example;

    expect(exemplo200?.data?.documento).toBe("11222333000181");
    expect(exemplo404?.error?.code).toBe("FORNECEDOR_NAO_ENCONTRADO");
  });

  it("registra as treze operações de Agendamentos e bloqueios", () => {
    expect(caminhos[`${API_PREFIX}/agendamentos`]?.get).toBeDefined();
    expect(caminhos[`${API_PREFIX}/agendamentos`]?.post).toBeDefined();
    expect(caminhos[`${API_PREFIX}/agendamentos/disponibilidade`]?.get).toBeDefined();
    expect(caminhos[`${API_PREFIX}/agendamentos/{id}`]?.get).toBeDefined();
    expect(caminhos[`${API_PREFIX}/agendamentos/{id}`]?.patch).toBeDefined();
    for (const sufixo of [
      "confirmacoes",
      "cancelamentos",
      "inicio",
      "conclusao",
      "nao-comparecimento",
    ]) {
      expect(
        caminhos[`${API_PREFIX}/agendamentos/{id}/${sufixo}`]?.post,
        sufixo,
      ).toBeDefined();
    }
    expect(caminhos[`${API_PREFIX}/bloqueios-agenda`]?.get).toBeDefined();
    expect(caminhos[`${API_PREFIX}/bloqueios-agenda`]?.post).toBeDefined();
    expect(caminhos[`${API_PREFIX}/bloqueios-agenda/{id}`]?.delete).toBeDefined();
  });

  it("inclui os componentes e códigos de Agendamentos", () => {
    for (const nome of [
      "AgendamentoSaida",
      "AgendamentoItemSaida",
      "HorarioDisponivelSaida",
      "BloqueioAgendaSaida",
      "RespostaAgendamento",
      "RespostaListaAgendamentos",
      "RespostaDisponibilidade",
      "RespostaBloqueioAgenda",
      "RespostaListaBloqueios",
      "RespostaRemocaoBloqueio",
    ]) {
      expect(schemas[nome], nome).toBeDefined();
    }
    const codigoErro = schemas.CodigoErro as { enum?: string[] };
    for (const codigo of [
      "AGENDAMENTO_NAO_ENCONTRADO",
      "AGENDAMENTO_CONFLITO_HORARIO",
      "AGENDAMENTO_STATUS_INVALIDO",
      "BLOQUEIO_NAO_ENCONTRADO",
      "BLOQUEIO_CONFLITO_HORARIO",
    ]) {
      expect(codigoErro.enum, codigo).toContain(codigo);
    }
  });

  it("documenta conflito/validação no PATCH de agendamento e exemplos", () => {
    const patch =
      caminhos[`${API_PREFIX}/agendamentos/{id}`]?.patch?.responses ?? {};
    expect(patch["400"]).toBeDefined();
    expect(patch["404"]).toBeDefined();
    expect(patch["409"]).toBeDefined();
    expect(patch["422"]).toBeDefined();
    const exemplo200 =
      caminhos[`${API_PREFIX}/agendamentos/{id}`]?.get?.responses?.["200"]
        ?.content?.["application/json"]?.example;
    expect(exemplo200?.data?.status).toBe("AGENDADO");
  });

  it("registra as sete operações de Compras", () => {
    expect(caminhos[`${API_PREFIX}/compras`]?.get).toBeDefined();
    expect(caminhos[`${API_PREFIX}/compras`]?.post).toBeDefined();
    expect(caminhos[`${API_PREFIX}/compras/{id}`]?.get).toBeDefined();
    expect(caminhos[`${API_PREFIX}/compras/{id}`]?.patch).toBeDefined();
    expect(
      caminhos[`${API_PREFIX}/compras/{id}/recebimentos`]?.post,
    ).toBeDefined();
    expect(
      caminhos[`${API_PREFIX}/compras/{id}/recebimentos`]?.get,
    ).toBeDefined();
    expect(
      caminhos[`${API_PREFIX}/compras/{id}/cancelamentos`]?.post,
    ).toBeDefined();
  });

  it("inclui os componentes e códigos de erro de Compras", () => {
    for (const nome of [
      "CompraResumoSaida",
      "CompraSaida",
      "CompraItemSaida",
      "FornecedorResumoCompra",
      "RecebimentoSaida",
      "RecebimentoItemSaida",
      "RespostaCompra",
      "RespostaListaCompras",
      "RespostaRecebimento",
      "RespostaListaRecebimentos",
    ]) {
      expect(schemas[nome], nome).toBeDefined();
    }
    const codigoErro = schemas.CodigoErro as { enum?: string[] };
    for (const codigo of [
      "COMPRA_NAO_ENCONTRADO",
      "COMPRA_NUMERO_DUPLICADO",
      "COMPRA_STATUS_CONFLITO",
      "ITEM_COMPRA_NAO_ENCONTRADO",
      "QUANTIDADE_RECEBIDA_EXCEDE_ITEM",
      "IDEMPOTENCIA_CONFLITO",
    ]) {
      expect(codigoErro.enum, codigo).toContain(codigo);
    }
  });

  it("documenta 400, 404, 409 e 422 no PATCH de compra e exemplos", () => {
    const patch =
      caminhos[`${API_PREFIX}/compras/{id}`]?.patch?.responses ?? {};
    expect(patch["400"]).toBeDefined();
    expect(patch["404"]).toBeDefined();
    expect(patch["409"]).toBeDefined();
    expect(patch["422"]).toBeDefined();

    const exemplo200 =
      caminhos[`${API_PREFIX}/compras/{id}`]?.get?.responses?.["200"]
        ?.content?.["application/json"]?.example;
    const exemplo404 =
      caminhos[`${API_PREFIX}/compras/{id}`]?.get?.responses?.["404"]
        ?.content?.["application/json"]?.example;
    expect(exemplo200?.data?.valorTotal).toBe("250.00");
    expect(exemplo404?.error?.code).toBe("COMPRA_NAO_ENCONTRADO");
  });

});
