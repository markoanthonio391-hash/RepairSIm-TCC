# RepairSim

O **RepairSim** é uma aplicação web educacional que simula atividades de diagnóstico, manutenção e reparo de computadores. Desenvolvido como Trabalho de Conclusão de Curso do Técnico em Informática da Etec de Embu, o projeto combina simulação virtual e gamificação para aproximar estudantes de situações comuns da rotina de suporte técnico.

Na plataforma, o jogador recebe um atendimento de um cliente virtual, investiga sintomas, formula hipóteses, utiliza ferramentas e itens virtuais, executa procedimentos de reparo e registra os recursos utilizados em um relatório técnico. A proposta é oferecer um ambiente complementar de aprendizagem no qual seja possível praticar sem o risco de danificar equipamentos físicos e sem depender exclusivamente da disponibilidade de peças e laboratórios.

O processo de diagnóstico é inspirado nas seis etapas de troubleshooting da CompTIA e é complementado por desafios de diferentes dificuldades, pontuação, conquistas e acompanhamento de desempenho.

---

## 🎯 Objetivos e funcionalidades

- **Simulação de manutenção:** bancada virtual com representações de computadores, monitores, gabinetes, componentes, ferramentas e softwares.
- **Desafios de hardware e software:** cenários baseados em sintomas e falhas que exigem investigação e tomada de decisão.
- **Níveis de dificuldade:** casos Fácil, Médio e Difícil, com uma, duas ou três etapas de resposta, respectivamente.
- **Diagnóstico interativo:** análise dos sintomas e uso de ferramentas virtuais para testar possíveis causas.
- **Execução do reparo:** seleção e aplicação de ferramentas, peças ou softwares adequados ao cenário.
- **Relatório técnico:** apresentação dos dados do atendimento e validação automática dos itens escolhidos, identificando acertos, escolhas incorretas e itens não selecionados.
- **Gamificação:** pontuação, tempo de partida, contagem de erros, avaliação por estrelas e conquistas.
- **Conta e histórico:** cadastro, login, gerenciamento de sessão e consulta aos resultados individuais.
- **Recursos para professores:** cadastro de desafios personalizados com imagens, gerenciamento dos próprios casos e acompanhamento do desempenho dos alunos.
- **Salas de avaliação:** geração de códigos temporários para que alunos entrem em uma sala e realizem partidas com desafios exclusivos do professor.

### Catálogo de desafios incluído no banco

O script SQL inicializa **8 desafios-base**:

| Dificuldade | Quantidade | Etapas por desafio |
|---|---:|---:|
| Fácil | 4 | 1 |
| Médio | 3 | 2 |
| Difícil | 1 | 3 |

O banco também inclui o catálogo inicial de ferramentas, peças, softwares e imagens utilizados nas simulações. Os casos exclusivos cadastrados pelos professores são tratados separadamente dos desafios-base; na versão atual, esses casos personalizados seguem o formato de **uma etapa**.

> O RepairSim é um recurso complementar de ensino. A simulação não substitui integralmente a prática supervisionada com equipamentos reais.

---

## 🧭 Fluxo de uma simulação

1. **Escolha do modo:** o jogador seleciona uma dificuldade ou acessa uma partida exclusiva disponibilizada por um professor.
2. **Atendimento:** um cliente virtual descreve o problema apresentado pelo computador.
3. **Investigação:** o jogador observa os sintomas e analisa as informações disponíveis.
4. **Teste e intervenção:** utiliza ferramentas, peças ou softwares virtuais para investigar e solucionar a falha. A quantidade de ações varia conforme a dificuldade do desafio.
5. **Verificação:** a interface apresenta o retorno visual correspondente à intervenção realizada.
6. **Relatório técnico:** o jogador informa os itens utilizados. O servidor compara a seleção com as respostas cadastradas para o desafio e retorna a avaliação.
7. **Resultado:** ao concluir a partida, o sistema apresenta informações de desempenho, como pontuação, tempo, erros e estrelas, conforme o modo jogado.

---

## 👥 Perfis e recursos institucionais

O banco inicial cadastra dois domínios institucionais em `dominio_institucional`:

- `aluno.cps.sp.gov.br`: identifica contas com perfil de aluno, que podem entrar em salas usando um código fornecido pelo professor.
- `professor.cps.sp.gov.br`: identifica contas elegíveis ao perfil de professor. O domínio, sozinho, **não** concede permissão administrativa: a conta precisa ser promovida por um responsável pelo servidor.

O professor autorizado pode cadastrar desafios exclusivos, anexar imagens, ativar ou desativar seus casos, gerar códigos de sala e consultar as partidas realizadas pelos alunos. Os códigos de sala possuem seis dígitos e podem ser configurados para expirar em 5, 10, 30 ou 60 minutos.

### Promover uma conta a professor administrador

1. A pessoa deve criar sua conta pela tela de cadastro utilizando um e-mail do domínio de professor cadastrado no banco.
2. No terminal, entre na pasta `RepairSimBackend` e execute:

```bash
node scripts/promover_adm.js email@professor.cps.sp.gov.br
```

Para remover a permissão administrativa:

```bash
node scripts/promover_adm.js email@professor.cps.sp.gov.br --remover
```

A conta precisa existir antes da execução do script. Os domínios aceitos são consultados na tabela `dominio_institucional`, portanto podem ser ajustados no banco conforme a configuração da instalação.

---

## 🧰 Tecnologias utilizadas

### Front-end — `RepairSimReact/`

- **React** — construção da interface e dos componentes interativos.
- **Vite** — servidor de desenvolvimento e geração do build.
- **JavaScript, HTML e CSS** — lógica e apresentação da aplicação.
- **React Router DOM** — navegação entre as telas.

### Back-end — `RepairSimBackend/`

- **Node.js** — ambiente de execução do servidor.
- **Express** — criação da API e organização das rotas.
- **MySQL** — banco de dados relacional.
- **mysql2** — conexão e consultas ao banco.
- **bcrypt** — hash de senhas.
- **JSON Web Token (JWT)** — autenticação por token armazenado em cookie HTTP.
- **Zod** — validação dos dados recebidos pela API.
- **Multer** — recebimento de imagens usadas nos desafios personalizados.
- **Helmet, CORS, cookie-parser e express-rate-limit** — cabeçalhos de segurança, controle de origem, leitura de cookies e limitação de requisições.

---

## 📂 Estrutura do projeto

O repositório possui duas aplicações independentes, que se comunicam por meio da API. Recomenda-se manter o script do banco de dados na raiz do repositório, ao lado das pastas do front-end e do back-end.

```text
RepairSIm-TCC/
│
├── README.md
├── repairsim_bd.sql              # Script de criação e população do banco
│
├── RepairSimReact/               # Front-end React + Vite
│   ├── public/                   # Áudios, vídeos, ícones e arquivos públicos
│   └── src/
│       ├── assets/               # Imagens, logos e recursos visuais
│       ├── audio/                # Controle de áudio
│       ├── components/           # Componentes reutilizáveis
│       ├── context/              # Estados globais de jogo, idioma, tema e som
│       ├── i18n/                 # Traduções
│       ├── pages/                # Telas da aplicação
│       │   ├── Login/            # Login e cadastro
│       │   ├── Conquistas/       # Conquistas do jogador
│       │   ├── admin/            # Cadastro de desafios e resultados do professor
│       │   ├── caso/             # Simulação e etapas do reparo
│       │   ├── cliente/          # Atendimento do cliente virtual
│       │   ├── dificuldade/      # Seleção de dificuldade
│       │   ├── home/             # Tela inicial, configurações e histórico
│       │   ├── relatorio/        # Relatório técnico
│       │   └── resultado/        # Resultado da partida
│       ├── services/             # Comunicação com a API e autenticação
│       ├── utils/                # Funções auxiliares do front-end
│       ├── App.jsx               # Rotas e composição principal
│       └── main.jsx              # Ponto de entrada do React
│
└── RepairSimBackend/             # Back-end Node.js + Express
    ├── .env.example              # Modelo das variáveis de ambiente
    ├── public/Imagens/           # Imagens de computadores, peças e ferramentas
    ├── scripts/                  # Scripts administrativos
    └── src/
        ├── config/               # Configuração da conexão MySQL
        ├── controllers/          # Regras de negócio
        ├── middlewares/          # Autenticação, permissões, upload e limites
        ├── routes/               # Rotas da API
        ├── utils/                # Funções auxiliares do servidor
        └── server.js             # Inicialização da API
```

### Arquivos importantes

- `RepairSimReact/src/context/JogoContext.jsx`: centraliza o estado da partida, como sequência de desafios, progresso, pontuação, erros e tempo. O progresso é sincronizado com `sessionStorage` para sobreviver à atualização da página na mesma aba.
- `RepairSimReact/src/services/auth.js`: reúne funções de sessão e define o endereço da API usado por parte do front-end.
- `RepairSimBackend/src/server.js`: configura o Express, os middlewares, os arquivos estáticos e as rotas da API.
- `RepairSimBackend/src/config/db.js`: cria o pool de conexões com o MySQL.
- `RepairSimBackend/src/controllers/`: contém a lógica de desafios, relatórios, usuários, resultados, salas e recursos administrativos.
- `RepairSimBackend/scripts/promover_adm.js`: concede ou remove a permissão de professor administrador.
- `repairsim_bd.sql`: cria e popula o banco de dados `repairsim2`.

---

## 🗄️ Banco de dados

O sistema utiliza o banco **`repairsim2`**. O script `repairsim_bd.sql` cria o banco, as tabelas, os relacionamentos, a view de conferência das etapas e os registros iniciais necessários para executar as simulações.

Entre as principais estruturas estão:

| Tabela / estrutura | Finalidade |
|---|---|
| `usuario` | Dados das contas e informações de sessão. |
| `desafios` | Descrição, dificuldade, pontuação e configuração dos casos. |
| `itens` | Catálogo de peças, ferramentas e softwares. |
| `desafio_itens` | Relaciona as respostas corretas aos desafios e às etapas. |
| `imagens_pc` | Cadastro dos caminhos das imagens usadas nas simulações. |
| `desafio_imagens_pc` | Relaciona imagens e funções visuais de cada desafio. |
| `relatorio` e `relatorio_itens` | Armazenam relatórios e itens selecionados pelos jogadores. |
| `resultado` | Guarda o desempenho final das partidas individuais. |
| `dominio_institucional` | Define os domínios de e-mail reconhecidos como aluno ou professor. |
| `sala` e `aluno_sala` | Controlam os códigos temporários e a entrada dos alunos. |
| `partida_sala` e `partida_caso` | Registram as partidas feitas em salas e o desempenho por caso. |
| `regra_estrelas` | Define as faixas de erros usadas no cálculo das estrelas. |
| `conquistas_usuario` | Registra as conquistas desbloqueadas por cada usuário. |
| `vw_desafios_etapas` | Confere se cada desafio possui a quantidade e a ordem de etapas esperadas para sua dificuldade. |

As tabelas `instituicao` e `usuario_instituicao` permanecem no script por compatibilidade com uma estrutura anterior. Os comentários do próprio SQL indicam que o fluxo atual do servidor utiliza o domínio do e-mail e o sistema de salas para controlar o acesso institucional.

### Importante ao executar o script

O arquivo começa com `CREATE DATABASE repairsim2;` e `USE repairsim2;`. Portanto, **não é necessário criar o banco manualmente** antes de importar o script.

O comando de exclusão do banco antigo está comentado no início do arquivo. Se precisar recriar uma instalação existente, faça primeiro um backup. A exclusão do banco apaga todos os usuários, resultados, desafios personalizados e demais dados armazenados.

---

## ⚙️ Pré-requisitos

Antes de iniciar, instale:

- [Node.js](https://nodejs.org/) e npm;
- [MySQL Server](https://dev.mysql.com/downloads/mysql/);
- [MySQL Workbench](https://dev.mysql.com/downloads/workbench/) ou outra ferramenta para executar scripts SQL;
- [Git](https://git-scm.com/) para clonar o repositório;
- um navegador atualizado.

---

## 🚀 Instalação e execução local

O front-end, o back-end e o banco de dados devem estar configurados. Execute as etapas a seguir na ordem indicada.

### 1. Clonar o repositório

```bash
git clone https://github.com/markoanthonio391-hash/RepairSIm-TCC.git
cd RepairSIm-TCC
```

Confirme que o arquivo `repairsim_bd.sql` está na raiz do projeto. Caso tenha recebido o script separadamente, copie-o para essa pasta e mantenha esse nome.

### 2. Criar e popular o banco de dados

1. Abra o MySQL Workbench e conecte-se ao seu servidor MySQL.
2. Abra o arquivo `repairsim_bd.sql`.
3. Execute o script completo usando o botão de execução do Workbench.
4. Ao finalizar, confira se o banco `repairsim2` foi criado e se a view `vw_desafios_etapas` apresenta `etapas_validas = 1` para os oito casos-base.

O script já insere os domínios institucionais padrão, os itens, os desafios-base e as imagens referenciadas pelo jogo.

> **Atenção:** o script não foi escrito para ser executado repetidamente sobre um banco já existente, pois utiliza `CREATE DATABASE repairsim2` sem `IF NOT EXISTS`. Para uma reinstalação do zero, faça backup e exclua o banco anterior antes de executar o arquivo novamente.

### 3. Configurar o back-end

Abra um terminal na pasta `RepairSimBackend`:

```bash
cd RepairSimBackend
npm install
```

Copie o arquivo de exemplo para criar seu `.env`.

**Windows (PowerShell):**

```powershell
Copy-Item .env.example .env
```

**Linux/macOS/Git Bash:**

```bash
cp .env.example .env
```

Edite o `.env` com as configurações do seu MySQL:

```env
DB_HOST=localhost
DB_USER=root
DB_PASSWORD=sua_senha_do_mysql
DB_NAME=repairsim2
DB_PORT=3306

JWT_SECRET=COLOQUE_AQUI_UM_SEGREDO_ALEATORIO_COM_PELO_MENOS_32_CARACTERES

FRONTEND_URL=http://localhost:5173
NODE_ENV=development

# Opcional: porta da API (o padrão é 3000)
# PORT=3000
```

Gere um segredo aleatório para `JWT_SECRET` com o comando abaixo e substitua o valor no `.env`:

```bash
node -e "console.log(require('crypto').randomBytes(64).toString('hex'))"
```

O servidor não inicia se `JWT_SECRET` estiver ausente ou possuir menos de 32 caracteres. O arquivo `.env` contém credenciais e segredos e **não deve ser enviado ao GitHub**.

Inicie a API:

```bash
node src/server.js
```

Por padrão, o servidor utiliza a porta `3000`. Em outro terminal, a mensagem `Servidor rodando na porta 3000` indica que o processo iniciou. A mensagem `Banco conectado!` confirma a conexão com o MySQL.

Para desenvolvimento com reinicialização automática, também é possível utilizar:

```bash
npx nodemon src/server.js
```

### 4. Configurar o front-end

Abra outro terminal na pasta `RepairSimReact`:

```bash
cd RepairSimReact
npm install
npm run dev
```

O Vite normalmente disponibiliza a aplicação em:

```text
http://localhost:5173
```

Mantenha o terminal do front-end e o do back-end em execução enquanto utiliza o sistema.

### 5. Acessar o sistema

Abra `http://localhost:5173` no navegador. A aplicação deverá carregar a tela inicial do RepairSim e realizar as requisições à API local, executada na porta `3000`.

---

## 🛠️ Comandos úteis

### Front-end (`RepairSimReact`)

| Comando | Descrição |
|---|---|
| `npm run dev` | Inicia o servidor de desenvolvimento Vite. |
| `npm run build` | Gera a versão de produção na pasta `dist/`. |
| `npm run preview` | Disponibiliza uma prévia local do build. |
| `npm run lint` | Executa a análise estática com ESLint. |

### Back-end (`RepairSimBackend`)

| Comando | Descrição |
|---|---|
| `node src/server.js` | Inicia a API. |
| `npx nodemon src/server.js` | Inicia a API com reinicialização automática durante o desenvolvimento. |
| `node scripts/promover_adm.js email@professor.cps.sp.gov.br` | Promove uma conta elegível a professor administrador. |
| `node scripts/promover_adm.js email@professor.cps.sp.gov.br --remover` | Remove a permissão administrativa. |

---

## 🔐 Segurança e configuração

O back-end utiliza validação de dados, hash de senhas com bcrypt, autenticação por JWT em cookie HTTP, cabeçalhos de segurança com Helmet, CORS, limitação de requisições e controle de permissões nas rotas administrativas. As contas de alunos vinculadas ao domínio institucional também utilizam controle de sessão única.

O `.env.example` documenta as variáveis disponíveis. Além das configurações básicas, há opções de produção, como `TRUST_PROXY` para instalações atrás de proxy e configurações de cookie para front-end e API hospedados em domínios diferentes. Em produção, `NODE_ENV=production` exige HTTPS para o cookie seguro.

> **Hospedagem:** no código atual do front-end, diversas chamadas à API utilizam `http://localhost:3000` diretamente. Para publicar o sistema em outro servidor ou domínio, será necessário substituir essas referências pela URL real da API e ajustar CORS e cookies conforme a infraestrutura de hospedagem.

---

## 🧪 Observações sobre o banco e os dados iniciais

- O banco inicial contém oito desafios-base, distribuídos entre as três dificuldades.
- A view `vw_desafios_etapas` ajuda a verificar se cada caso tem uma resposta cadastrada em cada etapa exigida pelo nível de dificuldade. Casos com etapas inválidas não devem entrar no sorteio.
- Os caminhos das imagens cadastradas no banco apontam para arquivos disponibilizados pelo back-end em `RepairSimBackend/public/Imagens/`. Não remova nem renomeie esses arquivos sem atualizar os registros correspondentes.
- Os desafios personalizados são vinculados ao professor que os criou. As permissões são verificadas pelo servidor, não apenas pela interface.
- `instituicao` e `usuario_instituicao` são estruturas legadas e estão mantidas no script; o fluxo atual de autorização usa `dominio_institucional`, a promoção do professor e as salas.

---

## 👨‍💻 Equipe de desenvolvimento — TechSolve

Projeto desenvolvido no curso Técnico em Informática da **Etec de Embu — Centro Paula Souza**, como Trabalho de Conclusão de Curso (2026).

- Cícero Abraão Pássaro de Menezes
- Diego Nunes Mendes
- Gabriel de Alencar Gomes
- Marko Anthônio Freitas Ribeiro
- Murilo Cordeiro da Silva Oliveira

**Orientadores:** Prof. Wilhelm Klaus e Prof. Emerson Marcelo Pedroso da Silva.

**Repositório:** [github.com/markoanthonio391-hash/RepairSIm-TCC](https://github.com/markoanthonio391-hash/RepairSIm-TCC)