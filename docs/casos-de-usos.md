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

##### 8. Estoque
- [x] Uma movimentação deve possuir tipo válido.
- [x] A quantidade movimentada deve ser positiva.
- [x] Entradas e saídas devem possuir origem identificável.
- [x] Uma movimentação não pode ser alterada como se fosse outra movimentação.
- [x] Ajustes devem possuir justificativa.
- [x] O saldo não pode ficar negativo, caso essa seja a política adotada.
- [x] Uma devolução só pode gerar entrada quando houver efetivo recebimento do produto.

> Consultar o saldo real, bloquear concorrência e executar a transação de estoque
> permanecem na Application.

##### 9. Fornecedores
- [x] Um fornecedor deve possuir identificação válida.
- [x] Um fornecedor inativo não pode ser utilizado em novas compras.
- [x] Um relacionamento entre produto e fornecedor deve representar uma associação válida.
- [x] Dados históricos de compras devem permanecer preservados.

##### 10. Compras
- [x] Uma compra deve possuir fornecedor.
- [x] Uma compra deve possuir pelo menos um item.
- [x] Quantidades devem ser positivas.
- [x] Custos unitários não podem ser negativos.
- [x] O total deve corresponder à soma dos itens, considerando descontos e acréscimos.
- [x] Uma compra cancelada não pode ser recebida.
- [x] Uma compra recebida não pode ser recebida novamente integralmente.
- [x] O status deve respeitar as transições permitidas.

> Desconto e acréscimo são calculados no domínio; o contrato Prisma atual ainda
> não possui colunas específicas para esses valores.

##### 11. Vendas
- [x] Uma venda deve possuir pelo menos um item.
- [x] Um item deve representar um produto ou um serviço, nunca os dois simultaneamente.
- [x] A quantidade deve ser positiva.
- [x] O preço unitário não pode ser negativo.
- [x] O subtotal deve corresponder à soma dos itens.
- [x] Descontos não podem ultrapassar os limites permitidos.
- [x] O total não pode ser negativo.
- [x] Uma venda cancelada não pode ser finalizada.
- [x] Uma venda concluída não pode ser finalizada novamente.
- [x] Os preços históricos devem ser preservados.
- [x] Estornos devem respeitar os valores efetivamente pagos.

##### 12. Pagamentos
- [x] Um pagamento deve possuir valor positivo.
- [x] A forma de pagamento deve ser válida.
- [x] Um pagamento recebido não pode ser tratado como pendente.
- [x] Um pagamento estornado não pode ser considerado recebido.
- [x] O valor estornado não pode ultrapassar o valor recebido.
- [x] Pagamentos parciais devem ser representados corretamente.
- [x] O estado financeiro de uma venda deve considerar todos os pagamentos válidos.

> Confirmar se o Pix foi realmente recebido pelo provedor ou consultar a
> operadora de cartão permanece fora do domínio.

##### 13. Caixa
- [x] Um caixa deve possuir saldo inicial válido.
- [x] Movimentações devem possuir valores positivos.
- [x] Uma movimentação deve possuir um tipo válido.
- [x] Um caixa fechado não pode receber novas movimentações.
- [x] O saldo esperado deve considerar as movimentações válidas.
- [x] O fechamento deve registrar o valor contado.
- [x] A diferença entre saldo esperado e contado deve ser calculada corretamente.

> O saldo esperado é derivado das movimentações e não é persistido; consulta e
> transação financeiras ficam na Application.

##### 14. Financeiro
- [x] Uma despesa deve possuir descrição, categoria e valor válidos.
- [x] Uma despesa paga não pode continuar pendente.
- [x] Uma despesa cancelada não pode ser paga.
- [x] Parcelas devem possuir valores e vencimentos válidos.
- [x] O total das parcelas deve corresponder ao valor da obrigação.
- [x] Uma parcela já paga não pode ser paga novamente.
- [x] Receitas e despesas devem manter seus registros históricos.

> As parcelas de despesa existem no domínio, mas o contrato Prisma atual não
> possui tabela específica para elas; a persistência precisará evoluir.

> Implementação em `src/domain/` (TypeScript puro), com testes unitários em Vitest
> para cada regra e fakes em memória para as portas de repositório.
