import { describe, expect, it } from "vitest";
import {
  AGORA,
  FakeAgendamentoRepository,
  FakeAnimalRepository,
  FakeClienteRepository,
  FakeFuncionarioRepository,
  FakeServicoRepository,
  GeradorIdSequencial,
  RelogioFixo,
} from "../../__tests__/fakes";
import { Animal } from "../../animal/animal";
import { AnimalInativoError } from "../../animal/errors";
import { AnimalDeOutroClienteError } from "../../animal/errors";
import { Cliente } from "../../cliente/cliente";
import { ClienteInativoError } from "../../cliente/errors";
import { Funcionario } from "../../funcionario/funcionario";
import { FuncionarioDesligadoError } from "../../funcionario/errors";
import { Servico } from "../../servico/servico";
import { ServicoInativoError } from "../../servico/errors";
import {
  AgendamentoSemServicosError,
  ServicoDuplicadoNoAgendamentoError,
} from "../../agendamento/errors";
import { AnimalNaoEncontradoError } from "../../animal/errors";
import { ClienteNaoEncontradoError } from "../../cliente/errors";
import { FuncionarioNaoEncontradoError } from "../../funcionario/errors";
import { ServicoNaoEncontradoError } from "../../servico/errors";
import { CriarAgendamentoService } from "../../services";
import { DataInvalidaError } from "../../shared";

const RELOGIO = new RelogioFixo(AGORA);
const INICIO = new Date("2026-02-10T13:00:00.000Z");

function umCliente(id = "c1", ativo = true): Cliente {
  const cliente = Cliente.criar({
    id,
    nome: `Cliente ${id}`,
    cpf: "52998224725",
    telefone: "81999999999",
    criadoEm: AGORA,
  });
  if (!ativo) cliente.desativar(AGORA, "Inadimplência");
  return cliente;
}

function umAnimal(
  id = "an1",
  responsavelId = "c1",
  ativo = true,
): Animal {
  const animal = Animal.criar({
    id,
    identificacao: { nome: "Rex", especie: "CACHORRO" },
    responsavelId,
    criadoEm: AGORA,
  });
  if (!ativo) animal.desativar(AGORA, "Falecimento");
  return animal;
}

function umFuncionario(id = "f1", ativo = true): Funcionario {
  const funcionario = Funcionario.criar({
    id,
    nome: `Funcionário ${id}`,
    cpf: "52998224725",
    admissao: new Date("2025-01-10T00:00:00.000Z"),
    criadoEm: AGORA,
  });
  if (!ativo) funcionario.desligar(AGORA, "Rescisão");
  return funcionario;
}

function umServico(
  id = "s1",
  preco = 80,
  duracaoMinutos = 60,
  ativo = true,
): Servico {
  const servico = Servico.criar({
    id,
    nome: `Serviço ${id}`,
    descricao: `Descrição do serviço ${id}`,
    preco,
    duracaoMinutos,
    criadoEm: AGORA,
  });
  if (!ativo) servico.desativar(AGORA, "Suspenso");
  return servico;
}

function criarServicoDeAplicacao(
  overrides: {
    clientes?: FakeClienteRepository;
    animais?: FakeAnimalRepository;
    funcionarios?: FakeFuncionarioRepository;
    servicos?: FakeServicoRepository;
    agendamentos?: FakeAgendamentoRepository;
    gerador?: GeradorIdSequencial;
  } = {},
): CriarAgendamentoService {
  return new CriarAgendamentoService(
    overrides.clientes ?? new FakeClienteRepository(umCliente()),
    overrides.animais ?? new FakeAnimalRepository(umAnimal()),
    overrides.funcionarios ?? new FakeFuncionarioRepository(umFuncionario()),
    overrides.servicos ?? new FakeServicoRepository(umServico()),
    overrides.agendamentos ?? new FakeAgendamentoRepository(),
    overrides.gerador ?? new GeradorIdSequencial("ag"),
    RELOGIO,
  );
}

describe("CriarAgendamentoService", () => {
  it("deve criar agendamento ativo quando cliente, animal e serviços estão aptos", async () => {
    const agendamentos = new FakeAgendamentoRepository();
    const servicos = new FakeServicoRepository(
      umServico("s1", 80, 30),
      umServico("s2", 50, 45),
    );
    const service = criarServicoDeAplicacao({ servicos, agendamentos });

    const agendamento = await service.executar({
      clienteId: "c1",
      animalId: "an1",
      funcionarioId: "f1",
      servicoIds: ["s1", "s2"],
      inicio: INICIO,
    });

    expect(agendamento.id).toBe("ag-1");
    expect(agendamento.status).toBe("AGENDADO");
    expect(agendamento.funcionarioId).toBe("f1");
    expect(agendamento.duracaoTotalMinutos).toBe(75);
    expect(agendamento.fim).toEqual(
      new Date(INICIO.getTime() + 75 * 60000),
    );
    expect(agendamento.itens.map((item) => item.precoAplicado.valor)).toEqual([
      80, 50,
    ]);
    expect(agendamentos.salvamentos).toBe(1);
  });

  it("deve lançar AgendamentoSemServicosError quando não informa serviços", async () => {
    const agendamentos = new FakeAgendamentoRepository();
    const service = criarServicoDeAplicacao({ agendamentos });

    await expect(
      service.executar({
        clienteId: "c1",
        animalId: "an1",
        servicoIds: [],
        inicio: INICIO,
      }),
    ).rejects.toBeInstanceOf(AgendamentoSemServicosError);
    expect(agendamentos.salvamentos).toBe(0);
  });

  it("deve lançar ServicoDuplicadoNoAgendamentoError quando repete um serviço", async () => {
    const agendamentos = new FakeAgendamentoRepository();
    const service = criarServicoDeAplicacao({ agendamentos });

    await expect(
      service.executar({
        clienteId: "c1",
        animalId: "an1",
        servicoIds: ["s1", "s1"],
        inicio: INICIO,
      }),
    ).rejects.toBeInstanceOf(ServicoDuplicadoNoAgendamentoError);
    expect(agendamentos.salvamentos).toBe(0);
  });

  it("deve lançar ServicoInativoError e não salvar quando o serviço está inativo", async () => {
    const agendamentos = new FakeAgendamentoRepository();
    const servicos = new FakeServicoRepository(umServico("s1", 80, 60, false));
    const service = criarServicoDeAplicacao({ servicos, agendamentos });

    await expect(
      service.executar({
        clienteId: "c1",
        animalId: "an1",
        servicoIds: ["s1"],
        inicio: INICIO,
      }),
    ).rejects.toBeInstanceOf(ServicoInativoError);
    expect(agendamentos.salvamentos).toBe(0);
  });

  it("deve lançar ServicoNaoEncontradoError quando o serviço não existe", async () => {
    const service = criarServicoDeAplicacao({
      servicos: new FakeServicoRepository(),
    });

    await expect(
      service.executar({
        clienteId: "c1",
        animalId: "an1",
        servicoIds: ["s9"],
        inicio: INICIO,
      }),
    ).rejects.toBeInstanceOf(ServicoNaoEncontradoError);
  });

  it("deve lançar ClienteInativoError quando o cliente está inativo", async () => {
    const service = criarServicoDeAplicacao({
      clientes: new FakeClienteRepository(umCliente("c1", false)),
    });

    await expect(
      service.executar({
        clienteId: "c1",
        animalId: "an1",
        servicoIds: ["s1"],
        inicio: INICIO,
      }),
    ).rejects.toBeInstanceOf(ClienteInativoError);
  });

  it("deve lançar AnimalInativoError quando o animal está inativo", async () => {
    const service = criarServicoDeAplicacao({
      animais: new FakeAnimalRepository(umAnimal("an1", "c1", false)),
    });

    await expect(
      service.executar({
        clienteId: "c1",
        animalId: "an1",
        servicoIds: ["s1"],
        inicio: INICIO,
      }),
    ).rejects.toBeInstanceOf(AnimalInativoError);
  });

  it("deve lançar AnimalDeOutroClienteError quando o animal pertence a outro cliente", async () => {
    const service = criarServicoDeAplicacao({
      animais: new FakeAnimalRepository(umAnimal("an1", "c2")),
    });

    await expect(
      service.executar({
        clienteId: "c1",
        animalId: "an1",
        servicoIds: ["s1"],
        inicio: INICIO,
      }),
    ).rejects.toBeInstanceOf(AnimalDeOutroClienteError);
  });

  it("deve lançar FuncionarioDesligadoError quando o funcionário está desligado", async () => {
    const service = criarServicoDeAplicacao({
      funcionarios: new FakeFuncionarioRepository(umFuncionario("f1", false)),
    });

    await expect(
      service.executar({
        clienteId: "c1",
        animalId: "an1",
        funcionarioId: "f1",
        servicoIds: ["s1"],
        inicio: INICIO,
      }),
    ).rejects.toBeInstanceOf(FuncionarioDesligadoError);
  });

  it("deve permitir agendamento sem funcionário quando os demais dados são válidos", async () => {
    const agendamento = await criarServicoDeAplicacao().executar({
      clienteId: "c1",
      animalId: "an1",
      servicoIds: ["s1"],
      inicio: INICIO,
    });

    expect(agendamento.funcionarioId).toBeNull();
  });

  it("deve preservar o preço dos serviços quando o catálogo é reajustado", async () => {
    const servico = umServico("s1", 80, 60);
    const servicos = new FakeServicoRepository(servico);
    const agendamentos = new FakeAgendamentoRepository();
    const service = criarServicoDeAplicacao({ servicos, agendamentos });

    const agendamento = await service.executar({
      clienteId: "c1",
      animalId: "an1",
      servicoIds: ["s1"],
      inicio: INICIO,
    });

    servico.alterarPreco(150, AGORA);

    expect(agendamento.itens[0].precoAplicado.valor).toBe(80);
    expect(servico.preco.valor).toBe(150);
  });

  it("deve lançar DataInvalidaError quando o início é inválido", async () => {
    await expect(
      criarServicoDeAplicacao().executar({
        clienteId: "c1",
        animalId: "an1",
        servicoIds: ["s1"],
        inicio: new Date("invalida"),
      }),
    ).rejects.toBeInstanceOf(DataInvalidaError);
  });

  it("deve lançar ClienteNaoEncontradoError quando o cliente não existe", async () => {
    await expect(
      criarServicoDeAplicacao({
        clientes: new FakeClienteRepository(),
      }).executar({
        clienteId: "c9",
        animalId: "an1",
        servicoIds: ["s1"],
        inicio: INICIO,
      }),
    ).rejects.toBeInstanceOf(ClienteNaoEncontradoError);
  });

  it("deve lançar AnimalNaoEncontradoError quando o animal não existe", async () => {
    await expect(
      criarServicoDeAplicacao({
        animais: new FakeAnimalRepository(),
      }).executar({
        clienteId: "c1",
        animalId: "an9",
        servicoIds: ["s1"],
        inicio: INICIO,
      }),
    ).rejects.toBeInstanceOf(AnimalNaoEncontradoError);
  });

  it("deve lançar FuncionarioNaoEncontradoError quando o funcionário não existe", async () => {
    await expect(
      criarServicoDeAplicacao({
        funcionarios: new FakeFuncionarioRepository(),
      }).executar({
        clienteId: "c1",
        animalId: "an1",
        funcionarioId: "f9",
        servicoIds: ["s1"],
        inicio: INICIO,
      }),
    ).rejects.toBeInstanceOf(FuncionarioNaoEncontradoError);
  });
});
