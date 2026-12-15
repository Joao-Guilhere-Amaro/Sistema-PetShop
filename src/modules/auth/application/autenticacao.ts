import type { Papel } from "../domain/permissoes";

/**
 * Identidade já autenticada de quem faz a requisição.
 *
 * Contém apenas o necessário para autorizar. Nunca carregue senha, hash ou
 * qualquer dado de credencial neste objeto: ele circula pela borda e pode
 * acabar em resposta/log.
 */
export interface Principal {
  readonly usuarioId: number;
  readonly papel: Papel;
}

/**
 * Porta de autenticação: transforma a credencial bruta (o token Bearer) no
 * principal correspondente.
 *
 * O módulo de login (etapa seguinte) implementa esta porta — validando a
 * assinatura/expiração do token e consultando `User` para confirmar que a
 * conta segue ativa. Enquanto ele não existe, `src/index.ts` monta a
 * aplicação com `resolvedorIndisponivel`, que nega toda credencial.
 *
 * Contrato:
 * - credencial válida e conta ativa → `Principal`;
 * - credencial inválida, expirada ou conta inativa → `null`;
 * - falha inesperada → pode lançar; a borda converte em 401 sem vazar detalhe.
 */
export interface ResolvedorDePrincipal {
  resolver(credencial: string): Promise<Principal | null> | Principal | null;
}

/** Resolvedor de transição: nenhum token é aceito (toda rota responde 401). */
export const resolvedorIndisponivel: ResolvedorDePrincipal = {
  resolver: () => null,
};
