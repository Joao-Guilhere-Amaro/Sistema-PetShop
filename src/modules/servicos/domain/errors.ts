import { DomainError } from "../../../domain/shared/domain-error";

/**
 * Nome já usado por outro serviço do catálogo.
 *
 * A unicidade vale **inclusive entre serviços inativos** (`nome` é `@unique` no
 * contrato Prisma). Vira **409** `SERVICO_NOME_DUPLICADO` no contrato HTTP; o
 * mesmo erro é lançado pela checagem do caso de uso e pela tradução da violação
 * de unicidade do banco (SQLSTATE `23505` no PostgreSQL).
 */
export class ServicoNomeDuplicadoError extends DomainError {
  readonly nome: string;

  constructor(nome: string) {
    super(`Já existe um serviço com o nome "${nome}".`);
    this.nome = nome;
  }
}
