import type { Servico } from "../../domain/servico.entity";
import type {
  ServicoDadosAtualizacao,
  ServicoDadosCriacao,
} from "../../domain/servico.types";
import type { DirecaoOrdenacao, ServicoOrdenacao } from "../dto/servico.dto";

/** Filtros já normalizados da listagem. */
export interface ServicoFiltros {
  busca?: string;
  ativo?: boolean;
  page: number;
  limit: number;
  ordenarPor: ServicoOrdenacao;
  ordem: DirecaoOrdenacao;
}

export interface ServicoPaginado {
  itens: Servico[];
  total: number;
}

export type ServicoCriacao = ServicoDadosCriacao;

export type ServicoAtualizacao = ServicoDadosAtualizacao;

/**
 * Porta de persistência do módulo Serviços.
 *
 * A atualização acontece na entidade (`Servico.atualizar`/`alterarStatus`) e é
 * persistida por `salvar`; a criação recebe dados já validados.
 *
 * `nome` é único no catálogo **inclusive entre inativos**: `buscarPorNome`
 * compara sem diferenciar caixa e sem espaços nas bordas, e o repositório
 * traduz a violação de unicidade do banco para `ServicoNomeDuplicadoError`.
 */
export interface ServicoRepository {
  listar(filtros: ServicoFiltros): Promise<ServicoPaginado>;
  buscarPorId(id: number): Promise<Servico | null>;
  /** Comparação sem diferenciar caixa, para a regra de unicidade do nome. */
  buscarPorNome(nome: string): Promise<Servico | null>;
  criar(dados: ServicoCriacao): Promise<Servico>;
  /** Persiste uma entidade já alterada; `null` se o registro sumiu. */
  salvar(servico: Servico): Promise<Servico | null>;
}
