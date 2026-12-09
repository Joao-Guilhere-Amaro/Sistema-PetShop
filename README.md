# 🐾 PetManager

### Sistema Integrado de Gestão para Petshops

**Mais organização, controle e eficiência para o seu petshop.**

O **PetManager** é um sistema web desenvolvido para facilitar e modernizar a administração de petshops, centralizando em uma única plataforma o gerenciamento de clientes, animais, agendamentos, serviços, produtos, estoque, vendas e financeiro.

O projeto tem como objetivo oferecer uma solução moderna, intuitiva e profissional, preparada para atender às necessidades de pequenos, médios e grandes estabelecimentos do segmento pet.

---

## 🚀 Sobre o projeto

O PetManager nasce da proposta de desenvolver uma plataforma completa de gestão comercial para petshops, substituindo controles manuais e ferramentas descentralizadas por um ambiente integrado.

A aplicação será desenvolvida com tecnologias modernas, priorizando:

- Interface intuitiva e responsiva.
- Organização e integridade dos dados.
- Segurança e controle de acesso.
- Facilidade de manutenção.
- Escalabilidade e evolução contínua.
- Independência de instalação por estabelecimento.

Cada petshop contará com sua própria instalação, banco de dados e configurações.

## ✨ Funcionalidades

### 📊 Dashboard
- Visão geral do estabelecimento.
- Faturamento diário e mensal.
- Resumo de vendas.
- Agendamentos do dia.
- Serviços em andamento.
- Alertas de estoque.
- Indicadores de desempenho.

### 👥 Gestão de clientes
- Cadastro completo de tutores.
- Informações pessoais e de contato.
- Histórico de compras.
- Histórico de serviços.
- Pesquisa e consulta de clientes.

### 🐶 Gestão de animais
- Cadastro de animais vinculados aos tutores.
- Nome, espécie, raça, idade e peso.
- Fotografias dos animais.
- Observações e características.
- Histórico de atendimentos.
- Registro de informações importantes.

### 📅 Agendamentos
- Calendário diário, semanal e mensal.
- Agendamento de banho e tosa.
- Seleção de profissionais.
- Controle de disponibilidade.
- Confirmação e cancelamento.
- Acompanhamento dos atendimentos.

### ✂️ Gestão de serviços
- Cadastro de serviços.
- Definição de preços e duração.
- Histórico de serviços realizados.
- Controle de comissões.
- Gerenciamento de serviços disponíveis.

### 🛍️ Produtos e estoque
- Cadastro de produtos.
- Categorias.
- Controle de entradas e saídas.
- Quantidade disponível.
- Estoque mínimo.
- Alertas de reposição.
- Histórico de movimentações.

### 💳 Vendas
- Registro de vendas.
- Comercialização de produtos e serviços.
- Carrinho de compras.
- Aplicação de descontos.
- Múltiplas formas de pagamento.
- Histórico de transações.

### 💰 Financeiro
- Controle de receitas e despesas.
- Contas a pagar e receber.
- Abertura e fechamento de caixa.
- Movimentações financeiras.
- Relatórios de faturamento.
- Acompanhamento dos resultados.

### 👨‍💼 Funcionários
- Cadastro de funcionários.
- Gerenciamento de usuários.
- Controle de permissões.
- Acompanhamento de produtividade.
- Controle de comissões.

### 📈 Relatórios
- Relatórios de vendas.
- Relatórios financeiros.
- Relatórios de estoque.
- Serviços mais realizados.
- Clientes mais frequentes.
- Histórico de movimentações.

---

## 🛠️ Tecnologias utilizadas

O projeto utilizará JavaScript em todo o desenvolvimento, com uma arquitetura separada entre frontend e backend.

| Tecnologia | Finalidade |
|---|---|
| React | Interface do usuário |
| Vite | Ambiente frontend |
| Node.js | Ambiente backend |
| Express.js | Construção da API REST |
| PostgreSQL | Banco de dados relacional |
| Prisma ORM | Gerenciamento do banco |
| Tailwind CSS | Estilização |
| React Router | Navegação |
| Axios | Requisições HTTP |
| JWT | Autenticação |
| bcrypt | Proteção de senhas |
| Zod | Validação de dados |
| Git e GitHub | Versionamento |
| Docker | Containerização |

---

## 🏗️ Arquitetura do projeto

A aplicação será organizada em três camadas principais:

```text
                 PETMANAGER
                      |
          +-----------+-----------+
          |                       |
      FRONTEND                 BACKEND
       React                  Node.js
        Vite                  Express
          |                       |
          |                   Prisma ORM
          |                       |
          +---------- API --------+
                      |
                  PostgreSQL
```

### Estrutura de diretórios

```text
petmanager/
│
├── frontend/
│   ├── public/
│   └── src/
│       ├── assets/
│       ├── components/
│       ├── pages/
│       ├── hooks/
│       ├── services/
│       ├── contexts/
│       ├── routes/
│       └── utils/
│
├── backend/
│   ├── prisma/
│   │   ├── schema.prisma
│   │   └── migrations/
│   │
│   └── src/
│       ├── config/
│       ├── middlewares/
│       ├── modules/
│       │   ├── auth/
│       │   ├── usuarios/
│       │   ├── clientes/
│       │   ├── animais/
│       │   ├── funcionarios/
│       │   ├── servicos/
│       │   ├── agendamentos/
│       │   ├── produtos/
│       │   ├── estoque/
│       │   ├── vendas/
│       │   ├── pagamentos/
│       │   ├── caixa/
│       │   ├── financeiro/
│       │   └── relatorios/
│       │
│       ├── utils/
│       ├── app.js
│       └── server.js
│
├── docs/
├── docker-compose.yml
├── .gitignore
└── README.md
```

---

## 🗄️ Banco de dados

O PostgreSQL será responsável pelo armazenamento das informações.

### Banco local com Docker

Com Docker Compose instalado, inicie o banco na raiz do projeto:

```bash
docker compose up -d
```

O serviço fica disponível em `localhost:5432`. A URL padrão já está no `.env.example`; se ainda não houver um `.env`, copie esse arquivo para `.env`. Para parar o banco, execute `docker compose down`. Os dados ficam em um volume nomeado e são preservados.

Principais entidades previstas:

- Empresas
- Usuários
- Funcionários
- Clientes
- Animais
- Serviços
- Agendamentos
- Agendamento de serviços
- Categorias
- Produtos
- Movimentações de estoque
- Vendas
- Itens de venda
- Pagamentos
- Caixas
- Movimentações de caixa
- Despesas
- Logs de auditoria

Os relacionamentos serão estruturados para garantir integridade, rastreabilidade e consistência das informações.

---

## ⚙️ Instalação e execução

### Pré-requisitos

Antes de iniciar, instale:

- Node.js
- npm
- PostgreSQL
- Git

### 1. Clonar o repositório

```bash
git clone https://github.com/SEU-USUARIO/petmanager.git

cd petmanager
```

### 2. Configurar o backend

```bash
cd backend

npm install
```

Configure o arquivo `.env`:

```env
PORT=3000
DATABASE_URL="postgresql://usuario:senha@localhost:5432/petmanager"
JWT_SECRET="sua_chave_secreta"
```

### 3. Configurar o Prisma

O projeto usa Prisma 8 em modo *contract-first* (`prisma/contract/*.prisma`),
não o fluxo clássico de `schema.prisma`. Os artefatos (`contract.json` e
`contract.d.ts`) são gerados a partir do contrato e versionados.

```bash
npx prisma contract emit   # regenera contract.json + contract.d.ts
npx prisma db migrate      # aplica as migrações planejadas
npx prisma db verify       # confere o banco contra o contrato
```

As migrações ficam em `migrations/app/` e os snapshots do contrato em
`migrations/snapshots/`. Detalhes das decisões de modelagem em
[`docs/modelo-de-dados.md`](docs/modelo-de-dados.md).

### 4. Iniciar o backend

```bash
npm run dev
```

### 5. Configurar o frontend

Em outro terminal:

```bash
cd frontend

npm install
```

### 6. Iniciar o frontend

```bash
npm run dev
```

Após a inicialização, acesse o endereço disponibilizado pelo Vite no terminal.

*Observação: os comandos e scripts serão ajustados conforme a configuração inicial de cada pacote.*

---

## 🔐 Segurança

O PetManager terá como prioridades:

- Autenticação de usuários.
- Senhas armazenadas com hash.
- Controle de acesso por permissões.
- Validação das informações no backend.
- Proteção das rotas da API.
- Registro de operações importantes.
- Backups periódicos.
- Comunicação HTTPS em produção.
- Proteção dos dados conforme a LGPD.

---

## 📅 Roadmap de desenvolvimento

- [ ] Estrutura inicial do projeto.
- [ ] Configuração do banco de dados.
- [ ] Configuração do backend.
- [ ] Configuração do frontend.
- [ ] Sistema de autenticação.
- [ ] Dashboard administrativo.
- [ ] Cadastro de clientes.
- [ ] Cadastro de animais.
- [ ] Gestão de serviços.
- [ ] Sistema de agendamentos.
- [ ] Gestão de produtos.
- [ ] Controle de estoque.
- [ ] Módulo de vendas.
- [ ] Módulo financeiro.
- [ ] Gestão de funcionários.
- [ ] Relatórios gerenciais.
- [ ] Testes e validações.
- [ ] Implantação em produção.

---

## 👨‍💻 Desenvolvedores

Projeto desenvolvido em parceria por:

| Desenvolvedor | Codinome |
|---|---|
| João Guilherme | 🦫 Castor |
| Nicolas Emanuel | 🐘 Dumbo |

**Castor & Dumbo — Desenvolvimento e inovação.**

---

## 🎯 Visão do projeto

O PetManager não pretende ser apenas mais um sistema de cadastro.

Nossa visão é construir uma plataforma completa de gestão, capaz de simplificar a rotina dos petshops, melhorar a organização dos estabelecimentos e oferecer informações que auxiliem na tomada de decisões.

O objetivo é transformar uma solução tecnológica em um produto comercial sustentável, com evolução constante e foco nas necessidades reais dos clientes.

---

**PETMANAGER** 🐾

*Tecnologia que aproxima gestão, eficiência e cuidado animal.*
