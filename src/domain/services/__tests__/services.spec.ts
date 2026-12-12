import { describe, expect, it } from "vitest";
import {
  AGORA,
  FakeAnimalRepository,
  FakeClienteRepository,
  FakeFuncionarioRepository,
  FakeUsuarioRepository,
  RelogioFixo,
} from "../../__tests__/fakes";
import {
  Animal,
  AnimalDeOutroClienteError,
  AnimalInativoError,
  AnimalNaoEncontradoError,
  Cliente,
  ClienteInativoError,
  ClienteNaoEncontradoError,
  Funcionario,
  FuncionarioDesligadoError,
  FuncionarioJaPossuiUsuarioError,
  FuncionarioNaoEncontradoError,
  IniciarAtendimentoService,
  TransferenciaParaMesmoResponsavelError,
  TransferirResponsavelAnimalService,
  Usuario,
  UsuarioInativoError,
  UsuarioJaVinculadoAFuncionarioError,
  UsuarioNaoEncontradoError,
  VincularUsuarioAoFuncionarioService,
} from "../../index";
import type { Papel } from "../../usuario/papel";

const RELOGIO = new RelogioFixo(AGORA);

function umUsuario(
  id = "u1",
  papel: Papel = "ADMIN",
  ativo = true,
): Usuario {
  const usuario = Usuario.criar({
    id,
    nome: `Usuário ${id}`,
    email: `${id}@pet.com`,
    papel,
    criadoEm: AGORA,
  });
  if (!ativo) usuario.desativar(AGORA, "Bloqueio administrativo");
  return usuario;
}

function umFuncionario(id = "f1"): Funcionario {
  return Funcionario.criar({
    id,
    nome: `Funcionário ${id}`,
    cpf: "52998224725",
    admissao: new Date("2025-01-10T00:00:00.000Z"),
    criadoEm: AGORA,
  });
}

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
  id = "a1",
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

describe("VincularUsuarioAoFuncionarioService", () => {
  it("deve vincular usuário ao funcionário quando não há vínculo existente", async () => {
    const usuarios = new FakeUsuarioRepository(umUsuario());
    const funcionarios = new FakeFuncionarioRepository(umFuncionario());
    const service = new VincularUsuarioAoFuncionarioService(
      funcionarios,
      usuarios,
      RELOGIO,
    );

    const resultado = await service.executar({
      funcionarioId: "f1",
      usuarioId: "u1",
    });

    expect(resultado.usuarioId).toBe("u1");
    expect(resultado.atualizadoEm).toEqual(AGORA);
    expect(funcionarios.salvamentos).toBe(1);
  });

  it("deve lançar FuncionarioJaPossuiUsuarioError quando o funcionário já tem vínculo", async () => {
    const funcionario = umFuncionario();
    funcionario.vincularUsuario("u1", AGORA);
    const usuarios = new FakeUsuarioRepository(umUsuario("u1"), umUsuario("u2"));
    const funcionarios = new FakeFuncionarioRepository(funcionario);
    const service = new VincularUsuarioAoFuncionarioService(
      funcionarios,
      usuarios,
      RELOGIO,
    );

    await expect(
      service.executar({ funcionarioId: "f1", usuarioId: "u2" }),
    ).rejects.toBeInstanceOf(FuncionarioJaPossuiUsuarioError);
    expect(funcionarios.salvamentos).toBe(0);
  });

  it("deve lançar UsuarioJaVinculadoAFuncionarioError quando o usuário pertence a outro funcionário", async () => {
    const primeiro = umFuncionario("f1");
    primeiro.vincularUsuario("u1", AGORA);
    const usuarios = new FakeUsuarioRepository(umUsuario("u1"));
    const funcionarios = new FakeFuncionarioRepository(
      primeiro,
      umFuncionario("f2"),
    );
    const service = new VincularUsuarioAoFuncionarioService(
      funcionarios,
      usuarios,
      RELOGIO,
    );

    await expect(
      service.executar({ funcionarioId: "f2", usuarioId: "u1" }),
    ).rejects.toBeInstanceOf(UsuarioJaVinculadoAFuncionarioError);
    expect(funcionarios.salvamentos).toBe(0);
  });

  it("deve lançar FuncionarioNaoEncontradoError quando o funcionário não existe", async () => {
    const service = new VincularUsuarioAoFuncionarioService(
      new FakeFuncionarioRepository(),
      new FakeUsuarioRepository(umUsuario()),
      RELOGIO,
    );

    await expect(
      service.executar({ funcionarioId: "f9", usuarioId: "u1" }),
    ).rejects.toBeInstanceOf(FuncionarioNaoEncontradoError);
  });

  it("deve lançar UsuarioNaoEncontradoError quando o usuário não existe", async () => {
    const service = new VincularUsuarioAoFuncionarioService(
      new FakeFuncionarioRepository(umFuncionario()),
      new FakeUsuarioRepository(),
      RELOGIO,
    );

    await expect(
      service.executar({ funcionarioId: "f1", usuarioId: "u9" }),
    ).rejects.toBeInstanceOf(UsuarioNaoEncontradoError);
  });
});

describe("TransferirResponsavelAnimalService", () => {
  it("deve transferir responsável quando o novo cliente está ativo", async () => {
    const animais = new FakeAnimalRepository(umAnimal());
    const clientes = new FakeClienteRepository(
      umCliente("c1"),
      umCliente("c2"),
    );
    const service = new TransferirResponsavelAnimalService(
      animais,
      clientes,
      RELOGIO,
    );

    const resultado = await service.executar({
      animalId: "a1",
      novoResponsavelId: "c2",
      motivo: "Mudança de tutor",
    });

    expect(resultado.responsavelId).toBe("c2");
    expect(resultado.historicoResponsaveis).toHaveLength(1);
    expect(resultado.historicoResponsaveis[0].data).toEqual(AGORA);
    expect(animais.salvamentos).toBe(1);
  });

  it("deve lançar ClienteInativoError e não salvar quando o novo responsável está inativo", async () => {
    const animais = new FakeAnimalRepository(umAnimal());
    const clientes = new FakeClienteRepository(
      umCliente("c1"),
      umCliente("c2", false),
    );
    const service = new TransferirResponsavelAnimalService(
      animais,
      clientes,
      RELOGIO,
    );

    await expect(
      service.executar({
        animalId: "a1",
        novoResponsavelId: "c2",
        motivo: "Mudança de tutor",
      }),
    ).rejects.toBeInstanceOf(ClienteInativoError);
    expect(animais.salvamentos).toBe(0);
    expect(animais.itens.get("a1")?.responsavelId).toBe("c1");
  });

  it("deve lançar AnimalInativoError e não salvar quando o animal está inativo", async () => {
    const animais = new FakeAnimalRepository(umAnimal("a1", "c1", false));
    const clientes = new FakeClienteRepository(
      umCliente("c1"),
      umCliente("c2"),
    );
    const service = new TransferirResponsavelAnimalService(
      animais,
      clientes,
      RELOGIO,
    );

    await expect(
      service.executar({
        animalId: "a1",
        novoResponsavelId: "c2",
        motivo: "Mudança de tutor",
      }),
    ).rejects.toBeInstanceOf(AnimalInativoError);
    expect(animais.salvamentos).toBe(0);
  });

  it("deve lançar TransferenciaParaMesmoResponsavelError quando o destino é o atual", async () => {
    const animais = new FakeAnimalRepository(umAnimal());
    const clientes = new FakeClienteRepository(umCliente("c1"));
    const service = new TransferirResponsavelAnimalService(
      animais,
      clientes,
      RELOGIO,
    );

    await expect(
      service.executar({
        animalId: "a1",
        novoResponsavelId: "c1",
        motivo: "Sem mudança",
      }),
    ).rejects.toBeInstanceOf(TransferenciaParaMesmoResponsavelError);
  });

  it("deve lançar AnimalNaoEncontradoError quando o animal não existe", async () => {
    const service = new TransferirResponsavelAnimalService(
      new FakeAnimalRepository(),
      new FakeClienteRepository(umCliente()),
      RELOGIO,
    );

    await expect(
      service.executar({
        animalId: "a9",
        novoResponsavelId: "c1",
        motivo: "Mudança de tutor",
      }),
    ).rejects.toBeInstanceOf(AnimalNaoEncontradoError);
  });

  it("deve lançar ClienteNaoEncontradoError quando o novo responsável não existe", async () => {
    const service = new TransferirResponsavelAnimalService(
      new FakeAnimalRepository(umAnimal()),
      new FakeClienteRepository(umCliente("c1")),
      RELOGIO,
    );

    await expect(
      service.executar({
        animalId: "a1",
        novoResponsavelId: "c9",
        motivo: "Mudança de tutor",
      }),
    ).rejects.toBeInstanceOf(ClienteNaoEncontradoError);
  });
});

describe("IniciarAtendimentoService", () => {
  function criarServico(overrides: {
    usuarios?: FakeUsuarioRepository;
    clientes?: FakeClienteRepository;
    animais?: FakeAnimalRepository;
    funcionarios?: FakeFuncionarioRepository;
  } = {}): IniciarAtendimentoService {
    return new IniciarAtendimentoService(
      overrides.usuarios ?? new FakeUsuarioRepository(umUsuario()),
      overrides.clientes ?? new FakeClienteRepository(umCliente()),
      overrides.animais ?? new FakeAnimalRepository(umAnimal()),
      overrides.funcionarios ?? new FakeFuncionarioRepository(umFuncionario()),
    );
  }

  it("deve permitir atendimento quando usuário, cliente, animal e funcionário estão aptos", async () => {
    const resultado = await criarServico().executar({
      solicitanteId: "u1",
      clienteId: "c1",
      animalId: "a1",
      funcionarioId: "f1",
    });

    expect(resultado.solicitante.id).toBe("u1");
    expect(resultado.cliente.id).toBe("c1");
    expect(resultado.animal?.id).toBe("a1");
    expect(resultado.funcionario?.id).toBe("f1");
  });

  it("deve lançar UsuarioInativoError quando o solicitante está inativo", async () => {
    const service = criarServico({
      usuarios: new FakeUsuarioRepository(umUsuario("u1", "ADMIN", false)),
    });

    await expect(
      service.executar({ solicitanteId: "u1", clienteId: "c1" }),
    ).rejects.toBeInstanceOf(UsuarioInativoError);
  });

  it("deve lançar ClienteInativoError quando o cliente está inativo", async () => {
    const service = criarServico({
      clientes: new FakeClienteRepository(umCliente("c1", false)),
    });

    await expect(
      service.executar({ solicitanteId: "u1", clienteId: "c1" }),
    ).rejects.toBeInstanceOf(ClienteInativoError);
  });

  it("deve lançar AnimalInativoError quando o animal está inativo", async () => {
    const service = criarServico({
      animais: new FakeAnimalRepository(umAnimal("a1", "c1", false)),
    });

    await expect(
      service.executar({
        solicitanteId: "u1",
        clienteId: "c1",
        animalId: "a1",
      }),
    ).rejects.toBeInstanceOf(AnimalInativoError);
  });

  it("deve lançar FuncionarioDesligadoError quando o funcionário está desligado", async () => {
    const funcionario = umFuncionario();
    funcionario.desligar(AGORA, "Rescisão");
    const service = criarServico({
      funcionarios: new FakeFuncionarioRepository(funcionario),
    });

    await expect(
      service.executar({
        solicitanteId: "u1",
        clienteId: "c1",
        funcionarioId: "f1",
      }),
    ).rejects.toBeInstanceOf(FuncionarioDesligadoError);
  });

  it("deve lançar AnimalDeOutroClienteError quando o animal pertence a outro cliente", async () => {
    const service = criarServico({
      animais: new FakeAnimalRepository(umAnimal("a1", "c2")),
    });

    await expect(
      service.executar({
        solicitanteId: "u1",
        clienteId: "c1",
        animalId: "a1",
      }),
    ).rejects.toBeInstanceOf(AnimalDeOutroClienteError);
  });

  it("deve permitir atendimento sem animal e sem funcionário quando cliente e solicitante são válidos", async () => {
    const resultado = await criarServico().executar({
      solicitanteId: "u1",
      clienteId: "c1",
    });

    expect(resultado.animal).toBeNull();
    expect(resultado.funcionario).toBeNull();
  });

  it("deve lançar UsuarioNaoEncontradoError quando o solicitante não existe", async () => {
    await expect(
      criarServico().executar({ solicitanteId: "u9", clienteId: "c1" }),
    ).rejects.toBeInstanceOf(UsuarioNaoEncontradoError);
  });

  it("deve lançar ClienteNaoEncontradoError quando o cliente não existe", async () => {
    await expect(
      criarServico().executar({ solicitanteId: "u1", clienteId: "c9" }),
    ).rejects.toBeInstanceOf(ClienteNaoEncontradoError);
  });

  it("deve lançar AnimalNaoEncontradoError quando o animal não existe", async () => {
    await expect(
      criarServico().executar({
        solicitanteId: "u1",
        clienteId: "c1",
        animalId: "a9",
      }),
    ).rejects.toBeInstanceOf(AnimalNaoEncontradoError);
  });

  it("deve lançar FuncionarioNaoEncontradoError quando o funcionário não existe", async () => {
    await expect(
      criarServico().executar({
        solicitanteId: "u1",
        clienteId: "c1",
        funcionarioId: "f9",
      }),
    ).rejects.toBeInstanceOf(FuncionarioNaoEncontradoError);
  });
});
