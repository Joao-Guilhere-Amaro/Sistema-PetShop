/** Limite de tentativas: máximo dentro de uma janela deslizante. */
export interface ConfiguracaoDoLimite {
  readonly maximo: number;
  readonly janelaMs: number;
}

/** Limites do login por IP e por e-mail. */
export interface ConfiguracaoDoLimitadorDeLogin {
  readonly porIp: ConfiguracaoDoLimite;
  readonly porEmail: ConfiguracaoDoLimite;
}

/** Resultado da consulta: bloqueado e segundos até liberar. */
export interface ConsultaDeLimite {
  readonly bloqueado: boolean;
  readonly retryAfterSegundos: number;
}

/**
 * Porta do limitador de tentativas de login.
 *
 * `verificar` não altera contadores; quem chama registra a tentativa por IP e,
 * quando a resposta é 401, a falha por e-mail. Assim o limite por e-mail conta
 * **falhas** (inclusive de e-mails inexistentes) e o limite por IP conta
 * **requisições**, conforme o contrato.
 */
export interface LimitadorDeLogin {
  verificar(ip: string, email: string | null): ConsultaDeLimite;
  registrarTentativa(ip: string): void;
  registrarFalha(email: string): void;
}

/**
 * Implementação nula, usada apenas em testes que não exercitam o limite.
 *
 * O composition root da aplicação sempre injeta o limitador em memória com a
 * configuração do ambiente — não existe caminho de produção sem limite.
 */
export const limitadorIlimitado: LimitadorDeLogin = {
  verificar: () => ({ bloqueado: false, retryAfterSegundos: 0 }),
  registrarTentativa: () => {},
  registrarFalha: () => {},
};
