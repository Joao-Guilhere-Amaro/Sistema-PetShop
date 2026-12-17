import { CategoriaProdutoNomeDuplicadoError } from "../../domain/errors";
import {
  normalizarDescricao,
  normalizarNome,
} from "../../domain/categoria-produto.validacao";
import type {
  CriarCategoriaProdutoInput,
  CategoriaProdutoSaida,
} from "../dto/categoria-produto.dto";
import { paraCategoriaProdutoSaida } from "../dto/categoria-produto.dto";
import type { CategoriaProdutoRepository } from "../ports/categoria-produto-repository";

/** `POST /categorias-produtos`. */
export class CriarCategoriaProduto {
  constructor(private readonly categorias: CategoriaProdutoRepository) {}

  async executar(
    input: CriarCategoriaProdutoInput,
  ): Promise<CategoriaProdutoSaida> {
    const nome = normalizarNome(input.nome);
    const descricao = normalizarDescricao(input.descricao);

    const existente = await this.categorias.buscarPorNome(nome);
    if (existente) throw new CategoriaProdutoNomeDuplicadoError(nome);

    const categoria = await this.categorias.criar({
      nome,
      descricao,
      ativo: true,
    });

    return paraCategoriaProdutoSaida(categoria);
  }
}
