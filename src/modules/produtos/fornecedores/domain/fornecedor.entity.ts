import type { FornecedorProps } from "../../domain/fornecedor.entity";

/**
 * Fornecedor como a aplicação deste módulo o enxerga.
 *
 * Reaproveita os tipos derivados do contrato Prisma
 * (`src/modules/produtos/domain/fornecedor.entity.ts`) e troca **apenas** o
 * nome da coluna `cnpj` pelo nome de domínio `documento` (CPF de 11 ou CNPJ de
 * 14 dígitos). A tradução `documento` ⇄ `cnpj` fica no mapper de persistência.
 *
 * Decisão D1 do contrato (`docs/contratos/fornecedores.md`): a coluna mantém o
 * nome `cnpj`; renomeá-la exige migration futura e está fora desta tarefa.
 */
export type Fornecedor = Omit<FornecedorProps, "cnpj"> & {
  /** Somente dígitos: 11 (CPF) ou 14 (CNPJ). */
  documento: string | null;
};
