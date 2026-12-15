import { describe, expect, it } from "vitest";

import { API_PREFIX } from "../../../../config/api";
import { gerarDocumentoOpenApi } from "../../../../openapi/document";

type Caminhos = Record<string, any>;

describe("OpenAPI de Empresa e configurações", () => {
  const documento = gerarDocumentoOpenApi();
  const caminhos = (documento.paths ?? {}) as Caminhos;
  const schemas = (documento.components?.schemas ?? {}) as Record<
    string,
    unknown
  >;

  it("registra as dez rotas do módulo", () => {
    expect(caminhos[`${API_PREFIX}/empresa`]?.get).toBeDefined();
    expect(caminhos[`${API_PREFIX}/empresa`]?.patch).toBeDefined();
    expect(caminhos[`${API_PREFIX}/configuracoes`]?.get).toBeDefined();
    expect(caminhos[`${API_PREFIX}/configuracoes`]?.patch).toBeDefined();
    expect(
      caminhos[`${API_PREFIX}/configuracoes/agendamento`]?.get,
    ).toBeDefined();
    expect(
      caminhos[`${API_PREFIX}/configuracoes/agendamento`]?.patch,
    ).toBeDefined();
    expect(caminhos[`${API_PREFIX}/configuracoes/recibo`]?.get).toBeDefined();
    expect(caminhos[`${API_PREFIX}/configuracoes/recibo`]?.patch).toBeDefined();
    expect(
      caminhos[`${API_PREFIX}/horarios-funcionamento`]?.get,
    ).toBeDefined();
    expect(
      caminhos[`${API_PREFIX}/horarios-funcionamento`]?.put,
    ).toBeDefined();
  });

  it("registra os componentes de saída e de erro", () => {
    for (const nome of [
      "EmpresaSaida",
      "ConfiguracaoSistemaSaida",
      "ConfiguracaoAgendamentoSaida",
      "ConfiguracaoReciboSaida",
      "HorarioFuncionamentoSaida",
      "RespostaEmpresa",
      "RespostaHorariosFuncionamento",
      "RespostaErro",
    ]) {
      expect(schemas[nome], nome).toBeDefined();
    }

    const codigoErro = schemas.CodigoErro as { enum?: string[] };
    expect(codigoErro.enum).toContain("EMPRESA_NAO_CONFIGURADA");
    expect(codigoErro.enum).toContain("CONFIGURACAO_NAO_ENCONTRADA");
  });

  it("documenta 404 e 422 nos endpoints de configuração", () => {
    const patchEmpresa =
      caminhos[`${API_PREFIX}/empresa`]?.patch?.responses ?? {};
    expect(patchEmpresa["400"]).toBeDefined();
    expect(patchEmpresa["404"]).toBeDefined();
    expect(patchEmpresa["422"]).toBeDefined();

    const putHorarios =
      caminhos[`${API_PREFIX}/horarios-funcionamento`]?.put?.responses ?? {};
    expect(putHorarios["400"]).toBeDefined();
    expect(putHorarios["422"]).toBeDefined();
  });
});
