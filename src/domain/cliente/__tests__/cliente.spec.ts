import { describe, expect, it } from "vitest";
import { AGORA } from "../../__tests__/tempo";
import {
  CpfInvalidoError,
  DadosObrigatoriosAusentesError,
  EmailInvalidoError,
  MotivoInvalidoError,
  TelefoneInvalidoError,
} from "../../shared";
import {
  Cliente,
  ClienteInativoError,
  ClienteJaAtivoError,
  ClienteJaInativoError,
} from "../index";
import type { ClienteCriacaoProps } from "../cliente";

function umCliente(props: Partial<ClienteCriacaoProps> = {}): Cliente {
  return Cliente.criar({
    id: "c1",
    nome: "Carla Dias",
    cpf: "52998224725",
    email: "carla@pet.com",
    telefone: "81999999999",
    criadoEm: AGORA,
    ...props,
  });
}

describe("Cliente", () => {
  it("deve criar cliente ativo quando os dados obrigatórios são válidos", () => {
    const cliente = umCliente({ nome: "  Carla Dias  ", email: " CARLA@PET.COM " });

    expect(cliente.ativo).toBe(true);
    expect(cliente.nome).toBe("Carla Dias");
    expect(cliente.cpf.valor).toBe("52998224725");
    expect(cliente.email?.valor).toBe("carla@pet.com");
    expect(cliente.telefone.valor).toBe("81999999999");
  });

  it("deve lançar DadosObrigatoriosAusentesError quando o nome está ausente", () => {
    expect(() => umCliente({ nome: "  " })).toThrow(
      DadosObrigatoriosAusentesError,
    );
  });

  it("deve lançar CpfInvalidoError quando o CPF está ausente", () => {
    expect(() =>
      umCliente({ cpf: undefined as unknown as string }),
    ).toThrow(CpfInvalidoError);
  });

  it("deve lançar TelefoneInvalidoError quando o telefone está ausente", () => {
    expect(() =>
      umCliente({ telefone: undefined as unknown as string }),
    ).toThrow(TelefoneInvalidoError);
  });

  it("deve lançar EmailInvalidoError quando o e-mail informado é inválido", () => {
    expect(() => umCliente({ email: "carla.pet.com" })).toThrow(
      EmailInvalidoError,
    );
  });

  it("deve desativar cliente ativo quando recebe data e motivo", () => {
    const cliente = umCliente();

    cliente.desativar(AGORA, "Solicitação do tutor");

    expect(cliente.status).toBe("INATIVO");
    expect(cliente.ativo).toBe(false);
    expect(cliente.desativadoEm).toEqual(AGORA);
    expect(cliente.motivoDesativacao).toBe("Solicitação do tutor");
  });

  it("deve lançar ClienteInativoError quando cliente inativo tenta iniciar operação", () => {
    const cliente = umCliente();
    cliente.desativar(AGORA);

    expect(cliente.podeIniciarOperacao()).toBe(false);
    expect(() => cliente.garantirAtivo()).toThrow(ClienteInativoError);
  });

  it("deve preservar os dados cadastrais quando desativa o cliente", () => {
    const cliente = umCliente();
    const nome = cliente.nome;
    const cpf = cliente.cpf.valor;
    const email = cliente.email?.valor;
    const telefone = cliente.telefone.valor;
    const criadoEm = cliente.criadoEm;

    cliente.desativar(AGORA, "Inadimplência");

    expect(cliente.nome).toBe(nome);
    expect(cliente.cpf.valor).toBe(cpf);
    expect(cliente.email?.valor).toBe(email);
    expect(cliente.telefone.valor).toBe(telefone);
    expect(cliente.criadoEm).toEqual(criadoEm);
  });

  it("deve lançar ClienteJaInativoError quando desativa duas vezes", () => {
    const cliente = umCliente();
    cliente.desativar(AGORA);

    expect(() => cliente.desativar(AGORA)).toThrow(ClienteJaInativoError);
  });

  it("deve manter cliente ativo quando a desativação é rejeitada por motivo inválido", () => {
    const cliente = umCliente();
    const depois = new Date("2026-03-01T00:00:00.000Z");

    expect(() => cliente.desativar(depois, "ab")).toThrow(
      MotivoInvalidoError,
    );
    expect(cliente.ativo).toBe(true);
    expect(cliente.desativadoEm).toBeNull();
    expect(cliente.motivoDesativacao).toBeNull();
    expect(cliente.atualizadoEm).toEqual(AGORA);

    cliente.desativar(depois, "Bloqueio");
    expect(cliente.ativo).toBe(false);
  });

  it("deve reativar cliente inativo quando recebe data", () => {
    const cliente = umCliente();
    cliente.desativar(AGORA, "Inadimplência");

    cliente.ativar(AGORA);

    expect(cliente.ativo).toBe(true);
    expect(cliente.desativadoEm).toBeNull();
    expect(cliente.motivoDesativacao).toBeNull();
  });

  it("deve lançar ClienteJaAtivoError quando ativa cliente já ativo", () => {
    expect(() => umCliente().ativar(AGORA)).toThrow(ClienteJaAtivoError);
  });

  it("deve reconstituir cliente inativo do banco sem reexecutar regras de criação", () => {
    const cliente = Cliente.reconstituir({
      id: "c9",
      nome: "",
      cpf: "00000000000",
      email: "email-invalido",
      telefone: "123",
      status: "INATIVO",
      criadoEm: AGORA,
      atualizadoEm: AGORA,
      desativadoEm: AGORA,
      motivoDesativacao: "Bloqueio",
    });

    expect(cliente.ativo).toBe(false);
    expect(cliente.nome).toBe("");
    expect(cliente.cpf.valor).toBe("00000000000");
    expect(cliente.telefone.valor).toBe("123");
    expect(cliente.email?.valor).toBe("email-invalido");
  });
});
