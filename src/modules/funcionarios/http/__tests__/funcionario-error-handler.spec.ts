import { describe, expect, it } from "vitest";

import {
  ComissaoInvalidaError,
  DataDesligamentoInvalidaError,
  FuncionarioNaoEncontradoError,
} from "../../../../domain/funcionario/errors";
import {
  CpfInvalidoError,
  NomeInvalidoError,
  TelefoneInvalidoError,
  ValorInvalidoError,
} from "../../../../domain/shared/errors";
import {
  FuncionarioAtivoComDesligamentoError,
  FuncionarioCpfDuplicadoError,
} from "../../domain/errors";
import { mapearErroFuncionario } from "../funcionario-error-handler";

describe("mapearErroFuncionario", () => {
  it("traduz funcionário inexistente em 404", () => {
    expect(mapearErroFuncionario(new FuncionarioNaoEncontradoError("9"))).toEqual({
      status: 404,
      code: "FUNCIONARIO_NAO_ENCONTRADO",
      message: "Funcionário não encontrado.",
    });
  });

  it("traduz CPF duplicado em 409 sem revelar de quem é", () => {
    const mapeado = mapearErroFuncionario(new FuncionarioCpfDuplicadoError());

    expect(mapeado).toEqual({
      status: 409,
      code: "FUNCIONARIO_CPF_DUPLICADO",
      message: "Já existe um funcionário com este CPF.",
    });
    expect(JSON.stringify(mapeado)).not.toContain("52998224725");
  });

  it("traduz erros de campo em 422 com details", () => {
    expect(mapearErroFuncionario(new CpfInvalidoError())).toMatchObject({
      status: 422,
      code: "VALIDATION_ERROR",
      details: [{ field: "cpf" }],
    });
    expect(mapearErroFuncionario(new TelefoneInvalidoError())).toMatchObject({
      details: [{ field: "telefone" }],
    });
    expect(mapearErroFuncionario(new ComissaoInvalidaError())).toMatchObject({
      details: [{ field: "comissao" }],
    });
    expect(
      mapearErroFuncionario(new DataDesligamentoInvalidaError()),
    ).toMatchObject({
      status: 422,
      details: [{ field: "desligamento" }],
    });
    expect(
      mapearErroFuncionario(new FuncionarioAtivoComDesligamentoError()),
    ).toMatchObject({
      status: 422,
      details: [{ field: "desligamento" }],
    });
    expect(mapearErroFuncionario(new NomeInvalidoError())).toMatchObject({
      details: [{ field: "nome" }],
    });
    expect(mapearErroFuncionario(new ValorInvalidoError("page"))).toMatchObject({
      details: [{ field: "page" }],
    });
  });

  it("traduz erro desconhecido em 500 sem detalhe técnico", () => {
    const mapeado = mapearErroFuncionario(
      new Error("SQLSTATE 23505 em Funcionario_cpf_key"),
    );

    expect(mapeado).toEqual({
      status: 500,
      code: "ERRO_INTERNO",
      message: "Erro interno.",
    });
    expect(JSON.stringify(mapeado)).not.toContain("SQLSTATE");
  });
});
