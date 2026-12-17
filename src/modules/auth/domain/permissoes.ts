import type { PapelUsuario } from "../../usuarios/domain/enums";

/**
 * Matriz de permissões do PetManager — fonte única da autorização por papel.
 *
 * Regra de ouro: controllers, rotas e casos de uso **não** comparam papel com
 * `if`. Eles declaram `autorizar(recurso, ação)` (borda) ou chamam as políticas
 * de objeto de `politicas.ts` (quando a decisão depende do registro alvo).
 *
 * O tipo `Papel` é derivado do enum Prisma `PapelUsuario`
 * (`prisma/contract/20-usuarios.prisma`), então qualquer membro novo no
 * contrato aparece aqui como erro de compilação.
 */
export type Papel = PapelUsuario;

/**
 * Ordem hierárquica usada apenas para leitura humana e para derivar o "papel
 * mínimo" de um endpoint. A autorização em si usa os conjuntos explícitos da
 * matriz — nunca a posição nesta lista.
 *
 * `TOSADOR` e `VETERINARIO` ocupam o mesmo nível: nenhuma regra aprovada
 * distingue os dois.
 */
export const ORDEM_DE_PAPEIS = [
  "ADMIN",
  "GERENTE",
  "ATENDENTE",
  "TOSADOR",
  "VETERINARIO",
] as const satisfies readonly Papel[];

/** Todos os papéis válidos, na ordem acima. */
export const PAPEIS: readonly Papel[] = ORDEM_DE_PAPEIS;

/** Recursos protegidos. Um endpoint sempre pertence a exatamente um. */
export const RECURSOS = {
  EMPRESA: "empresa",
  CONFIGURACOES: "configuracoes",
  USUARIOS: "usuarios",
  FUNCIONARIOS: "funcionarios",
  CLIENTES: "clientes",
  ANIMAIS: "animais",
  SERVICOS: "servicos",
  FORNECEDORES: "fornecedores",
  PRODUTOS: "produtos",
  CATEGORIAS_PRODUTOS: "categorias-produtos",
  AGENDAMENTOS: "agendamentos",
  COMPRAS: "compras",
} as const;

export type Recurso = (typeof RECURSOS)[keyof typeof RECURSOS];

/**
 * Ações do contrato. `desativar` só existe onde o recurso tem soft delete;
 * `ler-proprio` é a leitura restrita ao registro ligado ao próprio usuário
 * (não dá acesso à coleção nem a outro cadastro).
 */
export const ACOES = {
  LER: "ler",
  CRIAR: "criar",
  EDITAR: "editar",
  DESATIVAR: "desativar",
  LER_PROPRIO: "ler-proprio",
  CANCELAR: "cancelar",
  RECEBER: "receber",
  LER_HISTORICO: "ler-historico",
} as const;

export type Acao = (typeof ACOES)[keyof typeof ACOES];

export interface RegraDeAcesso {
  /** Papéis autorizados a executar a ação no recurso. */
  readonly papeis: readonly Papel[];
  /**
   * Papéis que, mesmo autorizados, só podem agir sobre o próprio registro.
   * Ex.: TOSADOR/VETERINARIO leem apenas o próprio cadastro de funcionário.
   */
  readonly somenteOProprio?: readonly Papel[];
}

/**
 * Matriz aprovada. Cada célula existe só quando há pelo menos um papel
 * autorizado; ausência de ação = ninguém pode (nem ADMIN).
 */
export const MATRIZ_DE_PERMISSOES = {
  empresa: {
    ler: { papeis: ["ADMIN", "GERENTE"] },
    editar: { papeis: ["ADMIN"] },
  },
  configuracoes: {
    ler: { papeis: ["ADMIN", "GERENTE"] },
    editar: { papeis: ["ADMIN"] },
  },
  usuarios: {
    ler: { papeis: ["ADMIN", "GERENTE"] },
    // Criar/editar/desativar têm restrição de alvo e de papel atribuível;
    // a matriz só diz quem chega à operação. Ver `politicas.ts`.
    criar: { papeis: ["ADMIN", "GERENTE"] },
    editar: { papeis: ["ADMIN", "GERENTE"] },
    // GERENTE desativa contas não-ADMIN; conta ADMIN e o último ADMIN ativo
    // continuam protegidos pelas políticas de objeto.
    desativar: { papeis: ["ADMIN", "GERENTE"] },
  },
  funcionarios: {
    // Somente ADMIN/GERENTE/ATENDENTE leem a coleção e qualquer cadastro.
    ler: { papeis: ["ADMIN", "GERENTE", "ATENDENTE"] },
    // Leitura do próprio cadastro, para quem é funcionário sem acesso à
    // listagem. A rota que a consome ainda não existe: depende do vínculo com
    // Usuários (pendência registrada em docs/contratos/funcionarios.md).
    "ler-proprio": {
      papeis: ["TOSADOR", "VETERINARIO"],
      somenteOProprio: ["TOSADOR", "VETERINARIO"],
    },
    criar: { papeis: ["ADMIN", "GERENTE"] },
    editar: { papeis: ["ADMIN", "GERENTE"] },
    desativar: { papeis: ["ADMIN", "GERENTE"] },
  },
  clientes: {
    ler: { papeis: ["ADMIN", "GERENTE", "ATENDENTE", "TOSADOR", "VETERINARIO"] },
    criar: { papeis: ["ADMIN", "GERENTE", "ATENDENTE"] },
    editar: { papeis: ["ADMIN", "GERENTE", "ATENDENTE"] },
  },
  animais: {
    ler: { papeis: ["ADMIN", "GERENTE", "ATENDENTE", "TOSADOR", "VETERINARIO"] },
    criar: { papeis: ["ADMIN", "GERENTE", "ATENDENTE"] },
    editar: { papeis: ["ADMIN", "GERENTE", "ATENDENTE"] },
  },
  servicos: {
    ler: { papeis: ["ADMIN", "GERENTE", "ATENDENTE", "TOSADOR", "VETERINARIO"] },
    criar: { papeis: ["ADMIN", "GERENTE"] },
    editar: { papeis: ["ADMIN", "GERENTE"] },
  },
  // Fornecedores: somente ADMIN/GERENTE (decisão D3 do contrato). ATENDENTE,
  // TOSADOR e VETERINARIO recebem 403 em todas as rotas do módulo.
  fornecedores: {
    ler: { papeis: ["ADMIN", "GERENTE"] },
    criar: { papeis: ["ADMIN", "GERENTE"] },
    editar: { papeis: ["ADMIN", "GERENTE"] },
  },
  // Produtos e Categorias (decisão D6 do contrato de Produtos): leitura para
  // todos os papéis; escrita apenas ADMIN/GERENTE.
  produtos: {
    ler: { papeis: ["ADMIN", "GERENTE", "ATENDENTE", "TOSADOR", "VETERINARIO"] },
    criar: { papeis: ["ADMIN", "GERENTE"] },
    editar: { papeis: ["ADMIN", "GERENTE"] },
  },
  "categorias-produtos": {
    ler: { papeis: ["ADMIN", "GERENTE", "ATENDENTE", "TOSADOR", "VETERINARIO"] },
    criar: { papeis: ["ADMIN", "GERENTE"] },
    editar: { papeis: ["ADMIN", "GERENTE"] },
  },
  // Agendamentos (decisão D7): leitura para todos os papéis; escrita apenas
  // para ADMIN/GERENTE/ATENDENTE. Bloqueios de agenda usam as mesmas células.
  agendamentos: {
    ler: { papeis: ["ADMIN", "GERENTE", "ATENDENTE", "TOSADOR", "VETERINARIO"] },
    criar: { papeis: ["ADMIN", "GERENTE", "ATENDENTE"] },
    editar: { papeis: ["ADMIN", "GERENTE", "ATENDENTE"] },
  },
  // Compras (D7 do contrato): todas as ações apenas para ADMIN/GERENTE.
  compras: {
    ler: { papeis: ["ADMIN", "GERENTE"] },
    criar: { papeis: ["ADMIN", "GERENTE"] },
    editar: { papeis: ["ADMIN", "GERENTE"] },
    cancelar: { papeis: ["ADMIN", "GERENTE"] },
    receber: { papeis: ["ADMIN", "GERENTE"] },
    "ler-historico": { papeis: ["ADMIN", "GERENTE"] },
  },
} as const satisfies Record<Recurso, Partial<Record<Acao, RegraDeAcesso>>>;

/** True quando `valor` é um membro de `PapelUsuario`. */
export function ehPapel(valor: unknown): valor is Papel {
  return typeof valor === "string" && (PAPEIS as readonly string[]).includes(valor);
}

/** Regra da célula (recurso, ação), ou `null` quando ninguém pode. */
export function regraDe(recurso: Recurso, acao: Acao): RegraDeAcesso | null {
  const regras = MATRIZ_DE_PERMISSOES[recurso] as Partial<
    Record<Acao, RegraDeAcesso>
  >;
  return regras[acao] ?? null;
}

/** Papéis autorizados na célula. Lista vazia quando a ação não é permitida. */
export function papeisPermitidos(
  recurso: Recurso,
  acao: Acao,
): readonly Papel[] {
  return regraDe(recurso, acao)?.papeis ?? [];
}

/** Autorização básica: o papel pode executar a ação no recurso? */
export function pode(papel: Papel, recurso: Recurso, acao: Acao): boolean {
  return papeisPermitidos(recurso, acao).includes(papel);
}

/**
 * Escopo da ação para o papel:
 * - `"todos"` → pode agir sobre qualquer registro;
 * - `"proprio"` → só sobre o próprio registro;
 * - `null` → não pode a ação.
 */
export function escopoDeAcesso(
  papel: Papel,
  recurso: Recurso,
  acao: Acao,
): "todos" | "proprio" | null {
  const regra = regraDe(recurso, acao);
  if (!regra || !regra.papeis.includes(papel)) return null;

  return regra.somenteOProprio?.includes(papel) ? "proprio" : "todos";
}

/**
 * Papel mínimo de um endpoint, derivado da matriz: o maior nível que ainda
 * tem acesso. Para `funcionarios.ler` devolve `ATENDENTE`; a leitura do próprio
 * registro tem célula própria (`funcionarios.ler-proprio`), que não substitui a
 * listagem.
 */
export function papelMinimo(recurso: Recurso, acao: Acao): Papel | null {
  const permitidos = papeisPermitidos(recurso, acao);

  for (let i = ORDEM_DE_PAPEIS.length - 1; i >= 0; i -= 1) {
    const papel = ORDEM_DE_PAPEIS[i];
    if (permitidos.includes(papel)) return papel;
  }

  return null;
}
