import type { Usuario } from "../usuario/usuario";

/**
 * Porta de persistência de usuários, declarada no domínio e implementada
 * pela infraestrutura. O domínio não conhece ORM nem Express.
 */
export interface UsuarioRepository {
  buscarPorId(id: string): Promise<Usuario | null>;
  salvar(usuario: Usuario): Promise<void>;
}
