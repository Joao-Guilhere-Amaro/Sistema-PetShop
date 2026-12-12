/**
 * Abstração de tempo do domínio.
 *
 * Entidades recebem `Date` por parâmetro; serviços recebem um `Clock`.
 * O domínio nunca lê o relógio do sistema diretamente.
 */
export interface Clock {
  agora(): Date;
}
