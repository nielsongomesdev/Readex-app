# Contexto do projeto Readex

Guia para retomar o Readex no futuro: o que ele é, onde cada parte está hospedada, como instalar do zero em uma máquina nova e o que fazer quando algo para de funcionar.

O [README](../README.md) é a referência técnica completa (endpoints, segurança, IA, leitura). Este documento é o mapa: lê-se primeiro, e ele aponta para o README quando o detalhe estiver lá.

## 1. O que é

O Readex é uma plataforma web de leitura que também funciona como comunidade de leitores. Começou como projeto acadêmico, feito por Nielson e Anderson. O Anderson criou o protótipo no Figma; os arquivos estão em [docs/telas/](telas/).

O que o usuário consegue fazer:

- Ler livros inteiros no navegador. Só obras em domínio público têm texto completo, vindas do Project Gutenberg.
- Traduzir para o português os livros que estão em inglês.
- Buscar qualquer outro livro para ver a sinopse, marcar como Quero Ler, Lendo ou Lido e registrar a página em que está.
- Conversar com o Readex AI, que responde com base na estante do usuário e recomenda livros.
- Seguir outros leitores, escrever e curtir resenhas, receber aviso de novos seguidores.
- Acompanhar metas e estatísticas de leitura.
- Instalar como PWA no celular ou no computador e baixar livros para ler offline.

## 2. Onde está cada parte

| Parte | Onde fica | Observação |
|---|---|---|
| Código | `github.com/nielsongomesdev/Readex-app`, branch `main` | Monorepo: `front-end/` e `back-end/` |
| Front-end | Vercel, em `https://readex-app.vercel.app` | Publica sozinho a cada push na `main` |
| API | Render, em `https://readex-app.onrender.com` | Publica sozinha a cada push na `main` |
| Banco | PostgreSQL no Supabase | Usado só como banco, via Prisma |
| IA | Gemini, do Google AI Studio | Plano gratuito |
| Catálogo de livros | Google Books, com Open Library como reserva | Chave do Google Books é opcional |
| Texto dos clássicos | Project Gutenberg, via Gutendex | Há um catálogo reserva no repositório |
| E-mail | Gmail API ou Resend | Usado na redefinição de senha |
| Login com Google | Google Identity Services | Cliente OAuth no Google Cloud |

Nenhum segredo fica no repositório. Os valores reais estão nos painéis do Render e da Vercel e no arquivo local `back-end/.env`, que o git ignora.

## 3. Mapa do repositório

```text
Readex-app/
├── README.md                  referência técnica completa
├── .github/workflows/         keep-api-awake.yml, que mantém a API acordada
├── docs/
│   ├── contexto-do-projeto.md este arquivo
│   ├── qa/roteiro-qa-manual.md roteiro de testes manuais, tela por tela
│   ├── telas/                 protótipo do Figma e PDF das telas
│   └── *.pdf                  handoff e guias de cores e tipografia
├── back-end/
│   ├── .env.example           modelo das variáveis da API
│   ├── prisma/                schema.prisma, migrations e seed.ts
│   └── src/
│       ├── server.ts, app.ts  entrada da API e montagem do Fastify
│       ├── routes/            rotas por assunto (auth, user, book, shelf, review, follow, catalog, reading, ai)
│       ├── controllers/       recebem a requisição e chamam os serviços
│       ├── services/          regras de negócio; services/ai/ concentra a IA
│       ├── repositories/      consultas ao banco de livros, seguidores e usuários
│       ├── lib/               utilitários; lib/ai/ tem a interface de provedor de IA
│       ├── plugins/           autenticação das rotas
│       ├── data/              catálogo reserva do Gutenberg
│       └── scripts/           atualizar o catálogo reserva e autorizar o Gmail
└── front-end/
    ├── .env.example           modelo das variáveis do front
    ├── vercel.json            rotas e cabeçalhos de segurança
    ├── vite.config.ts         build e manifesto do PWA
    └── src/
        ├── views/             uma tela por arquivo
        ├── components/        layout, leitura, perfil e ui
        ├── layouts/           estrutura das telas logadas
        ├── composables/       lógica reutilizável das telas
        ├── services/          chamadas à API
        ├── lib/               utilitários, como preferências e livros offline
        ├── router/            rotas e proteção de acesso
        ├── store/             estado da sessão
        └── pwa/               regras de cache do service worker
```

O back-end segue arquitetura em camadas: rota, controller, serviço e repositório.

## 4. Instalar do zero em uma máquina nova

### O que precisa ter instalado

- Git.
- Node.js 20.19 ou mais novo, ou 22.12 ou mais novo.
- Acesso a um banco PostgreSQL. Pode ser o mesmo projeto do Supabase usado em produção ou um banco novo.

### Passo a passo

1. Clonar o repositório.

```bash
git clone https://github.com/nielsongomesdev/Readex-app.git
```

2. Preparar a API.

```bash
cd Readex-app/back-end && cp .env.example .env && npm install
```

3. Abrir `back-end/.env` e preencher pelo menos `DATABASE_URL`, `DIRECT_URL` e `JWT_SECRET`. A seção 5 explica cada variável.

4. Criar as tabelas e os livros de exemplo, ainda dentro de `back-end/`.

```bash
npm run migrate && npm run seed
```

5. Subir a API, que fica em `http://localhost:3333`.

```bash
npm run dev
```

6. Em outro terminal, preparar e subir o front, que fica em `http://localhost:5173`.

```bash
cd Readex-app/front-end && cp .env.example .env.local && npm install && npm run dev
```

7. Conferir. `http://localhost:3333/healthcheck` deve responder `{"status":"ok","database":"connected"}`, e `http://localhost:5173` deve abrir a tela de boas-vindas com os botões Criar conta e Entrar.

### O que funciona sem configurar mais nada

Com só as três variáveis obrigatórias, funcionam cadastro, login por senha, estante, resenhas, comunidade, busca de livros e leitura dos clássicos.

Ficam desligados até configurar a variável correspondente:

- Recursos de IA, que dependem de `AI_PROVIDER` e `GEMINI_API_KEY`. Sem eles, o front esconde as telas de IA.
- Botão Continuar com o Google, que depende de `GOOGLE_CLIENT_ID` na API e `VITE_GOOGLE_CLIENT_ID` no front.
- Envio de e-mail. Em desenvolvimento, o link de redefinição de senha aparece no console da API.

O service worker do PWA só é gerado no `npm run build`. No `npm run dev` ele fica desativado.

## 5. Variáveis de ambiente

Os modelos comentados estão em `back-end/.env.example` e `front-end/.env.example`.

### API, em `back-end/.env`

| Variável | Obrigatória | Para que serve |
|---|---|---|
| `DATABASE_URL` | Sim | Conexão com o PostgreSQL. No Supabase, a URL do pooler, porta 6543 |
| `DIRECT_URL` | Sim | Conexão direta, usada nas migrations. No Supabase, porta 5432 |
| `JWT_SECRET` | Sim | Assina os tokens de login. Em produção precisa ter 32 caracteres ou mais |
| `PORT` | Não | Porta da API. Padrão 3333; o Render define sozinho |
| `NODE_ENV` | Não | `development` na máquina, `production` no Render |
| `APP_URL` | Não | Endereço do front usado nos links de e-mail |
| `CORS_ORIGINS` | Não | Endereços do front autorizados a chamar a API, separados por vírgula |
| `TRUST_PROXY` | Não | Em produção já vem ligado, para o limite de requisições enxergar o IP real |
| `AI_PROVIDER`, `GEMINI_API_KEY`, `GEMINI_MODEL` | Não | Ligam a IA. `AI_PROVIDER` deve ser `gemini` |
| `AI_MONTHLY_LIMIT`, `AI_USER_HOURLY_LIMIT`, `AI_USER_DAILY_LIMIT` | Não | Tetos de uso da IA |
| `AI_TRANSLATION_DAILY_LIMIT`, `AI_TRANSLATION_USER_HOURLY_LIMIT` | Não | Tetos próprios da tradução |
| `GOOGLE_CLIENT_ID` | Não | Login com Google |
| `GOOGLE_BOOKS_API_KEY` | Não | Aumenta a cota do Google Books. Sem ela, usa a cota anônima e cai para o Open Library |
| `GMAIL_CLIENT_ID`, `GMAIL_CLIENT_SECRET`, `GMAIL_REFRESH_TOKEN` | Não | Envio de e-mail pelo Gmail |
| `RESEND_API_KEY` | Não | Envio de e-mail pela Resend, se o Gmail não estiver configurado |
| `MAIL_FROM` | Não | Remetente dos e-mails |
| `SUPABASE_URL`, `SUPABASE_ANON_KEY` | Não | Login social antigo via Supabase Auth |

Para gerar um `JWT_SECRET`:

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

### Front, em `front-end/.env.local`

| Variável | Obrigatória | Para que serve |
|---|---|---|
| `VITE_API_URL` | Sim | Endereço da API. Na máquina, `http://localhost:3333` |
| `VITE_GOOGLE_CLIENT_ID` | Não | Mostra o botão Continuar com o Google. Mesmo valor de `GOOGLE_CLIENT_ID` |
| `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` | Não | Login social antigo via Supabase Auth |

Tudo que começa com `VITE_` vai para o código público do site. Nunca colocar segredo nessas variáveis.

## 6. Publicar em produção

Um push na `main` publica o front na Vercel e a API no Render, sem nenhum passo manual. Por isso, só enviar para a `main` o que já foi testado.

### Recriar os serviços do zero

Caso algum dia seja preciso montar a hospedagem de novo:

- **Vercel:** importar o repositório, apontar a pasta raiz para `front-end` e definir `VITE_API_URL` com o endereço público da API, mais `VITE_GOOGLE_CLIENT_ID` se o login com Google for usado.
- **Render:** criar um serviço web apontando para a pasta `back-end`. Comando de build: `npm install`. Comando de início: `npm run migrate && npm run start`. Definir `NODE_ENV=production` e as mesmas variáveis do `.env`.
- **Depois dos dois:** colocar o endereço público do front em `CORS_ORIGINS` e em `APP_URL` na API.
- **Se o endereço da API mudar:** atualizar também o `connect-src` da política de segurança em `front-end/vercel.json` e o endereço em `.github/workflows/keep-api-awake.yml`. Os dois apontam hoje para `readex-app.onrender.com`.
- **Login com Google:** o endereço do front precisa estar nas origens JavaScript autorizadas do cliente OAuth no Google Cloud.

As migrations rodam sozinhas a cada início da API, pelo comando de início.

### Como conferir que publicou

- Front: o nome do arquivo `/assets/index-<código>.js` muda a cada versão.
- API: `https://readex-app.onrender.com/healthcheck` responde `ok`.

## 7. Verificações antes de enviar código

```bash
cd back-end && npm run typecheck && npm test
```

```bash
cd front-end && npm run type-check && npm run lint && npm test && npm run build
```

Os testes do back-end usam o banco de `DATABASE_URL`: criam usuários `qa-*@readex.test` e os apagam ao final.

O roteiro de testes manuais está em [qa/roteiro-qa-manual.md](qa/roteiro-qa-manual.md).

## 8. Quando algo para de funcionar

| Sintoma | Causa provável | O que fazer |
|---|---|---|
| A primeira requisição demora muito | O plano gratuito do Render adormece a API | Esperar. O workflow `keep-api-awake.yml` chama o healthcheck a cada 10 minutos, das 7h às 23h de Brasília, para reduzir isso |
| API responde 503 e o healthcheck diz `database: unreachable` | O Supabase gratuito pausa o projeto após cerca de uma semana sem uso | Entrar no painel do Supabase e clicar em Resume project. Os dados são preservados |
| Telas de IA sumiram | `AI_PROVIDER` ou `GEMINI_API_KEY` vazios na API | Conferir as variáveis no Render |
| IA responde 429 | Um dos tetos de uso foi atingido | Esperar o período virar ou aumentar os tetos nas variáveis |
| E-mail de redefinição não chega | O token do Gmail perdeu a validade: troca de senha da conta, acesso revogado ou seis meses sem uso | Rodar `npm run gmail:authorize` em `back-end/` e atualizar `GMAIL_REFRESH_TOKEN` |
| Busca de livros traz poucos resultados | A cota do Google Books acabou e a API passou a usar o Open Library | Configurar `GOOGLE_BOOKS_API_KEY` ou aguardar a cota renovar |
| Lista de clássicos não atualiza | O Gutendex não respondeu e a API está usando o catálogo reserva | Nada a fazer; o texto continua vindo do Project Gutenberg. Para atualizar a reserva: `npm run snapshot:gutenberg` |
| Botão do Google não aparece | `VITE_GOOGLE_CLIENT_ID` vazio no front | Definir na Vercel e publicar de novo |
| Aviso de nova versão no site | Uma versão nova foi publicada | Tocar em Atualizar |

## 9. Decisões que valem lembrar

- **Só domínio público tem texto completo.** O app nunca mostra conteúdo protegido por direitos autorais. Para livros comerciais, há a amostra oficial do Google Books ou só o registro de progresso.
- **Dados de livro vêm do servidor.** O navegador informa só o `id`; título, autor, sinopse e capa são buscados no catálogo pela API.
- **A IA roda só no servidor.** A chave nunca vai para o navegador, e toda chamada é contada antes de sair, para não estourar a cota gratuita.
- **A tradução tem dois caminhos.** O front usa o tradutor do próprio navegador quando existe; quando não existe, como no celular, usa a IA do servidor. Cada tradução feita pelo servidor fica guardada e é reaproveitada por todos.
- **Leitura offline fica no aparelho.** Os livros baixados são guardados no navegador do usuário, separados por conta.
- **Tema e tamanho de fonte ficam no navegador**, na chave `readex-prefs`, e são aplicados antes da primeira pintura da tela.
- **O Supabase é só banco.** O acesso é sempre pela API, via Prisma.

## 10. Convenções do repositório

- Código sem comentários; os nomes precisam explicar a intenção.
- Mensagens de commit em português, em uma linha curta, com prefixo `feat:`, `fix:`, `docs:` ou `chore:`.
- Textos e mensagens do app em português do Brasil.

## 11. Onde ler mais

| Assunto | Onde |
|---|---|
| Lista completa de endpoints | README, seção Endpoints da API REST |
| Como a IA funciona, privacidade e custo | README, seção Recursos de IA |
| Como a leitura e o Gutenberg funcionam | README, seção Leitura no app |
| Resumo de segurança | README, seção Deploy |
| Modelo de dados | `back-end/prisma/schema.prisma` |
| Testes manuais | [qa/roteiro-qa-manual.md](qa/roteiro-qa-manual.md) |
| Identidade visual | PDFs em `docs/` e protótipo em [telas/](telas/) |
