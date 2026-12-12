import { describe, expect, it } from "vitest";
import { AGORA } from "../../__tests__/tempo";
import { CpfInvalidoError, MotivoInvalidoError } from "../../shared";
import {
  ComissaoInvalidaError,
  DataDesligamentoInvalidaError,
  Funcionario,
  FuncionarioDesligadoError,
  FuncionarioJaDesligadoError,
  FuncionarioJaPossuiUsuarioError,
} from "../index";
import type { FuncionarioCriacaoProps } from "../funcionario";
import { TelefoneInvalidoError } from "../../shared/errors";

function umFuncionario(
  props: Partial<FuncionarioCriacaoProps> = {},
): Funcionario {
  return Funcionario.criar({
    id: "f1",
    nome: "Bruno Lima",
    cpf: "52998224725",
    telefone: "81999999999",
    admissao: new Date("2025-01-10T00:00:00.000Z"),
    criadoEm: AGORA,
    ...props,
  });
}

describe("Funcionario", () => {
  it("deve criar funcionário ativo sem vínculo quando os dados são válidos", () => {
    const funcionario = umFuncionario({ comissao: 10 });

    expect(funcionario.ativo).toBe(true);
    expect(funcionario.status).toBe("ATIVO");
    expect(funcionario.usuarioId).toBeNull();
    expect(funcionario.comissao).toBe(10);
    expect(funcionario.cpf?.valor).toBe("52998224725");
    expect(funcionario.telefone?.valor).toBe("81999999999");
  });

  it("deve lançar ComissaoInvalidaError quando a comissão está fora do intervalo", () => {
    expect(() => umFuncionario({ comissao: -1 })).toThrow(
      ComissaoInvalidaError,
    );
    expect(() => umFuncionario({ comissao: 101 })).toThrow(
      ComissaoInvalidaError,
    );
    expect(() => umFuncionario({ comissao: Number.NaN })).toThrow(
      ComissaoInvalidaError,
    );
  });

  it("deve lançar CpfInvalidoError quando o CPF é inválido", () => {
    expect(() => umFuncionario({ cpf: "111.111.111-11" })).toThrow(
      CpfInvalidoError,
    );
  });

  it("deve lançar TelefoneInvalidoError quando o telefone é inválido", () => {
    expect(() => umFuncionario({ telefone: "123" })).toThrow(
      TelefoneInvalidoError,
    );
  });

  it("deve vincular usuário quando o funcionário ainda não possui vínculo", () => {
    const funcionario = umFuncionario();

    funcionario.vincularUsuario("u1", AGORA);

    expect(funcionario.usuarioId).toBe("u1");
    expect(funcionario.atualizadoEm).toEqual(AGORA);
  });

  it("deve lançar FuncionarioJaPossuiUsuarioError quando já existe vínculo", () => {
    const funcionario = umFuncionario();
    funcionario.vincularUsuario("u1", AGORA);

    expect(() => funcionario.vincularUsuario("u2", AGORA)).toThrow(
      FuncionarioJaPossuiUsuarioError,
    );
    expect(funcionario.usuarioId).toBe("u1");
  });

  it("deve desligar funcionário quando a data é posterior à admissão", () => {
    const funcionario = umFuncionario();

    funcionario.desligar(AGORA, "Rescisão");

    expect(funcionario.status).toBe("DESLIGADO");
    expect(funcionario.ativo).toBe(false);
    expect(funcionario.desligamento).toEqual(AGORA);
    expect(funcionario.motivoDesligamento).toBe("Rescisão");
  });

  it("deve lançar DataDesligamentoInvalidaError quando a data é anterior à admissão", () => {
    expect(() =>
      umFuncionario().desligar(new Date("2024-12-01T00:00:00.000Z")),
    ).toThrow(DataDesligamentoInvalidaError);
  });

  it("deve lançar FuncionarioJaDesligadoError quando desliga duas vezes", () => {
    const funcionario = umFuncionario();
    funcionario.desligar(AGORA);

    expect(() => funcionario.desligar(AGORA)).toThrow(
      FuncionarioJaDesligadoError,
    );
  });

  it("deve manter funcionário ativo quando o desligamento é rejeitado por motivo inválido", () => {
    const funcionario = umFuncionario();
    const depois = new Date("2026-03-01T00:00:00.000Z");

    expect(() => funcionario.desligar(depois, "ab")).toThrow(
      MotivoInvalidoError,
    );
    expect(funcionario.ativo).toBe(true);
    expect(funcionario.desligamento).toBeNull();
    expect(funcionario.motivoDesligamento).toBeNull();
    expect(funcionario.atualizadoEm).toEqual(AGORA);

    funcionario.desligar(depois, "Rescisão");
    expect(funcionario.ativo).toBe(false);
  });

  it("deve impedir atribuição quando o funcionário está desligado", () => {
    const funcionario = umFuncionario();
    funcionario.desligar(AGORA);

    expect(funcionario.podeSerAtribuido()).toBe(false);
    expect(() => funcionario.garantirAptoParaAtendimento()).toThrow(
      FuncionarioDesligadoError,
    );
  });

  it("deve reconstituir funcionário desligado quando hidrata do banco", () => {
    const funcionario = Funcionario.reconstituir({
      id: "f9",
      nome: "",
      cpf: "00000000000",
      cargo: null,
      telefone: null,
      comissao: 150,
      admissao: null,
      desligamento: AGORA,
      status: "DESLIGADO",
      usuarioId: "u9",
      criadoEm: AGORA,
      atualizadoEm: AGORA,
      motivoDesligamento: "Rescisão",
    });

    expect(funcionario.ativo).toBe(false);
    expect(funcionario.nome).toBe("");
    expect(funcionario.cpf?.valor).toBe("00000000000");
    expect(funcionario.comissao).toBe(150);
    expect(funcionario.usuarioId).toBe("u9");
  });
});
