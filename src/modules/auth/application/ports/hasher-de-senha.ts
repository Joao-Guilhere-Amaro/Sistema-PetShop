/**
 * Porta de hash de senha.
 *
 * O hash armazenado é autodescritivo (algoritmo + parâmetros + sal + digest),
 * para permitir migrar de parâmetro sem quebrar senhas existentes.
 */
export interface HasherDeSenha {
  gerarHash(senha: string): Promise<string>;
  verificarSenha(senha: string, hashArmazenado: string): Promise<boolean>;
}
