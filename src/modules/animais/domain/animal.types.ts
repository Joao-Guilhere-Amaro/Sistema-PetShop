import type { AnimalData } from "./animal.entity";

/** Dados já normalizados para criar um animal (o `id`/datas vêm do banco). */
export interface AnimalDadosCriacao {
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
}

/** Campos mutáveis no PATCH; `clienteId` e `ativo` têm regras próprias. */
export interface AnimalDadosAtualizacao {
  nome?: string;
  especie?: AnimalData["especie"];
  raca?: string | null;
  sexo?: AnimalData["sexo"];
  nascimento?: string | null;
  /** String decimal; a entidade normaliza e converte para o tipo do Prisma. */
  pesoKg?: string | null;
  castrado?: boolean;
  pelagem?: string | null;
  observacoes?: string | null;
  alerta?: string | null;
}
