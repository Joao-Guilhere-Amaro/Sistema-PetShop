import { ValorInvalidoError } from "../../../../../domain/shared/errors";
import { CategoriaProdutoNomeDuplicadoError } from "../../domain/errors";
import {
  normalizarDescricao,
  normalizarNome,
} from "../../domain/categoria-produto.validacao";
import type {
  AtualizarCategoriaProdutoInput,
  CategoriaProdutoSaida,
} from "../dto/categoria-produto.dto";
import { paraCategoriaProdutoSaida } from "../dto/categoria-produto.dto";
import type {
  CategoriaProdutoAtualizacao,
  CategoriaProdutoRepository,
} from "../ports/categoria-produto-repository";
import { CategoriaProdutoNaoEncontradaError } from "../../domain/errors";
import { validarIdCategoria } from "../validacao";

/** `PATCH /categorias-produtos/:id`. */
export class AtualizarCategoriaProduto {
  constructor(private readonly categorias: CategoriaProdutoRepository) {}

  async executar(
    id: number,
    input: AtualizarCategoriaProdutoInput,
  ): Promise<CategoriaProdutoSaida> {
    validarIdCategoria(id);

    const dados = this.normalizar(input);
    if (Object.keys(dados).length === 0) {
      throw new ValorInvalidoError("body");
    }

    if (dados.nome !== undefined) {
      const existente = await this.categorias.buscarPorNome(dados.nome);
      if (existente && existente.id !== id) {
        throw new CategoriaProdutoNomeDuplicadoError(dados.nome);
      }
    }

    const categoria = await this.categorias.atualizar(id, dados);
    if (!categoria) throw new CategoriaProdutoNaoEncontradaError();

    return paraCategoriaProdutoSaida(categoria);
  }

  private normalizar(
    input: AtualizarCategoriaProdutoInput,
  ): CategoriaProdutoAtualizacao {
    const dados: CategoriaProdutoAtualizacao = {};

    if (input.nome !== undefined) {
      dados.nome = normalizarNome(input.nome);
    }
    if (input.descricao !== undefined) {
      dados.descricao = normalizarDescricao(input.descricao);
    }
    if (input.ativo !== undefined) {
      if (typeof input.ativo !== "boolean") {
        throw new ValorInvalidoError("ativo");
      }
      dados.ativo = input.ativo;
    }

    return dados;
  }
}
