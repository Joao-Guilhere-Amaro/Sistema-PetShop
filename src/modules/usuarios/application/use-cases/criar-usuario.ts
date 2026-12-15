import type { HasherDeSenha, Principal } from "../../../auth";
import { validarCriacaoDeUsuario } from "../../../auth";
import {
  normalizarEmail,
  validarFuncionarioId,
  validarNomeUsuario,
  validarPapelUsuario,
  validarSenha,
} from "../../domain/usuario.validacao";
import type { CriarUsuarioInput, UsuarioSaida } from "../dto/usuario.dto";
import { paraUsuarioSaida } from "../dto/usuario.dto";
import type {
  UsuarioCriacao,
  UsuarioRepository,
} from "../ports/usuario-repository";

/**
 * `POST /usuarios`.
 *
 * Ordem das regras:
 * 1. papel do alvo e autorização do ator (`validarCriacaoDeUsuario`);
 * 2. nome, e-mail, senha e vínculo (regras de domínio, 422);
 * 3. hash scrypt da senha — o texto puro só existe em memória até aqui;
 * 4. criação da conta e, quando pedido, vínculo com o funcionário na mesma
 *    transação da persistência.
 *
 * A senha nunca entra no DTO de saída nem em mensagem de erro; a saída só tem
 * os campos públicos da conta.
 */
export class CriarUsuario {
  constructor(
    private readonly usuarios: UsuarioRepository,
    private readonly hasher: HasherDeSenha,
  ) {}

  async executar(
    input: CriarUsuarioInput,
    ator: Principal,
  ): Promise<UsuarioSaida> {
    const papel = validarPapelUsuario(input.papel);
    validarCriacaoDeUsuario(ator, papel);

    const nome = validarNomeUsuario(input.nome);
    const email = normalizarEmail(input.email);
    const senha = validarSenha(input.senha);
    const funcionarioId =
      input.funcionarioId === null || input.funcionarioId === undefined
        ? null
        : validarFuncionarioId(input.funcionarioId);

    const dados: UsuarioCriacao = {
      nome,
      email,
      senhaHash: await this.hasher.gerarHash(senha),
      papel,
      ativo: true,
      funcionarioId,
    };

    const registro = await this.usuarios.criar(dados);

    return paraUsuarioSaida(registro);
  }
}
