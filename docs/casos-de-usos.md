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

##### 5. Serviços
- [x] Um serviço deve possuir nome válido.
- [x] O preço não pode ser negativo.
- [x] A duração deve ser maior que zero.
- [x] Serviços inativos não podem ser adicionados a novos agendamentos.
- [x] Alterações de preço não devem modificar valores históricos.
- [x] Um serviço deve possuir uma descrição e características compatíveis com seu cadastro.

##### 6. Agendamentos
- [x] Um agendamento deve possuir cliente, animal e pelo menos um serviço.
- [x] O horário final deve ser posterior ao horário inicial.
- [x] A duração deve ser compatível com os serviços associados.
- [x] Um agendamento cancelado não pode ser concluído.
- [x] Um agendamento concluído não pode ser cancelado como se ainda estivesse pendente.
- [x] Transições de status devem seguir um fluxo permitido.
- [x] Um agendamento não pode possuir serviços sem identificação ou duração válida.
- [x] O preço dos serviços deve ser preservado no momento do agendamento.

> Disponibilidade de funcionário em determinado horário é validada na
> Application, que consulta os demais agendamentos e conta com garantia de
> concorrência no banco.

##### 7. Produtos
- [x] O nome do produto deve ser válido.
- [x] O preço de venda não pode ser negativo.
- [x] O custo não pode ser negativo.
- [x] A unidade de medida deve ser válida.
- [x] Um produto inativo não pode ser vendido.
- [x] A quantidade deve respeitar a precisão da unidade de medida.
- [x] Alterações de preço não devem modificar vendas anteriores.

> Implementação em `src/domain/` (TypeScript puro), com testes unitários em Vitest
> para cada regra e fakes em memória para as portas de repositório.
