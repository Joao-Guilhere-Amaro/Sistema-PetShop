import { ClienteNaoEncontradoError } from "../../../../domain/cliente/errors";
import { ValorInvalidoError } from "../../../../domain/shared/errors";
import { textoOpcional } from "../../../../domain/shared/validacao";
import type { AtualizarClienteInput, ClienteSaida } from "../dto/cliente.dto";
import { paraClienteSaida } from "../dto/cliente.dto";
import type {
  ClienteAtualizacao,
  ClienteRepository,
} from "../ports/cliente-repository";
import {
  normalizarCep,
  normalizarCpfCnpj,
  normalizarEmail,
  normalizarTelefone,
  normalizarUf,
  validarNomeCliente,
} from "../../domain/cliente.validacao";
import { validarIdCliente } from "../validacao";

/** `PATCH /clientes/:id`. */
export class AtualizarCliente {
  constructor(private readonly clientes: ClienteRepository) {}

  async executar(
    id: number,
    input: AtualizarClienteInput,
  ): Promise<ClienteSaida> {
    validarIdCliente(id);

    const dados = this.normalizar(input);
    if (Object.keys(dados).length === 0) {
      throw new ValorInvalidoError("body");
    }

    const cliente = await this.clientes.atualizar(id, dados);
    if (!cliente) throw new ClienteNaoEncontradoError(String(id));

    return paraClienteSaida(cliente);
  }

  private normalizar(input: AtualizarClienteInput): ClienteAtualizacao {
    const dados: ClienteAtualizacao = {};

    if (input.nome !== undefined) {
      dados.nome = validarNomeCliente(input.nome);
    }
    if (input.telefone !== undefined) {
      dados.telefone = normalizarTelefone(input.telefone);
    }
    if (input.cpfCnpj !== undefined) {
      dados.cpfCnpj = normalizarCpfCnpj(input.cpfCnpj);
    }
    if (input.email !== undefined) {
      dados.email = normalizarEmail(input.email);
    }
    if (input.whatsapp !== undefined) {
      dados.whatsapp = input.whatsapp;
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
