import type { Animal, AnimalData } from "../../domain/animal.entity";

export type AnimalOrdenacao = "nome" | "createdAt";
export type DirecaoOrdenacao = "asc" | "desc";

/** Corpo de `POST /animais`. */
export interface CriarAnimalInput {
  nome: string;
  especie: AnimalData["especie"];
  clienteId: number;
  raca?: string | null;
  sexo?: AnimalData["sexo"];
  nascimento?: string | null;
  pesoKg?: string | null;
  castrado?: boolean;
  pelagem?: string | null;
  observacoes?: string | null;
  alerta?: string | null;
}

/** Corpo de `PATCH /animais/:id`; `clienteId` e `ativo` não entram. */
export type AtualizarAnimalInput = Partial<Omit<CriarAnimalInput, "clienteId">>;

/** Corpo de `PATCH /animais/:id/status`. */
export interface AlterarStatusAnimalInput {
  ativo: boolean;
}

/** Query de `GET /animais` e de `GET /clientes/:id/animais`. */
export interface ListarAnimaisInput {
  busca?: string;
  clienteId?: number;
  especie?: AnimalData["especie"];
  sexo?: NonNullable<AnimalData["sexo"]>;
  ativo?: boolean;
  castrado?: boolean;
  page?: number;
  limit?: number;
  ordenarPor?: AnimalOrdenacao;
  ordem?: DirecaoOrdenacao;
}

/** Animal no formato do contrato (seção 2 de `docs/contratos/animais.md`). */
export interface AnimalSaida {
  id: number;
  nome: string;
  especie: AnimalData["especie"];
  raca: string | null;
  sexo: AnimalData["sexo"];
  nascimento: string | null;
  pesoKg: string | null;
  castrado: boolean;
  pelagem: string | null;
  observacoes: string | null;
  alerta: string | null;
  clienteId: number;
  ativo: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface MetaPaginacao {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface ListarAnimaisSaida {
  itens: AnimalSaida[];
  meta: MetaPaginacao;
}

export interface AlterarStatusAnimalSaida {
  id: number;
  ativo: boolean;
  updatedAt: string;
}

/** Converte um `Date` (ou string ISO) para ISO 8601 UTC. */
export function paraDataIso(valor: Date | string): string {
  return (valor instanceof Date ? valor : new Date(valor)).toISOString();
}

/** Projeta a entidade no DTO de saída do contrato. */
export function paraAnimalSaida(animal: Animal): AnimalSaida {
  return {
    id: animal.id,
    nome: animal.nome,
    especie: animal.especie,
    raca: animal.raca,
    sexo: animal.sexo,
    nascimento: animal.nascimento,
    pesoKg: animal.pesoKg,
    castrado: animal.castrado,
    pelagem: animal.pelagem,
    observacoes: animal.observacoes,
    alerta: animal.alerta,
    clienteId: animal.clienteId,
    ativo: animal.ativo,
    createdAt: paraDataIso(animal.createdAt),
    updatedAt: paraDataIso(animal.updatedAt),
  };
}
