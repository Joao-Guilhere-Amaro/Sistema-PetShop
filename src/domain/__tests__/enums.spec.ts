import { describe, expect, it } from "vitest";
import { PapelInvalidoError } from "../usuario/errors";
import {
  PAPEIS,
  ehPapel,
  validarPapel,
  validarTransicaoDePapel,
} from "../usuario/papel";
import {
  STATUS_USUARIO,
  ehStatusUsuario,
} from "../usuario/status-usuario";
import {
  STATUS_FUNCIONARIO,
  ehStatusFuncionario,
} from "../funcionario/status-funcionario";
import {
  STATUS_CLIENTE,
  ehStatusCliente,
} from "../cliente/status-cliente";
import { STATUS_ANIMAL, ehStatusAnimal } from "../animal/status-animal";

describe("Papel", () => {
  it("deve aceitar todos os papéis suportados quando valida", () => {
    for (const papel of PAPEIS) {
      expect(validarPapel(papel)).toBe(papel);
      expect(ehPapel(papel)).toBe(true);
    }
  });

  it("deve lançar PapelInvalidoError quando o papel é desconhecido", () => {
    expect(() => validarPapel("SUPER_ADMIN")).toThrow(PapelInvalidoError);
    expect(ehPapel("SUPER_ADMIN")).toBe(false);
  });

  it("deve permitir alteração para papel válido quando verifica a transição", () => {
    expect(validarTransicaoDePapel("ATENDENTE", "GERENTE")).toBe("GERENTE");
  });

  it("deve lançar PapelInvalidoError quando a transição aponta para papel inválido", () => {
    expect(() => validarTransicaoDePapel("ADMIN", "ROOT")).toThrow(
      PapelInvalidoError,
    );
  });
});

describe("Status", () => {
  it("deve reconhecer status válidos quando usa as guardas", () => {
    expect(ehStatusUsuario(STATUS_USUARIO.ATIVO)).toBe(true);
    expect(ehStatusFuncionario(STATUS_FUNCIONARIO.DESLIGADO)).toBe(true);
    expect(ehStatusCliente(STATUS_CLIENTE.INATIVO)).toBe(true);
    expect(ehStatusAnimal(STATUS_ANIMAL.ATIVO)).toBe(true);
  });

  it("deve rejeitar status desconhecido quando usa as guardas", () => {
    expect(ehStatusUsuario("SUSPENSO")).toBe(false);
    expect(ehStatusFuncionario("FERIAS")).toBe(false);
    expect(ehStatusCliente("BLOQUEADO")).toBe(false);
    expect(ehStatusAnimal("PERDIDO")).toBe(false);
  });
});
