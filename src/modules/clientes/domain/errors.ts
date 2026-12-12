import { DomainError } from "../../../domain/shared/domain-error";

/**
 * CPF/CNPJ já pertence a outro cliente não excluído.
 *
 * A unicidade é garantida pelo índice parcial `uq_cliente_cpfcnpj_ativo`
 * (`prisma/contract/30-clientes.prisma:65`); a porta de persistência traduz a
 * violação para este erro.
 */
export class CpfCnpjDuplicadoError extends DomainError {
  constructor() {
    super("Já existe um cliente com este CPF/CNPJ.");
  }
}
