import type { Clock } from "../../../../../domain/shared/clock";
import { DocumentoDuplicadoError } from "../../domain/errors";
import type { Fornecedor } from "../../domain/fornecedor.entity";
import type {
  FornecedorAtualizacao,
  FornecedorCriacao,
  FornecedorFiltros,
  FornecedorPaginado,
  FornecedorRepository,
} from "../ports/fornecedor-repository";

function escolher<T>(valor: T | undefined, atual: T): T {
  return valor === undefined ? atual : valor;
}

/**
 * Repositório em memória usado nos testes de caso de uso.
 *
 * Reproduz o comportamento relevante da persistência: autoincremento,
 * timestamps via `Clock`, unicidade do documento **inclusive entre inativos**
 * (constraint `Fornecedor_cnpj_key`), ordenação com desempate por `id` e
 * idempotência do status.
 */
export class FornecedorRepositorioEmMemoria implements FornecedorRepository {
  private readonly fornecedores: Fornecedor[] = [];
  private proximoId = 1;

  constructor(private readonly clock: Clock) {}

  async listar(filtros: FornecedorFiltros): Promise<FornecedorPaginado> {
    const filtrados = this.fornecedores
      .filter((fornecedor) => this.casaFiltros(fornecedor, filtros))
      .sort((a, b) => this.comparar(a, b, filtros));

    const inicio = (filtros.page - 1) * filtros.limit;

    return {
      itens: filtrados.slice(inicio, inicio + filtros.limit),
      total: filtrados.length,
    };
  }

  async buscarPorId(id: number): Promise<Fornecedor | null> {
    return this.fornecedores.find((fornecedor) => fornecedor.id === id) ?? null;
  }

  async criar(dados: FornecedorCriacao): Promise<Fornecedor> {
    this.garantirDocumentoUnico(dados.documento, null);

    const agora = this.clock.agora();
    const fornecedor: Fornecedor = {
      id: this.proximoId++,
      ...dados,
      createdAt: agora,
      updatedAt: agora,
    };

    this.fornecedores.push(fornecedor);

    return fornecedor;
  }

  async atualizar(
    id: number,
    dados: FornecedorAtualizacao,
  ): Promise<Fornecedor | null> {
    const indice = this.fornecedores.findIndex(
      (fornecedor) => fornecedor.id === id,
    );
    if (indice === -1) return null;

    const atual = this.fornecedores[indice];

    if (dados.documento !== undefined && dados.documento !== null) {
      this.garantirDocumentoUnico(dados.documento, id);
    }

    const alterado = Object.keys(dados).some(
      (chave) =>
        (dados as unknown as Record<string, unknown>)[chave] !==
        (atual as unknown as Record<string, unknown>)[chave],
    );
    if (!alterado) return atual;

    const atualizado = this.montarAtualizado(atual, dados, this.clock.agora());
    this.fornecedores[indice] = atualizado;

    return atualizado;
  }

  async alterarStatus(id: number, ativo: boolean): Promise<Fornecedor | null> {
    const fornecedor = await this.buscarPorId(id);
    if (!fornecedor) return null;
    if (fornecedor.ativo === ativo) return fornecedor;

    const indice = this.fornecedores.indexOf(fornecedor);
    const atualizado: Fornecedor = {
      ...fornecedor,
      ativo,
      updatedAt: this.clock.agora(),
    };
    this.fornecedores[indice] = atualizado;

    return atualizado;
  }

  private montarAtualizado(
    atual: Fornecedor,
    dados: FornecedorAtualizacao,
    atualizadoEm: Date,
  ): Fornecedor {
    return {
      ...atual,
      razaoSocial: escolher(dados.razaoSocial, atual.razaoSocial),
      nomeFantasia: escolher(dados.nomeFantasia, atual.nomeFantasia),
      documento: escolher(dados.documento, atual.documento),
      inscricaoEstadual: escolher(
        dados.inscricaoEstadual,
        atual.inscricaoEstadual,
      ),
      email: escolher(dados.email, atual.email),
      telefone: escolher(dados.telefone, atual.telefone),
      logradouro: escolher(dados.logradouro, atual.logradouro),
      numero: escolher(dados.numero, atual.numero),
      complemento: escolher(dados.complemento, atual.complemento),
      bairro: escolher(dados.bairro, atual.bairro),
      cidade: escolher(dados.cidade, atual.cidade),
      uf: escolher(dados.uf, atual.uf),
      cep: escolher(dados.cep, atual.cep),
      observacoes: escolher(dados.observacoes, atual.observacoes),
      updatedAt: atualizadoEm,
    };
  }

  private garantirDocumentoUnico(
    documento: string | null,
    ignorarId: number | null,
  ): void {
    if (documento === null) return;

    const existe = this.fornecedores.some(
      (fornecedor) =>
        fornecedor.documento === documento && fornecedor.id !== ignorarId,
    );
    if (existe) throw new DocumentoDuplicadoError();
  }

  private casaFiltros(
    fornecedor: Fornecedor,
    filtros: FornecedorFiltros,
  ): boolean {
    if (filtros.ativo !== undefined && fornecedor.ativo !== filtros.ativo) {
      return false;
    }
    if (filtros.uf !== undefined && fornecedor.uf !== filtros.uf) return false;
    if (
      filtros.cidade !== undefined &&
      fornecedor.cidade?.toLowerCase() !== filtros.cidade.toLowerCase()
    ) {
      return false;
    }
    if (
      filtros.criadoDe !== undefined &&
      fornecedor.createdAt.getTime() < filtros.criadoDe.getTime()
    ) {
      return false;
    }
    if (
      filtros.criadoAte !== undefined &&
      fornecedor.createdAt.getTime() > filtros.criadoAte.getTime()
    ) {
      return false;
    }
    if (
      filtros.busca !== undefined &&
      !this.casaBusca(fornecedor, filtros.busca)
    ) {
      return false;
    }

    return true;
  }

  private casaBusca(fornecedor: Fornecedor, busca: string): boolean {
    const termo = busca.toLowerCase();
    const digitos = busca.replace(/\D/g, "");

    const textos = [
      fornecedor.razaoSocial,
      fornecedor.nomeFantasia ?? "",
      fornecedor.email ?? "",
      fornecedor.telefone ?? "",
      fornecedor.cidade ?? "",
      fornecedor.documento ?? "",
    ].map((valor) => valor.toLowerCase());

    if (textos.some((texto) => texto.includes(termo))) return true;
    if (digitos.length === 0) return false;

    return [fornecedor.telefone ?? "", fornecedor.documento ?? ""].some(
      (valor) => valor.replace(/\D/g, "").includes(digitos),
    );
  }

  private comparar(
    a: Fornecedor,
    b: Fornecedor,
    filtros: FornecedorFiltros,
  ): number {
    const fator = filtros.ordem === "asc" ? 1 : -1;

    const resultado =
      filtros.ordenarPor === "createdAt"
        ? a.createdAt.getTime() - b.createdAt.getTime()
        : a.razaoSocial.localeCompare(b.razaoSocial, "pt-BR");

    if (resultado !== 0) return resultado * fator;
    return (a.id - b.id) * fator;
  }
}
