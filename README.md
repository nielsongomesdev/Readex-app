# 📚 Readex-app

## 🎯 Tema do Projeto
O **Readex-app** é uma plataforma web voltada para amantes da leitura. O objetivo principal é permitir que os usuários explorem um catálogo de livros, acompanhem o progresso de leitura, escrevam resenhas e sigam outros leitores. O sistema utiliza a arquitetura de Monorepo e o padrão em camadas (Layered Architecture) no back-end.

## 👥 Integrantes da Equipe
Nielson e Anderson

## 🛠 Tecnologias
**Front-end:** Vue.js 3 (Vite), Vue Router, Tailwind CSS, Axios.
**Back-end:** Node.js (TypeScript), Fastify, Prisma ORM, PostgreSQL, JWT, Gmail API ou Resend (e-mail).
**Deploy:** Vercel (front-end) e Render (back-end).

## 🗄 Modelagem de Dados
1. **User:** id, name, email, password (hash bcrypt), isVerified, passwordResetToken, passwordResetExpiresAt.
2. **Book:** id (ID do volume no Google Books), title, author, description, coverUrl.
3. **Review:** id, rating (1 a 5), comment, userId (FK), bookId (FK).
4. **UserBook (estante):** userId, bookId, status (`Quero Ler` | `Lendo` | `Lido`), pagesRead.
5. **Like:** userId, reviewId.
6. **Follow:** followerId, followingId.

## 🔌 Endpoints da API REST

| Método | Rota | Autenticação | Descrição |
|--------|------|--------------|-----------|
| GET | `/healthcheck` | não | Estado da API e do banco (503 se o banco estiver indisponível) |
| POST | `/users` | não | Cadastro (nome, e-mail, senha com 8+ caracteres) |
| POST | `/login` | não | Login, retorna JWT válido por 7 dias |
| POST | `/auth/forgot-password` | não | Envia link de redefinição de senha por e-mail |
| POST | `/auth/reset-password` | não | Redefine a senha a partir do token do link |
| POST | `/auth/social` | não | Troca um access token do Supabase Auth (Google) por um JWT da API |
| POST | `/auth/google` | não | Troca um access token do Google Identity Services por um JWT da API |
| GET | `/users` | sim | Lista pública de leitores (id, nome, handle, bio, avatar). Foto enviada pelo usuário vem como referência `/users/:id/avatar`, não embutida |
| GET | `/users/:id` | sim | Perfil público de um leitor com contagens de seguidores, seguindo e resenhas |
| GET | `/users/:id/avatar` | não | Imagem do avatar enviado pelo usuário, com cache de 1 dia (é pública para poder ser usada em `<img>`) |
| GET | `/users/me` | sim | Perfil do usuário autenticado (nome, handle, bio, avatar, meta mensal, gêneros favoritos) |
| PATCH | `/users/me` | sim | Atualiza nome, handle (único), bio, avatar, meta mensal e gêneros favoritos |
| PATCH | `/users/me/password` | sim | Troca a senha informando a senha atual; encerra as outras sessões e devolve um token novo |
| GET | `/users/me/stats` | sim | Estatísticas de leitura: lidos, lendo, páginas, resenhas, meta do mês, lidos por mês e livro atual |
| DELETE | `/users/me` | sim | Exclui a conta e todos os dados do usuário (cascata no banco) |
| GET | `/books`, `/books/:id`, `/books/search?q=` | não | Livros já salvos no banco |
| GET | `/catalog/search?q=`, `/catalog/volumes/:id` | sim | Busca e detalhes de livros: Google Books (com `GOOGLE_BOOKS_API_KEY` opcional) e, quando a cota do Google acaba, Open Library automaticamente; respostas em cache |
| POST | `/books` | sim | Registra um livro (201) ou devolve o existente (200). Com `id` de catálogo, título, autor, sinopse e capa vêm do catálogo consultado pelo servidor, nunca do navegador; `id` desconhecido responde 404 |
| GET / POST | `/shelf` | sim | Estante do usuário (o livro vem com páginas, editora, ano e categorias) |
| DELETE | `/shelf/:bookId` | sim | Remove um livro da estante |
| GET | `/reviews` | sim | Feed de resenhas; filtros `?bookId=`, `?userId=me`, `?following=1` e `?limit=` |
| POST | `/reviews` | sim | Publica uma resenha (201) ou atualiza a resenha já existente do usuário para o livro (200) |
| PUT / DELETE | `/reviews/:id` | sim | Edita ou apaga a própria resenha (403 para resenhas de outros) |
| POST | `/reviews/:id/like` | sim | Curte / descurte uma resenha |
| POST / DELETE | `/users/:id/follow`, `/users/:id/unfollow` | sim | Seguir / deixar de seguir |
| GET | `/followers`, `/following` | sim | Seguidores e seguindo, do mais recente para o mais antigo. Aceita `limit` (1 a 500, padrão 500) e `offset` |
| GET | `/users/:id/followers`, `/users/:id/following` | sim | Seguidores e seguindo de qualquer leitor, com os mesmos `limit` e `offset` |
| GET | `/followers/recent` | sim | Avisos de novos seguidores: os 20 mais recentes, quais ainda não foram vistos e o total de não vistos |
| POST | `/followers/seen` | sim | Marca os avisos de seguidores como vistos até a data enviada em `until` |
| GET | `/ai/status` | sim | Informa se os recursos de IA estão ativos, provedor, modelo e recursos disponíveis |
| GET | `/ai/books/:bookId/insights` | sim | Resumo sem spoilers, temas, público e perguntas para discussão (gerado uma vez por livro e guardado no banco) |
| GET | `/ai/recommendations` | sim | Até 4 recomendações verificadas no catálogo (com id e capa), com base na estante, resenhas e gêneros favoritos |
| GET | `/ai/profile` | sim | Perfil literário: estatísticas calculadas no servidor e, com pelo menos 2 livros ou 1 resenha, análise gerada pela IA |
| GET / DELETE | `/ai/assistant/conversation` | sim | Histórico da conversa com o assistente / apaga o histórico |
| POST | `/ai/assistant/messages` | sim | Envia uma pergunta ao assistente, que responde com o contexto da estante e sugere livros verificados |
| POST | `/ai/reviews/assist` | sim | Ajuda na resenha: perguntas de reflexão (`questions`) ou revisão do próprio texto (`polish`) |
| POST | `/ai/translations` | sim | Traduz textos em inglês para português (até 12 por pedido), reaproveitando o que já foi traduzido |
| GET | `/reading/library?language=pt\|en&page=&topic=` | sim | Biblioteca aberta: clássicos de domínio público mais baixados no Project Gutenberg, só literatura, com capa e categorias |
| GET | `/reading/library/famous` | sim | Clássicos famosos: seleção fixa de obras conhecidas em português e inglês, servida do catálogo reserva |
| GET | `/reading/:bookId` | sim | O que dá para ler no app: `full` (texto completo de domínio público), `sample` (amostra oficial do Google Books) ou `none`, com links externos |
| GET | `/reading/:bookId/text` | sim | Texto completo paginado (≈1.600 caracteres por página) de um livro `full`; guardado no banco e com `Cache-Control` de 1 dia |

Todos os endpoints têm rate limit global de 300 requisições por minuto. Os de autenticação têm limite próprio (10 tentativas por minuto; 5 a cada 15 minutos para o esqueci-senha) e os de IA, 30 por minuto. Em produção a contagem é feita pelo endereço que a borda Cloudflare informa em `CF-Connecting-IP`, e não pelo `X-Forwarded-For`, que o cliente consegue forjar.

## 🤖 Recursos de IA

A IA fica atrás de uma interface de provedor (`back-end/src/lib/ai/`). O provedor incluído é o **Gemini** (plano gratuito do Google AI Studio); para trocar de provedor basta implementar `AiProvider` em um novo arquivo e registrá-lo em `lib/ai/index.ts`.

Para ativar:

1. Gere uma chave gratuita em https://aistudio.google.com (menu "Get API key").
2. No `back-end/.env`, defina `AI_PROVIDER="gemini"` e `GEMINI_API_KEY="sua_chave"`. O modelo padrão é `gemini-3.5-flash-lite` (`GEMINI_MODEL` para trocar).
3. Reinicie a API. O front-end detecta pelo `GET /ai/status` e passa a exibir os recursos de IA.

O que a IA faz (todas as chamadas acontecem no servidor, com saída em JSON validado por esquema):

- **Insights do livro** (`/ai/books/:id/insights`): resumo sem spoilers, temas, público e perguntas para discussão, gerados uma vez por livro e guardados em `BookInsight`.
- **Recomendações** (`/ai/recommendations`): o modelo sugere 6 livros a partir da estante, das resenhas e dos gêneros favoritos; cada sugestão é verificada no catálogo (Google Books / Open Library) por título e autor, e só os encontrados são devolvidos, com id e capa. Cache em `UserRecommendation`, invalidado quando a estante muda.
- **Perfil literário** (`/ai/profile`): estatísticas calculadas pelo servidor (lidos, páginas, nota média, categorias e autores mais presentes) e, com pelo menos 2 livros ou 1 resenha, uma análise com traços, pontos fortes, sugestões para diversificar e um próximo passo. Cache em `UserAiProfile`.
- **Assistente** (`/ai/assistant/*`): conversa com histórico persistido por usuário (`AiConversation`/`AiMessage`), com o contexto real da estante, resenhas, meta e gêneros. Compara livros, sugere o que ler em seguida e monta planos, sempre como sugestão (nunca cria metas sozinho). Livros citados passam pela mesma verificação de catálogo. O usuário pode apagar o histórico.
- **Ajuda na resenha** (`/ai/reviews/assist`): perguntas de reflexão sobre o livro e o rascunho, ou revisão de clareza e gramática do texto do leitor sem acrescentar opiniões. A resenha continua sendo do leitor.
- **Tradução** (`/ai/translations`): quando o navegador não tem tradutor embutido (caso do celular), o botão Traduzir do leitor e da página do livro usa a IA do servidor. Cada tradução fica guardada em `Translation` e é reaproveitada por todos os leitores, então a mesma página só é enviada ao provedor uma vez.

Privacidade e segurança: a chave fica só no servidor; tudo o que vem do usuário ou de catálogos entra no prompt entre marcadores `<dados>` e a instrução do sistema trata esse conteúdo como dado, nunca como instrução. Cada usuário só acessa os próprios dados, e o app envia apenas primeiro nome, título, autor, sinopse, status, notas, comentários e preferências de leitura, nunca e-mail ou senha. As chamadas têm timeout de 30 s.

Controle de custo e cota: toda chamada é registrada em `AiUsage` antes de ir ao provedor, inclusive as que falham. Os tetos `AI_MONTHLY_LIMIT` (padrão 300 chamadas/mês no total), `AI_USER_HOURLY_LIMIT` (padrão 20 por usuário/hora) e `AI_USER_DAILY_LIMIT` (padrão 40 por usuário/dia) bloqueiam novas gerações com HTTP 429, mantendo o conteúdo já gerado disponível. A tradução tem orçamento próprio e não consome esses tetos: `AI_TRANSLATION_DAILY_LIMIT` (padrão 500 chamadas/dia no total) e `AI_TRANSLATION_USER_HOURLY_LIMIT` (padrão 120 por usuário/hora). Sem `AI_PROVIDER`, as rotas respondem 503 e o front esconde os recursos.

Atenção: no plano gratuito do Gemini, o Google pode usar os dados enviados para melhorar seus produtos.

## 📖 Leitura no app

O Readex nunca mostra conteúdo protegido por direitos autorais. Para cada livro, `GET /reading/:bookId` diz o que está disponível:

- **Texto completo** para obras de domínio público, em um leitor com páginas, papel ou sépia, itálicos do original, progresso sincronizado com a estante e modo foco em tela cheia (só a página, controles que aparecem ao mover o mouse ou tocar, Esc para sair): o servidor procura a obra no Project Gutenberg (via Gutendex, por título e autor, só itens com `copyright: false`), baixa o texto oficial de `gutenberg.org`, remove o cabeçalho e o rodapé do Gutenberg, divide em páginas de cerca de 1.600 caracteres sem cortar parágrafos e guarda tudo em `ReadingText`. Livros da biblioteca aberta usam ids `PG<número>` e funcionam no catálogo como qualquer outro (`/catalog/volumes/PG55752`).
- **Amostra oficial** para livros comerciais: a API devolve os ISBNs conhecidos do livro (Google Books ou Open Library) e o front abre o visualizador embutido do próprio Google (`https://www.google.com/books/jsapi.js`), que só aceita ISBN, OCLC ou LCCN e mostra apenas as páginas liberadas pela editora. Sem ISBN conhecido ou sem amostra liberada, fica o link para a ficha no Google Books.
- **Só registro de progresso** para o restante (por exemplo, títulos vindos do Open Library sem versão em domínio público), com link para a ficha externa.

Livros de domínio público já salvos (`Book` e `ReadingText`) são servidos direto do banco, e os itens da biblioteca aberta ficam em memória, então abrir um clássico não depende do Gutendex estar rápido; só um livro nunca visto consulta o Gutendex, com timeout de 8 s. A busca "tem texto ou não" fica em `ReadingLookup`: resultados positivos não expiram e negativos são refeitos depois de 7 dias. A biblioteca aberta (`/reading/library`) lista os clássicos mais baixados em português ou inglês, filtrando dicionários, bíblias, gramáticas e periódicos, com cache de 24 h em memória. Se o Gutendex não responder, a API usa um catálogo reserva com os clássicos mais baixados em português e inglês (`back-end/src/data/gutenberg-snapshot.json`), e o texto continua vindo do Project Gutenberg. Para atualizar a reserva: `npm run snapshot:gutenberg`.

## 🚀 Como rodar localmente

### Pré-requisitos
- Node.js 20.19+ ou 22.12+
- Um banco PostgreSQL acessível (Supabase, Neon, Docker local, etc.)

### Back-end

```bash
cd back-end
cp .env.example .env
```

Edite `back-end/.env` e preencha, no mínimo:

- `DATABASE_URL` e `DIRECT_URL`: connection strings do PostgreSQL. No Supabase, use a URL do pooler (porta 6543) em `DATABASE_URL` e a conexão direta (porta 5432) em `DIRECT_URL`.
- `JWT_SECRET`: um valor longo e aleatório. Exemplo para gerar: `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"`.

Variáveis opcionais: `GMAIL_CLIENT_ID`, `GMAIL_CLIENT_SECRET`, `GMAIL_REFRESH_TOKEN` ou `RESEND_API_KEY`, mais `MAIL_FROM` (envio de e-mail, detalhado abaixo; sem nenhum provedor, em desenvolvimento o link de redefinição de senha é impresso no console da API), `SUPABASE_URL` e `SUPABASE_ANON_KEY` (login com Google), `APP_URL` (URL do front usada nos links de e-mail), `CORS_ORIGINS` e `PORT`.

```bash
npm install
npm run migrate
npm run seed
npm run dev
```

A API sobe em `http://localhost:3333`. Confira `GET /healthcheck`.

### Front-end

```bash
cd front-end
cp .env.example .env.local
npm install
npm run dev
```

Em `front-end/.env.local`, `VITE_API_URL` deve apontar para a API (`http://localhost:3333` em desenvolvimento). `VITE_GOOGLE_CLIENT_ID` ativa o botão "Continuar com o Google" pelo Google Identity Services (mesmo ID usado em `GOOGLE_CLIENT_ID` na API); `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY` são a alternativa antiga via Supabase Auth. Nenhuma dessas variáveis é secreta: tudo que começa com `VITE_` vai para o bundle público.

### Verificações

```bash
cd back-end && npm run typecheck && npm test
cd front-end && npm run type-check && npm run lint && npm test && npm run build
```

O `npm test` do back-end roda testes unitários (paginação do Gutenberg, validadores da IA, catálogo, livros) e de integração da API com `app.inject`, usando o banco de `DATABASE_URL`: cada execução cria usuários `qa-*@readex.test` e os apaga ao final. O do front-end usa Vitest com jsdom para componentes (leitor, texto rico), preferências de tema e serviços. O roteiro de QA manual, tela por tela, está em [docs/qa/roteiro-qa-manual.md](docs/qa/roteiro-qa-manual.md).

### Tema, tipografia e preferências

As cores vivem em tokens semânticos (`front-end/src/assets/main.css`, blocos `:root` e `.dark`) expostos ao Tailwind em `tailwind.config.js` (`bg`, `surface`, `fg`, `primary`, `accent`, `hero`, `ink`, `danger`, `success`...). Os componentes usam só esses tokens, então o modo escuro é a troca da classe `dark` no `<html>`. O tema (claro, escuro ou sistema) e o tamanho da fonte ficam em `localStorage` (`readex-prefs`), são aplicados antes da primeira pintura por um script no `index.html` e podem ser trocados de qualquer tela pelo botão "Aparência" (menu lateral, topo no celular e sessão de leitura).

## ☁️ Deploy

- **Render (API):** configure as mesmas variáveis do `.env` no painel do serviço. O Render define `PORT` automaticamente. Build: `npm install` (o `postinstall` gera o Prisma Client). Start: `npm run migrate && npm run start`. Defina `NODE_ENV=production`: `tsx` e `prisma` ficam em `dependencies`, então o `npm install` de produção (que pula `devDependencies`) já traz o necessário para migrar e iniciar. Em produção, `JWT_SECRET` precisa ter pelo menos 32 caracteres e `TRUST_PROXY` fica ativo por padrão, para que o rate limit enxergue o IP real de cada cliente atrás do proxy do Render.
- **Vercel (front):** defina `VITE_API_URL` com a URL pública da API e `VITE_GOOGLE_CLIENT_ID` para o login com Google (ou `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY` na alternativa via Supabase). O `front-end/vercel.json` redireciona todas as rotas para o `index.html` e envia cabeçalhos de segurança (`X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`, HSTS).
- Adicione a URL pública do front em `CORS_ORIGINS` e em `APP_URL` na API.
- **E-mail de redefinição de senha:** a API envia pelo Gmail quando `GMAIL_CLIENT_ID`, `GMAIL_CLIENT_SECRET` e `GMAIL_REFRESH_TOKEN` estão definidas; senão usa a Resend, se houver `RESEND_API_KEY`. O Gmail não exige domínio próprio e funciona no plano gratuito do Render, que bloqueia SMTP, porque o envio é por HTTPS. Para configurar: crie no Google Cloud um cliente OAuth do tipo "App para computador" com a Gmail API ativada e o app em produção, preencha as duas primeiras variáveis no `back-end/.env`, rode `npm run gmail:authorize` e autorize com a conta que será a remetente. O comando imprime o `GMAIL_REFRESH_TOKEN`. Use o endereço dessa conta em `MAIL_FROM`. O token deixa de valer se a senha da conta Google mudar, se o acesso for revogado ou após seis meses sem uso; nesses casos, rode o comando de novo.

Segurança (resumo do que a API faz):
- JWT assinado com `JWT_SECRET`, válido por 7 dias; toda rota autenticada confere se o usuário ainda existe e se a senha é a mesma de quando o token foi emitido, então contas excluídas e sessões anteriores a uma troca ou redefinição de senha perdem o acesso na hora.
- Senhas com bcrypt; redefinição por token aleatório guardado como hash SHA-256 e válido por 1 hora, com no máximo um e-mail a cada 2 minutos por conta.
- Conta criada por senha só é considerada do dono do e-mail depois de um login com Google ou de uma redefinição de senha. Se alguém cadastrar o e-mail de outra pessoa, o primeiro login com Google do dono descarta a senha antiga e derruba as sessões abertas.
- Validação de todo corpo e querystring com JSON Schema (`additionalProperties: false`), rate limit global e por rota, limite de corpo de 256 KB, cabeçalhos de segurança em todas as respostas e `Cache-Control: no-store` em respostas autenticadas.
- Autorização por dono em resenhas, estante, perfil e histórico de IA; capas só por `https://`; avatares só como `preset:`, `https://` ou `data:image` pequena.
- Catálogo e feed exigem login, para que a cota das APIs externas e os nomes dos leitores não fiquem abertos a anônimos.
- Dados de livro (título, autor, sinopse, capa) são buscados pelo servidor no catálogo. O navegador só informa o `id`, então um usuário não consegue gravar texto próprio em um livro que todos veem e que alimenta a IA.
- A data de conclusão de uma leitura fica em `finishedAt` e não muda quando o livro é editado depois. Metas e estatísticas mensais usam o fuso `America/Sao_Paulo`.
- O front envia `Content-Security-Policy` pelo `front-end/vercel.json`, com três políticas: páginas do app (scripts só do próprio app e do login do Google), service worker (pode buscar capas em qualquer endereço `https`, porque algumas redirecionam) e `/sample-viewer.html`, a página isolada em sandbox onde roda o visualizador do Google Books, que exige script embutido e por isso não tem acesso à origem do app.

Observações:
- Nunca compartilhe `DATABASE_URL`, `JWT_SECRET` ou chaves de API em repositórios públicos. O Supabase é usado só como PostgreSQL via Prisma: o papel `anon` da API REST do Supabase não tem acesso ao schema `public` (verificado com `GET /rest/v1/<tabela>` → `permission denied`).
- O plano gratuito do Supabase pausa o projeto após cerca de uma semana sem uso. Quando isso acontece, a API responde `503` nas rotas que dependem do banco e o `GET /healthcheck` indica `database: unreachable`. Basta entrar no painel do Supabase e clicar em "Resume project"; os dados são preservados.

## 📱 PWA

O front-end é um Progressive Web App (`vite-plugin-pwa`): pode ser instalado no celular ou no desktop a partir do navegador, abre em tela cheia e mantém em cache os arquivos do app, as fontes, as capas e as respostas do Google Books. Quando uma nova versão é publicada, o app mostra o aviso "Nova versão do Readex disponível" com o botão Atualizar. O manifesto e os ícones ficam em `front-end/vite.config.ts` e `front-end/public/`; o service worker é gerado no `npm run build` (desativado no `npm run dev`).
