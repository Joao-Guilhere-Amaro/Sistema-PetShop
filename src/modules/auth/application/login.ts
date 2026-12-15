import { CredenciaisInvalidasError } from "../domain/errors";
import type { Papel } from "../domain/permissoes";
import type { HasherDeSenha } from "./ports/hasher-de-senha";
import type { ServicoDeToken } from "./ports/servico-de-token";
import type { UsuarioDeAutenticacaoRepository } from "./ports/usuario-de-autenticacao-repository";

/**
 * Hash sintaticamente válido usado quando o e-mail não existe.
 *
 * Verificá-lo mantém o custo do login parecido independentemente de a conta
 * existir, dificultando a enumeração de e-mails por tempo de resposta.
 */
const HASH_FICTICIO =
  "scrypt$131072$8$1$vpGb4gxp9pAi_FkC6PYPDw$SH8ViQph05mrcRwZ7OmnYE_f81_rJoYsUciiD_uc55tMi9eQBDAyY8-pMYU_N9r7SU2ipNBYJ4ijyOHCSbBUBw";

export interface LoginEntrada {
  readonly email: string;
  readonly senha: string;
}

export interface UsuarioAutenticado {
  readonly id: number;
  readonly nome: string;
  readonly email: string;
  readonly papel: Papel;
}

export interface LoginSaida {
  readonly token: string;
  readonly expiraEm: Date;
  readonly usuario: UsuarioAutenticado;
}

/**
 * Caso de uso de login (e-mail + senha).
 *
 * Regras:
 * - e-mail inexistente, senha errada, conta inativa ou conta sem senha
 *   produzem o **mesmo** erro (`CredenciaisInvalidasError`), sem revelar qual
 *   condição falhou;
 * - a senha só existe em memória durante a verificação; hash e senha nunca
 *   entram no resultado nem em log.
 */
export class Login {
  constructor(
    private readonly usuarios: UsuarioDeAutenticacaoRepository,
    private readonly hasher: HasherDeSenha,
    private readonly tokens: ServicoDeToken,
  ) {}

  async executar(entrada: LoginEntrada): Promise<LoginSaida> {
    const email = entrada.email.trim().toLowerCase();
    const usuario = await this.usuarios.buscarPorEmail(email);

    const confere = await this.hasher.verificarSenha(
      entrada.senha,
      usuario?.senhaHash ?? HASH_FICTICIO,
    );

    if (!usuario || !usuario.senhaHash || !confere || !usuario.ativo) {
      throw new CredenciaisInvalidasError();
    }

    const { token, expiraEm } = this.tokens.emitir(usuario.id);

    return {
      token,
      expiraEm,
      usuario: {
        id: usuario.id,
        nome: usuario.nome,
        email: usuario.email,
        papel: usuario.papel,
      },
    };
  }
}
