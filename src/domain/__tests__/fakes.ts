import type { Agendamento } from "../agendamento/agendamento";
import type { Animal } from "../animal/animal";
import type { Cliente } from "../cliente/cliente";
import type { Compra } from "../compra/compra";
import type { Fornecedor } from "../fornecedor/fornecedor";
import type { Funcionario } from "../funcionario/funcionario";
import type { AgendamentoRepository } from "../ports/agendamento-repository";
import type { AnimalRepository } from "../ports/animal-repository";
import type { ClienteRepository } from "../ports/cliente-repository";
import type { CompraRepository } from "../ports/compra-repository";
import type { FornecedorRepository } from "../ports/fornecedor-repository";
import type { FuncionarioRepository } from "../ports/funcionario-repository";
import type { MovimentacaoEstoque } from "../estoque/movimentacao-estoque";
import type { GeradorId } from "../ports/gerador-id";
import type { MovimentacaoEstoqueRepository } from "../ports/movimentacao-estoque-repository";
import type { ProdutoRepository } from "../ports/produto-repository";
import type { ServicoRepository } from "../ports/servico-repository";
import type { UsuarioRepository } from "../ports/usuario-repository";
import type { Produto } from "../produto/produto";
import type { Servico } from "../servico/servico";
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

export class FakeServicoRepository implements ServicoRepository {
  readonly itens = new Map<string, Servico>();
  salvamentos = 0;

  constructor(...servicos: Servico[]) {
    this.adicionar(...servicos);
  }

  adicionar(...servicos: Servico[]): void {
    for (const servico of servicos) this.itens.set(servico.id, servico);
  }

  async buscarPorId(id: string): Promise<Servico | null> {
    return this.itens.get(id) ?? null;
  }

  async salvar(servico: Servico): Promise<void> {
    this.salvamentos += 1;
    this.itens.set(servico.id, servico);
  }
}

export class FakeAgendamentoRepository implements AgendamentoRepository {
  readonly itens = new Map<string, Agendamento>();
  salvamentos = 0;

  constructor(...agendamentos: Agendamento[]) {
    this.adicionar(...agendamentos);
  }

  adicionar(...agendamentos: Agendamento[]): void {
    for (const agendamento of agendamentos) {
      this.itens.set(agendamento.id, agendamento);
    }
  }

  async buscarPorId(id: string): Promise<Agendamento | null> {
    return this.itens.get(id) ?? null;
  }

  async salvar(agendamento: Agendamento): Promise<void> {
    this.salvamentos += 1;
    this.itens.set(agendamento.id, agendamento);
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

export class FakeCompraRepository implements CompraRepository {
  readonly itens = new Map<string, Compra>();
  salvamentos = 0;

  constructor(...compras: Compra[]) {
    this.adicionar(...compras);
  }

  adicionar(...compras: Compra[]): void {
    for (const compra of compras) this.itens.set(compra.id, compra);
  }

  async buscarPorId(id: string): Promise<Compra | null> {
    return this.itens.get(id) ?? null;
  }

  async salvar(compra: Compra): Promise<void> {
    this.salvamentos += 1;
    this.itens.set(compra.id, compra);
  }
}

export class FakeFornecedorRepository implements FornecedorRepository {
  readonly itens = new Map<string, Fornecedor>();
  salvamentos = 0;

  constructor(...fornecedores: Fornecedor[]) {
    this.adicionar(...fornecedores);
  }

  adicionar(...fornecedores: Fornecedor[]): void {
    for (const fornecedor of fornecedores) {
      this.itens.set(fornecedor.id, fornecedor);
    }
  }

  async buscarPorId(id: string): Promise<Fornecedor | null> {
    return this.itens.get(id) ?? null;
  }

  async salvar(fornecedor: Fornecedor): Promise<void> {
    this.salvamentos += 1;
    this.itens.set(fornecedor.id, fornecedor);
  }
}

export class FakeProdutoRepository implements ProdutoRepository {
  readonly itens = new Map<string, Produto>();
  salvamentos = 0;

  constructor(...produtos: Produto[]) {
    this.adicionar(...produtos);
  }

  adicionar(...produtos: Produto[]): void {
    for (const produto of produtos) this.itens.set(produto.id, produto);
  }

  async buscarPorId(id: string): Promise<Produto | null> {
    return this.itens.get(id) ?? null;
  }

  async salvar(produto: Produto): Promise<void> {
    this.salvamentos += 1;
    this.itens.set(produto.id, produto);
  }
}

export class FakeMovimentacaoEstoqueRepository
  implements MovimentacaoEstoqueRepository
{
  readonly itens = new Map<string, MovimentacaoEstoque>();
  salvamentos = 0;

  constructor(...movimentacoes: MovimentacaoEstoque[]) {
    this.adicionar(...movimentacoes);
  }

  adicionar(...movimentacoes: MovimentacaoEstoque[]): void {
    for (const movimentacao of movimentacoes) {
      this.itens.set(movimentacao.id, movimentacao);
    }
  }

  async buscarPorId(id: string): Promise<MovimentacaoEstoque | null> {
    return this.itens.get(id) ?? null;
  }

  async salvar(movimentacao: MovimentacaoEstoque): Promise<void> {
    this.salvamentos += 1;
    this.itens.set(movimentacao.id, movimentacao);
  }
}

export class GeradorIdSequencial implements GeradorId {
  private contador = 0;
  private readonly prefixo: string;

  constructor(prefixo = "id") {
    this.prefixo = prefixo;
  }

  gerar(): string {
    this.contador += 1;
    return `${this.prefixo}-${this.contador}`;
  }
}
