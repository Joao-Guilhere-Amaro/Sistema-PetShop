import { describe, expect, it } from "vitest";
import { AGORA } from "../../__tests__/tempo";
import {
  DadosObrigatoriosAusentesError,
  DataInvalidaError,
  EmailInvalidoError,
  IdentificadorInvalidoError,
  MotivoInvalidoError,
} from "../../shared";
import {
  PapelInvalidoError,
  Usuario,
  UsuarioInativoError,
  UsuarioJaAtivoError,
  UsuarioJaInativoError,
} from "../index";
import type { Papel } from "../papel";
import type { UsuarioCriacaoProps } from "../usuario";

function umUsuario(props: Partial<UsuarioCriacaoProps> = {}): Usuario {
  return Usuario.criar({
    id: "u1",
    nome: "Ana Souza",
    email: "ana@pet.com",
    papel: "ATENDENTE",
    criadoEm: AGORA,
    ...props,
  });
}

describe("Usuario", () => {
  it("deve criar usuário ativo quando os dados são válidos", () => {
    const usuario = umUsuario({ nome: "  Ana Souza  ", email: " ANA@PET.COM " });

    expect(usuario.id).toBe("u1");
    expect(usuario.nome).toBe("Ana Souza");
    expect(usuario.email.valor).toBe("ana@pet.com");
    expect(usuario.papel).toBe("ATENDENTE");
    expect(usuario.ativo).toBe(true);
    expect(usuario.podeOperar()).toBe(true);
    expect(usuario.atualizadoEm).toEqual(AGORA);
  });

  it("deve lançar PapelInvalidoError quando o papel não é permitido", () => {
    expect(() => umUsuario({ papel: "SUPER_ADMIN" as Papel })).toThrow(
      PapelInvalidoError,
    );
  });

  it("deve lançar EmailInvalidoError quando o e-mail é inválido", () => {
    expect(() => umUsuario({ email: "ana.pet.com" })).toThrow(
      EmailInvalidoError,
    );
  });

  it("deve lançar DadosObrigatoriosAusentesError quando o nome está vazio", () => {
    expect(() => umUsuario({ nome: "  " })).toThrow(
      DadosObrigatoriosAusentesError,
    );
  });

  it("deve lançar IdentificadorInvalidoError quando o id está vazio", () => {
    expect(() => umUsuario({ id: " " })).toThrow(IdentificadorInvalidoError);
  });

  it("deve lançar DataInvalidaError quando a data de criação é inválida", () => {
    expect(() => umUsuario({ criadoEm: new Date("invalida") })).toThrow(
      DataInvalidaError,
    );
  });

  it("deve desativar usuário ativo quando recebe data e motivo", () => {
    const usuario = umUsuario();

    usuario.desativar(AGORA, "Desligamento do colaborador");

    expect(usuario.status).toBe("INATIVO");
    expect(usuario.ativo).toBe(false);
    expect(usuario.desativadoEm).toEqual(AGORA);
    expect(usuario.motivoDesativacao).toBe("Desligamento do colaborador");
    expect(usuario.atualizadoEm).toEqual(AGORA);
  });

  it("deve lançar UsuarioInativoError quando usuário inativo tenta operar", () => {
    const usuario = umUsuario();
    usuario.desativar(AGORA);

    expect(() => usuario.garantirPodeOperar()).toThrow(UsuarioInativoError);
    expect(usuario.podeOperar()).toBe(false);
  });

  it("deve lançar UsuarioJaInativoError quando desativa duas vezes", () => {
    const usuario = umUsuario();
    usuario.desativar(AGORA);

    expect(() => usuario.desativar(AGORA)).toThrow(UsuarioJaInativoError);
  });

  it("deve manter usuário ativo quando a desativação é rejeitada por motivo inválido", () => {
    const usuario = umUsuario();
    const depois = new Date("2026-03-01T00:00:00.000Z");

    expect(() => usuario.desativar(depois, "ab")).toThrow(
      MotivoInvalidoError,
    );
    expect(usuario.ativo).toBe(true);
    expect(usuario.desativadoEm).toBeNull();
    expect(usuario.motivoDesativacao).toBeNull();
    expect(usuario.atualizadoEm).toEqual(AGORA);

    usuario.desativar(depois, "Bloqueio");
    expect(usuario.ativo).toBe(false);
  });

  it("deve reativar usuário inativo quando recebe data", () => {
    const usuario = umUsuario();
    usuario.desativar(AGORA, "Férias");

    usuario.ativar(AGORA);

    expect(usuario.ativo).toBe(true);
    expect(usuario.desativadoEm).toBeNull();
    expect(usuario.motivoDesativacao).toBeNull();
  });

  it("deve lançar UsuarioJaAtivoError quando ativa usuário já ativo", () => {
    expect(() => umUsuario().ativar(AGORA)).toThrow(UsuarioJaAtivoError);
  });

  it("deve alterar papel quando usuário ativo recebe papel válido", () => {
    const usuario = umUsuario();

    usuario.alterarPapel("GERENTE", AGORA);

    expect(usuario.papel).toBe("GERENTE");
    expect(usuario.atualizadoEm).toEqual(AGORA);
  });

  it("deve manter atualizadoEm quando altera para o mesmo papel", () => {
    const usuario = umUsuario();
    const depois = new Date("2026-03-01T00:00:00.000Z");

    usuario.alterarPapel("ATENDENTE", depois);

    expect(usuario.papel).toBe("ATENDENTE");
    expect(usuario.atualizadoEm).toEqual(AGORA);
  });

  it("deve lançar PapelInvalidoError quando altera para papel inválido", () => {
    expect(() => umUsuario().alterarPapel("ROOT", AGORA)).toThrow(
      PapelInvalidoError,
    );
  });

  it("deve lançar UsuarioInativoError quando usuário inativo tenta alterar papel", () => {
    const usuario = umUsuario();
    usuario.desativar(AGORA);

    expect(() => usuario.alterarPapel("GERENTE", AGORA)).toThrow(
      UsuarioInativoError,
    );
  });

  it("deve manter dados originais quando reconstitui usuário inativo do banco", () => {
    const usuario = Usuario.reconstituir({
      id: "u9",
      nome: "",
      email: "email-invalido",
      papel: "ADMIN",
      status: "INATIVO",
      criadoEm: AGORA,
      atualizadoEm: AGORA,
      desativadoEm: AGORA,
      motivoDesativacao: "Bloqueio",
    });

    expect(usuario.ativo).toBe(false);
    expect(usuario.nome).toBe("");
    expect(usuario.email.valor).toBe("email-invalido");
    expect(usuario.desativadoEm).toEqual(AGORA);
  });
});
