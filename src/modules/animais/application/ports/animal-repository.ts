import type { Animal, AnimalData } from "../../domain/animal.entity";
import type { AnimalOrdenacao, DirecaoOrdenacao } from "../dto/animal.dto";

/** Filtros já normalizados da listagem. */
export interface AnimalFiltros {
  busca?: string;
  clienteId?: number;
  especie?: AnimalData["especie"];
  sexo?: NonNullable<AnimalData["sexo"]>;
  ativo?: boolean;
  castrado?: boolean;
  page: number;
  limit: number;
  ordenarPor: AnimalOrdenacao;
  ordem: DirecaoOrdenacao;
}

export interface AnimalPaginado {
  itens: Animal[];
  total: number;
}

/** Dados já validados/normalizados para criar um animal. */
export interface AnimalCriacao {
  nome: string;
  especie: AnimalData["especie"];
  raca: AnimalData["raca"];
  sexo: AnimalData["sexo"];
  nascimento: AnimalData["nascimento"];
  pesoKg: AnimalData["pesoKg"];
  castrado: boolean;
  pelagem: AnimalData["pelagem"];
  observacoes: AnimalData["observacoes"];
  alerta: AnimalData["alerta"];
  clienteId: number;
  ativo: boolean;
}

/** Campos mutáveis no PATCH; `clienteId` e `ativo` têm regras próprias. */
export type AnimalAtualizacao = Partial<
  Omit<AnimalCriacao, "clienteId" | "ativo">
>;

/**
 * Porta de persistência do módulo Animais.
 *
 * A atualização é feita na entidade (`Animal.atualizar`/`alterarStatus`) e
 * persistida por `salvar`; a criação recebe dados já validados.
 */
export interface AnimalRepository {
  listar(filtros: AnimalFiltros): Promise<AnimalPaginado>;
  buscarPorId(id: number): Promise<Animal | null>;
  criar(dados: AnimalCriacao): Promise<Animal>;
  /** Persiste uma entidade já alterada; `null` se o registro sumiu. */
  salvar(animal: Animal): Promise<Animal | null>;
}
