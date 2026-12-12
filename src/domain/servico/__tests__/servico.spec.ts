import { describe, expect, it } from "vitest";
import { AGORA } from "../../__tests__/tempo";
import {
  DadosObrigatoriosAusentesError,
  MotivoInvalidoError,
  NomeInvalidoError,
  PrecoInvalidoError,
} from "../../shared";
import {
  DescricaoServicoInvalidaError,
  DuracaoServicoInvalidaError,
  Servico,
  ServicoInativoError,
  ServicoJaAtivoError,
  ServicoJaInativoError,
  ehStatusServico,
} from "../index";
import type { ServicoCriacaoProps } from "../servico";

function umServico(props: Partial<ServicoCriacaoProps> = {}): Servico {
  return Servico.criar({
    id: "s1",
    nome: "Banho e tosa",
    descricao: "Banho completo com secagem e tosa higiênica",
    preco: 80,
    duracaoMinutos: 60,
    criadoEm: AGORA,
    ...props,
  });
}

describe("Servico", () => {
  it("deve criar serviço ativo quando os dados são válidos", () => {
    const servico = umServico({
      nome: "  Banho e tosa  ",
      descricao: "  Banho completo  ",
    });

    expect(servico.id).toBe("s1");
    expect(servico.nome).toBe("Banho e tosa");
    expect(servico.descricao).toBe("Banho completo");
    expect(servico.preco.valor).toBe(80);
    expect(servico.duracaoMinutos).toBe(60);
    expect(servico.ativo).toBe(true);
    expect(servico.atualizadoEm).toEqual(AGORA);
  });

  it("deve lançar DadosObrigatoriosAusentesError quando o nome está vazio", () => {
    expect(() => umServico({ nome: "  " })).toThrow(
      DadosObrigatoriosAusentesError,
    );
  });

  it("deve lançar NomeInvalidoError quando o nome tem um caractere", () => {
    expect(() => umServico({ nome: "B" })).toThrow(NomeInvalidoError);
  });

  it("deve lançar DescricaoServicoInvalidaError quando a descrição está ausente ou curta", () => {
    expect(() => umServico({ descricao: "  " })).toThrow(
      DescricaoServicoInvalidaError,
    );
    expect(() => umServico({ descricao: "ok" })).toThrow(
      DescricaoServicoInvalidaError,
    );
  });

  it("deve lançar PrecoInvalidoError quando o preço é negativo", () => {
    expect(() => umServico({ preco: -1 })).toThrow(PrecoInvalidoError);
  });

  it("deve lançar PrecoInvalidoError quando o preço tem mais de duas casas", () => {
    expect(() => umServico({ preco: 80.999 })).toThrow(PrecoInvalidoError);
  });

  it("deve lançar DuracaoServicoInvalidaError quando a duração não é inteira e positiva", () => {
    expect(() => umServico({ duracaoMinutos: 0 })).toThrow(
      DuracaoServicoInvalidaError,
    );
    expect(() => umServico({ duracaoMinutos: -30 })).toThrow(
      DuracaoServicoInvalidaError,
    );
    expect(() => umServico({ duracaoMinutos: 30.5 })).toThrow(
      DuracaoServicoInvalidaError,
    );
  });

  it("deve alterar o preço atual quando recebe valor válido", () => {
    const servico = umServico();
    const depois = new Date("2026-03-01T00:00:00.000Z");

    servico.alterarPreco(120.5, depois);

    expect(servico.preco.valor).toBe(120.5);
    expect(servico.atualizadoEm).toEqual(depois);
  });

  it("deve manter atualizadoEm quando o novo preço é igual ao atual", () => {
    const servico = umServico();
    const depois = new Date("2026-03-01T00:00:00.000Z");

    servico.alterarPreco(80, depois);

    expect(servico.preco.valor).toBe(80);
    expect(servico.atualizadoEm).toEqual(AGORA);
  });

  it("deve desativar serviço ativo quando recebe data e motivo", () => {
    const servico = umServico();

    servico.desativar(AGORA, "Serviço suspenso");

    expect(servico.status).toBe("INATIVO");
    expect(servico.ativo).toBe(false);
    expect(servico.desativadoEm).toEqual(AGORA);
    expect(servico.motivoDesativacao).toBe("Serviço suspenso");
  });

  it("deve lançar ServicoInativoError quando serviço inativo tenta ser agendado", () => {
    const servico = umServico();
    servico.desativar(AGORA);

    expect(servico.podeSerAgendado()).toBe(false);
    expect(() => servico.garantirAtivo()).toThrow(ServicoInativoError);
  });

  it("deve manter serviço ativo quando a desativação é rejeitada por motivo inválido", () => {
    const servico = umServico();
    const depois = new Date("2026-03-01T00:00:00.000Z");

    expect(() => servico.desativar(depois, "ab")).toThrow(
      MotivoInvalidoError,
    );
    expect(servico.ativo).toBe(true);
    expect(servico.desativadoEm).toBeNull();
    expect(servico.motivoDesativacao).toBeNull();
    expect(servico.atualizadoEm).toEqual(AGORA);

    servico.desativar(depois, "Suspenso");
    expect(servico.ativo).toBe(false);
  });

  it("deve lançar ServicoJaInativoError quando desativa duas vezes", () => {
    const servico = umServico();
    servico.desativar(AGORA);

    expect(() => servico.desativar(AGORA)).toThrow(ServicoJaInativoError);
  });

  it("deve reativar serviço inativo quando recebe data", () => {
    const servico = umServico();
    servico.desativar(AGORA, "Suspenso");

    servico.ativar(AGORA);

    expect(servico.ativo).toBe(true);
    expect(servico.desativadoEm).toBeNull();
    expect(servico.motivoDesativacao).toBeNull();
  });

  it("deve lançar ServicoJaAtivoError quando ativa serviço já ativo", () => {
    expect(() => umServico().ativar(AGORA)).toThrow(ServicoJaAtivoError);
  });

  it("deve reconhecer status válidos quando usa a guarda", () => {
    expect(ehStatusServico("ATIVO")).toBe(true);
    expect(ehStatusServico("INATIVO")).toBe(true);
    expect(ehStatusServico("SUSPENSO")).toBe(false);
  });

  it("deve reconstituir serviço sem reexecutar regras de criação", () => {
    const servico = Servico.reconstituir({
      id: "s9",
      nome: "",
      descricao: "",
      preco: -10,
      duracaoMinutos: 0,
      status: "INATIVO",
      criadoEm: AGORA,
      atualizadoEm: AGORA,
      desativadoEm: AGORA,
      motivoDesativacao: "Bloqueio",
    });

    expect(servico.ativo).toBe(false);
    expect(servico.nome).toBe("");
    expect(servico.descricao).toBe("");
    expect(servico.preco.valor).toBe(-10);
    expect(servico.duracaoMinutos).toBe(0);
  });
});
