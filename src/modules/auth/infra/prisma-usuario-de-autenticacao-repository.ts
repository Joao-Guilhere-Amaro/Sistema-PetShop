import type { Models } from "../../../../prisma/contract";
import type {
  UsuarioDeAutenticacao,
  UsuarioDeAutenticacaoRepository,
} from "../application/ports/usuario-de-autenticacao-repository";
import type { Papel } from "../domain/permissoes";
import { dbPadrao, type AutenticacaoDatabase } from "./database";

/**
 * Colunas escalares de `User` lidas para autenticação.
 *
 * As relações não são carregadas: login e resolução de token só precisam de
 * identidade, papel, situação e hash.
 */
type LinhaDeUsuario = Pick<
  Models.public_User,
  "id" | "name" | "username" | "email" | "papel" | "ativo" | "senhaHash"
>;

function nomeDeExibicao(linha: LinhaDeUsuario): string {
  return linha.name?.trim() || linha.username?.trim() || linha.email;
}

/**
 * Converte a linha do banco na projeção de autenticação.
 *
 * O hash é mantido apenas para a verificação do login; nenhum outro campo
 * sensível é copiado e o objeto nunca é serializado em resposta.
 */
function paraUsuario(linha: LinhaDeUsuario | null): UsuarioDeAutenticacao | null {
  if (!linha) return null;

  return {
    id: linha.id,
    nome: nomeDeExibicao(linha),
    email: linha.email,
    papel: linha.papel as Papel,
    ativo: linha.ativo,
    senhaHash: linha.senhaHash,
  };
}

/** Leitura de `User` para login e para o resolvedor de token. */
export class PrismaUsuarioDeAutenticacaoRepository
  implements UsuarioDeAutenticacaoRepository
{
  constructor(private readonly db: AutenticacaoDatabase = dbPadrao) {}

  async buscarPorEmail(
    email: string,
  ): Promise<UsuarioDeAutenticacao | null> {
    const linha = await this.db.orm.public.User.where((usuario) =>
      usuario.email.eq(email),
    ).first();

    return paraUsuario(linha);
  }

  async buscarPorId(id: number): Promise<UsuarioDeAutenticacao | null> {
    const linha = await this.db.orm.public.User.where((usuario) =>
      usuario.id.eq(id),
    ).first();

    return paraUsuario(linha);
  }
}
