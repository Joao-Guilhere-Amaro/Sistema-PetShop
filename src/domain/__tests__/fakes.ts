import type { Animal } from "../animal/animal";
import type { Cliente } from "../cliente/cliente";
import type { Funcionario } from "../funcionario/funcionario";
import type { AnimalRepository } from "../ports/animal-repository";
import type { ClienteRepository } from "../ports/cliente-repository";
import type { FuncionarioRepository } from "../ports/funcionario-repository";
import type { UsuarioRepository } from "../ports/usuario-repository";
import type { Usuario } from "../usuario/usuario";

export { AGORA, RelogioFixo } from "./tempo";

export class FakeUsuarioRepository implements UsuarioRepository {
  readonly itens = new Map<string, Usuario>();
  salvamentos = 0;

  constructor(...usuarios: Usuario[]) {
    this.adicionar(...usuarios);
  }

  adicionar(...usuarios: Usuario[]): void {
    for (const usuario of usuarios) this.itens.set(usuario.id, usuario);
  }

  async buscarPorId(id: string): Promise<Usuario | null> {
    return this.itens.get(id) ?? null;
  }

  async salvar(usuario: Usuario): Promise<void> {
    this.salvamentos += 1;
    this.itens.set(usuario.id, usuario);
  }
}

export class FakeFuncionarioRepository implements FuncionarioRepository {
  readonly itens = new Map<string, Funcionario>();
  salvamentos = 0;

  constructor(...funcionarios: Funcionario[]) {
    this.adicionar(...funcionarios);
  }

  adicionar(...funcionarios: Funcionario[]): void {
    for (const funcionario of funcionarios) {
      this.itens.set(funcionario.id, funcionario);
    }
  }

  async buscarPorId(id: string): Promise<Funcionario | null> {
    return this.itens.get(id) ?? null;
  }

  async buscarPorUsuarioId(usuarioId: string): Promise<Funcionario | null> {
    for (const funcionario of this.itens.values()) {
      if (funcionario.usuarioId === usuarioId) return funcionario;
    }
    return null;
  }

  async salvar(funcionario: Funcionario): Promise<void> {
    this.salvamentos += 1;
    this.itens.set(funcionario.id, funcionario);
  }
}

export class FakeClienteRepository implements ClienteRepository {
  readonly itens = new Map<string, Cliente>();
  salvamentos = 0;

  constructor(...clientes: Cliente[]) {
    this.adicionar(...clientes);
  }

  adicionar(...clientes: Cliente[]): void {
    for (const cliente of clientes) this.itens.set(cliente.id, cliente);
  }

  async buscarPorId(id: string): Promise<Cliente | null> {
    return this.itens.get(id) ?? null;
  }

  async salvar(cliente: Cliente): Promise<void> {
    this.salvamentos += 1;
    this.itens.set(cliente.id, cliente);
  }
}

export class FakeAnimalRepository implements AnimalRepository {
  readonly itens = new Map<string, Animal>();
  salvamentos = 0;

  constructor(...animais: Animal[]) {
    this.adicionar(...animais);
  }

  adicionar(...animais: Animal[]): void {
    for (const animal of animais) this.itens.set(animal.id, animal);
  }

  async buscarPorId(id: string): Promise<Animal | null> {
    return this.itens.get(id) ?? null;
  }

  async salvar(animal: Animal): Promise<void> {
    this.salvamentos += 1;
    this.itens.set(animal.id, animal);
  }
}
