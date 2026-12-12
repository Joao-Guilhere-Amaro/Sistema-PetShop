import { describe, expect, it } from "vitest";

import { gerarDocumentoOpenApi } from "../document";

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

  it("registra as cinco rotas de Clientes", () => {
    expect(caminhos["/api/v1/clientes"]?.get).toBeDefined();
    expect(caminhos["/api/v1/clientes"]?.post).toBeDefined();
    expect(caminhos["/api/v1/clientes/{id}"]?.get).toBeDefined();
    expect(caminhos["/api/v1/clientes/{id}"]?.patch).toBeDefined();
    expect(caminhos["/api/v1/clientes/{id}/status"]?.patch).toBeDefined();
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
    ]) {
      expect(schemas[nome], nome).toBeDefined();
    }
  });

  it("documenta 400, 404, 409 e 422 no PATCH de cliente", () => {
    const respostas = caminhos["/api/v1/clientes/{id}"]?.patch?.responses ?? {};

    expect(respostas["400"]).toBeDefined();
    expect(respostas["404"]).toBeDefined();
    expect(respostas["409"]).toBeDefined();
    expect(respostas["422"]).toBeDefined();
  });

  it("inclui exemplos de sucesso e de erro", () => {
    const exemplo200 =
      caminhos["/api/v1/clientes/{id}"]?.get?.responses?.["200"]?.content?.[
        "application/json"
      ]?.example;
    const exemplo404 =
      caminhos["/api/v1/clientes/{id}"]?.get?.responses?.["404"]?.content?.[
        "application/json"
      ]?.example;

    expect(exemplo200?.data?.nome).toBe("Marina Souza");
    expect(exemplo404?.error?.code).toBe("CLIENTE_NAO_ENCONTRADO");
  });

  it("referencia o schema de resposta em vez de inlinar", () => {
    const schema200 =
      caminhos["/api/v1/clientes/{id}"]?.get?.responses?.["200"]?.content?.[
        "application/json"
      ]?.schema;

    expect(schema200?.$ref).toBe("#/components/schemas/RespostaCliente");
  });
});
