import type { ResolvedorDePrincipal } from "../application/autenticacao";
import type { ServicoDeToken } from "../application/ports/servico-de-token";
import type { UsuarioDeAutenticacaoRepository } from "../application/ports/usuario-de-autenticacao-repository";

export interface DependenciasDoResolvedorDeToken {
  readonly servicoDeToken: ServicoDeToken;
  readonly repositorio: UsuarioDeAutenticacaoRepository;
}

/**
 * Resolvedor real: valida a assinatura/expiração do token e confirma no banco
 * que a conta existe e continua ativa.
 *
 * O papel vem do banco (não do token), então alterações de papel e
 * desativação passam a valer na requisição seguinte.
 */
export function criarResolvedorDeToken({
  servicoDeToken,
  repositorio,
}: DependenciasDoResolvedorDeToken): ResolvedorDePrincipal {
  return {
    async resolver(credencial) {
      const claims = servicoDeToken.verificar(credencial);
      if (!claims) return null;

      const usuario = await repositorio.buscarPorId(claims.usuarioId);
      if (!usuario || !usuario.ativo) return null;

      return { usuarioId: usuario.id, papel: usuario.papel };
    },
  };
}
