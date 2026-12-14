import {
  normalizarDescricao,
  normalizarDuracao,
  normalizarNome,
  normalizarPreco,
} from "../../domain/servico-validacao";
import { ServicoNomeDuplicadoError } from "../../domain/errors";
import type { CriarServicoInput, ServicoSaida } from "../dto/servico.dto";
import { paraServicoSaida } from "../dto/servico.dto";
import type { ServicoRepository } from "../ports/servico-repository";

/**
 * `POST /servicos`.
 *
 * Valida e normaliza antes de tocar na persistência, garante o nome único
 * (trim + caixa) e cria sempre ativo. O `preco` não é calculado aqui: vem do
 * cliente como valor de catálogo e é apenas validado.
 */
export class CriarServico {
  constructor(private readonly servicos: ServicoRepository) {}

  async executar(input: CriarServicoInput): Promise<ServicoSaida> {
    const nome = normalizarNome(input.nome);
    const descricao = normalizarDescricao(input.descricao);
    const preco = normalizarPreco(input.preco);
    const duracaoMinutos = normalizarDuracao(input.duracaoMinutos);

    const existente = await this.servicos.buscarPorNome(nome);
    if (existente) throw new ServicoNomeDuplicadoError(nome);

    const servico = await this.servicos.criar({
      nome,
      descricao,
      preco,
      duracaoMinutos,
      ativo: true,
    });

    return paraServicoSaida(servico);
  }
}
