import type {
  FuncionarioAtualizacao,
  FuncionarioCriacao,
} from "../application/ports/funcionario-repository";
import { Funcionario } from "../domain/funcionario.entity";
import type { FuncionarioData } from "../domain/funcionario.entity";

/** Linha escalar de `Funcionario` como sai do Prisma (sem relações). */
export type FuncionarioLinha = FuncionarioData;

/** Converte a linha do banco na entidade do módulo. */
export function paraEntidade(linha: FuncionarioLinha): Funcionario {
  return new Funcionario(linha);
}

/**
 * Dados de criação no formato aceito pelo `create` do Prisma.
 *
 * `id`, `createdAt` e `updatedAt` ficam a cargo do banco (`autoincrement`,
 * `@default(now())` e `@onUpdate(now())`). `desligamento` e `userId` não entram
 * na criação: nascem `null` (decisão D2 e vínculo com Usuários).
 */
export function paraCriacao(dados: FuncionarioCriacao) {
  return {
    nome: dados.nome,
    cpf: dados.cpf,
    cargo: dados.cargo,
    telefone: dados.telefone,
    comissao: dados.comissao as FuncionarioData["comissao"],
    admissao: dados.admissao,
    ativo: dados.ativo,
  };
}

/**
 * Dados de alteração no formato aceito pelo `update` do Prisma.
 *
 * O caso de uso já entrega apenas as chaves presentes; `null` limpa o campo e
 * chave ausente não é tocada.
 */
export function paraAtualizacao(dados: FuncionarioAtualizacao) {
  const { comissao, ...resto } = dados;

  return {
    ...resto,
    ...(comissao === undefined
      ? {}
      : { comissao: comissao as FuncionarioData["comissao"] }),
  };
}
