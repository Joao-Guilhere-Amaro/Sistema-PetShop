import type { FornecedorData } from "../../domain/fornecedor.entity";
import type { Fornecedor } from "../domain/fornecedor.entity";
import type {
  FornecedorAtualizacao,
  FornecedorCriacao,
} from "../application/ports/fornecedor-repository";

/** Linha escalar de `Fornecedor` como sai do Prisma (sem relações). */
export type FornecedorLinha = FornecedorData;

/**
 * Converte a linha do banco na entidade do módulo.
 *
 * É aqui que a coluna `cnpj` vira `documento` — a única tradução de nome entre
 * persistência e domínio (decisão D1 do contrato).
 */
export function paraEntidade(linha: FornecedorLinha): Fornecedor {
  const { cnpj, ...resto } = linha;
  return { ...resto, documento: cnpj };
}

/**
 * Dados de criação no formato aceito pelo `create` do Prisma.
 *
 * `id`, `createdAt` e `updatedAt` ficam a cargo do banco (`autoincrement`,
 * `@default(now())` e `@onUpdate(now())`).
 */
export function paraCriacao(dados: FornecedorCriacao) {
  return {
    razaoSocial: dados.razaoSocial,
    nomeFantasia: dados.nomeFantasia,
    cnpj: dados.documento,
    inscricaoEstadual: dados.inscricaoEstadual,
    email: dados.email,
    telefone: dados.telefone,
    logradouro: dados.logradouro,
    numero: dados.numero,
    complemento: dados.complemento,
    bairro: dados.bairro,
    cidade: dados.cidade,
    uf: dados.uf,
    cep: dados.cep,
    observacoes: dados.observacoes,
    ativo: dados.ativo,
  };
}

/**
 * Dados de alteração no formato aceito pelo `update` do Prisma.
 *
 * O caso de uso já entrega apenas as chaves presentes; `null` limpa o campo e
 * chave ausente não é tocada. `documento` volta como `cnpj`.
 */
export function paraAtualizacao(dados: FornecedorAtualizacao) {
  const { documento, ...resto } = dados;

  return documento === undefined ? resto : { ...resto, cnpj: documento };
}
