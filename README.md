# Fleet API — Gestão de Frota

Backend do módulo de Gestão de Frota da Aivacol: cadastro de **marcas**, **modelos** e **veículos**, com autenticação JWT, cache em Redis e testes automatizados.

| | |
|---|---|
| **Stack** | Node.js 26 · NestJS 12 · TypeORM 1 · SQL Server 2022 · Redis 7 · Jest |
| **Autenticação** | JWT (todas as rotas protegidas, exceto o login) |
| **Cache** | Redis nas consultas de veículos, com TTL configurável e invalidação automática |
| **Auditoria** | Toda requisição registrada no MongoDB, entregue por uma fila RabbitMQ a um worker dedicado |
| **Documentação** | Swagger interativo em `/docs` |
| **Saúde** | `GET /health/live` e `GET /health/ready`, com healthcheck do container |
| **Testes** | 96 unitários + 18 de integração (e2e) |
| **Docker** | Dockerfile multistage + Docker Compose (SQL Server, Redis, MongoDB, RabbitMQ, migrations, seed, API e worker) |

---

## Sumário

- [Início rápido (Docker)](#início-rápido-docker)
- [Desenvolvimento local](#desenvolvimento-local)
- [Variáveis de ambiente](#variáveis-de-ambiente)
- [Autenticação](#autenticação)
- [Endpoints](#endpoints)
- [Regras de negócio](#regras-de-negócio)
- [Cache com Redis](#cache-com-redis)
- [Auditoria com RabbitMQ e MongoDB](#auditoria-com-rabbitmq-e-mongodb)
- [Health check](#health-check)
- [Banco de dados](#banco-de-dados)
- [Testes](#testes)
- [Arquitetura e decisões](#arquitetura-e-decisões)
- [Limitações e melhorias futuras](#limitações-e-melhorias-futuras)

---

## Início rápido (Docker)

**Requisitos:** Docker com Docker Compose, e **pelo menos 4 GB de memória** disponíveis para o Docker (o SQL Server exige no mínimo 2 GB; o Compose limita o SQL Server a 2 GB e o cache do MongoDB a 0,5 GB).

```bash
cp .env.example .env          # Windows (PowerShell): Copy-Item .env.example .env
docker compose up -d --build
```

O Compose sobe tudo na ordem certa:

```
sqlserver (saudável) → sqlserver-init (cria os bancos) → migrate (migrations + seed) → app
redis (saudável) ─────────────────────────────────────────────────────────────────────↗
rabbitmq (saudável) ──────────────────────────────────────────────────────────────────↗
rabbitmq + mongo (saudáveis) → audit-worker
```

| Serviço | Endereço |
|---|---|
| API | http://localhost:3000 (ou a porta definida em `PORT`) |
| **Swagger** | **http://localhost:3000/docs** |
| Painel do RabbitMQ | http://localhost:15672 (usuário e senha de `RABBITMQ_USER` / `RABBITMQ_PASSWORD`) |

As portas do SQL Server, Redis, MongoDB e RabbitMQ são publicadas apenas em `127.0.0.1`: a API e o worker acessam esses serviços pela rede interna do Compose, e as portas no host servem só ao desenvolvimento local. Assim, nenhum deles fica acessível a outras máquinas.

O seed cria o usuário padrão **`aivacol`** (senha: valor de `SEED_USER_PASSWORD`, `Aivacol@123` no `.env.example`) e carrega os 30 veículos do [`seed_vehicles.json`](seed_vehicles.json), com 6 marcas e 19 modelos. Ele é idempotente: rodar de novo não duplica nada.

Para acompanhar ou parar:

```bash
docker compose logs -f app    # logs da API
docker compose down           # para os containers (mantém os dados)
docker compose down -v        # para e apaga o banco
```

---

## Desenvolvimento local

**Requisitos:** Node.js **24.11+** (o projeto usa 26, veja `.node-version`) e Docker para o SQL Server e o Redis.

> O enunciado pede Node 18+, mas as versões atuais do NestJS 12 e do TypeORM 1 exigem mais. O Jest só consegue carregar o NestJS 12 (distribuído como ES Module) a partir do Node 24.9.

```bash
cp .env.example .env
docker compose up -d sqlserver sqlserver-init redis rabbitmq mongo   # só a infraestrutura
npm install
npm run migration:run
npm run seed
npm run start:dev          # API, recarrega ao salvar
npm run start:worker       # worker de auditoria (em outro terminal)
```

### Scripts

| Script | O que faz |
|---|---|
| `npm run start:dev` | API em modo watch |
| `npm run start:worker` | Worker de auditoria (consome a fila e grava no MongoDB) |
| `npm run build` / `npm run start:prod` / `npm run start:worker:prod` | Compila para `dist/` e executa a API ou o worker |
| `npm test` | Testes unitários |
| `npm run test:e2e` | Testes de integração (precisa do Docker de pé) |
| `npm run test:cov` | Testes unitários com relatório de cobertura |
| `npm run lint` / `npm run format` | Oxlint / Prettier |
| `npm run migration:generate -- src/database/migrations/<Nome>` | Gera uma migration a partir das entidades |
| `npm run migration:run` / `migration:revert` / `migration:show` | Aplica, desfaz a última ou lista as migrations |
| `npm run seed` | Cria o usuário padrão e carrega o `seed_vehicles.json` |

---

## Variáveis de ambiente

Todas são validadas na inicialização com Joi (`src/config/env.validation.ts`): se faltar uma obrigatória ou um valor for inválido, a aplicação **não sobe** e informa o motivo.

| Variável | Obrigatória | Padrão | Descrição |
|---|---|---|---|
| `PORT` | | `3000` | Porta HTTP da API |
| `SWAGGER_ENABLED` | | `false` | Publica a documentação em `/docs`. `true` no `.env.example` |
| `DB_HOST` | | `localhost` | Host do SQL Server |
| `DB_PORT` | | `1433` | Porta do SQL Server |
| `DB_USERNAME` | ✔ | | Usuário do banco |
| `DB_PASSWORD` | ✔ | | Senha do banco (o SQL Server exige senha forte) |
| `DB_NAME` | ✔ | | Nome do banco. Os testes e2e usam `<DB_NAME>_test` |
| `DB_TRUST_SERVER_CERTIFICATE` | | `false` | Aceitar certificado TLS autoassinado. `true` só para o container local |
| `REDIS_HOST` | | `localhost` | Host do Redis |
| `REDIS_PORT` | | `6379` | Porta do Redis |
| `REDIS_DB` | | `0` | Banco lógico do Redis. Os testes e2e usam `1` |
| `CACHE_TTL_SECONDS` | | `60` | Tempo de vida do cache de veículos, em segundos |
| `RABBITMQ_HOST` | | `localhost` | Host do RabbitMQ |
| `RABBITMQ_PORT` | | `5672` | Porta do RabbitMQ |
| `RABBITMQ_USER` | ✔ | | Usuário do RabbitMQ (o `guest` padrão só aceita conexões locais) |
| `RABBITMQ_PASSWORD` | ✔ | | Senha do RabbitMQ |
| `MONGO_URI` | | `mongodb://localhost:27017` | Conexão do MongoDB (usada só pelo worker) |
| `MONGO_DB_NAME` | | `fleet_audit` | Banco da auditoria |
| `AUDIT_RETENTION_DAYS` | | `90` | Por quantos dias os registros de auditoria são mantidos |
| `JWT_SECRET` | ✔ | | Chave de assinatura dos tokens, com no mínimo 32 caracteres |
| `JWT_EXPIRES_IN` | | `1h` | Validade do token (`15m`, `1h`, `7d`...) |
| `SEED_USER_PASSWORD` | ✔ | | Senha inicial do usuário `aivacol`, com no mínimo 8 caracteres |

Os valores do `.env.example` servem para rodar localmente. Em produção, use credenciais próprias, um `JWT_SECRET` aleatório (`node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`) e um gerenciador de segredos.

---

## Autenticação

```bash
curl -X POST http://localhost:3000/auth/login \
  -H "Content-Type: application/json" \
  -d '{"nickname":"aivacol","password":"Aivacol@123"}'
```

```json
{ "accessToken": "eyJhbGciOi...", "tokenType": "Bearer", "expiresIn": "1h" }
```

Envie o token em todas as outras requisições:

```bash
curl http://localhost:3000/vehicles -H "Authorization: Bearer <accessToken>"
```

- **Todas as rotas exigem token**, exceto `POST /auth/login` e as rotas de saúde (`/health/*`), chamadas por orquestradores que não têm token. A proteção é um guard global: uma rota nova já nasce protegida.
- Usuário inexistente e senha errada devolvem **a mesma resposta** (`401 Invalid credentials`) e levam o mesmo tempo, para não revelar quais nicknames existem.
- O responsável (`created_by`) de cada registro vem **do token**. Um `createdById` enviado no corpo é recusado com 400.
- **CORS não é habilitado:** sem os cabeçalhos de CORS, os navegadores bloqueiam chamadas vindas de outros domínios, que é o comportamento mais restritivo. Ele só deve ser habilitado, com uma lista explícita de origens, quando houver um frontend em outro domínio.

---

## Endpoints

A documentação interativa fica em **`/docs`** (Swagger), com os campos, exemplos, validações e códigos de resposta de cada rota. Faça o login em `POST /auth/login`, clique em **Authorize**, cole o `accessToken` e teste as rotas pelo navegador.

> A página `/docs` e as rotas `/health/*` são as exceções à regra "todas as rotas protegidas": a primeira mostra o **formato** da API, e as outras só respondem "up" ou "down", sem dados. Fica desligada a menos que `SWAGGER_ENABLED=true`, para não ser exposta por engano em produção.

| Método | Rota | Descrição | Sucesso |
|---|---|---|---|
| `POST` | `/auth/login` | Troca credenciais por um token | 200 |
| `GET` | `/health/live` | O processo está respondendo (público) | 200 |
| `GET` | `/health/ready` | O banco está acessível (público) | 200, ou 503 |
| `POST` | `/brands` | Cria uma marca | 201 |
| `GET` | `/brands` | Lista as marcas | 200 |
| `GET` | `/brands/:id` | Consulta uma marca | 200 |
| `PATCH` | `/brands/:id` | Atualiza uma marca | 200 |
| `DELETE` | `/brands/:id` | Remove uma marca | 204 |
| `POST` | `/models` | Cria um modelo | 201 |
| `GET` | `/models?brandId=` | Lista os modelos (filtro opcional por marca) | 200 |
| `GET` | `/models/:id` | Consulta um modelo | 200 |
| `PATCH` | `/models/:id` | Atualiza um modelo | 200 |
| `DELETE` | `/models/:id` | Remove um modelo | 204 |
| `POST` | `/vehicles` | Registra um veículo | 201 |
| `GET` | `/vehicles` | Lista os veículos (paginado, com filtros) | 200 |
| `GET` | `/vehicles/:id` | Consulta um veículo | 200 |
| `PATCH` | `/vehicles/:id` | Atualiza um veículo | 200 |
| `DELETE` | `/vehicles/:id` | Remove um veículo | 204 |

As atualizações usam `PATCH`: só os campos enviados mudam.

### Veículos

```json
POST /vehicles
{
  "licensePlate": "ABC-1D23",
  "chassis": "9BWZZZ377VT004251",
  "renavam": "26542351165",
  "year": 2024,
  "modelId": 1
}
```

A resposta traz o veículo com o modelo e a marca:

```json
{
  "id": 31,
  "licensePlate": "ABC1D23",
  "chassis": "9BWZZZ377VT004251",
  "renavam": "26542351165",
  "year": 2024,
  "modelId": 1,
  "model": { "id": 1, "name": "Gol", "brandId": 1, "brand": { "id": 1, "name": "Volkswagen" } },
  "createdById": 1,
  "createdAt": "2026-12-03T03:20:11.120Z",
  "updatedAt": "2026-12-03T03:20:11.120Z"
}
```

**Listagem:** `GET /vehicles?page=1&limit=20&brandId=1&modelId=2&year=2020`

| Parâmetro | Padrão | Descrição |
|---|---|---|
| `page` | `1` | Página |
| `limit` | `20` | Itens por página (máximo `100`) |
| `brandId`, `modelId`, `year` | | Filtros opcionais |

```json
{ "data": [ ... ], "meta": { "page": 1, "limit": 20, "total": 30, "totalPages": 2 } }
```

### Erros

Todos os erros seguem o mesmo formato:

```json
{ "statusCode": 409, "error": "Conflict", "message": "A vehicle with the same licensePlate, renavam already exists" }
```

| Código | Quando |
|---|---|
| **400** | Corpo, parâmetro ou filtro inválido, ou campo não permitido no corpo |
| **401** | Token ausente, inválido ou expirado, ou credenciais inválidas |
| **404** | O recurso da URL não existe (`/vehicles/999`) |
| **409** | Conflito: valor duplicado ou remoção de registro com dependentes |
| **422** | O corpo é válido, mas aponta para uma marca ou um modelo inexistente |

---

## Regras de negócio

**Marcas**
- Nome único, sem diferenciar maiúsculas e minúsculas (`Fiat` = `fiat`).
- Uma marca com modelos não pode ser removida (409).

**Modelos**
- A marca precisa existir (422).
- Nome único **dentro da marca**: duas marcas podem ter modelos com o mesmo nome.
- Um modelo com veículos não pode ser removido (409).

**Veículos**
- O modelo precisa existir (422).
- Placa, chassi e RENAVAM são únicos. O 409 informa **quais** campos já estão em uso.
- **Placa:** formato antigo (`ABC1234`) ou Mercosul (`ABC1D23`). É normalizada antes de validar e salvar: `abc-1d23` vira `ABC1D23`.
- **Chassi:** 17 caracteres, sem as letras I, O e Q (padrão VIN). Normalizado para maiúsculas.
- **RENAVAM:** 11 dígitos, com **dígito verificador válido**. Guardado como texto para preservar zeros à esquerda.
- **Ano:** de 1900 até o ano seguinte ao atual. O limite é calculado a cada validação, então continua correto na virada do ano.

**Todos os registros** têm `created_at`, `updated_at` e `created_by`.

---

## Cache com Redis

As consultas de veículos (`GET /vehicles` e `GET /vehicles/:id`) passam pelo Redis no padrão *cache-aside*: se a consulta está no cache, é devolvida sem tocar no banco; senão, é buscada no SQL Server e guardada com o TTL de `CACHE_TTL_SECONDS`.

**Invalidação por versão.** Cada chave inclui a versão do namespace (`vehicles:v3:list:limit=20&page=1`). Criar, atualizar ou remover um veículo incrementa a versão (`INCR`, atômico): todas as consultas anteriores, de qualquer página ou filtro, deixam de ser lidas de uma vez, e as chaves antigas expiram sozinhas pelo TTL. A invalidação custa uma única operação, independentemente de quantas chaves existam.

**Marcas e modelos também invalidam.** A resposta de um veículo traz o modelo e a marca, então renomear um deles também invalida o cache de veículos, para não servir nomes desatualizados.

**Detalhes:**
- Os parâmetros da listagem são ordenados na chave: `?page=2&brandId=1` e `?brandId=1&page=2` usam o mesmo cache.
- Respostas de erro (como o 404) não são guardadas.
- Escritas nunca consultam o cache para decidir algo: a existência do veículo é sempre verificada no banco.

**Se o Redis cair, a API continua funcionando.** Os erros do Redis são registrados no log e a consulta vai direto ao banco. Uma invalidação que falhe durante a queda pode deixar dados antigos no cache por até `CACHE_TTL_SECONDS` depois que o Redis voltar.

---

## Auditoria com RabbitMQ e MongoDB

Toda requisição é registrada: método, rota, query, corpo, status da resposta, duração, usuário, IP e user agent.

```
API ── middleware registra a requisição ──→ RabbitMQ (fila durável "audit_logs") ──→ audit-worker ──→ MongoDB
         (publica e segue, sem esperar)                                             (processo separado)
```

- **Inclui as requisições recusadas.** A captura é um middleware, que roda antes do guard JWT; o registro é feito quando a resposta é enviada. Uma tentativa sem token aparece com `statusCode: 401` e `userId: null`.
- **Dados sensíveis nunca são gravados.** Campos como `password` e `accessToken` são trocados por `"[REDACTED]"` no corpo e na query string, em qualquer profundidade. O corpo da resposta não é registrado.
- **A API não espera nem depende da auditoria.** Ela só publica na fila. Quem grava no MongoDB é o `audit-worker`, outro processo, com outro ponto de entrada (`src/worker.ts`) na mesma imagem Docker. A API nem conecta no MongoDB.
- **Nenhum registro se perde.** A fila é durável e as mensagens são persistentes (sobrevivem a um restart do RabbitMQ). O worker só confirma (`ack`) uma mensagem depois de gravá-la; se o MongoDB estiver fora, a mensagem volta para a fila e é tentada de novo a cada 5 segundos. Mensagens malformadas são descartadas, para não travar a fila.
- **Retenção automática.** Um índice TTL no MongoDB apaga os registros mais antigos que `AUDIT_RETENTION_DAYS`.

Para consultar os registros:

```bash
docker exec fleet-mongo mongosh fleet_audit --quiet \
  --eval "db.audit_logs.find({}, {_id:0}).sort({occurredAt:-1}).limit(5)"
```

---

## Health check

| Rota | Pergunta | Verifica | Falha com |
|---|---|---|---|
| `GET /health/live` | O processo está vivo? | Nada além de responder | (só se o processo travar) |
| `GET /health/ready` | Consegue atender requisições? | SQL Server, Redis e RabbitMQ | **503**, apenas se o SQL Server estiver fora |

```json
GET /health/ready
{ "status": "degraded", "checks": { "database": "up", "cache": "down", "auditQueue": "up" } }
```

- **O *liveness* não verifica dependências.** Se verificasse, uma queda do banco faria o orquestrador reiniciar todas as réplicas da API em loop, sem resolver nada. O healthcheck do container `app` no Compose usa essa rota.
- **Só o banco é obrigatório.** A API continua atendendo sem Redis (o cache consulta o banco) e sem RabbitMQ (as requisições são atendidas, só deixam de ser auditadas). Por isso, uma queda deles deixa o status em `degraded`, mas não tira a API do ar.
- Cada verificação tem um limite de 2 segundos, para a rota responder rápido mesmo com uma dependência travada.
- As rotas de saúde não são registradas na auditoria: seriam milhares de registros por dia sem informação útil.

---

## Banco de dados

```
users 1──N brands 1──N models 1──N vehicles
  └── created_by (FK) em brands, models e vehicles
```

- **Migrations** em `src/database/migrations`, geradas a partir das entidades. O schema nunca é alterado automaticamente (`synchronize: false`).
- **Colunas em `snake_case`** (`license_plate`, `created_at`) por uma naming strategy própria (`src/database/snake-naming.strategy.ts`), enquanto o código usa `camelCase`.
- **Chaves estrangeiras com `NO ACTION`:** o banco recusa remover um registro com dependentes, em vez de apagar em cascata. O service verifica antes e devolve um 409 claro.
- **Índices:** unicidade em placa, chassi, RENAVAM, nome da marca e no par (marca, nome) do modelo. Índice em `vehicles.model_id`.
- **Uma configuração só** (`src/database/database.config.ts`) é usada pela API e pelo CLI de migrations, que rodam em processos diferentes.
- **Datas em UTC:** o driver lê as datas como UTC (`useUTC: true`). Isso pressupõe que o SQL Server rode em UTC, o padrão do container.

---

## Testes

```bash
npm test             # 96 testes unitários
npm run test:e2e     # 18 testes de integração (precisa do Docker de pé)
npm run test:cov     # cobertura
```

| Tipo | O que cobre |
|---|---|
| **Regras de negócio e serviços** | `BrandsService`, `ModelsService`, `VehiclesService`, `AuthService`: unicidade, 404, 409, 422, remoção com dependentes, invalidação do cache |
| **Infraestrutura** | `CacheService` (acerto, falha, degradação sem Redis), guard JWT, naming strategy, publicação e consumo da auditoria (ack, descarte de mensagem malformada, nova tentativa com o MongoDB fora) |
| **Validações** | RENAVAM, ano, o DTO de veículo completo (normalização e cada campo inválido) e o mascaramento de dados sensíveis |
| **Integração (e2e)** | Fluxo completo pela API: login, rota sem token, criação, duplicidade, paginação, cache no Redis, invalidação após atualização, remoção, e o que é registrado na auditoria (inclusive o 401 e a senha mascarada) |

**Os testes e2e são isolados dos dados de desenvolvimento:** usam o banco `<DB_NAME>_test` (criado pelo `sqlserver-init`) e o banco lógico `1` do Redis. O publicador da auditoria é substituído por um mock, para que os testes não alimentem a auditoria real. Antes de rodar, o schema do banco de teste é recriado a partir das próprias migrations, o que também testa as migrations. Uma trava impede a limpeza de qualquer banco cujo nome não termine em `_test`.

---

## Arquitetura e decisões

```
src/
├── main.ts                    ← ponto de entrada da API (+ Swagger)
├── worker.ts                  ← ponto de entrada do worker de auditoria
├── app.module.ts              ← pipe, guard e filtro globais (APP_PIPE, APP_GUARD, APP_FILTER)
├── audit-worker/              ← consumidor da fila e gravação no MongoDB
├── config/                    ← validação das variáveis de ambiente e Swagger
├── database/                  ← configuração, data source, naming strategy, migrations, seed
├── common/                    ← o que é compartilhado entre módulos
│   ├── cache/                 ← CacheService (Redis)
│   ├── decorators/            ← @Public(), @CurrentUser()
│   ├── dto/                   ← paginação
│   ├── entities/              ← TimestampedEntity, AuditableEntity
│   ├── filters/               ← tradução de erros do SQL Server
│   ├── transformers/          ← @Trim(), @NormalizeCode()
│   └── validators/            ← @IsRenavam(), @IsVehicleYear()
└── modules/
    ├── audit/                 ← middleware e publicação na fila
    ├── auth/                  ← login e guard JWT
    ├── users/
    ├── health/                ← liveness e readiness
    ├── brands/
    ├── models/
    └── vehicles/              ← controller, service, DTOs, entidade e testes juntos
```

**Módulos por funcionalidade, no padrão do NestJS.** O domínio é essencialmente CRUD com regras pontuais, então uma Clean Architecture completa (camadas de domínio, aplicação e infraestrutura, com entidades duplicadas e mapeamentos) acrescentaria muito código sem resolver um problema real. A separação de responsabilidades é mantida por regras:

- Controllers só recebem, delegam e devolvem. Toda regra de negócio fica nos services.
- O que entra pela API é validado em DTOs, nunca direto nas entidades.
- Services lançam exceções com significado (`NotFoundException`, `ConflictException`...), e o Nest as converte em respostas HTTP.
- Cada módulo é dono dos seus dados e exporta só o que os outros podem usar. Dependências circulares entre módulos foram evitadas.

**Outras decisões:**

| Decisão | Motivo |
|---|---|
| `INT IDENTITY` como chave primária | Tipo nativo, menor e mais rápido em índices e joins no SQL Server. A API é autenticada, então IDs sequenciais não dão acesso a nada |
| `created_by` como FK para `users` | O banco garante a integridade. Duas classes base (`TimestampedEntity` para `users`, `AuditableEntity` para o resto) evitam que o primeiro usuário precise apontar para si mesmo |
| Naming strategy própria | O pacote `typeorm-naming-strategies` não suporta o TypeORM 1.x e está sem manutenção |
| Guard JWT próprio, sem Passport | Um guard de poucas linhas com `@nestjs/jwt` faz o necessário, sem três dependências a mais |
| `bcryptjs` | Mesmo algoritmo do `bcrypt`, em JavaScript puro: instala sem compilar código nativo |
| `ioredis` com `CacheService` próprio | As versões atuais de `@nestjs/cache-manager` e `@keyv/redis` são incompatíveis entre si, e o `INCR` atômico é essencial para a invalidação por versão |
| `PATCH` com `PartialType` | Atualização parcial, com as mesmas validações da criação |
| Paginação por offset | Mostra o total e permite ir a qualquer página. Limite máximo de 100 itens |
| Remoção física (*hard delete*) | Uma remoção lógica manteria placa, chassi e RENAVAM ocupando as constraints de unicidade |
| Filtro global de erros do SQL Server | Rede de segurança para condições de corrida (duas requisições simultâneas com a mesma placa): o erro de constraint vira 409 em vez de 500 |
| Migrations e seed num serviço separado do Compose | Rodam uma única vez antes da API, mesmo com várias réplicas |
| Auditoria entregue por fila a um worker | A API não espera nem depende do MongoDB, e os registros sobrevivem a uma queda dele. O RabbitMQ tem um papel real: desacoplar quem atende requisições de quem grava a auditoria |
| Middleware, e não interceptor, para a auditoria | Interceptors rodam depois dos guards e não veriam as requisições recusadas (401) |
| `@nestjs/mongoose` | Integração padrão do NestJS, com schema e índices declarados na classe |
| Health check sem o `@nestjs/terminus` | O Terminus só conhece "up" e "down", e qualquer "down" vira 503. A regra aqui tem três estados: uma dependência opcional fora deixa a API `degraded`, mas disponível |
| Swagger pelo plugin do CLI | A documentação dos DTOs é gerada a partir dos tipos e dos comentários JSDoc, sem decorators em cada campo |

---

## Limitações e melhorias futuras

- **Refresh token:** hoje o usuário precisa fazer login de novo quando o token expira.
- **Limite de tentativas no login** (*rate limiting*), contra força bruta.
- **Cabeçalhos de segurança HTTP** com Helmet (com uma política de conteúdo compatível com o Swagger UI).
- **Fila de mensagens mortas** (*dead letter queue*) para as mensagens de auditoria descartadas, em vez de apenas registrá-las no log.
- **Autenticação no MongoDB e no Redis:** os containers locais rodam sem senha. O risco é limitado porque as portas só aceitam conexões da própria máquina, mas em produção os dois devem exigir credenciais.
- **Usuário de banco dedicado:** a aplicação usa o `sa` do container. Em produção, um login com permissão apenas no banco da aplicação.
- **Datas independentes do fuso do servidor:** trocar o padrão das colunas de data para `SYSUTCDATETIME()`.
- **Nomes legíveis para as constraints** (hoje são hashes gerados pelo TypeORM), definidos pela naming strategy.
