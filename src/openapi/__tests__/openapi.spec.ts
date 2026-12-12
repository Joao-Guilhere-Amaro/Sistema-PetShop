import { describe, expect, it } from "vitest";

import { gerarDocumentoOpenApi } from "../document";

describe("documento OpenAPI", () => {
  it("gera OpenAPI 3.0.3 com info", () => {
    const documento = gerarDocumentoOpenApi();

    expect(documento.openapi).toBe("3.0.3");
    expect(documento.info.title).toBe("PetManager API");
  });

  it("começa sem rotas registradas", () => {
    const documento = gerarDocumentoOpenApi();

    expect(documento.paths ?? {}).toEqual({});
  });
});
