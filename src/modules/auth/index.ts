export type {
  Principal,
  ResolvedorDePrincipal,
} from "./application/autenticacao";
export { resolvedorIndisponivel } from "./application/autenticacao";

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
  validarVinculoDeFuncionario,
} from "./domain/politicas";
export type { ContaDeUsuario, FuncionarioComVinculo } from "./domain/politicas";

export {
  AutoAlteracaoNaoPermitidaError,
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
export { definirPrincipal, limparPrincipal, obterPrincipal } from "./http/contexto";
export {
  mapearErroDeAutorizacao,
  tratarErrosDeAutorizacao,
} from "./http/auth-error-handler";
