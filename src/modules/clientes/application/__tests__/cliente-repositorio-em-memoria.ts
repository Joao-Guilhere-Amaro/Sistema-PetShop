import type { Clock } from "../../../../domain/shared/clock";
import { Cliente } from "../../domain/cliente.entity";
import { CpfCnpjDuplicadoError } from "../../domain/errors";
import type {
  ClienteAtualizacao,
  ClienteCriacao,
  ClienteFiltros,
  ClientePaginado,
  ClienteRepository,
} from "../ports/cliente-repository";

function escolher<T>(valor: T | undefined, atual: T): T {
  return valor === undefined ? atual : valor;
}

/**
 * Repositório em memória usado nos testes de caso de uso.
 *
 * Reproduz o comportamento relevante da persistência: autoincremento,
 * timestamps via `Clock`, unicidade de `cpfCnpj` entre não excluídos,
 * ordenação com desempate por `id` e idempotência do status.
 */
export class ClienteRepositorioEmMemoria implements ClienteRepository {
  private readonly clientes: Cliente[] = [];
  private proximoId = 1;

  constructor(private readonly clock: Clock) {}

  async listar(filtros: ClienteFiltros): Promise<ClientePaginado> {
    const filtrados = this.clientes
      .filter((cliente) => cliente.deletedAt === null)
      .filter((cliente) => this.casaFiltros(cliente, filtros))
      .sort((a, b) => this.comparar(a, b, filtros));

    const inicio = (filtros.page - 1) * filtros.limit;

    return {
      itens: filtrados.slice(inicio, inicio + filtros.limit),
      total: filtrados.length,
    };
  }

  async buscarPorId(id: number): Promise<Cliente | null> {
    return (
      this.clientes.find(
        (cliente) => cliente.id === id && cliente.deletedAt === null,
      ) ?? null
    );
  }

  async criar(dados: ClienteCriacao): Promise<Cliente> {
    this.garantirCpfCnpjUnico(dados.cpfCnpj, null);

    const agora = this.clock.agora();
    const cliente = new Cliente({
      id: this.proximoId++,
      ...dados,
      deletedAt: null,
      createdAt: agora,
      updatedAt: agora,
    });

    this.clientes.push(cliente);

    return cliente;
  }

  async atualizar(
    id: number,
    dados: ClienteAtualizacao,
  ): Promise<Cliente | null> {
    const indice = this.clientes.findIndex(
      (cliente) => cliente.id === id && cliente.deletedAt === null,
    );
    if (indice === -1) return null;

    const atual = this.clientes[indice];

    if (dados.cpfCnpj !== undefined && dados.cpfCnpj !== null) {
      this.garantirCpfCnpjUnico(dados.cpfCnpj, id);
    }

    const alterado = Object.keys(dados).some(
      (chave) =>
        (dados as unknown as Record<string, unknown>)[chave] !==
        (atual as unknown as Record<string, unknown>)[chave],
    );
    if (!alterado) return atual;

    const atualizado = this.montarAtualizado(atual, dados, this.clock.agora());
    this.clientes[indice] = atualizado;

    return atualizado;
  }

  async alterarStatus(id: number, ativo: boolean): Promise<Cliente | null> {
    const cliente = await this.buscarPorId(id);
    if (!cliente) return null;
    if (cliente.ativo === ativo) return cliente;

    const indice = this.clientes.indexOf(cliente);
    const atualizado = new Cliente({
      ...cliente,
      ativo,
      updatedAt: this.clock.agora(),
    });
    this.clientes[indice] = atualizado;

    return atualizado;
  }

  private montarAtualizado(
    atual: Cliente,
    dados: ClienteAtualizacao,
    atualizadoEm: Date,
  ): Cliente {
    return new Cliente({
      id: atual.id,
      nome: escolher(dados.nome, atual.nome),
      cpfCnpj: escolher(dados.cpfCnpj, atual.cpfCnpj),
      email: escolher(dados.email, atual.email),
      telefone: escolher(dados.telefone, atual.telefone),
      whatsapp: escolher(dados.whatsapp, atual.whatsapp),
      logradouro: escolher(dados.logradouro, atual.logradouro),
      numero: escolher(dados.numero, atual.numero),
      complemento: escolher(dados.complemento, atual.complemento),
      bairro: escolher(dados.bairro, atual.bairro),
      cidade: escolher(dados.cidade, atual.cidade),
      uf: escolher(dados.uf, atual.uf),
      cep: escolher(dados.cep, atual.cep),
      observacoes: escolher(dados.observacoes, atual.observacoes),
      ativo: atual.ativo,
      deletedAt: atual.deletedAt,
      createdAt: atual.createdAt,
      updatedAt: atualizadoEm,
    });
  }

  private garantirCpfCnpjUnico(
    cpfCnpj: string | null,
    ignorarId: number | null,
  ): void {
    if (cpfCnpj === null) return;

    const existe = this.clientes.some(
      (cliente) =>
        cliente.deletedAt === null &&
        cliente.cpfCnpj === cpfCnpj &&
        cliente.id !== ignorarId,
    );
    if (existe) throw new CpfCnpjDuplicadoError();
  }

  private casaFiltros(cliente: Cliente, filtros: ClienteFiltros): boolean {
    if (filtros.ativo !== undefined && cliente.ativo !== filtros.ativo) {
      return false;
    }
    if (filtros.uf !== undefined && cliente.uf !== filtros.uf) return false;
    if (
      filtros.cidade !== undefined &&
      cliente.cidade?.toLowerCase() !== filtros.cidade.toLowerCase()
    ) {
      return false;
    }
    if (
      filtros.criadoDe !== undefined &&
      cliente.createdAt.getTime() < filtros.criadoDe.getTime()
    ) {
      return false;
    }
    if (
      filtros.criadoAte !== undefined &&
      cliente.createdAt.getTime() > filtros.criadoAte.getTime()
    ) {
      return false;
    }
    if (filtros.busca !== undefined && !this.casaBusca(cliente, filtros.busca)) {
      return false;
    }

    return true;
  }

  private casaBusca(cliente: Cliente, busca: string): boolean {
    const termo = busca.toLowerCase();
    const digitos = busca.replace(/\D/g, "");

    const textos = [
      cliente.nome,
      cliente.email ?? "",
      cliente.telefone,
      cliente.cpfCnpj ?? "",
    ].map((valor) => valor.toLowerCase());

    if (textos.some((texto) => texto.includes(termo))) return true;
    if (digitos.length === 0) return false;

    return [cliente.telefone, cliente.cpfCnpj ?? ""].some((valor) =>
      valor.replace(/\D/g, "").includes(digitos),
    );
  }

  private comparar(
    a: Cliente,
    b: Cliente,
    filtros: ClienteFiltros,
  ): number {
    const fator = filtros.ordem === "asc" ? 1 : -1;

    const resultado =
      filtros.ordenarPor === "createdAt"
        ? a.createdAt.getTime() - b.createdAt.getTime()
        : a.nome.localeCompare(b.nome, "pt-BR");

    if (resultado !== 0) return resultado * fator;
    return (a.id - b.id) * fator;
  }
}
