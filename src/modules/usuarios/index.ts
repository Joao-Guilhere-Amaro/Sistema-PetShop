import type { HasherDeSenha } from "../auth";
import { ScryptHasher } from "../auth";
import type { UsuarioRepository } from "./application/ports/usuario-repository";
import { AlterarPapelUsuario } from "./application/use-cases/alterar-papel-usuario";
import { AlterarStatusUsuario } from "./application/use-cases/alterar-status-usuario";
import { AtualizarUsuario } from "./application/use-cases/atualizar-usuario";
import { BuscarUsuario } from "./application/use-cases/buscar-usuario";
import { CriarUsuario } from "./application/use-cases/criar-usuario";
import { ListarUsuarios } from "./application/use-cases/listar-usuarios";
import { UsuarioController } from "./http/usuario.controller";
import { criarUsuarioRouter } from "./http/usuario.routes";
import { PrismaUsuarioRepository } from "./infra/prisma-usuario-repository";

export { tratarErrosDeUsuario } from "./http/usuario-error-handler";

/**
 * Composition root do módulo Usuários.
 *
 * Monta o repositório Prisma (ou o fake injetado pelos testes), o hasher
 * scrypt existente, os casos de uso, o controller e o router. O `src/index.ts`
 * registra o router em `/api/v1/usuarios` e o middleware de erro depois dele.
 */
export function criarModuloUsuarios(
  usuarios: UsuarioRepository = new PrismaUsuarioRepository(),
  hasher: HasherDeSenha = new ScryptHasher(),
) {
  const controller = new UsuarioController(
    new ListarUsuarios(usuarios),
    new BuscarUsuario(usuarios),
    new CriarUsuario(usuarios, hasher),
    new AtualizarUsuario(usuarios),
    new AlterarStatusUsuario(usuarios),
    new AlterarPapelUsuario(usuarios),
  );

  return { router: criarUsuarioRouter(controller), controller };
}
