import type { Clock } from "../../../../domain/shared/clock";
import { ServicoNomeDuplicadoError } from "../../domain/errors";
import { Servico } from "../../domain/servico.entity";
import { mesmoNome } from "../../domain/servico-validacao";
import type { ServicoData } from "../../domain/servico.entity";
import type {
  ServicoCriacao,
  ServicoFiltros,
  ServicoPaginado,
  ServicoRepository,
} from "../ports/servico-repository";

interface SnapshotHistorico {
  servicoId: number;
  precoAplicado: string;
  duracaoMinutos: number;
}

/**
 * Repositório em memória dos testes de caso de uso.
 *
 * Reproduz autoincremento, timestamps via `Clock`, unicidade do nome
 * (`trim` + sem diferenciar caixa, como o índice `@unique` do Prisma),
 * ordenação com desempate por `id` e a persistência da entidade já alterada.
 */
export class ServicoRepositorioEmMemoria implements ServicoRepository {
  private readonly servicos: Servico[] = [];
  private proximoId = 1;

  /**
   * Snapshot histórico (preço/duração congelados em agendamentos e vendas).
   *
   * Existe para o teste provar que `PATCH /servicos/:id` não reescreve o
   * passado: o caso de uso só persiste o serviço.
   */
  readonly historico: SnapshotHistorico[] = [];

  constructor(private readonly clock: Clock) {}

  async listar(filtros: ServicoFiltros): Promise<ServicoPaginado> {
    const filtrados = this.servicos
      .filter((servico) => this.casaFiltros(servico, filtros))
      .sort((a, b) => this.comparar(a, b, filtros));

    const inicio = (filtros.page - 1) * filtros.limit;

    return {
      itens: filtrados.slice(inicio, inicio + filtros.limit),
      total: filtrados.length,
    };
  }

  async buscarPorId(id: number): Promise<Servico | null> {
    return this.servicos.find((servico) => servico.id === id) ?? null;
  }

  async buscarPorNome(nome: string): Promise<Servico | null> {
    return (
      this.servicos.find((servico) => mesmoNome(servico.nome, nome)) ?? null
    );
  }

  async criar(dados: ServicoCriacao): Promise<Servico> {
    if (await this.buscarPorNome(dados.nome)) {
      throw new ServicoNomeDuplicadoError(dados.nome);
    }

    const agora = this.clock.agora();
    const servico = new Servico({
      id: this.proximoId++,
      nome: dados.nome,
      descricao: dados.descricao,
      preco: dados.preco as ServicoData["preco"],
      duracaoMinutos: dados.duracaoMinutos,
      ativo: dados.ativo,
      createdAt: agora,
      updatedAt: agora,
    });

    this.servicos.push(servico);

    return servico;
  }

  async salvar(servico: Servico): Promise<Servico | null> {
    const indice = this.servicos.findIndex(
      (atual) => atual.id === servico.id,
    );
    if (indice === -1) return null;

    const duplicado = this.servicos.some(
      (atual) =>
        atual.id !== servico.id && mesmoNome(atual.nome, servico.nome),
    );
    if (duplicado) throw new ServicoNomeDuplicadoError(servico.nome);

    this.servicos[indice] = servico;
    return servico;
  }

  /** Simula o snapshot gravado por agendamento/venda (só para o teste). */
  registrarHistorico(
    servicoId: number,
    precoAplicado: string,
    duracaoMinutos: number,
  ): void {
    this.historico.push({ servicoId, precoAplicado, duracaoMinutos });
  }

  private casaFiltros(servico: Servico, filtros: ServicoFiltros): boolean {
    if (filtros.ativo !== undefined && servico.ativo !== filtros.ativo) {
      return false;
    }
    if (filtros.busca !== undefined && !this.casaBusca(servico, filtros.busca)) {
      return false;
    }

    return true;
  }

  private casaBusca(servico: Servico, busca: string): boolean {
    const termo = busca.toLocaleLowerCase("pt-BR");

    return [servico.nome, servico.descricao ?? ""].some((valor) =>
      valor.toLocaleLowerCase("pt-BR").includes(termo),
    );
  }

  private comparar(
    a: Servico,
    b: Servico,
    filtros: ServicoFiltros,
  ): number {
    const fator = filtros.ordem === "asc" ? 1 : -1;

    const resultado = (() => {
      switch (filtros.ordenarPor) {
        case "createdAt":
          return a.createdAt.getTime() - b.createdAt.getTime();
        case "preco":
          return Number(a.preco) - Number(b.preco);
        case "duracaoMinutos":
          return a.duracaoMinutos - b.duracaoMinutos;
        default:
          return a.nome.localeCompare(b.nome, "pt-BR");
      }
    })();

    if (resultado !== 0) return resultado * fator;
    return (a.id - b.id) * fator;
  }
}
