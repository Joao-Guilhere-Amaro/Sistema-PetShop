import type {
  UsuarioAtualizacao,
  UsuarioCriacao,
} from "../application/ports/usuario-repository";
import type { UserData } from "../domain/user.entity";
import { User } from "../domain/user.entity";

/** Linha escalar de `User` como sai do Prisma (sem relações). */
export type UsuarioLinha = UserData;

/** Converte a linha do banco na entidade do módulo. */
export function paraEntidade(linha: UsuarioLinha): User {
  return new User(linha);
}

/**
 * Dados de criação no formato aceito pelo `create` do Prisma.
 *
 * `id`, `username`, `ultimoLogin` e timestamps não entram: ficam nulos/default
 * do banco. `funcionarioId` é gravado na relação inversa
 * (`Funcionario.userId`), não neste `create`.
 */
export function paraCriacao(dados: UsuarioCriacao) {
  return {
    email: dados.email,
    name: dados.nome,
    senhaHash: dados.senhaHash,
    papel: dados.papel as UserData["papel"],
    ativo: dados.ativo,
  };
}

/**
 * Dados de alteração no formato aceito pelo `update` do Prisma.
 *
 * `nome` no wire corresponde a `User.name`; chave ausente não é tocada.
 */
export function paraAtualizacao(dados: UsuarioAtualizacao) {
  return {
    ...(dados.nome === undefined ? {} : { name: dados.nome }),
    ...(dados.email === undefined ? {} : { email: dados.email }),
  };
}
