import type { Clock } from "../../../../domain/shared/clock";
import {
  Empresa,
  type EmpresaData,
} from "../../../empresa/domain/empresa.entity";
import {
  AtualizacaoVaziaError,
  EmpresaNaoConfiguradaError,
} from "../../domain/errors";
import { normalizarEmpresaAtualizacao } from "../../domain/validacao";
import type {
  AtualizarEmpresaInput,
  EmpresaSaida,
} from "../dto/empresa-configuracoes.dto";
import { paraEmpresaSaida } from "../dto/empresa-configuracoes.dto";
import type { EmpresaConfiguracoesRepository } from "../ports/empresa-configuracoes-repository";

/**
 * `PATCH /empresa`.
 *
 * Mescla os campos enviados sobre o registro único, normaliza antes de tocar
 * na persistência e preserva `createdAt`. O `id` é sempre 1 e não trafega.
 */
export class AtualizarEmpresa {
  constructor(
    private readonly repo: EmpresaConfiguracoesRepository,
    private readonly clock: Clock,
  ) {}

  async executar(input: AtualizarEmpresaInput): Promise<EmpresaSaida> {
    const atual = await this.repo.buscarEmpresa();
    if (!atual) throw new EmpresaNaoConfiguradaError();

    const dados = normalizarEmpresaAtualizacao(input);
    if (Object.keys(dados).length === 0) throw new AtualizacaoVaziaError();

    const empresa = new Empresa({
      ...atual,
      ...dados,
      cep: (dados.cep !== undefined ? dados.cep : atual.cep) as EmpresaData["cep"],
      uf: (dados.uf !== undefined ? dados.uf : atual.uf) as EmpresaData["uf"],
      updatedAt: this.clock.agora(),
    });

    const salva = await this.repo.salvarEmpresa(empresa);
    return paraEmpresaSaida(salva);
  }
}
