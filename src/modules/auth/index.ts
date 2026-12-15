import type { Router } from "express";

import { relogioDoSistema } from "../../config/clock";
import type { Clock } from "../../domain/shared/clock";
import type { ResolvedorDePrincipal } from "./application/autenticacao";
import { Login } from "./application/login";
import type { HasherDeSenha } from "./application/ports/hasher-de-senha";
import type { LimitadorDeLogin } from "./application/ports/limitador-de-login";
import type { ServicoDeToken } from "./application/ports/servico-de-token";
import type { UsuarioDeAutenticacaoRepository } from "./application/ports/usuario-de-autenticacao-repository";
import type { AutenticacaoDatabase } from "./infra/database";
import { ScryptHasher } from "./infra/hasher-scrypt";
import {
  LimitadorEmMemoria,
  criarLimitadorEmMemoria,
} from "./infra/limitador-em-memoria";
import { PrismaUsuarioDeAutenticacaoRepository } from "./infra/prisma-usuario-de-autenticacao-repository";
import { criarResolvedorDeToken } from "./infra/resolvedor-de-token";
import { ServicoDeTokenHmac } from "./infra/token-hmac";
import { AuthController } from "./http/auth.controller";
import { criarAuthRouter } from "./http/auth.routes";

/** Dependências externas do módulo; os testes substituem as peças lentas. */
export interface DependenciasDoModuloDeAutenticacao {
  /** Segredo HMAC do token (`AUTH_TOKEN_SEGREDO`), mínimo de 32 caracteres. */
  readonly segredo: string;
  /** Validade do token em segundos (padrão 8 horas). */
  readonly ttlSegundos?: number;
  readonly relogio?: Clock;
  readonly db?: AutenticacaoDatabase;
  readonly hasher?: HasherDeSenha;
  readonly repositorio?: UsuarioDeAutenticacaoRepository;
  readonly servicoDeToken?: ServicoDeToken;
  /** Obrigatório: o composition root sempre injeta o limitador do login. */
  readonly limitador: LimitadorDeLogin;
}

/** Contrato entregue ao composition root da aplicação. */
export interface ModuloDeAutenticacao {
  /** Router público, montado em `/api/v1/auth` antes do `autenticar`. */
  readonly router: Router;
  /** Resolvedor Bearer usado por `autenticar`. */
  readonly resolvedorDePrincipal: ResolvedorDePrincipal;
  /** Emissor/verificador de token (útil para seed e testes). */
  readonly servicoDeToken?: ServicoDeToken;
}

/**
 * Composition root do módulo de autenticação.
 *
 * Junta o repositório Prisma, o hash scrypt e o token HMAC. Nenhum deles lê
 * configuração por conta própria: o segredo e o TTL chegam por parâmetro.
 */
export function criarModuloDeAutenticacao({
  segredo,
  ttlSegundos,
  relogio = relogioDoSistema,
  db,
  hasher = new ScryptHasher(),
  repositorio = new PrismaUsuarioDeAutenticacaoRepository(db),
  servicoDeToken = new ServicoDeTokenHmac({ segredo, ttlSegundos, relogio }),
  limitador,
}: DependenciasDoModuloDeAutenticacao): ModuloDeAutenticacao {
  const controller = new AuthController(
    new Login(repositorio, hasher, servicoDeToken),
  );

  return {
    router: criarAuthRouter(controller, limitador),
    resolvedorDePrincipal: criarResolvedorDeToken({
      servicoDeToken,
      repositorio,
    }),
    servicoDeToken,
  };
}

export type {
  Principal,
  ResolvedorDePrincipal,
} from "./application/autenticacao";
export { resolvedorIndisponivel } from "./application/autenticacao";
export { Login } from "./application/login";
export type {
  LoginEntrada,
  LoginSaida,
  UsuarioAutenticado,
} from "./application/login";
export type { HasherDeSenha } from "./application/ports/hasher-de-senha";
export type {
  ConfiguracaoDoLimite,
  ConfiguracaoDoLimitadorDeLogin,
  ConsultaDeLimite,
  LimitadorDeLogin,
} from "./application/ports/limitador-de-login";
export { limitadorIlimitado } from "./application/ports/limitador-de-login";
export type {
  ClaimsDoToken,
  ServicoDeToken,
  TokenEmitido,
} from "./application/ports/servico-de-token";
export type {
  UsuarioDeAutenticacao,
  UsuarioDeAutenticacaoRepository,
} from "./application/ports/usuario-de-autenticacao-repository";
export { ScryptHasher } from "./infra/hasher-scrypt";
export {
  LimitadorEmMemoria,
  criarLimitadorEmMemoria,
  type OpcoesDoLimitadorEmMemoria,
} from "./infra/limitador-em-memoria";
export { PrismaUsuarioDeAutenticacaoRepository } from "./infra/prisma-usuario-de-autenticacao-repository";
export { criarResolvedorDeToken } from "./infra/resolvedor-de-token";
export {
  ServicoDeTokenHmac,
  type OpcoesDoServicoDeToken,
} from "./infra/token-hmac";

export {
  ACOES,
  MATRIZ_DE_PERMISSOES,
  ORDEM_DE_PAPEIS,
  PAPEIS,
  RECURSOS,
  ehPapel,
  escopoDeAcesso,
  papelMinimo,
  papeisPermitidos,
  pode,
  regraDe,
} from "./domain/permissoes";
export type { Acao, Papel, Recurso, RegraDeAcesso } from "./domain/permissoes";

export {
  PAPEIS_ATRIBUIVEIS_PELO_GERENTE,
  filtroDeFuncionarios,
  papeisAtribuiveisPor,
  podeGerenciarConta,
  podeVerFuncionario,
  validarAlteracaoDePapel,
  validarCriacaoDeUsuario,
  validarDesativacaoDeUsuario,
  validarEdicaoDeUsuario,
  validarReativacaoDeUsuario,
  validarVinculoDeFuncionario,
} from "./domain/politicas";
export type { ContaDeUsuario, FuncionarioComVinculo } from "./domain/politicas";

export {
  AutoAlteracaoNaoPermitidaError,
  CredenciaisInvalidasError,
  FuncionarioJaVinculadoError,
  NaoAutenticadoError,
  SemPermissaoError,
  UltimoAdminError,
} from "./domain/errors";

export {
  autenticar,
  autorizar,
  credencialBearer,
  responderNaoAutenticado,
  responderSemPermissao,
} from "./http/auth.middleware";
export {
  CODIGO_RATE_LIMITED,
  MENSAGEM_RATE_LIMITED,
  emailDoCorpo,
  limitarLogin,
} from "./http/limitador-de-login.middleware";
export {
  definirPrincipal,
  limparPrincipal,
  obterPrincipal,
} from "./http/contexto";
export {
  mapearErroDeAutorizacao,
  tratarErrosDeAutenticacao,
  tratarErrosDeAutorizacao,
} from "./http/auth-error-handler";
