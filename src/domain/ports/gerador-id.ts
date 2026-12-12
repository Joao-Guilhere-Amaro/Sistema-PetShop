/**
 * Geração de identificadores injetada. O domínio não conhece `randomUUID`
 * nem qualquer detalhe de infraestrutura.
 */
export interface GeradorId {
  gerar(): string;
}
