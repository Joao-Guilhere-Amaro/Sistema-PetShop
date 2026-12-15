import type { Clock } from "../../../../domain/shared/clock";
import type { Papel } from "../../../../domain/usuario/papel";
import { FuncionarioJaVinculadoError } from "../../../auth";
import {
  EmailDuplicadoError,
  FuncionarioDoVinculoNaoEncontradoError,
} from "../../domain/errors";
import { User } from "../../domain/user.entity";
import type {
  UsuarioAtualizacao,
  UsuarioCriacao,
  UsuarioFiltros,
  UsuarioPaginado,
  UsuarioRegistro,
  UsuarioRepository,
  VerificadorDeAlteracao,
} from "../ports/usuario-repository";

function escolher<T>(valor: T | undefined, atual: T): T {
  return valor === undefined ? atual : valor;
}

/**
 * Repositório em memória usado nos testes de caso de uso e de borda.
 *
 * Reproduz o comportamento relevante da persistência: autoincremento,
 * timestamps via `Clock`, unicidade de e-mail (já normalizado), vínculo 1:1
 * funcionário↔usuário, ordenação com desempate por `id`, filtros e
 * idempotência de status.
 *
 * Não reproduz o bloqueio de linha: a corrida de dois ADMINs simultâneos é
 * coberta pelo teste de integração com PostgreSQL.
 */
export class UsuarioRepositorioEmMemoria implements UsuarioRepository {
  private readonly usuarios: User[] = [];
  /** funcionarioId → usuarioId (ou `null` enquanto livre). */
  private readonly funcionarios = new Map<number, number | null>();
  private proximoId = 1;

  constructor(private readonly clock: Clock) {}

  /** Pré-cadastra funcionários para exercitar o vínculo opcional do `POST`. */
  registrarFuncionario(funcionarioId: number, usuarioId: number | null = null): void {
    this.funcionarios.set(funcionarioId, usuarioId);
  }

  async listar(filtros: UsuarioFiltros): Promise<UsuarioPaginado> {
    const filtrados = this.usuarios
      .filter((usuario) => this.casaFiltros(usuario, filtros))
      .sort((a, b) => this.comparar(a, b, filtros));

    const inicio = (filtros.page - 1) * filtros.limit;

    return {
      itens: filtrados
        .slice(inicio, inicio + filtros.limit)
        .map((usuario) => this.registro(usuario)),
      total: filtrados.length,
    };
  }

  async buscarPorId(id: number): Promise<UsuarioRegistro | null> {
    const usuario = this.usuarios.find((item) => item.id === id);
    return usuario ? this.registro(usuario) : null;
  }

  async criar(dados: UsuarioCriacao): Promise<UsuarioRegistro> {
    this.garantirEmailUnico(dados.email, null);

    if (dados.funcionarioId !== null) {
      if (!this.funcionarios.has(dados.funcionarioId)) {
        throw new FuncionarioDoVinculoNaoEncontradoError();
      }
      if (this.funcionarios.get(dados.funcionarioId) !== null) {
        throw new FuncionarioJaVinculadoError();
      }
    }

    const agora = this.clock.agora();
    const usuario = new User({
      id: this.proximoId++,
      email: dados.email,
      username: null,
      name: dados.nome,
      senhaHash: dados.senhaHash,
      papel: dados.papel,
      ativo: dados.ativo,
      ultimoLogin: null,
      createdAt: agora,
      updatedAt: agora,
    });

    this.usuarios.push(usuario);
    if (dados.funcionarioId !== null) {
      this.funcionarios.set(dados.funcionarioId, usuario.id);
    }

    return this.registro(usuario);
  }

  async atualizar(
    id: number,
    dados: UsuarioAtualizacao,
  ): Promise<UsuarioRegistro | null> {
    const indice = this.usuarios.findIndex((usuario) => usuario.id === id);
    if (indice === -1) return null;

    const atual = this.usuarios[indice];

    if (dados.email !== undefined) {
      this.garantirEmailUnico(dados.email, id);
    }

    const alterado = Object.keys(dados).some(
      (chave) =>
        (dados as unknown as Record<string, unknown>)[chave] !==
        (atual as unknown as Record<string, unknown>)[chave],
    );
    if (!alterado) return this.registro(atual);

    const atualizado = this.reconstituir(atual, {
      name: escolher(dados.nome, atual.name ?? ""),
      email: escolher(dados.email, atual.email),
      updatedAt: this.clock.agora(),
    });
    this.usuarios[indice] = atualizado;

    return this.registro(atualizado);
  }

  async alterarPapel(
    id: number,
    novoPapel: Papel,
    verificar: VerificadorDeAlteracao,
  ): Promise<UsuarioRegistro | null> {
    const indice = this.usuarios.findIndex((usuario) => usuario.id === id);
    if (indice === -1) return null;

    const atual = this.usuarios[indice];
    verificar(atual, this.contarAdminsAtivos());

    if (atual.papel === novoPapel) return this.registro(atual);

    const atualizado = this.reconstituir(atual, {
      papel: novoPapel,
      updatedAt: this.clock.agora(),
    });
    this.usuarios[indice] = atualizado;

    return this.registro(atualizado);
  }

  async alterarStatus(
    id: number,
    ativo: boolean,
    verificar: VerificadorDeAlteracao,
  ): Promise<UsuarioRegistro | null> {
    const indice = this.usuarios.findIndex((usuario) => usuario.id === id);
    if (indice === -1) return null;

    const atual = this.usuarios[indice];
    verificar(atual, this.contarAdminsAtivos());

    if (atual.ativo === ativo) return this.registro(atual);

    const atualizado = this.reconstituir(atual, {
      ativo,
      updatedAt: this.clock.agora(),
    });
    this.usuarios[indice] = atualizado;

    return this.registro(atualizado);
  }

  private registro(usuario: User): UsuarioRegistro {
    return {
      usuario,
      possuiFuncionario: this.vinculoDoUsuario(usuario.id) !== null,
    };
  }

  private reconstituir(
    atual: User,
    mudancas: Partial<Pick<User, "name" | "email" | "papel" | "ativo" | "updatedAt">>,
  ): User {
    return new User({
      id: atual.id,
      email: mudancas.email ?? atual.email,
      username: atual.username,
      name: mudancas.name ?? atual.name,
      senhaHash: atual.senhaHash,
      papel: mudancas.papel ?? atual.papel,
      ativo: mudancas.ativo ?? atual.ativo,
      ultimoLogin: atual.ultimoLogin,
      createdAt: atual.createdAt,
      updatedAt: mudancas.updatedAt ?? atual.updatedAt,
    });
  }

  private contarAdminsAtivos(): number {
    return this.usuarios.filter(
      (usuario) => usuario.ativo && usuario.papel === "ADMIN",
    ).length;
  }

  private vinculoDoUsuario(usuarioId: number): number | null {
    for (const [funcionarioId, dono] of this.funcionarios) {
      if (dono === usuarioId) return funcionarioId;
    }
    return null;
  }

  private garantirEmailUnico(email: string, ignorarId: number | null): void {
    const existe = this.usuarios.some(
      (usuario) =>
        usuario.email.toLowerCase() === email.toLowerCase() &&
        usuario.id !== ignorarId,
    );
    if (existe) throw new EmailDuplicadoError();
  }

  private casaFiltros(usuario: User, filtros: UsuarioFiltros): boolean {
    if (filtros.ativo !== undefined && usuario.ativo !== filtros.ativo) {
      return false;
    }
    if (filtros.papel !== undefined && usuario.papel !== filtros.papel) {
      return false;
    }
    if (filtros.busca !== undefined && !this.casaBusca(usuario, filtros.busca)) {
      return false;
    }

    return true;
  }

  private casaBusca(usuario: User, busca: string): boolean {
    const termo = busca.toLowerCase();
    const textos = [usuario.name ?? "", usuario.email, usuario.username ?? ""];

    return textos.some((texto) => texto.toLowerCase().includes(termo));
  }

  private comparar(a: User, b: User, filtros: UsuarioFiltros): number {
    const fator = filtros.ordem === "asc" ? 1 : -1;
    let resultado = 0;

    if (filtros.ordenarPor === "email") {
      resultado = a.email.localeCompare(b.email, "pt-BR");
    } else if (filtros.ordenarPor === "createdAt") {
      resultado = a.createdAt.getTime() - b.createdAt.getTime();
    } else {
      resultado = (a.name ?? "").localeCompare(b.name ?? "", "pt-BR");
    }

    if (resultado !== 0) return resultado * fator;

    return (a.id - b.id) * fator;
  }
}
