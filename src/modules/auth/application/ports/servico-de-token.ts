/** Resultado da emissão de um token de acesso. */
export interface TokenEmitido {
  readonly token: string;
  readonly expiraEm: Date;
}

/** Claims mínimas de um token válido. O papel é sempre lido do banco. */
export interface ClaimsDoToken {
  readonly usuarioId: number;
}

/**
 * Porta de token de acesso.
 *
 * `verificar` devolve `null` para token ausente/malformado, assinatura
 * inválida ou expirado — nunca lança por credencial ruim.
 */
export interface ServicoDeToken {
  emitir(usuarioId: number): TokenEmitido;
  verificar(token: string): ClaimsDoToken | null;
}
