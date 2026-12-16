import { FornecedorNaoEncontradoError } from "../../domain/errors";
import { ValorInvalidoError } from "../../../../../domain/shared/errors";
import { textoOpcional } from "../../../../../domain/shared/validacao";
import type {
  AtualizarFornecedorInput,
  FornecedorSaida,
} from "../dto/fornecedor.dto";
import { paraFornecedorSaida } from "../dto/fornecedor.dto";
import type {
  FornecedorAtualizacao,
  FornecedorRepository,
} from "../ports/fornecedor-repository";
import {
  normalizarCep,
  normalizarDocumento,
  normalizarEmail,
  normalizarTelefone,
  normalizarUf,
  validarRazaoSocial,
} from "../../domain/fornecedor.validacao";
import { validarIdFornecedor } from "../validacao";

/** `PATCH /fornecedores/:id`. */
export class AtualizarFornecedor {
  constructor(private readonly fornecedores: FornecedorRepository) {}

  async executar(
    id: number,
    input: AtualizarFornecedorInput,
  ): Promise<FornecedorSaida> {
    validarIdFornecedor(id);

    const dados = this.normalizar(input);
    if (Object.keys(dados).length === 0) {
      throw new ValorInvalidoError("body");
    }

    const fornecedor = await this.fornecedores.atualizar(id, dados);
    if (!fornecedor) throw new FornecedorNaoEncontradoError(String(id));

    return paraFornecedorSaida(fornecedor);
  }

  private normalizar(input: AtualizarFornecedorInput): FornecedorAtualizacao {
    const dados: FornecedorAtualizacao = {};

    if (input.razaoSocial !== undefined) {
      dados.razaoSocial = validarRazaoSocial(input.razaoSocial);
    }
    if (input.nomeFantasia !== undefined) {
      dados.nomeFantasia = textoOpcional(input.nomeFantasia, "nomeFantasia");
    }
    if (input.documento !== undefined) {
      dados.documento = normalizarDocumento(input.documento);
    }
    if (input.inscricaoEstadual !== undefined) {
      dados.inscricaoEstadual = textoOpcional(
        input.inscricaoEstadual,
        "inscricaoEstadual",
      );
    }
    if (input.email !== undefined) {
      dados.email = normalizarEmail(input.email);
    }
    if (input.telefone !== undefined) {
      dados.telefone = normalizarTelefone(input.telefone);
    }
    if (input.logradouro !== undefined) {
      dados.logradouro = textoOpcional(input.logradouro, "logradouro");
    }
    if (input.numero !== undefined) {
      dados.numero = textoOpcional(input.numero, "numero");
    }
    if (input.complemento !== undefined) {
      dados.complemento = textoOpcional(input.complemento, "complemento");
    }
    if (input.bairro !== undefined) {
      dados.bairro = textoOpcional(input.bairro, "bairro");
    }
    if (input.cidade !== undefined) {
      dados.cidade = textoOpcional(input.cidade, "cidade");
    }
    if (input.uf !== undefined) {
      dados.uf = normalizarUf(input.uf);
    }
    if (input.cep !== undefined) {
      dados.cep = normalizarCep(input.cep);
    }
    if (input.observacoes !== undefined) {
      dados.observacoes = textoOpcional(input.observacoes, "observacoes");
    }

    return dados;
  }
}
