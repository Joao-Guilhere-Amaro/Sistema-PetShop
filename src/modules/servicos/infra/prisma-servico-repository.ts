import {
  and,
  or,
  orderByField,
  type Condition,
} from "@prisma/orm-postgres/orm-client";

import { ehViolacaoDeUnicidade } from "../../../infra/prisma/unicidade";
import type {
  ServicoCriacao,
  ServicoFiltros,
  ServicoPaginado,
  ServicoRepository,
} from "../application/ports/servico-repository";
import { ServicoNomeDuplicadoError } from "../domain/errors";
import type { Servico } from "../domain/servico.entity";
import { dbPadrao, type ServicoDatabase } from "./database";
import { paraAtualizacao, paraCriacao, paraEntidade } from "./servico-mapper";

/** Nome do índice único gerado para `Servico.nome`. */
const INDICE_NOME_UNICO = "Servico_nome_key";

/**
 * Escapa os curingas do `ILIKE` para comparar o nome como literal.
 *
 * A comparação exata do nome **não diferencia caixa**, mas o índice `@unique`
 * do banco diferencia: é por isso que dois `POST` simultâneos com a mesma
 * palavra em caixas diferentes podem escapar da constraint (limitação
 * registrada no contrato).
 */
function literalParaIlike(valor: string): string {
  return valor.replace(/[\\%_]/g, (caractere) => `\\${caractere}`);
}

/**
 * Repositório Prisma do módulo Serviços.
 *
 * `Servico` não tem exclusão lógica: desativar é só `ativo = false`. O nome é
 * único em todo o catálogo (inclusive entre inativos); a violação do índice
 * `Servico_nome_key` é traduzida para `ServicoNomeDuplicadoError` (409 no
 * contrato).
 */
export class PrismaServicoRepository implements ServicoRepository {
  constructor(private readonly db: ServicoDatabase = dbPadrao) {}

  async listar(filtros: ServicoFiltros): Promise<ServicoPaginado> {
    const colecao = this.db.orm.public.Servico.where((servico) => {
      const condicoes: Condition[] = [];

      if (filtros.busca !== undefined) {
        const termo = `%${filtros.busca}%`;
        condicoes.push(
          or(servico.nome.ilike(termo), servico.descricao.ilike(termo)),
        );
      }
      if (filtros.ativo !== undefined) {
        condicoes.push(servico.ativo.eq(filtros.ativo));
      }

      return and(...condicoes);
    });

    const { total } = await colecao.aggregate((agregado) => ({
      total: agregado.count(),
    }));

    const linhas = await colecao
      .orderBy([
        orderByField(colecao, filtros.ordenarPor, filtros.ordem, [
          "nome",
          "preco",
          "duracaoMinutos",
          "createdAt",
        ] as const),
        (servico) =>
          filtros.ordem === "asc" ? servico.id.asc() : servico.id.desc(),
      ])
      .limit(filtros.limit)
      .offset((filtros.page - 1) * filtros.limit)
      .all();

    return { itens: linhas.map(paraEntidade), total };
  }

  async buscarPorId(id: number): Promise<Servico | null> {
    const linha = await this.db.orm.public.Servico.where((servico) =>
      servico.id.eq(id),
    ).first();

    return linha ? paraEntidade(linha) : null;
  }

  async buscarPorNome(nome: string): Promise<Servico | null> {
    const linha = await this.db.orm.public.Servico.where((servico) =>
      servico.nome.ilike(literalParaIlike(nome.trim())),
    ).first();

    return linha ? paraEntidade(linha) : null;
  }

  async criar(dados: ServicoCriacao): Promise<Servico> {
    try {
      const linha = await this.db.orm.public.Servico.create(
        paraCriacao(dados),
      );
      return paraEntidade(linha);
    } catch (erro) {
      if (ehViolacaoDeUnicidade(erro, INDICE_NOME_UNICO)) {
        throw new ServicoNomeDuplicadoError(dados.nome);
      }
      throw erro;
    }
  }

  async salvar(servico: Servico): Promise<Servico | null> {
    try {
      const linha = await this.db.orm.public.Servico.where((alvo) =>
        alvo.id.eq(servico.id),
      ).update(paraAtualizacao(servico));

      return linha ? paraEntidade(linha) : null;
    } catch (erro) {
      if (ehViolacaoDeUnicidade(erro, INDICE_NOME_UNICO)) {
        throw new ServicoNomeDuplicadoError(servico.nome);
      }
      throw erro;
    }
  }
}
