import type { Papel } from "../../domain/permissoes";

/**
 * Projeção de `User` necessária para autenticar e autorizar.
 *
 * `senhaHash` só é preenchido para o login; o resolvedor de token ignora o
 * campo. Nenhum outro dado do usuário (nem o hash) sai deste módulo.
 */
export interface UsuarioDeAutenticacao {
  readonly id: number;
  /** Nome de exibição já resolvido (`name` → `username` → e-mail). */
  readonly nome: string;
  readonly email: string;
  readonly papel: Papel;
  readonly ativo: boolean;
  readonly senhaHash: string | null;
}

/** Porta de leitura de usuários para o módulo de autenticação. */
export interface UsuarioDeAutenticacaoRepository {
  buscarPorEmail(email: string): Promise<UsuarioDeAutenticacao | null>;
  buscarPorId(id: number): Promise<UsuarioDeAutenticacao | null>;
}
