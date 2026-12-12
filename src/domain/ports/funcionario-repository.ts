import type { Funcionario } from "../funcionario/funcionario";

export interface FuncionarioRepository {
  buscarPorId(id: string): Promise<Funcionario | null>;
  buscarPorUsuarioId(usuarioId: string): Promise<Funcionario | null>;
  salvar(funcionario: Funcionario): Promise<void>;
}
