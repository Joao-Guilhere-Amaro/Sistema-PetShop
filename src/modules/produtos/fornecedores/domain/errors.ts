import { DomainError } from "../../../../domain/shared/domain-error";

/**
 * Documento (CPF/CNPJ) já pertence a outro fornecedor.
 *
 * A unicidade é a constraint `Fornecedor_cnpj_key UNIQUE (cnpj)` do contrato
 * Prisma (`prisma/contract/50-produtos.prisma:63`), que vale **inclusive para
 * fornecedores inativos**; a porta de persistência traduz `SQLSTATE 23505` para
 * este erro. A mensagem é genérica e não revela qual fornecedor detém o
 * documento (decisão D2 do contrato).
 */
export class DocumentoDuplicadoError extends DomainError {
  constructor() {
    super("Já existe um fornecedor com este documento.");
  }
}

/** Fornecedor inexistente, reaproveitando o erro do agregado clássico. */
export { FornecedorNaoEncontradoError } from "../../../../domain/fornecedor/errors";
