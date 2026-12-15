import { DomainError } from "../../../domain/shared/domain-error";

/**
 * CPF já pertence a outro funcionário.
 *
 * `Funcionario.cpf` é `@unique` global (`prisma/contract/20-usuarios.prisma:59`),
 * então o mesmo CPF não pode ser reaproveitado nem por funcionário desligado
 * (decisão D1). A mensagem não revela de quem é o CPF, nem se o registro
 * existente está ativo.
 */
export class FuncionarioCpfDuplicadoError extends DomainError {
  constructor() {
    super("Já existe um funcionário com este CPF.");
  }
}

/**
 * Funcionário ativo não pode manter data de desligamento.
 *
 * Invariante do contrato (decisão D2): `desligamento` preenchido exige
 * `ativo = false`. A reativação só acontece depois de limpar a data em
 * `PATCH /funcionarios/:id`.
 */
export class FuncionarioAtivoComDesligamentoError extends DomainError {
  constructor() {
    super(
      "Funcionário ativo não pode ter data de desligamento. Limpe o desligamento antes de ativá-lo.",
    );
  }
}
