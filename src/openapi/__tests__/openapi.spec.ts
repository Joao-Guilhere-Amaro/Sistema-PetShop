import { describe, expect, it } from "vitest";

import { API_PREFIX } from "../../config/api";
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
});
