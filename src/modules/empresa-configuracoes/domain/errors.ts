import { DomainError } from "../../../domain/shared/domain-error";
import type { ConfiguracaoRecurso } from "./types";

/**
 * Instalação sem a linha única de `Empresa` (seed não executado).
 *
 * Vira **404** `EMPRESA_NAO_CONFIGURADA` no contrato HTTP (seção 8, decisão 1).
 */
export class EmpresaNaoConfiguradaError extends DomainError {
  constructor() {
    super("A empresa desta instalação ainda não foi configurada.");
  }
}

/**
 * Instalação sem a linha do singleton de configuração pedido.
 *
 * Vira **404** `CONFIGURACAO_NAO_ENCONTRADA`.
 */
export class ConfiguracaoNaoEncontradaError extends DomainError {
  readonly recurso: ConfiguracaoRecurso;

  constructor(recurso: ConfiguracaoRecurso) {
    super(`A configuração de ${recurso} ainda não foi criada.`);
    this.recurso = recurso;
  }
}

/**
 * `PATCH` sem nenhum campo mutável.
 *
 * A borda (Zod) também recusa o corpo vazio com 400; este erro é a defesa do
 * caso de uso e vira 400 no mapeamento HTTP.
 */
export class AtualizacaoVaziaError extends DomainError {
  constructor() {
    super("Informe pelo menos um campo para atualizar.");
  }
}
