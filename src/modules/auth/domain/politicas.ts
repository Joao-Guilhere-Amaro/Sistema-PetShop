import type { Principal } from "../application/autenticacao";
import {
  AutoAlteracaoNaoPermitidaError,
  FuncionarioJaVinculadoError,
  SemPermissaoError,
  UltimoAdminError,
} from "./errors";
import { PAPEIS, pode } from "./permissoes";
import type { Papel } from "./permissoes";

/**
 * Políticas de objeto: decisões que dependem de **quem é o alvo**, e não só do
 * papel do ator. Ficam aqui (e não nos controllers) para que o mesmo conjunto
 * de regras seja reutilizado pelos casos de uso de Usuários e Funcionários
 * quando esses endpoints forem implementados.
 *
 * Regras aprovadas:
 * - ADMIN cria/edita qualquer papel, inclusive ADMIN.
 * - GERENTE só cria/edita ATENDENTE, TOSADOR e VETERINARIO e nunca toca conta
 *   ADMIN.
 * - Ninguém altera o próprio papel nem desativa a si mesmo.
 * - A instalação nunca fica sem ADMIN ativo (409 `ULTIMO_ADMIN`).
 */

/** Papéis que um GERENTE pode conceder a uma conta. */
export const PAPEIS_ATRIBUIVEIS_PELO_GERENTE: readonly Papel[] = [
  "ATENDENTE",
  "TOSADOR",
  "VETERINARIO",
];

/** Conta alvo de uma operação de gestão de usuários. */
export interface ContaDeUsuario {
  readonly id: number;
  readonly papel: Papel;
  readonly ativo: boolean;
}

/** Papéis que o ator pode atribuir (criar ou promover/rebaixar para). */
export function papeisAtribuiveisPor(ator: Principal): readonly Papel[] {
  switch (ator.papel) {
    case "ADMIN":
      return PAPEIS;
    case "GERENTE":
      return PAPEIS_ATRIBUIVEIS_PELO_GERENTE;
    default:
      return [];
  }
}

/**
 * O ator pode administrar esta conta? ADMIN administra qualquer conta;
 * GERENTE administra apenas contas que não são ADMIN.
 */
export function podeGerenciarConta(
  ator: Principal,
  alvo: Pick<ContaDeUsuario, "papel">,
): boolean {
  if (!pode(ator.papel, "usuarios", "editar")) return false;
  return alvo.papel !== "ADMIN" || ator.papel === "ADMIN";
}

function validarPapelAtribuivel(ator: Principal, novoPapel: Papel): void {
  if (!papeisAtribuiveisPor(ator).includes(novoPapel)) {
    throw new SemPermissaoError(
      `Seu perfil não pode atribuir o papel ${novoPapel}.`,
    );
  }
}

/** Valida a criação de uma conta com o papel desejado. */
export function validarCriacaoDeUsuario(
  ator: Principal,
  papelDoNovo: Papel,
): void {
  if (!pode(ator.papel, "usuarios", "criar")) {
    throw new SemPermissaoError();
  }
  validarPapelAtribuivel(ator, papelDoNovo);
}

/**
 * Valida a troca de papel de uma conta.
 *
 * `adminsAtivos` é a contagem **antes** da operação; o rebaixamento do último
 * ADMIN ativo é recusado com 409 em vez de deixar a instalação sem dono.
 */
export function validarAlteracaoDePapel(
  ator: Principal,
  alvo: ContaDeUsuario,
  novoPapel: Papel,
  adminsAtivos: number,
): void {
  if (ator.usuarioId === alvo.id) throw new AutoAlteracaoNaoPermitidaError();

  if (!pode(ator.papel, "usuarios", "editar") || !podeGerenciarConta(ator, alvo)) {
    throw new SemPermissaoError();
  }

  validarPapelAtribuivel(ator, novoPapel);

  if (alvo.ativo && alvo.papel === "ADMIN" && novoPapel !== "ADMIN") {
    if (adminsAtivos <= 1) throw new UltimoAdminError("rebaixar");
  }
}

/**
 * Valida a edição dos dados cadastrais (nome/e-mail) de uma conta.
 *
 * Não altera papel nem situação: para essas operações existem
 * `validarAlteracaoDePapel` e `validarDesativacaoDeUsuario`. ADMIN edita
 * qualquer conta; GERENTE edita apenas contas que não são ADMIN.
 */
export function validarEdicaoDeUsuario(
  ator: Principal,
  alvo: ContaDeUsuario,
): void {
  if (!pode(ator.papel, "usuarios", "editar") || !podeGerenciarConta(ator, alvo)) {
    throw new SemPermissaoError();
  }
}

/**
 * Valida a reativação de uma conta.
 *
 * A restrição de "não desativar a si mesmo" não se aplica aqui: reativar a
 * própria conta não reduz o acesso de ninguém. ADMIN reativa qualquer conta;
 * GERENTE reativa apenas contas que não são ADMIN.
 */
export function validarReativacaoDeUsuario(
  ator: Principal,
  alvo: ContaDeUsuario,
): void {
  if (!pode(ator.papel, "usuarios", "desativar") || !podeGerenciarConta(ator, alvo)) {
    throw new SemPermissaoError();
  }
}

/**
 * Valida a desativação de uma conta. Desativar o último ADMIN ativo é
 * recusado com 409.
 */
export function validarDesativacaoDeUsuario(
  ator: Principal,
  alvo: ContaDeUsuario,
  adminsAtivos: number,
): void {
  if (ator.usuarioId === alvo.id) throw new AutoAlteracaoNaoPermitidaError();

  if (!pode(ator.papel, "usuarios", "desativar") || !podeGerenciarConta(ator, alvo)) {
    throw new SemPermissaoError();
  }

  if (alvo.ativo && alvo.papel === "ADMIN" && adminsAtivos <= 1) {
    throw new UltimoAdminError("desativar");
  }
}

/** Vínculo do funcionário com o usuário que acessa o sistema. */
export interface FuncionarioComVinculo {
  readonly userId: number | null;
}

/**
 * O ator pode ler o cadastro deste funcionário?
 *
 * ADMIN/GERENTE/ATENDENTE leem qualquer um (`funcionarios.ler`).
 * TOSADOR/VETERINARIO usam `funcionarios.ler-proprio` e só alcançam o cadastro
 * vinculado ao seu `usuarioId`.
 */
export function podeVerFuncionario(
  ator: Principal,
  funcionario: FuncionarioComVinculo,
): boolean {
  if (pode(ator.papel, "funcionarios", "ler")) return true;

  if (pode(ator.papel, "funcionarios", "ler-proprio")) {
    return funcionario.userId !== null && funcionario.userId === ator.usuarioId;
  }

  return false;
}

/**
 * Filtro a aplicar na listagem de funcionários: `"todos"` para quem tem
 * `funcionarios.ler`; para os demais, apenas o vínculo do próprio usuário.
 * Deve ser usado pelo repositório, nunca pelo controller.
 */
export function filtroDeFuncionarios(
  ator: Principal,
): "todos" | { readonly userId: number } {
  return pode(ator.papel, "funcionarios", "ler")
    ? "todos"
    : { userId: ator.usuarioId };
}

/**
 * Recusa vincular um usuário a um funcionário que já possui vínculo (409).
 *
 * A unicidade do outro lado (`User` já vinculado a outro `Funcionario`) é
 * garantida pelo índice único do contrato; o caso de uso deve traduzir a
 * violação de unicidade para `FuncionarioJaVinculadoError`.
 */
export function validarVinculoDeFuncionario(
  funcionario: FuncionarioComVinculo,
): void {
  if (funcionario.userId !== null) throw new FuncionarioJaVinculadoError();
}
