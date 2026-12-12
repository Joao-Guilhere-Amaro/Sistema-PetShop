import { textoOpcional } from "../../../../domain/shared/validacao";
import type { ClienteSaida, CriarClienteInput } from "../dto/cliente.dto";
import { paraClienteSaida } from "../dto/cliente.dto";
import type { ClienteCriacao, ClienteRepository } from "../ports/cliente-repository";
import {
  normalizarCep,
  normalizarCpfCnpj,
  normalizarEmail,
  normalizarTelefone,
  normalizarUf,
  validarNomeCliente,
} from "../../domain/cliente.validacao";

/**
 * `POST /clientes`.
 *
 * A borda (Zod) garante forma e formato; este caso de uso aplica as regras de
 * domínio (CPF/CNPJ, e-mail, telefone, UF e CEP) e normaliza os dados antes de
 * persistir. Todo cliente nasce ativo.
 */
export class CriarCliente {
  constructor(private readonly clientes: ClienteRepository) {}

  async executar(input: CriarClienteInput): Promise<ClienteSaida> {
    const dados: ClienteCriacao = {
      nome: validarNomeCliente(input.nome),
      cpfCnpj: normalizarCpfCnpj(input.cpfCnpj),
      email: normalizarEmail(input.email),
      telefone: normalizarTelefone(input.telefone),
      whatsapp: input.whatsapp ?? false,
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

    const cliente = await this.clientes.criar(dados);

    return paraClienteSaida(cliente);
  }
}
