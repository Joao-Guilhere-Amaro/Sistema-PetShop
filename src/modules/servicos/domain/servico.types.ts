/**
 * Dados já normalizados para criar um serviço do catálogo.
 *
 * `id` e datas vêm da persistência; `ativo` nasce `true` porque o `POST` não
 * aceita situação.
 */
export interface ServicoDadosCriacao {
  nome: string;
  descricao: string;
  /** String decimal com ponto e 2 casas (ex.: `"90.00"`). */
  preco: string;
  duracaoMinutos: number;
  ativo: boolean;
}

/**
 * Campos mutáveis no `PATCH /servicos/:id`.
 *
 * `ativo` não entra aqui: a situação tem rota própria. Nenhum campo aceita
 * `null` — descrição, preço e duração são obrigatórios no registro.
 */
export interface ServicoDadosAtualizacao {
  nome?: string;
  descricao?: string;
  preco?: string;
  duracaoMinutos?: number;
}
