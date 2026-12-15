import type { Clock } from "../../../../domain/shared/clock";
import { FuncionarioCpfDuplicadoError } from "../../domain/errors";
import type { FuncionarioData } from "../../domain/funcionario.entity";
import { Funcionario } from "../../domain/funcionario.entity";
import type {
  FuncionarioAtualizacao,
  FuncionarioCriacao,
  FuncionarioFiltros,
  FuncionarioPaginado,
  FuncionarioRepository,
} from "../ports/funcionario-repository";

function escolher<T>(valor: T | undefined, atual: T): T {
  return valor === undefined ? atual : valor;
}

/**
 * Repositório em memória usado nos testes de caso de uso.
 *
 * Reproduz o comportamento relevante da persistência: autoincremento,
 * timestamps via `Clock`, unicidade de `cpf` entre **todos** os funcionários
 * (inclusive desligados, como o `@unique` do contrato), ordenação com desempate
 * por `id`, filtros por data de calendário e idempotência do status.
 */
export class FuncionarioRepositorioEmMemoria implements FuncionarioRepository {
  private readonly funcionarios: Funcionario[] = [];
  private proximoId = 1;

  constructor(private readonly clock: Clock) {}

  async listar(filtros: FuncionarioFiltros): Promise<FuncionarioPaginado> {
    const filtrados = this.funcionarios
      .filter((funcionario) => this.casaFiltros(funcionario, filtros))
      .sort((a, b) => this.comparar(a, b, filtros));

    const inicio = (filtros.page - 1) * filtros.limit;

    return {
      itens: filtrados.slice(inicio, inicio + filtros.limit),
      total: filtrados.length,
    };
  }

  async buscarPorId(id: number): Promise<Funcionario | null> {
    return this.funcionarios.find((funcionario) => funcionario.id === id) ?? null;
  }

  async criar(dados: FuncionarioCriacao): Promise<Funcionario> {
    this.garantirCpfUnico(dados.cpf, null);

    const agora = this.clock.agora();
    const funcionario = new Funcionario({
      id: this.proximoId++,
      ...dados,
      comissao: dados.comissao as FuncionarioData["comissao"],
      desligamento: null,
      userId: null,
      createdAt: agora,
      updatedAt: agora,
    });

    this.funcionarios.push(funcionario);

    return funcionario;
  }

  async atualizar(
    id: number,
    dados: FuncionarioAtualizacao,
  ): Promise<Funcionario | null> {
    const indice = this.funcionarios.findIndex(
      (funcionario) => funcionario.id === id,
    );
    if (indice === -1) return null;

    const atual = this.funcionarios[indice];

    if (dados.cpf !== undefined && dados.cpf !== null) {
      this.garantirCpfUnico(dados.cpf, id);
    }

    const alterado = Object.keys(dados).some(
      (chave) =>
        (dados as unknown as Record<string, unknown>)[chave] !==
        (atual as unknown as Record<string, unknown>)[chave],
    );
    if (!alterado) return atual;

    const atualizado = new Funcionario({
      id: atual.id,
      nome: escolher(dados.nome, atual.nome),
      cpf: escolher(dados.cpf, atual.cpf),
      cargo: escolher(dados.cargo, atual.cargo),
      telefone: escolher(dados.telefone, atual.telefone),
      comissao: escolher(
        dados.comissao,
        atual.comissao,
      ) as FuncionarioData["comissao"],
      admissao: escolher(dados.admissao, atual.admissao),
      desligamento: escolher(dados.desligamento, atual.desligamento),
      ativo: atual.ativo,
      userId: atual.userId,
      createdAt: atual.createdAt,
      updatedAt: this.clock.agora(),
    });
    this.funcionarios[indice] = atualizado;

    return atualizado;
  }

  async alterarStatus(id: number, ativo: boolean): Promise<Funcionario | null> {
    const funcionario = await this.buscarPorId(id);
    if (!funcionario) return null;
    if (funcionario.ativo === ativo) return funcionario;

    const indice = this.funcionarios.indexOf(funcionario);
    const atualizado = new Funcionario({
      ...funcionario,
      ativo,
      updatedAt: this.clock.agora(),
    });
    this.funcionarios[indice] = atualizado;

    return atualizado;
  }

  private garantirCpfUnico(cpf: string | null, ignorarId: number | null): void {
    if (cpf === null) return;

    const existe = this.funcionarios.some(
      (funcionario) =>
        funcionario.cpf === cpf && funcionario.id !== ignorarId,
    );
    if (existe) throw new FuncionarioCpfDuplicadoError();
  }

  private casaFiltros(
    funcionario: Funcionario,
    filtros: FuncionarioFiltros,
  ): boolean {
    if (filtros.ativo !== undefined && funcionario.ativo !== filtros.ativo) {
      return false;
    }
    if (
      filtros.cargo !== undefined &&
      funcionario.cargo?.toLowerCase() !== filtros.cargo.toLowerCase()
    ) {
      return false;
    }
    if (
      filtros.admissaoDe !== undefined &&
      (funcionario.admissao === null ||
        funcionario.admissao < filtros.admissaoDe)
    ) {
      return false;
    }
    if (
      filtros.admissaoAte !== undefined &&
      (funcionario.admissao === null ||
        funcionario.admissao > filtros.admissaoAte)
    ) {
      return false;
    }
    if (
      filtros.busca !== undefined &&
      !this.casaBusca(funcionario, filtros.busca)
    ) {
      return false;
    }

    return true;
  }

  private casaBusca(funcionario: Funcionario, busca: string): boolean {
    const termo = busca.toLowerCase();
    const digitos = busca.replace(/\D/g, "");

    const textos = [
      funcionario.nome,
      funcionario.cargo ?? "",
      funcionario.cpf ?? "",
    ].map((valor) => valor.toLowerCase());

    if (textos.some((texto) => texto.includes(termo))) return true;
    if (digitos.length === 0) return false;

    return (funcionario.cpf ?? "").includes(digitos);
  }

  private comparar(
    a: Funcionario,
    b: Funcionario,
    filtros: FuncionarioFiltros,
  ): number {
    const fator = filtros.ordem === "asc" ? 1 : -1;

    if (filtros.ordenarPor === "admissao") {
      if (a.admissao !== b.admissao) {
        // Sem admissão vai para o fim, independente da direção.
        if (a.admissao === null) return 1;
        if (b.admissao === null) return -1;
        return (a.admissao < b.admissao ? -1 : 1) * fator;
      }
    } else {
      const resultado =
        filtros.ordenarPor === "createdAt"
          ? a.createdAt.getTime() - b.createdAt.getTime()
          : a.nome.localeCompare(b.nome, "pt-BR");

      if (resultado !== 0) return resultado * fator;
    }

    return (a.id - b.id) * fator;
  }
}
