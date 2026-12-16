import { textoOpcional } from "../../../../../domain/shared/validacao";
import type {
  CriarFornecedorInput,
  FornecedorSaida,
} from "../dto/fornecedor.dto";
import { paraFornecedorSaida } from "../dto/fornecedor.dto";
import type {
  FornecedorCriacao,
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

/**
 * `POST /fornecedores`.
 *
 * A borda (Zod) garante forma e formato; este caso de uso aplica as regras de
 * domínio (documento CPF/CNPJ, e-mail, telefone, UF e CEP) e normaliza os dados
 * antes de persistir. Todo fornecedor nasce ativo.
 */
export class CriarFornecedor {
  constructor(private readonly fornecedores: FornecedorRepository) {}

  async executar(input: CriarFornecedorInput): Promise<FornecedorSaida> {
    const dados: FornecedorCriacao = {
      razaoSocial: validarRazaoSocial(input.razaoSocial),
      nomeFantasia: textoOpcional(input.nomeFantasia, "nomeFantasia"),
      documento: normalizarDocumento(input.documento),
      inscricaoEstadual: textoOpcional(
        input.inscricaoEstadual,
        "inscricaoEstadual",
      ),
      email: normalizarEmail(input.email),
      telefone: normalizarTelefone(input.telefone),
      logradouro: textoOpcional(input.logradouro, "logradouro"),
      numero: textoOpcional(input.numero, "numero"),
      complemento: textoOpcional(input.complemento, "complemento"),
      bairro: textoOpcional(input.bairro, "bairro"),
      cidade: textoOpcional(input.cidade, "cidade"),
      uf: normalizarUf(input.uf),
      cep: normalizarCep(input.cep),
      observacoes: textoOpcional(input.observacoes, "observacoes"),
      ativo: true,
    };

    const fornecedor = await this.fornecedores.criar(dados);

    return paraFornecedorSaida(fornecedor);
  }
}
