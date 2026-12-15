import { describe, expect, it } from "vitest";

import type { Principal } from "../../application/autenticacao";
import {
  AutoAlteracaoNaoPermitidaError,
  FuncionarioJaVinculadoError,
  SemPermissaoError,
  UltimoAdminError,
} from "../errors";
import {
  filtroDeFuncionarios,
  papeisAtribuiveisPor,
  podeGerenciarConta,
  podeVerFuncionario,
  validarAlteracaoDePapel,
  validarCriacaoDeUsuario,
  validarDesativacaoDeUsuario,
  validarEdicaoDeUsuario,
  validarReativacaoDeUsuario,
  validarVinculoDeFuncionario,
} from "../politicas";
import type { ContaDeUsuario } from "../politicas";

function ator(papel: Principal["papel"], usuarioId = 1): Principal {
  return { usuarioId, papel };
}

function conta(
  id: number,
  papel: ContaDeUsuario["papel"],
  ativo = true,
): ContaDeUsuario {
  return { id, papel, ativo };
}

describe("gestão de usuários", () => {
  it("ADMIN pode atribuir qualquer papel; GERENTE só os operacionais", () => {
    expect(papeisAtribuiveisPor(ator("ADMIN"))).toEqual([
      "ADMIN",
      "GERENTE",
      "ATENDENTE",
      "TOSADOR",
      "VETERINARIO",
    ]);
    expect(papeisAtribuiveisPor(ator("GERENTE"))).toEqual([
      "ATENDENTE",
      "TOSADOR",
      "VETERINARIO",
    ]);
    expect(papeisAtribuiveisPor(ator("ATENDENTE"))).toEqual([]);
  });

  it("GERENTE não administra conta ADMIN; ADMIN administra", () => {
    expect(podeGerenciarConta(ator("GERENTE"), conta(9, "ADMIN"))).toBe(false);
    expect(podeGerenciarConta(ator("ADMIN"), conta(9, "ADMIN"))).toBe(true);
    expect(podeGerenciarConta(ator("GERENTE"), conta(9, "ATENDENTE"))).toBe(
      true,
    );
    expect(podeGerenciarConta(ator("ATENDENTE"), conta(9, "ATENDENTE"))).toBe(
      false,
    );
  });

  it("valida a criação conforme o papel do ator e o papel do novo usuário", () => {
    expect(() => validarCriacaoDeUsuario(ator("ADMIN"), "ADMIN")).not.toThrow();
    expect(() =>
      validarCriacaoDeUsuario(ator("GERENTE"), "VETERINARIO"),
    ).not.toThrow();
    expect(() => validarCriacaoDeUsuario(ator("GERENTE"), "ADMIN")).toThrow(
      SemPermissaoError,
    );
    expect(() => validarCriacaoDeUsuario(ator("GERENTE"), "GERENTE")).toThrow(
      SemPermissaoError,
    );
    expect(() => validarCriacaoDeUsuario(ator("ATENDENTE"), "ATENDENTE")).toThrow(
      SemPermissaoError,
    );
  });

  it("GERENTE edita ATENDENTE/TOSADOR/VETERINARIO, mas não conta ADMIN", () => {
    const gerente = ator("GERENTE");

    expect(() =>
      validarAlteracaoDePapel(gerente, conta(2, "ATENDENTE"), "TOSADOR", 2),
    ).not.toThrow();

    expect(() =>
      validarAlteracaoDePapel(gerente, conta(2, "ADMIN"), "ATENDENTE", 2),
    ).toThrow(SemPermissaoError);

    expect(() =>
      validarAlteracaoDePapel(gerente, conta(2, "ATENDENTE"), "GERENTE", 2),
    ).toThrow(SemPermissaoError);
  });

  it("impede alterar o próprio papel", () => {
    expect(() =>
      validarAlteracaoDePapel(ator("ADMIN", 7), conta(7, "ADMIN"), "GERENTE", 2),
    ).toThrow(AutoAlteracaoNaoPermitidaError);
  });

  it("impede rebaixar o último ADMIN ativo", () => {
    expect(() =>
      validarAlteracaoDePapel(ator("ADMIN", 1), conta(2, "ADMIN"), "GERENTE", 1),
    ).toThrow(UltimoAdminError);

    expect(() =>
      validarAlteracaoDePapel(ator("ADMIN", 1), conta(2, "ADMIN"), "GERENTE", 2),
    ).not.toThrow();
  });

  it("impede desativar a si mesmo e o último ADMIN ativo", () => {
    expect(() =>
      validarDesativacaoDeUsuario(ator("ADMIN", 7), conta(7, "ADMIN"), 2),
    ).toThrow(AutoAlteracaoNaoPermitidaError);

    expect(() =>
      validarDesativacaoDeUsuario(ator("ADMIN", 1), conta(2, "ADMIN"), 1),
    ).toThrow(UltimoAdminError);

    // ADMIN já inativo não é contado como "último ADMIN ativo".
    expect(() =>
      validarDesativacaoDeUsuario(ator("ADMIN", 1), conta(2, "ADMIN", false), 0),
    ).not.toThrow();

    expect(() =>
      validarDesativacaoDeUsuario(ator("ADMIN", 1), conta(3, "ATENDENTE"), 1),
    ).not.toThrow();
  });

  it("GERENTE desativa contas não-ADMIN, mas nunca conta ADMIN", () => {
    expect(() =>
      validarDesativacaoDeUsuario(ator("GERENTE", 1), conta(3, "ATENDENTE"), 3),
    ).not.toThrow();

    expect(() =>
      validarDesativacaoDeUsuario(ator("GERENTE", 1), conta(2, "ADMIN"), 3),
    ).toThrow(SemPermissaoError);
  });

  it("edita nome/e-mail sem permitir que GERENTE toque conta ADMIN", () => {
    expect(() =>
      validarEdicaoDeUsuario(ator("ADMIN"), conta(9, "ADMIN")),
    ).not.toThrow();
    expect(() =>
      validarEdicaoDeUsuario(ator("GERENTE"), conta(9, "ATENDENTE")),
    ).not.toThrow();
    expect(() =>
      validarEdicaoDeUsuario(ator("GERENTE"), conta(9, "ADMIN")),
    ).toThrow(SemPermissaoError);
    expect(() =>
      validarEdicaoDeUsuario(ator("ATENDENTE"), conta(9, "ATENDENTE")),
    ).toThrow(SemPermissaoError);
  });

  it("reativa sem a restrição de autoalteração, mas mantém a de alvo", () => {
    expect(() =>
      validarReativacaoDeUsuario(ator("ADMIN", 7), conta(7, "ADMIN", false)),
    ).not.toThrow();
    expect(() =>
      validarReativacaoDeUsuario(ator("GERENTE", 1), conta(2, "ADMIN", false)),
    ).toThrow(SemPermissaoError);
    expect(() =>
      validarReativacaoDeUsuario(ator("GERENTE", 1), conta(3, "ATENDENTE", false)),
    ).not.toThrow();
  });
});

describe("funcionários", () => {
  it("TOSADOR e VETERINARIO só veem o próprio cadastro", () => {
    const tosador = ator("TOSADOR", 10);

    expect(podeVerFuncionario(tosador, { userId: 10 })).toBe(true);
    expect(podeVerFuncionario(tosador, { userId: 11 })).toBe(false);
    expect(podeVerFuncionario(tosador, { userId: null })).toBe(false);

    expect(podeVerFuncionario(ator("VETERINARIO", 20), { userId: 10 })).toBe(
      false,
    );
  });

  it("ATENDENTE/GERENTE/ADMIN leem qualquer cadastro", () => {
    for (const papel of ["ADMIN", "GERENTE", "ATENDENTE"] as const) {
      expect(podeVerFuncionario(ator(papel, 1), { userId: 99 })).toBe(true);
      expect(podeVerFuncionario(ator(papel, 1), { userId: null })).toBe(true);
    }
  });

  it("filtro da listagem acompanha o escopo do papel", () => {
    expect(filtroDeFuncionarios(ator("TOSADOR", 10))).toEqual({ userId: 10 });
    expect(filtroDeFuncionarios(ator("VETERINARIO", 20))).toEqual({
      userId: 20,
    });
    expect(filtroDeFuncionarios(ator("ATENDENTE", 1))).toBe("todos");
  });

  it("recusa vincular funcionário que já tem usuário", () => {
    expect(() =>
      validarVinculoDeFuncionario({ userId: 3 }),
    ).toThrow(FuncionarioJaVinculadoError);
    expect(() =>
      validarVinculoDeFuncionario({ userId: null }),
    ).not.toThrow();
  });
});
