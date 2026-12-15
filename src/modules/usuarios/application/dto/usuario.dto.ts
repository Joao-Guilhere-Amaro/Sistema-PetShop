import type { Papel } from "../../../../domain/usuario/papel";
import type { UsuarioRegistro } from "../ports/usuario-repository";

/** Ordenações aceitas pela listagem. */
export type UsuarioOrdenacao = "nome" | "email" | "createdAt";

/** Direção da ordenação. */
export type DirecaoOrdenacao = "asc" | "desc";

/**
 * Corpo aceito por `POST /usuarios`.
 *
 * A validação de forma fica na borda (Zod, 400); nome, e-mail, senha, papel e
 * existência do funcionário são regras de domínio (422). `senha` é o único
 * campo sensível aceito e só existe neste corpo.
 */
export interface CriarUsuarioInput {
  nome: string;
  email: string;
  senha: string;
  papel: Papel;
  /** Vínculo opcional com um funcionário existente e ainda não vinculado. */
  funcionarioId?: number | null;
}

/**
 * Corpo aceito por `PATCH /usuarios/:id`.
 *
 * Apenas dados cadastrais. Papel tem rota própria (`/papel`), situação tem
 * rota própria (`/status`) e senha não é aceita por nenhuma das duas: troca de
 * senha é um fluxo futuro (`change-password`).
 */
export interface AtualizarUsuarioInput {
  nome?: string;
  email?: string;
}

/** Corpo aceito por `PATCH /usuarios/:id/status`. */
export interface AlterarStatusUsuarioInput {
  ativo: boolean;
}

/** Corpo aceito por `PATCH /usuarios/:id/papel`. */
export interface AlterarPapelUsuarioInput {
  papel: Papel;
}

/** Query aceita por `GET /usuarios`. */
export interface ListarUsuariosInput {
  busca?: string;
  papel?: Papel;
  ativo?: boolean;
  page?: number;
  limit?: number;
  ordenarPor?: UsuarioOrdenacao;
  ordem?: DirecaoOrdenacao;
}

/**
 * Usuário no formato do contrato (seção 2 de `docs/contratos/usuarios.md`).
 *
 * `senhaHash`, `username` e relações internas nunca aparecem aqui: o wire só
 * indica se a conta tem funcionário vinculado (`possuiFuncionario`).
 */
export interface UsuarioSaida {
  id: number;
  nome: string;
  email: string;
  papel: Papel;
  ativo: boolean;
  possuiFuncionario: boolean;
  createdAt: string;
  updatedAt: string;
}

/** Metadados de paginação do contrato. */
export interface MetaPaginacao {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

/** Resultado de `GET /usuarios`. */
export interface ListarUsuariosSaida {
  itens: UsuarioSaida[];
  meta: MetaPaginacao;
}

/** Resultado de `PATCH /usuarios/:id/status`. */
export interface AlterarStatusUsuarioSaida {
  id: number;
  ativo: boolean;
  updatedAt: string;
}

/** Converte um `Date` (ou string ISO) para ISO 8601 UTC. */
export function paraDataIso(valor: Date | string): string {
  return (valor instanceof Date ? valor : new Date(valor)).toISOString();
}

/**
 * Nome de exibição do usuário.
 *
 * Novas contas sempre têm `name`; contas antigas podem ter apenas `username`
 * ou o próprio e-mail (mesma regra do login, para o wire nunca devolver nulo).
 */
function nomeDeExibicao(usuario: UsuarioRegistro["usuario"]): string {
  return usuario.name?.trim() || usuario.username?.trim() || usuario.email;
}

/** Projeta a entidade de persistência no DTO de saída do contrato. */
export function paraUsuarioSaida(registro: UsuarioRegistro): UsuarioSaida {
  const usuario = registro.usuario;

  return {
    id: usuario.id,
    nome: nomeDeExibicao(usuario),
    email: usuario.email,
    papel: usuario.papel as Papel,
    ativo: usuario.ativo,
    possuiFuncionario: registro.possuiFuncionario,
    createdAt: paraDataIso(usuario.createdAt),
    updatedAt: paraDataIso(usuario.updatedAt),
  };
}
