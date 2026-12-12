# pet_shop: regras para o agente

## Projeto
- Stack: Node.js + TypeScript, Prisma. (Ajuste: framework e banco que você usa.)
- Padrão de referência para novos módulos: `PetManager` (siga as mesmas camadas e convenções).
- Testes de um arquivo: `npx vitest run <caminho>`
- Type-check: `npx tsc --noEmit`
- Suíte completa: `npx vitest run`

## Escopo
- Uma tarefa por vez. Antes de editar, diga em 3 a 5 linhas o que vai mudar e em quais arquivos.
- Se o pedido for ambíguo, pergunte em vez de supor.
- Não mexa em arquivos fora do escopo da tarefa.

## Git
- Uma branch por tarefa. Rode `git branch --show-current` ANTES de editar.
- Commits pequenos, um por passo lógico.
- NÃO faça rebase, merge, push, force push nem apague branches sem eu pedir.
- Se alterar arquivos na branch errada, pare e me avise antes de mover qualquer coisa.

## Verificação
- Durante o trabalho: só testes e type-check dos arquivos alterados.
- Suíte completa uma vez, no final.
- A tarefa só está pronta com testes e type-check passando. Corrija a causa; não desative nem altere testes para passar.

## Eficiência
- Leia só os arquivos necessários; não explore o repositório inteiro.
- Não crie documentação, briefs ou artefatos auxiliares sem eu pedir.
- Subagentes só quando eu pedir, ou para revisão final de um bloco concluído. Nunca no meio da implementação.

## Entrega
Responda em até 10 linhas: o que foi feito, arquivos alterados, resultado dos testes e o que precisa da minha decisão.