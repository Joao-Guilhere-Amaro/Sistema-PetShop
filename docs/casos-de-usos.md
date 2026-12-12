### Casos de uso — Camada Domain

#### Regras de negócio que ficam no Domain

##### 1. Empresa e configurações
- [x] Uma empresa deve possuir identificação válida.
- [x] Configurações devem respeitar os tipos e formatos definidos pelo domínio.
- [x] Horários de funcionamento devem possuir intervalos válidos.
- [x] O horário de encerramento deve ser posterior ao de abertura.
- [x] Períodos de funcionamento de um mesmo dia não devem se sobrepor.

##### 2. Usuários e funcionários
- [x] Um usuário deve possuir um papel válido.
- [x] Um funcionário não pode possuir mais de um vínculo de usuário.
- [x] Um usuário inativo não pode realizar operações de negócio.
- [x] Um funcionário desligado não pode ser atribuído a novos atendimentos.
- [x] Uma alteração de papel deve respeitar os papéis permitidos pelo sistema.

##### 3. Clientes
- [x] Um cliente deve possuir dados obrigatórios válidos.
- [x] Um cliente não pode ser cadastrado com informações essenciais ausentes.
- [x] Um cliente inativo não pode iniciar novas operações.
- [x] O histórico de um cliente não deve ser apagado ao desativá-lo.

##### 4. Animais
- [x] Um animal deve possuir um responsável (cliente).
- [x] Um animal deve possuir informações de identificação válidas.
- [x] Um animal inativo não pode ser utilizado em novos atendimentos.
- [x] A transferência de responsável deve preservar o histórico.
- [x] Registros históricos não devem ser sobrescritos silenciosamente.

> Implementação em `src/domain/` (TypeScript puro), com testes unitários em Vitest
> para cada regra e fakes em memória para as portas de repositório.
