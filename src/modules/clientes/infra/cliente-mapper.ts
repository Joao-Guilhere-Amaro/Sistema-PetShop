import type {
  ClienteAtualizacao,
  ClienteCriacao,
} from "../application/ports/cliente-repository";
import { Cliente } from "../domain/cliente.entity";
import type { ClienteData } from "../domain/cliente.entity";

/** Linha escalar de `Cliente` como sai do Prisma (sem relações). */
export type ClienteLinha = ClienteData;

/** Converte a linha do banco na entidade do módulo. */
export function paraEntidade(linha: ClienteLinha): Cliente {
  return new Cliente(linha);
}

/**
 * Dados de criação no formato aceito pelo `create` do Prisma.
 *
 * `id`, `createdAt` e `updatedAt` ficam a cargo do banco (`autoincrement`,
 * `@default(now())` e `@onUpdate(now())`).
 */
export function paraCriacao(dados: ClienteCriacao) {
  return {
    nome: dados.nome,
    cpfCnpj: dados.cpfCnpj,
    email: dados.email,
    telefone: dados.telefone,
    whatsapp: dados.whatsapp,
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
 * chave ausente não é tocada.
 */
export function paraAtualizacao(dados: ClienteAtualizacao) {
  return { ...dados };
}
