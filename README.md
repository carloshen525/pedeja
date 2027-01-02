# PedeJá

Plataforma **SaaS multiempresa** de comandas em tempo real para padarias, lanchonetes e restaurantes. Cada estabelecimento possui seu próprio ambiente isolado, enquanto o proprietário da plataforma administra todos os clientes por um **Painel Administrativo Master** exclusivo. Vários computadores usam o mesmo sistema ao mesmo tempo e todas as telas permanecem sincronizadas via **Socket.IO**, sem recarregar a página.

![Tela de login](docs/screenshots/login.png)

## Interface

| Cozinha | Cadastro de produto com imagem |
| --- | --- |
| ![Cozinha](docs/screenshots/cozinha.png) | ![Cadastro de produto](docs/screenshots/produto-imagem.png) |

### Painel Administrativo Master

| Login exclusivo do master | Dashboard da plataforma |
| --- | --- |
| ![Login master](docs/screenshots/admin-login.png) | ![Dashboard master](docs/screenshots/admin-dashboard.png) |

| Empresas cadastradas | Acesso como empresa (suporte) |
| --- | --- |
| ![Empresas](docs/screenshots/admin-empresas.png) | ![Impersonação](docs/screenshots/admin-impersonacao.png) |

### Cardápio Digital e Marketing

| Cardápio Digital (mobile) | Detalhe do produto |
| --- | --- |
| ![Cardápio Digital](docs/screenshots/cardapio-digital.png) | ![Produto no cardápio](docs/screenshots/cardapio-produto.png) |

| Administração do Cardápio Digital | Marketing e Analytics |
| --- | --- |
| ![Configuração do cardápio](docs/screenshots/admin-cardapio.png) | ![Marketing e Analytics](docs/screenshots/admin-marketing.png) |

![Tela de login no tema escuro](docs/screenshots/tema-escuro.png)

## Funcionalidades

- **Login com usuário e senha** e sessão em cookie `httpOnly` assinado com JWT (`jose`), com quatro perfis de empresa: Administrador, Atendente, Caixa e Cozinha, além do perfil **Super Admin / Master** exclusivo do painel da plataforma.
- **Painel Administrativo Master (`/admin`)**: dashboard com totais e gráficos, gestão de empresas, usuários, planos, logs de auditoria e configurações de marca da plataforma.
- **SaaS multiempresa**: todos os dados operacionais (usuários, categorias, produtos, comandas, itens, clientes e configurações) são vinculados a uma empresa; a Empresa A nunca acessa dados da Empresa B.
- **Entrar como empresa**: o master acessa temporariamente o ambiente de qualquer cliente para suporte, sem pedir senha, com aviso visual, botão de retorno ao painel e registro em auditoria.
- **Planos e assinaturas**: planos com valor mensal, limites de usuários e produtos e recursos; assinatura com status, início e vencimento; bloqueio automático por status ou vencimento.
- **Cardápio Digital público**: link exclusivo por empresa em `/cardapio/{slug}`, sem login, usando os mesmos produtos e categorias do sistema, com destaques, busca em tempo real, produtos indisponíveis, WhatsApp, QR Code (PNG/SVG/impressão) e SEO/Open Graph.
- **Marketing e Analytics por empresa**: Meta Pixel, Meta Conversions API (CAPI), Google Tag Manager, GA4, Google Ads (preparado), Microsoft Clarity, TikTok Pixel e LinkedIn Insight Tag (preparados), consentimento LGPD e teste de integração — tudo isolado por empresa.
- **Dashboard em tempo real**: comandas abertas, comandas fechadas hoje, valor vendido hoje, pedidos em preparo e pedidos finalizados.
- **Comandas (salão)**: mesa em destaque no lugar do antigo número visível (o número sequencial permanece apenas como controle interno), cliente e mesa opcionais, status, data/hora, atendente responsável, itens com quantidade, observação, valor unitário e total.
- **Lançamento rápido**: um clique/toque no produto adiciona o item imediatamente; cliques repetidos incrementam a quantidade; é possível alterar quantidade, remover itens e editar observações.
- **Fluxo controlado**: `Aberta → Em preparo → Pronta → Entregue → Fechada`, com validação de transições no servidor.
- **Cozinha**: tela dedicada que exibe somente pedidos em preparo, com número, itens, quantidades, observações e horário. O botão **Pedido pronto** remove o cartão automaticamente de todas as telas da cozinha.
- **Caixa**: comandas abertas, total em aberto, filtros e fechamento com registro de horário, valor, operador e forma de pagamento (Dinheiro, PIX, Cartão Débito, Cartão Crédito).
- **Produtos e categorias**: cadastro completo (nome, categoria, preço, código, ativo/inativo, imagem), busca, filtros, ativação rápida, exclusão com limpeza de arquivos e gestão de categorias.
- **Imagens dos produtos**: upload por seleção de arquivo ou arrastar e soltar, pré-visualização antes de salvar, troca e remoção de imagem, validação de formato (JPG, JPEG, PNG, WEBP) e tamanho (até 5 MB), redimensionamento automático, miniaturas WebP, imagem padrão “Sem imagem” e exibição em todos os pontos do sistema (catálogo, comanda, cozinha, caixa, cadastro e relatórios).
- **Relatórios**: faturamento por período, comandas fechadas, ticket médio, itens vendidos, produtos mais vendidos, faturamento diário, faturamento mensal (últimos 12 meses) e distribuição por forma de pagamento, com gráficos.
- **Usuários**: criação e edição de acessos, perfis e ativação/desativação, com proteções para não bloquear o próprio usuário nem remover o último administrador.
- **Tempo real**: novas comandas, itens, quantidades, observações, status, fechamentos, catálogo e usuários são propagados para todos os clientes conectados. Ao reconectar, o cliente sincroniza o estado automaticamente.
- **Interface**: tema claro e escuro, responsiva (desktop, tablet e celular), botões grandes, ícones Lucide, animações suaves e componentes no padrão shadcn/ui.

## Marketing Inteligente (WhatsApp + Evolution API)

Módulo multiempresa de automação de marketing por WhatsApp. Cada estabelecimento conecta a **própria instância** da [Evolution API](https://evolution-api.com/), cria campanhas, segmenta clientes, mede a jornada completa e descobre exatamente **qual campanha gerou cada venda**.

### Áreas da interface

| Área | Caminho |
| --- | --- |
| Visão geral e insights | `/marketing` |
| Campanhas (criar, duplicar, pausar, ativar, finalizar) | `/marketing/campanhas` |
| Dashboard e jornada da campanha | `/marketing/campanhas/{id}` |
| Base de clientes | `/marketing/contatos` |
| Comparação de campanhas | `/marketing/comparacao` |
| Relatórios e gráficos | `/marketing/relatorios` |
| Histórico de envios e respostas | `/marketing/historico` |
| Marketing e Analytics (pixels/GA4/GTM/LGPD) | `/marketing/analytics` |
| **Configurações > WhatsApp** | `/configuracoes/whatsapp` |

### Configuração da Evolution API

1. Suba um servidor da Evolution API (ex.: `https://evolution.seudominio.com`) e obtenha a API Key global.
2. Defina no ambiente:

```env
APP_URL=https://pedeja.seudominio.com
EVOLUTION_API_URL=https://evolution.seudominio.com
EVOLUTION_API_KEY=sua-api-key
# Opcional (fallback: SESSION_SECRET)
MARKETING_ENCRYPTION_KEY=
MARKETING_TIMEZONE=America/Sao_Paulo
MARKETING_WORKER_ENABLED=true
MARKETING_WORKER_INTERVAL_MS=15000
```

3. Em **Configurações > WhatsApp**, clique em **Nova instância**. O sistema cria a instância na Evolution (`WHATSAPP-BAILEYS`), registra automaticamente o webhook exclusivo da empresa, gera o QR Code e salva a API Key criptografada (AES-256-GCM). Também é possível informar URL/API Key próprias por instância (a UI nunca retorna a chave).
4. Escaneie o QR Code no WhatsApp. O status é atualizado em tempo real via webhook (`🟢 Conectado`, `🟡 Conectando`, `🔴 Desconectado`) e por polling enquanto conecta.
5. Use **Sincronizar** para importar contatos, conversas, nomes, fotos, última mensagem/data e histórico recente. A base também incorpora automaticamente clientes cadastrados e pedidos fechados.

> **`APP_URL` é obrigatório em produção** para gerar links rastreáveis e a URL dos webhooks. O webhook é registrado em `/api/webhooks/evolution/{token}` (público, autenticado pelo token único da instância).

### Integração e arquitetura

- **Camada de serviços** em `services/server/`:
  - `evolution.ts` — `EvolutionService` (HTTP client com timeout, normalização de QR/estado/mensagens)
  - `whatsapp.ts` — `WhatsAppService` (instâncias, conexão, sincronização, envio, ingestão de mensagens)
  - `contacts.ts` — `ContactService` (base unificada, segmentos, estatísticas de pedidos)
  - `campaigns.ts` — `CampaignService` (CRUD, duplicação, ativação, agendamento, renderização de variáveis)
  - `webhooks.ts` — `WebhookService` (todos os eventos da Evolution + logs)
  - `campaign-tracking.ts` — cliques, jornada, eventos do cardápio e atribuição de pedidos
  - `campaign-analytics.ts` — métricas, dashboard, relatórios, comparação, histórico e insights
  - `campaign-worker.ts` — worker de fila em background com retry e recuperação de envios presos
  - `campaign-templates.ts` — modelos de mensagem
- **Webhooks tratados**: `messages.upsert`, `send.message`, `messages.update` (entregue/lida), `contacts.upsert`, `contacts.update`, `connection.update`, `qrcode.updated`. Todos os eventos brutos ficam registrados em `evolution_webhook_logs` para auditoria e monitoramento de falhas.
- **Tabelas novas** (todas com `empresa_id`): `whatsapp_instances`, `whatsapp_contacts`, `whatsapp_messages`, `marketing_campaigns`, `campaign_templates`, `campaign_recipients`, `campaign_events`, `evolution_webhook_logs`. `orders` recebeu `campanha_id`/`campanha_contato_id` para atribuição de vendas.
- **Isolamento multiempresa**: todas as consultas e ações usam o `companyId` da sessão; instância, contatos, mensagens, campanhas, eventos, pixels e analytics são separados por `empresa_id`. A API Key da instância é criptografada e nunca exposta.

### Campanhas, segmentação e agendamento

- **Status**: Rascunho → Ativa → Pausada → Finalizada; também é possível duplicar qualquer campanha. Só rascunhos são editáveis/excluíveis.
- **Campos**: nome, descrição, mensagem, modelo, público, período (data inicial/final), horário inicial/final, dias da semana, limite diário de mensagens, intervalo aleatório mínimo/máximo entre envios e intervalo mínimo entre campanhas.
- **Modelos de mensagem**: biblioteca por empresa com editor e inserção de variáveis.
- **Variáveis**: `{{nome}}`, `{{primeiro_nome}}`, `{{empresa}}`, `{{telefone}}`, `{{data}}`, `{{hora}}`, `{{ultimo_pedido}}`, `{{dias_sem_comprar}}`, `{{valor_ultimo_pedido}}` e `{{link}}`. Variáveis sem valor usam padrões seguros. O link rastreável é adicionado automaticamente ao final quando `{{link}}` não é usado.
- **Segmentos**: todos os clientes, inativos, frequentes, VIP, sem comprar há X dias e novos. Regras adicionais ficam em `segment_rules` (JSON), preparadas para segmentações inteligentes futuras.
- **Agendamento**: na ativação, os clientes elegíveis recebem horários distribuídos ao longo dos dias/horários permitidos, respeitando o limite diário e o intervalo aleatório — nunca todos ao mesmo tempo. Se a capacidade do período for insuficiente, a ativação é recusada com mensagem clara.
- **Controle de frequência**: intervalo mínimo configurável na empresa (7/15/30/60/90 dias ou sem intervalo) ou por campanha. Clientes fora da janela são registrados como `SKIPPED` com o motivo; a regra é revalidada no momento do envio.

### Rastreamento e jornada completa

- Cada campanha gera automaticamente um código único e links rastreáveis:
  - `https://SEU_DOMINIO/cardapio/{slug}?campanha={codigo}&cid={token_do_cliente}`
  - Link curto alternativo: `/r/{codigo}?cid={token_do_cliente}`
- Cada clique/abertura registra automaticamente empresa, campanha, cliente, data/hora, dispositivo (Mobile/Tablet/Desktop + SO + navegador), origem/referrer, URL e `sessionId` em `campaign_events`.
- Eventos da jornada: `MESSAGE_SENT`, `MESSAGE_DELIVERED`, `MESSAGE_READ`, `MESSAGE_FAILED`, `MESSAGE_SKIPPED`, `LINK_CLICK`, `MENU_OPEN`, `PRODUCT_VIEW`, `MENU_ENGAGEMENT` (tempo de permanência), `WHATSAPP_CLICK`, `REPLY_RECEIVED` e `ORDER_PLACED`.
- **Recebimento de respostas**: mensagens inbound via webhook atualizam a conversa, vinculam a campanha/recipiente, registram tempo até a primeira resposta e guardam todo o histórico em `whatsapp_messages`.
- **Atribuição de vendas**: ao fechar uma comanda, o sistema localiza o contato (por `customer_id`, nome ou cliente cadastrado), procura a última interação da campanha dentro da janela de atribuição (padrão 7 dias, configurável em Configurações > WhatsApp), vincula `orders.campanha_id`/`campanha_contato_id`, registra `ORDER_PLACED` com valor e marca se o cliente foi reativado. As estatísticas de pedidos do contato são atualizadas automaticamente.
- **Dashboard da campanha**: enviadas, entregues, cliques, visualizações do cardápio, conversas iniciadas, pedidos, clientes reativados, receita, ticket médio, taxa de conversão, retorno por mensagem e tempo médio no cardápio, além do funil completo e dos últimos eventos.
- **Comparação**: campanhas com maior faturamento, conversão, acessos, pedidos e retorno financeiro por mensagem, filtráveis por período.
- **Relatórios**: séries diárias de enviadas, cliques, conversões, receita, reativados e crescimento das campanhas.
- **Inteligência (regras, IA-ready)**: melhor horário e dia da semana, campanhas com maior conversão, mensagens que geram mais respostas, produtos mais acessados e mais vendidos por campanhas e clientes com maior potencial de retorno. O provedor retorna `provider: "rules"`, com contrato pronto para substituição futura por IA.

### Fila, escalabilidade e retry

- A fila é persistida em `campaign_recipients` (status `SCHEDULED` → `SENDING` → `SENT`/`DELIVERED`/`READ`/`FAILED`/`SKIPPED`). O worker (`campaign-worker.ts`) roda no servidor HTTP customizado a cada `MARKETING_WORKER_INTERVAL_MS` e faz claim atômico por linha, evitando envio duplicado mesmo com múltiplas réplicas.
- Falhas de envio são registradas em `MESSAGE_FAILED` e re-tentadas até 3 vezes com backoff; envios presos em `SENDING` por mais de 10 minutos são recuperados automaticamente.
- `POST /api/marketing/worker/tick` (Admin) permite processar a fila manualmente. Em campanhas ativas, o dashboard também expõe **Processar fila**.
- Múltiplas instâncias por empresa são suportadas (`is_default` + instância por campanha). A arquitetura de fila/eventos/logs está preparada para workers dedicados e Redis em escala maior.
- **Futuro preparado**: IA respondendo/criando campanhas, fidelidade, cashback, cupons, aniversariantes, pedidos online/carrinho/delivery e CRM — via `segment_rules`, `campaign_events` normalizado e camada de serviços desacoplada da Evolution API.

### Principais APIs

- WhatsApp: `GET/POST /api/whatsapp/instances`, `PATCH/DELETE /api/whatsapp/instances/{id}`, `POST .../{id}/connect|disconnect|reconnect|sync`, `GET .../{id}/status`
- Webhooks: `POST /api/webhooks/evolution/{token}` e `POST /api/webhooks/evolution?token=...`
- Campanhas: `GET/POST /api/marketing/campaigns`, `GET/PATCH/DELETE /api/marketing/campaigns/{id}`, `POST .../{id}/duplicate|activate|pause|finish`
- Modelos: `GET/POST /api/marketing/templates`, `PATCH/DELETE /api/marketing/templates/{id}`
- Contatos: `GET /api/marketing/contacts`, `GET /api/marketing/contacts/{id}`, `POST /api/marketing/contacts/sync`
- Analytics: `GET /api/marketing/overview`, `/insights`, `/comparison`, `/reports`, `/history`
- Rastreamento público: `GET /r/{codigo}`, `POST /api/cardapio/{slug}/track`
- Frequência/atribuição: `GET/PATCH /api/marketing/config` (`campaignMinIntervalDays`, `attributionWindowDays`)

## Stack

- [Next.js 15](https://nextjs.org/) (App Router) + React 19
- TypeScript
- Tailwind CSS + shadcn/ui (Radix UI)
- Prisma ORM 6 + PostgreSQL 16
- Socket.IO 4 (servidor HTTP customizado em `server.ts`)
- Docker / Docker Compose / EasyPanel
- Sharp (processamento e otimização de imagens)
- Zod, bcryptjs, jose, next-themes, sonner, Recharts, Lucide

## Abrir com um clique (Windows)

Foi criado um atalho na Área de Trabalho chamado **Abrir PedeJá** (ícone laranja do PedeJá). Ao dar dois cliques nele, o script:

1. verifica se o Docker Desktop está aberto; se não estiver, inicia e aguarda ficar pronto;
2. sobe o banco (se necessário) e a aplicação;
3. aguarda o `/api/health` responder;
4. abre o navegador em `http://localhost:3100` (porta definida em `APP_PORT` no `.env`).

Se a aplicação já estiver rodando, o atalho apenas abre o navegador em poucos segundos. A janela preta de progresso fecha sozinha ao concluir; em caso de erro, ela permanece aberta com a mensagem.

Arquivos auxiliares na raiz do projeto:

| Arquivo | Função |
| --- | --- |
| `Abrir PedeJá.bat` | Mesmo comportamento do atalho da Área de Trabalho |
| `Reconstruir PedeJá.bat` | Reconstrói a imagem Docker (use após alterações no código) e abre o sistema |
| `Parar PedeJá.bat` | Para apenas a aplicação; o PostgreSQL e os dados são preservados |

Os scripts ficam em `scripts/start-local.ps1` e nos `.bat` correspondentes. O `.env` local usa `APP_PORT=3100` e `PORT=3100` porque a porta `3000` já está ocupada nesta máquina.

## Como rodar com Docker Compose

Pré-requisitos: Docker e Docker Compose.

```bash
docker compose up -d --build
```

Acesse **http://localhost:3000** (ou a porta definida em `APP_PORT` no `.env`).

> **Neste workspace**, o `.env` local define `APP_PORT=3100` e `PORT=3100` porque a porta `3000` já está sendo usada por outro serviço da máquina. Ajuste essas variáveis livremente; o `.env.example` mantém o padrão `3000`.

O container da aplicação executa automaticamente, na inicialização:

1. `prisma migrate deploy` — aplica as migrations pendentes;
2. `tsx prisma/seed.ts` — cria dados iniciais de forma idempotente (quando `SEED_DATABASE=true`);
3. inicia o servidor Next.js + Socket.IO na porta `3000`.

### Credenciais iniciais (ambiente de demonstração)

**Empresa padrão (Meu Estabelecimento)** — acesso em `/login`:

| Perfil | Usuário | Senha |
| --- | --- | --- |
| Administrador | `admin` | `admin123` |
| Atendente | `atendente` | `atendente123` |
| Caixa | `caixa` | `caixa123` |
| Cozinha | `cozinha` | `cozinha123` |

**Painel Administrativo Master** — acesso exclusivo em `/admin/login`:

| Perfil | Email | Senha |
| --- | --- | --- |
| Super Admin / Master | `master@pedeja.com` | `master123` |

> As credenciais acima são apenas os valores padrão de desenvolvimento. Em produção, defina `SEED_MASTER_EMAIL`, `SEED_MASTER_USERNAME`, `SEED_MASTER_PASSWORD`, `SEED_ADMIN_PASSWORD`, `SEED_ATTENDANT_PASSWORD`, `SEED_CASHIER_PASSWORD`, `SEED_KITCHEN_PASSWORD` e `SESSION_SECRET` antes do primeiro deploy, mantenha `SHOW_DEMO_CREDENTIALS=false` e `ALLOW_INSECURE_SEED_DEFAULTS=false`.
>
> **Proteção do seed em produção:** com `NODE_ENV=production` e `ALLOW_INSECURE_SEED_DEFAULTS=false`, o seed recusa criar usuários com senhas padrão ou com menos de 8 caracteres e interrompe o start com uma mensagem clara. O `docker-compose.yml` local define `ALLOW_INSECURE_SEED_DEFAULTS=true` apenas para demonstração; nunca use esse compose em produção.
>
> O seed só cria registros ausentes: ele não sobrescreve senhas, produtos, preços ou planos já alterados. Empresas existentes antes da atualização SaaS são vinculadas automaticamente à empresa padrão `Meu Estabelecimento` pela migration.

Para acompanhar os logs:

```bash
docker compose logs -f app
```

Para parar:

```bash
docker compose down
```

Para remover também os dados do banco e as imagens enviadas (volumes):

```bash
docker compose down -v
```

> O comando acima apaga permanentemente o PostgreSQL e a pasta de uploads. Para apenas atualizar o sistema, use `Abrir PedeJá.bat`, `Reconstruir PedeJá.bat` ou `docker compose up -d --build`: os volumes de dados e imagens são preservados.

O PostgreSQL do Compose fica publicado apenas em `127.0.0.1:5433` (configurável por `POSTGRES_PORT`) para evitar exposição externa. A aplicação usa a rede interna do Compose (`db:5432`).

## Desenvolvimento local (sem container da aplicação)

Pré-requisitos: Node.js 20.9+ (recomendado 22) e Docker para o PostgreSQL.

```bash
# 1. Instalar dependências
npm install

# 2. Subir apenas o PostgreSQL (host: localhost:5433)
docker compose up -d db

# 3. Configurar variáveis de ambiente
#    Copie .env.example para .env e ajuste SESSION_SECRET se desejar.
#    O arquivo .env de desenvolvimento já vem pronto para o Compose acima.

# 4. Preparar banco
npx prisma generate
npx prisma migrate deploy
npm run db:seed

# 5. Iniciar em modo desenvolvimento (Next.js + Socket.IO)
npm run dev
```

Acesse **http://localhost:3000** (ou a porta definida em `PORT` no `.env`; neste workspace o `.env` local usa `3100`).

### Scripts

| Script | Descrição |
| --- | --- |
| `npm run dev` | Servidor de desenvolvimento com Next.js + Socket.IO |
| `npm run build` | `prisma generate` + build de produção do Next.js |
| `npm run start` | Servidor de produção (`server.ts` via `tsx`) |
| `npm run lint` | ESLint |
| `npm run typecheck` | Verificação de tipos TypeScript |
| `npm run test:smoke` | Teste de fumaça da operação das empresas (API, permissões, Socket.IO, imagens, banco) |
| `npm run test:admin` | Teste de fumaça do Painel Master (SaaS, isolamento, impersonação, planos, limites, auditoria, branding) |
| `npm run db:generate` | Gera o Prisma Client |
| `npm run db:migrate` | Cria/aplica migrations em desenvolvimento |
| `npm run db:deploy` | Aplica migrations em produção |
| `npm run db:seed` | Popula dados iniciais (idempotente) |
| `npm run db:studio` | Abre o Prisma Studio |

## Perfis e permissões

| Tela / Recurso | Administrador | Atendente | Caixa | Cozinha |
| --- | :---: | :---: | :---: | :---: |
| Dashboard | Sim | Sim | Sim | Não |
| Comandas (abrir, lançar itens, editar observação, avançar status) | Sim | Sim | Não | Não |
| Cozinha (pedidos em preparo, marcar como pronto) | Sim | Não | Não | Sim |
| Caixa (fechar comanda e forma de pagamento) | Sim | Não | Sim | Não |
| Produtos e categorias | Sim | Não | Não | Não |
| Relatórios | Sim | Não | Não | Não |
| Usuários | Sim | Não | Não | Não |

As permissões são aplicadas em três camadas: navegação (menu filtrado), páginas (redirecionamento por perfil) e API (validação de papel a cada requisição usando o perfil atual do banco, não apenas o token). O Socket.IO também autentica a sessão e verifica se o usuário continua ativo.

Além dos quatro perfis de empresa, existe o perfil **SUPER_ADMIN (Master)**, que não acessa as telas operacionais por login comum e é o único autorizado a usar o **Painel Administrativo Master** em `/admin`.

### Regras de negócio

- A comanda nasce **Aberta** com registro sequencial interno e atendente responsável; nas telas operacionais (salão, cozinha, caixa, dashboard e detalhes) a **mesa** ocupa o lugar de destaque, sem exibir a contagem `#001`.
- Itens guardam uma “foto” do nome e do preço do produto no momento do lançamento; alterações futuras no cadastro não mudam comandas já lançadas.
- O mesmo produto com a mesma observação incrementa a quantidade da linha existente; observações diferentes geram linhas separadas.
- Não é permitido enviar comanda vazia para preparo nem fechar comanda sem itens.
- Transições de status são sequenciais e não podem ser puladas. A cozinha só pode executar `Em preparo → Pronta`; o caixa só fecha comandas.
- O fechamento grava `closedAt`, `closedBy`, `paymentMethod` e o total recalculado no servidor.
- Comandas fechadas não podem mais ser editadas e deixam imediatamente as telas de salão, cozinha e caixa.

## Painel Administrativo Master (SaaS)

O proprietário da plataforma acessa **`/admin/login`** com **email e senha** e é levado para **`/admin/dashboard`**. A autenticação master usa sessão e cookie próprios (`pedeja_admin_session`), separados da sessão das empresas (`comanda_session`). Funcionários e clientes nunca conseguem acessar as rotas `/admin` nem as APIs `/api/admin/*`.

| Tela | Rota | Funções |
| --- | --- | --- |
| Login master | `/admin/login` | Email e senha, sessão, logout, link para a área do cliente |
| Dashboard | `/admin/dashboard` | Empresas, ativas, bloqueadas, usuários, produtos, comandas, pedidos, faturamento geral e gráficos (crescimento de clientes, pedidos por período, atividade e empresas mais utilizadas) |
| Empresas | `/admin/empresas` | Tabela com logo, nome, responsável, email, telefone, plano, status, cadastro e último acesso; busca, filtro por status/plano, paginação, criar, editar, bloquear/reativar, entrar como empresa e detalhes |
| Detalhes da empresa | `/admin/empresas/:id` | Dados cadastrais, plano e assinatura, limites x uso, faturamento fechado, usuários, últimas comandas e histórico administrativo |
| Usuários | `/admin/usuarios` | Todos os usuários das empresas com empresa vinculada, cargo, permissão, status e último acesso; busca, filtros por empresa/cargo/status, paginação, ativar/bloquear, editar cargo/permissões, redefinir senha e abrir a empresa |
| Planos | `/admin/planos` | Criar e editar planos com valor mensal, limite de usuários, limite de produtos, recursos e disponibilidade; planos iniciais Básico, Premium e Enterprise |
| Logs | `/admin/logs` | Auditoria com responsável, ação, data/hora, empresa e descrição; busca, filtros por ação/empresa e paginação |
| Configurações | `/admin/configuracoes` | Nome da plataforma, logo, cor primária, cor de destaque, informações gerais e contatos de suporte, aplicados em tempo real |

### Entrar como empresa (suporte)

Na lista ou nos detalhes de uma empresa, o master pode clicar em **Entrar como empresa**:

1. O backend valida a sessão master, registra `company.impersonated` na auditoria e emite um token de impersonação no cookie `comanda_session` (sem pedir senha), mantendo o cookie master intacto.
2. O navegador é levado para `/dashboard` da empresa. Um aviso fixo no topo informa **“Acesso administrativo — você está no ambiente de X como Master”**, com o botão **Voltar ao Painel Master**.
3. Todas as APIs e o Socket.IO respeitam a empresa impersonada; o master nunca enxerga dados de outras empresas nessa sessão.
4. O botão **Voltar ao Painel Master** chama `/api/admin/impersonation/exit`, registra `company.impersonation_exited`, limpa o cookie da empresa e retorna a `/admin/dashboard`. A sessão master continua ativa.
5. A ação funciona inclusive para empresas bloqueadas, permitindo suporte técnico; usuários da empresa continuam sem acesso enquanto bloqueada.

### Planos, limites e assinatura

- **Plano**: nome, descrição, valor mensal, `maxUsers` (nulo = ilimitado), `maxProducts` (nulo = ilimitado), recursos (`features[]`) e status ativo.
- **Assinatura da empresa**: plano atual, data de início, data de vencimento e status (`ACTIVE`, `TRIAL`, `SUSPENDED`, `EXPIRED`, `CANCELED`).
- **Bloqueio de acesso**: uma empresa fica impedida de autenticar quando `status = BLOCKED`, quando a assinatura está `SUSPENDED`/`EXPIRED`/`CANCELED` ou quando a data de vencimento já passou. O bloqueio encerra sessões e sockets da empresa imediatamente; os dados são preservados.
- **Limites aplicados no servidor**: criar produto ou usuário e reativar usuário verificam o plano da empresa e retornam `409 PLAN_LIMIT_REACHED` quando o limite é atingido (produtos contam todos os cadastros; usuários contam todos os cadastros na criação e os ativos na reativação). O master pode fazer upgrade/downgrade alterando o plano da empresa.
- **Cobrança**: não há processamento de pagamento nesta versão; a estrutura de planos e assinaturas está pronta para integrar um gateway (Stripe, Asaas, Mercado Pago etc.).

### Auditoria administrativa

Ações registradas em `audit_logs` com usuário responsável, email, data/hora, empresa relacionada, ação, entidade e descrição: login/logout master, criação/alteração/bloqueio/reativação de empresa, entrada e retorno de impersonação, alterações de usuários, criação/edição de planos e alterações de configurações. A escrita de log nunca bloqueia a operação principal em caso de falha.

### Configurações e marca dinâmica

As configurações da plataforma (`platform_settings`) guardam nome, logo, cor primária, cor de destaque, informações gerais e contatos de suporte. O `PlatformBrandingProvider` carrega o branding público (`/api/platform/branding`) e aplica o nome, o logo e as cores via CSS variables em todo o sistema; o master vê a alteração imediatamente ao salvar.

## Arquitetura multiempresa

- **Empresa (`companies`)**: unidade tenant. Todos os dados operacionais possuem `empresa_id` (`companyId` no Prisma): `users`, `categories`, `products`, `orders`, `order_items`, `customers` e `audit_logs`. `customers` já existe vinculada à empresa e as comandas possuem `customer_id` opcional para evolução do cadastro de clientes.
- **Empresa padrão**: a migration `20261228233000_saas_multiempresa_master` cria a empresa `Meu Estabelecimento` (`company_default`), os planos iniciais e vincula automaticamente todos os usuários, categorias, produtos, comandas e itens já existentes, sem perda de dados. Usuários existentes recebem email `usuario@pedeja.local`.
- **Super Admin**: usuário com perfil `SUPER_ADMIN` e `empresa_id` nulo. Não entra pelo login comum e só acessa o Painel Master; ao impersonar, recebe uma sessão efêmera com perfil `ADMIN` limitada à empresa escolhida.
- **Isolamento**: todas as consultas e mutações dos serviços de domínio filtram por `companyId`; recursos de outra empresa retornam `404` sem revelar existência. Categorias e produtos usam unicidade composta `(empresa_id, nome)` e `(empresa_id, código)`, permitindo o mesmo código em empresas diferentes.
- **Tempo real isolado**: conexões de empresa entram na sala `company:<id>`; o master entra na sala `admins`. Eventos de comanda/catálogo/usuários são emitidos apenas para a sala da empresa e geram um evento `admin:activity` para o dashboard master. Bloquear uma empresa desconecta todos os sockets da sala dela.
- **Categorias, produtos, comandas e itens**: serviços como `orders`, `catalog`, `users`, `dashboard` e `reports` recebem o `companyId` da sessão autenticada; nunca confiam em parâmetros enviados pelo cliente.

## Cardápio Digital

Cada empresa possui um endereço público exclusivo, sem necessidade de login:

```text
https://pedeja.carloscalio.tech/cardapio/{slug}
```

- O **slug** é único em toda a plataforma, validado no servidor (`letras minúsculas`, `números` e `hífens`, 3 a 60 caracteres). Se já estiver em uso, a API retorna `409 SLUG_IN_USE`; o administrador da empresa pode alterá-lo desde que continue único. Novas empresas recebem automaticamente um slug gerado a partir do nome.
- **Fonte única de dados**: o cardápio lê os mesmos registros de `products` e `categories` da empresa. Não existe cópia de produtos. A tabela `cardapio_configuracoes` guarda apenas as configurações do cardápio.
- **Produtos**: exibem imagem (com thumbnail WebP e lazy loading), nome, descrição, preço, categoria e selos. Produtos inativos aparecem com o selo **Indisponível**, imagem em escala de cinza e sem possibilidade de seleção.
- **Destaques**: os produtos podem ser marcados no cadastro como **Destaque**, **Promoção**, **Mais vendido** e **Novidade**. O cardápio possui uma seção “Destaques da casa” com filtros por tipo.
- **Busca**: pesquisa em tempo real por nome, com normalização de acentos e maiúsculas.
- **Categorias**: ordenadas conforme a configuração da empresa (`categoryOrder`); categorias sem produtos não aparecem.
- **Informações da empresa**: logo, nome, banner, descrição, horário de funcionamento, endereço, WhatsApp e redes sociais (Instagram, Facebook e TikTok), com fallback para o logo cadastrado na empresa.
- **Layout**: mobile first, cards com imagens grandes, rolagem suave, modal de produto, botão flutuante de WhatsApp e acessibilidade por teclado.
- **SEO**: URLs amigáveis, `title`, `description`, canonical, Open Graph, Twitter Card, favicon personalizado por empresa e JSON-LD (`Restaurant` + `Menu`). Páginas inativas ou de empresas bloqueadas retornam `noindex`.
- **Performance**: HTML dinâmico com dados atualizados, imagens WebP com cache imutável (`Cache-Control: public, max-age=31536000, immutable`), miniaturas, lazy loading e scripts de terceiros carregados somente quando configurados e permitidos.
- **QR Code**: gerado automaticamente pela rota administrativa `/api/menu/qrcode` em PNG (`?format=png`) e SVG (`?format=svg`), com download (`&download=1`) e impressão direta pela tela `/cardapio`. O QR aponta para o link público salvo da empresa.

### Configuração no painel da empresa (`/cardapio`)

Disponível apenas para o perfil **Administrador** da empresa (e para o Super Admin via “Entrar como empresa”):

- Ativar/desativar o cardápio;
- Slug e link público (com copiar link e abrir cardápio);
- Logo, banner e favicon (upload com validação e conversão para WebP; o banner é redimensionado até 1600 px);
- Cor principal e cor secundária (aplicadas como variáveis CSS ao cardápio);
- Descrição, horário de funcionamento, endereço, WhatsApp e redes sociais;
- Ordem das categorias (mover para cima/baixo);
- QR Code com visualização, download PNG/SVG e impressão.

Uploads do cardápio são armazenados em `/uploads/menu/` no mesmo volume persistente das imagens de produtos e logos.

## Marketing e Analytics

Disponível em **`/marketing`** para o Administrador da empresa. Cada empresa possui sua própria linha em `marketing_configs`, e o cardápio público só carrega as integrações da empresa correspondente ao slug acessado.

| Integração | Comportamento |
| --- | --- |
| **Meta Pixel** | Quando ativado com Pixel ID válido, carrega o Pixel oficial apenas no cardápio daquela empresa e dispara eventos com `eventID` |
| **Meta Conversions API (CAPI)** | Quando ativada com Pixel ID + Access Token, envia os mesmos eventos pelo servidor para `graph.facebook.com/{versão}/{pixelId}/events`, com deduplicação por `event_id`. O token nunca é retornado ao navegador nem incluído no HTML público |
| **Google Tag Manager** | Carrega o container oficial `GTM-XXXXXXX` e envia eventos para o `dataLayer` |
| **Google Analytics 4** | Carrega `gtag.js` com `G-XXXXXXXXXX`, registra `page_view`, `view_item`, `search`, `contact`, `generate_lead` e `user_engagement` (tempo de permanência) |
| **Google Ads** | Carrega a tag `AW-...` e expõe a função `trackGoogleAdsConversion` no módulo de analytics, pronta para conversões futuras |
| **Microsoft Clarity** | Carrega o script oficial com o Project ID configurado |
| **TikTok Pixel / LinkedIn Insight Tag** | Campos e estrutura modular preparados e salvos por empresa para carregamento em versões futuras |
| **Consentimento LGPD** | Quando “Solicitar consentimento” está ativo (padrão), nenhum script ou evento é carregado até o visitante clicar em **Aceitar** no banner. Se desativado, as integrações carregam automaticamente |

### Eventos automáticos

| Evento | Quando dispara | Dados enviados |
| --- | --- | --- |
| `PageView` | Ao abrir o cardápio (após consentimento, se exigido) | empresa, slug, URL |
| `ViewContent` | Quando um produto ativo é visualizado (IntersectionObserver) ou aberto | ID, nome, categoria, valor, moeda e empresa |
| `Search` | Quando o visitante pesquisa por nome (com debounce) | termo pesquisado |
| `Contact` | Ao clicar em qualquer botão de WhatsApp | origem do clique |
| `GenerateLead` | Ao clicar em “Pedir/Chamar no WhatsApp” (estrutura pronta para “Fazer pedido” e “Solicitar atendimento”) | origem do lead |

- Os eventos são despachados por um módulo modular (`hooks/use-menu-analytics.ts`): cada integração é inicializada de forma independente e recebe apenas a configuração da empresa do cardápio.
- O endpoint público `POST /api/cardapio/{slug}/events` recebe os eventos do navegador e só encaminha para a CAPI usando o Pixel ID e o token daquela empresa; se a CAPI estiver desativada, responde `{ sent: false }` sem erro.
- A tela `/marketing` mostra cards de status (Pixel, CAPI, GTM, GA4, Clarity), última validação, botão **Testar integração** (valida formatos e presença de token, registra `lastValidatedAt` e exibe o resultado por integração), configuração de consentimento e campos das integrações futuras.

> **Preparado para evoluir:** pedidos online, carrinho, QR Code de mesa, autoatendimento, PIX, delivery, impressão automática, fidelidade e cupons podem ser adicionados reutilizando o slug, o cardápio público, os eventos `ViewContent`/`GenerateLead` e os dados de produtos já existentes.

## Tempo real

O Next.js roda com um servidor HTTP customizado (`server.ts`) que aninha o Next ao Socket.IO no mesmo processo e na mesma porta.

| Evento | Quando é emitido | Conteúdo |
| --- | --- | --- |
| `order:created` | Nova comanda aberta | `{ order }` |
| `order:updated` | Item adicionado/alterado/removido, observação, dados ou status | `{ order }` |
| `order:closed` | Comanda fechada no caixa | `{ order }` |
| `catalog:updated` | Produto ou categoria criado/alterado/excluído | `{ entity, action }` |
| `users:updated` | Usuário criado ou alterado | `{ action }` |
| `admin:activity` | Qualquer atividade relevante ou ação administrativa (apenas sala `admins`) | `{ type, companyId, at }` |

- O cliente informa o modo de conexão no handshake (`auth.mode = "admin"` para o painel master; padrão para empresas). O servidor lê o cookie correspondente, valida o JWT e confirma no banco usuário ativo, empresa e assinatura.
- Sockets de empresa (incluindo impersonação) entram na sala `company:<empresa_id>`; o painel master entra na sala `admins`. Nenhum evento operacional é transmitido para fora da sala da empresa.
- O `RealtimeProvider` mantém a lista de comandas ativas. Cada comanda possui um campo `version` incrementado a cada alteração; o cliente ignora pacotes mais antigos que o estado atual, evitando regressões em cliques rápidos ou respostas fora de ordem.
- As mutações de uma mesma comanda são serializadas no PostgreSQL com `SELECT ... FOR UPDATE`, garantindo totais corretos mesmo com vários atendentes ou cliques simultâneos.
- Ao conectar ou reconectar, o cliente busca novamente as comandas ativas e faz merge por versão, cobrindo eventos perdidos durante uma queda de rede.
- O indicador no cabeçalho mostra **Tempo real** ou **Reconectando...**.

> **Escala horizontal:** a arquitetura é preparada para uma instância da aplicação (padrão em EasyPanel). Para rodar múltiplas réplicas, adicione o adapter Redis do Socket.IO (`@socket.io/redis-adapter`) usando um Redis compartilhado.

## Estrutura do projeto

```text
.
├── app/
│   ├── (app)/                  # Área autenticada da empresa: dashboard, orders, kitchen, cashier, products, reports, users
│   ├── admin/
│   │   ├── login/              # Login exclusivo do Painel Master
│   │   └── (painel)/           # Dashboard, empresas, empresa/[id], usuários, planos, logs e configurações (layout protegido)
│   ├── cardapio/[slug]/        # Cardápio Digital público (SEO, Open Graph, JSON-LD, sem login)
│   ├── api/                    # APIs REST: auth, orders, products, categories, users, dashboard, reports, health, uploads, menu, marketing, cardapio/events, admin/*
│   ├── uploads/[...path]/      # Servidor das imagens persistidas em UPLOAD_DIR (produtos, empresas e plataforma)
│   ├── login/                  # Tela de login das empresas
│   ├── layout.tsx              # Layout raiz, fontes, tema e toaster
│   └── globals.css             # Tokens de tema claro/escuro e utilitários
├── components/
│   ├── ui/                     # Componentes shadcn/ui (button, dialog, sheet, select, table, switch...)
│   ├── layout/                 # Shell, sidebar, header, menu mobile, tema, usuário
│   ├── auth/                   # Formulário de login
│   ├── dashboard/              # Cards e visão do dashboard
│   ├── orders/                 # Lista, detalhe, itens, catálogo, diálogos de comanda/observação
│   ├── kitchen/                # Painel da cozinha
│   ├── cashier/                # Caixa e diálogo de fechamento
│   ├── products/               # Produtos, diálogo de produto, upload/drag-and-drop, placeholder e categorias
│   ├── reports/                # Relatórios e gráficos
│   ├── users/                  # Usuários da empresa, diálogo e badges de perfil
│   ├── admin/                  # Painel Master: shell, login, dashboard/gráficos, empresas, usuários, planos, logs, configurações, logo
│   ├── menu/                   # Cardápio Digital público e configuração: cards, modal, consentimento, QR/admin
│   ├── marketing/              # Tela de Marketing e Analytics
│   └── providers/              # Sessão, tema, branding dinâmico e tempo real (empresa e admin)
├── hooks/                      # useRealtime, useAdminRealtime, useSession, usePlatformBranding, useMenuAnalytics, useDebouncedValue, useNow
├── lib/                        # Prisma, auth (empresa + master), sessão JWT, permissões, validações Zod, HTTP, datas, formatos, mappers, slug, URLs, WhatsApp, menu/marketing
├── prisma/
│   ├── schema.prisma           # Modelos e relacionamentos multiempresa + cardápio + marketing
│   ├── migrations/             # Migrations versionadas (incluindo backfill SaaS e cardápio/marketing)
│   └── seed.ts                 # Seed idempotente (planos, empresa padrão, master, usuários, catálogo, cardápio e marketing)
├── scripts/
│   ├── smoke-test.mjs          # Teste de fumaça da operação das empresas
│   └── admin-smoke-test.mjs    # Teste de fumaça do Painel Master e do isolamento SaaS
├── services/
│   ├── api-client.ts           # Cliente HTTP do navegador
│   ├── admin.service.ts        # Serviços do Painel Master no cliente
│   ├── menu.service.ts         # Serviços de cardápio e marketing no cliente
│   ├── *.service.ts            # Serviços de domínio das empresas no cliente
│   └── server/                 # Regras: orders, dashboard, reports, catalog, users, images, companies, admin-*, plans, audit, platform-settings, menu, marketing, meta-capi
├── types/                      # Tipos compartilhados (DTOs)
├── public/images/              # Imagem padrão "Sem imagem" dos produtos
├── uploads/                    # Diretório local de uploads (em Docker/EasyPanel: volume em /app/uploads)
├── server.ts                   # Servidor HTTP customizado (Next.js + Socket.IO)
├── middleware.ts               # Proteção de rotas/páginas e APIs
├── scripts/start-local.ps1     # Launcher Windows de um clique
├── Dockerfile
├── docker-compose.yml
└── docker-entrypoint.sh
```

### Módulo de imagens dos produtos

- **Formatos aceitos:** JPG, JPEG, PNG e WEBP, com validação de tipo MIME, extensão e conteúdo real via Sharp.
- **Tamanho máximo:** 5 MB por arquivo (validado no navegador e no servidor).
- **Armazenamento:** `UPLOAD_DIR` (padrão `./uploads`; em Docker/EasyPanel `/app/uploads` montado em volume persistente). O banco guarda apenas o caminho público (`imageUrl`), por exemplo `/uploads/products/<uuid>.webp`.
- **Otimização:** a imagem principal é redimensionada proporcionalmente para no máximo 1200 px e convertida para WebP; uma miniatura 4:3 de 480×360 px é gerada em `products/thumbs/` e usada nos cards e listas. O carregamento usa `next/image` com `loading="lazy"`, dimensões reservadas e cache HTTP imutável.
- **Ciclo de vida:** ao trocar a imagem, os arquivos antigos (principal + miniatura) são removidos após o sucesso da atualização; ao remover a imagem, o campo fica nulo e os arquivos são apagados; ao excluir um produto sem vendas, a imagem também é apagada. Produtos já vendidos não podem ser excluídos (apenas desativados) para preservar o histórico.
- **Fallback:** produtos sem imagem (ou com arquivo indisponível) exibem automaticamente a arte padrão `Sem imagem`.
- **Onde aparece:** catálogo de produtos da comanda, itens da comanda, tela da cozinha, caixa e diálogo de fechamento, tabela/cards de produtos, diálogo de exclusão e ranking de produtos mais vendidos nos relatórios.

## Banco de dados

Modelos Prisma (PostgreSQL):

- **Plan**: nome único, descrição, valor mensal `Decimal(10,2)`, `maxUsers` e `maxProducts` (nulos = ilimitado), `features[]`, ativo, timestamps.
- **Company**: nome, logo, responsável, email, telefone, plano, status (`ACTIVE`/`BLOCKED`), status da assinatura (`ACTIVE`, `TRIAL`, `SUSPENDED`, `EXPIRED`, `CANCELED`), início/vencimento da assinatura, último acesso e timestamps. É a raiz do isolamento multiempresa.
- **User**: nome, usuário único global, email único opcional, hash da senha, perfil (`SUPER_ADMIN`, `ADMIN`, `ATTENDANT`, `CASHIER`, `KITCHEN`), ativo, `empresa_id` (nulo apenas para Super Admin), último acesso e timestamps. Relaciona-se com comandas como atendente e como operador de fechamento.
- **Category**: nome, `empresa_id`, timestamps; unicidade composta `(empresa_id, nome)` e relação 1:N com produtos (`onDelete: Restrict`).
- **Product**: nome, código, descrição opcional, preço `Decimal(10,2)`, `imageUrl` (caminho público da imagem, opcional), ativo, selos `isFeatured`, `isPromo`, `isBestSeller` e `isNew`, categoria, `empresa_id`, timestamps; unicidade composta `(empresa_id, código)`. É a única fonte de produtos para o PDV e para o Cardápio Digital.
- **Customer**: nome, telefone, email, observações, `empresa_id`, timestamps; relação opcional com comandas via `customer_id` (preparado para evolução do cadastro de clientes).
- **Order**: número sequencial único global, cliente opcional, mesa opcional, status (`OPEN`, `PREPARING`, `READY`, `DELIVERED`, `CLOSED`), total `Decimal(10,2)`, versão, atendente, operador de fechamento, forma de pagamento, `empresa_id`, `customer_id` opcional, timestamps de preparo/pronto/entrega/fechamento, criação e atualização. Índices por empresa + status/criação/fechamento.
- **OrderItem**: comanda, produto, `empresa_id`, nome e preço unitário snapshot, quantidade, observação, timestamps. Exclusão em cascata pela comanda e restrição no produto.
- **AuditLog**: empresa relacionada (opcional), usuário responsável (relação + snapshot de nome/email), ação, tipo/id da entidade, descrição, metadados JSON e data/hora.
- **PlatformSetting**: registro único (`id = "platform"`) com nome da plataforma, logo, cor primária, cor de destaque, informações gerais e contatos de suporte.
- **MenuConfig (`cardapio_configuracoes`)**: `empresa_id` único, `slug` único, logo, banner, favicon, descrição, WhatsApp, endereço, horário de funcionamento, cor primária/secundária, redes sociais (JSON), ordem das categorias (`String[]`), ativo e timestamps.
- **MarketingConfig (`marketing_configs`)**: `empresa_id` único, configurações do Meta Pixel/CAPI (token armazenado apenas no servidor), GTM, GA4, Google Ads, Microsoft Clarity, TikTok Pixel, LinkedIn Insight Tag, consentimento LGPD e última validação.

A migration `20261228233000_saas_multiempresa_master` cria as novas tabelas/enums, insere os planos Básico/Premium/Enterprise, a empresa padrão `Meu Estabelecimento` e as configurações iniciais, adiciona as colunas `empresa_id`/`email`/`last_access_at`/`customer_id` e faz o backfill de todos os registros existentes antes de aplicar as restrições `NOT NULL` e índices únicos compostos.

Para aplicar mudanças de schema em desenvolvimento:

```bash
npx prisma migrate dev --name nome_da_migracao
```

Em produção, o entrypoint executa `prisma migrate deploy` automaticamente.

## API REST

Todas as respostas são JSON. Rotas das empresas usam o cookie `comanda_session` e são isoladas pela empresa da sessão (inclusive durante impersonação); as rotas `/api/admin/*` exigem o cookie master `pedeja_admin_session` (exceto login/logout e saída de impersonação). Erros retornam `{ "error": "mensagem", "code": "..." }`.

### Painel Master

| Método | Rota | Descrição |
| --- | --- | --- |
| `POST` | `/api/admin/auth/login` | Login master por email e senha; define `pedeja_admin_session` |
| `POST` | `/api/admin/auth/logout` | Logout master e auditoria |
| `GET` | `/api/admin/auth/me` | Sessão master atual |
| `GET` | `/api/admin/dashboard` | Totais, gráficos, ranking de empresas e atividade recente |
| `GET` | `/api/admin/companies` | Lista paginada com busca, filtro por status/plano |
| `POST` | `/api/admin/companies` | Cria empresa (JSON ou multipart com `logo`) + administrador inicial |
| `GET` | `/api/admin/companies/options` | Opções de empresas para filtros |
| `GET` | `/api/admin/companies/:id` | Detalhes, uso, usuários, últimas comandas e logs |
| `PATCH` | `/api/admin/companies/:id` | Edita dados, plano, assinatura, status, logo (`logo`) ou remove logo (`removeLogo=true`) |
| `POST` | `/api/admin/companies/:id/impersonate` | Emite sessão temporária de impersonação e registra auditoria |
| `POST` | `/api/admin/impersonation/exit` | Encerra impersonação, limpa `comanda_session` e registra auditoria |
| `GET` | `/api/admin/users` | Lista paginada de usuários das empresas com filtros |
| `PATCH` | `/api/admin/users/:id` | Edita nome, email, cargo/permissão, status e senha de usuário da empresa |
| `GET` | `/api/admin/plans` | Lista planos com contagem de empresas |
| `POST` | `/api/admin/plans` | Cria plano |
| `PATCH` | `/api/admin/plans/:id` | Atualiza plano |
| `GET` | `/api/admin/audit-logs` | Logs administrativos paginados com busca e filtros |
| `GET` | `/api/admin/settings` | Configurações da plataforma |
| `PATCH` | `/api/admin/settings` | Atualiza nome, cores, informações, contatos e logo da plataforma |
| `GET` | `/api/platform/branding` | Branding público (nome, logo, cores, contatos) |

### Cardápio Digital e Marketing

| Método | Rota | Perfis | Descrição |
| --- | --- | --- | --- |
| `GET` | `/cardapio/:slug` | Público | Página pública do cardápio (SEO, Open Graph, JSON-LD). Retorna 404 para slug inexistente e página `noindex` se inativo/bloqueado |
| `GET` | `/api/menu/config` | Admin da empresa | Configuração do cardápio, categorias ordenadas e caminho público (cria config padrão se ainda não existir) |
| `PATCH` | `/api/menu/config` | Admin da empresa | Atualiza slug, status, textos, cores, ordem das categorias, redes e uploads (`logo`, `banner`, `favicon`; flags `removeLogo`, `removeBanner`, `removeFavicon`) |
| `GET` | `/api/menu/qrcode?format=png\|svg&download=1` | Admin da empresa | Gera o QR Code exclusivo do cardápio da empresa |
| `POST` | `/api/cardapio/:slug/events` | Público | Recebe eventos do cardápio e encaminha para a Meta CAPI da empresa quando ativada |
| `GET` | `/api/marketing/config` | Admin da empresa | Configurações de marketing (token da CAPI nunca é retornado; apenas `capiTokenSet`) |
| `PATCH` | `/api/marketing/config` | Admin da empresa | Salva Pixel, CAPI, GTM, GA4, Google Ads, Clarity, integrações futuras e consentimento |
| `POST` | `/api/marketing/test` | Admin da empresa | Valida formatos/token, registra `lastValidatedAt` e retorna o resultado por integração |

### Empresas (multiempresa)

| Método | Rota | Perfis | Descrição |
| --- | --- | --- | --- |
| `GET` | `/api/health` | Público | Health check da aplicação e do banco |
| `POST` | `/api/auth/login` | Público | Login da empresa; valida vínculo, status e assinatura; define `comanda_session` (12h) |
| `POST` | `/api/auth/logout` | Público | Limpa o cookie de sessão da empresa |
| `GET` | `/api/auth/me` | Autenticado | Sessão atual (inclui empresa e flag de impersonação) |
| `GET` | `/api/dashboard` | Admin, Atendente, Caixa | Indicadores do dashboard |
| `GET` | `/api/orders?scope=active\|closed-today\|all` | Autenticado (cozinha só `active`) | Lista comandas com itens |
| `POST` | `/api/orders` | Admin, Atendente | Abre comanda |
| `GET` | `/api/orders/:id` | Autenticado | Detalhe da comanda |
| `PATCH` | `/api/orders/:id` | Admin, Atendente | Edita cliente/mesa |
| `POST` | `/api/orders/:id/items` | Admin, Atendente | Adiciona item (mescla por produto + observação) |
| `PATCH` | `/api/orders/:id/items/:itemId` | Admin, Atendente | Altera quantidade e/ou observação |
| `DELETE` | `/api/orders/:id/items/:itemId` | Admin, Atendente | Remove item |
| `PATCH` | `/api/orders/:id/status` | Admin, Atendente, Cozinha | Avança status conforme o fluxo |
| `POST` | `/api/orders/:id/close` | Admin, Caixa | Fecha comanda com forma de pagamento |
| `GET` | `/api/products?all=1` | Admin, Atendente | Lista produtos com `imageUrl` e `thumbnailUrl` (inativos apenas para admin com `all=1`) |
| `POST` | `/api/products` | Admin | Cadastra produto (JSON ou `multipart/form-data` com campo `image`) |
| `PATCH` | `/api/products/:id` | Admin | Atualiza produto (incluindo descrição e selos `isFeatured`, `isPromo`, `isBestSeller`, `isNew`), ativa/desativa, troca imagem (`image`) ou remove imagem (`removeImage=true`) |
| `DELETE` | `/api/products/:id` | Admin | Exclui produto sem vendas e apaga sua imagem do armazenamento |
| `GET` | `/uploads/products/...` | Público | Serve imagem principal e miniaturas WebP dos produtos |
| `GET` | `/uploads/companies/...`, `/uploads/platform/...` | Público | Serve logos WebP de empresas e da plataforma |
| `GET` | `/api/categories` | Admin, Atendente | Lista categorias com contagem de produtos |
| `POST` | `/api/categories` | Admin | Cria categoria |
| `DELETE` | `/api/categories/:id` | Admin | Exclui categoria sem produtos |
| `GET` | `/api/reports?from=AAAA-MM-DD&to=AAAA-MM-DD` | Admin | Relatório do período (padrão: mês atual) |
| `GET` | `/api/users` | Admin | Lista usuários |
| `POST` | `/api/users` | Admin | Cria usuário |
| `PATCH` | `/api/users/:id` | Admin | Atualiza dados, perfil, senha e ativo |

Validações de entrada usam Zod; erros de validação retornam `422`, conflitos `409`, não autenticado `401` e sem permissão `403`.

## Variáveis de ambiente

| Variável | Obrigatória | Descrição |
| --- | --- | --- |
| `DATABASE_URL` | Sim | String de conexão PostgreSQL |
| `SESSION_SECRET` | Sim | Segredo para assinar o JWT; mínimo de 32 caracteres |
| `TZ` | Recomendado | Fuso horário usado em “hoje”, relatórios e horários. Padrão do Compose: `America/Sao_Paulo` |
| `PORT` | Não | Porta HTTP da aplicação (padrão `3000`) |
| `UPLOAD_DIR` | Não | Diretório persistente das imagens (produtos, logos, cardápio). Local: `./uploads`; Docker/EasyPanel: `/app/uploads` (padrão da imagem Docker) |
| `APP_URL` | Recomendado | URL pública da aplicação (ex.: `https://pedeja.carloscalio.tech`), usada em links canônicos, Open Graph, QR Codes e eventos. Se omitida, é derivada dos headers da requisição |
| `META_GRAPH_API_VERSION` | Não | Versão da Graph API usada pela Meta Conversions API (padrão `v21.0`) |
| `SEED_DATABASE` | Não | `true` (padrão) executa o seed no entrypoint do container |
| `SEED_MASTER_EMAIL` | Não | Email do Super Admin criado pelo seed (padrão `master@pedeja.com`) |
| `SEED_MASTER_USERNAME` | Não | Usuário do Super Admin (padrão `master`) |
| `SEED_MASTER_PASSWORD` | Não | Senha inicial do Painel Master (padrão `master123`) |
| `SEED_ADMIN_PASSWORD` | Não | Senha inicial do usuário `admin` da empresa padrão (padrão `admin123`) |
| `SEED_ATTENDANT_PASSWORD` | Não | Senha inicial de `atendente` (padrão `atendente123`) |
| `SEED_CASHIER_PASSWORD` | Não | Senha inicial de `caixa` (padrão `caixa123`) |
| `SEED_KITCHEN_PASSWORD` | Não | Senha inicial de `cozinha` (padrão `cozinha123`) |
| `SHOW_DEMO_CREDENTIALS` | Não | `true` exibe atalhos de demonstração no login. Use `false` em produção |
| `POSTGRES_DB`, `POSTGRES_USER`, `POSTGRES_PASSWORD` | Não | Apenas Docker Compose: credenciais do banco local (padrões `comanda`) |
| `POSTGRES_PORT` | Não | Apenas Docker Compose: porta do banco em `127.0.0.1` (padrão `5433`) |
| `APP_PORT` | Não | Apenas Docker Compose: porta pública da aplicação (padrão `3000`) |

Gere um segredo forte com:

```bash
openssl rand -base64 48
```

## Deploy no EasyPanel

O projeto já está pronto para deploy como aplicação Docker com banco PostgreSQL.

### 1. Banco de dados

Crie um serviço **PostgreSQL** no EasyPanel (ou use um PostgreSQL externo). Anote a string de conexão interna, por exemplo:

```text
postgresql://comanda:SENHA_FORTE@seu-postgres:5432/comanda?schema=public
```

Se a senha tiver caracteres especiais, faça o percent-encoding na URL.

### 2. Aplicação

1. No EasyPanel, crie um novo **App** do tipo **Dockerfile** apontando para este repositório (build context na raiz, `Dockerfile` na raiz).
2. Configure a porta do container como `3000` e associe um domínio com HTTPS. O EasyPanel/Traefik já faz proxy de WebSocket para o Socket.IO.
3. Cadastre as variáveis de ambiente:

```env
DATABASE_URL=postgresql://comanda:SENHA_FORTE@seu-postgres:5432/comanda?schema=public
SESSION_SECRET=cole-aqui-uma-chave-aleatoria-com-32-ou-mais-caracteres
APP_URL=https://pedeja.seudominio.com
EVOLUTION_API_URL=https://evolution.seudominio.com
EVOLUTION_API_KEY=cole-a-api-key-da-evolution
MARKETING_TIMEZONE=America/Sao_Paulo
MARKETING_WORKER_ENABLED=true
MARKETING_WORKER_INTERVAL_MS=15000
TZ=America/Sao_Paulo
UPLOAD_DIR=/app/uploads
SEED_DATABASE=true
ALLOW_INSECURE_SEED_DEFAULTS=false
SHOW_DEMO_CREDENTIALS=false
SEED_MASTER_EMAIL=master@seudominio.com
SEED_MASTER_USERNAME=master
SEED_MASTER_PASSWORD=uma-senha-master-forte
SEED_ADMIN_PASSWORD=uma-senha-forte
SEED_ATTENDANT_PASSWORD=uma-senha-forte
SEED_CASHIER_PASSWORD=uma-senha-forte
SEED_KITCHEN_PASSWORD=uma-senha-forte
```

4. **Configure o volume persistente das imagens** no EasyPanel: em **Mounts / Volumes**, adicione um volume persistente montado em `/app/uploads` (a imagem Docker já cria essa pasta com permissão para o usuário `nextjs`, UID `1001`). O volume guarda imagens de produtos, logos das empresas e logo da plataforma. Se usar um bind mount do host, garanta que o diretório seja gravável pelo UID `1001` (`chown -R 1001:1001 /caminho/no/host`). Sem volume persistente, as imagens seriam perdidas ao recriar o container.
5. Faça o deploy. O entrypoint aplicará as migrations (incluindo o backfill SaaS), criará planos, empresa padrão, master, usuários e catálogo inicial.
6. Se houver proxy reverso próprio (Nginx, por exemplo), permita uploads de pelo menos 6 MB (`client_max_body_size 6m;`) para acomodar o limite de 5 MB por imagem/logo.
7. Acesse **`/admin/login`** com o email e senha master definidos acima, altere a senha do master e gerencie empresas, planos, usuários, logs e configurações. Em seguida, acesse `/login` com o administrador da empresa padrão (`admin`) para trocar a senha e criar os acessos reais.
8. Opcionalmente, após o primeiro deploy, defina `SEED_DATABASE=false`. O seed é idempotente e não sobrescreve dados existentes, mas desativá-lo deixa o start ainda mais rápido.

### Checklist de produção

- [ ] `SESSION_SECRET` forte e exclusivo (nunca use o valor de exemplo).
- [ ] Senhas iniciais fortes (incluindo `SEED_MASTER_PASSWORD`) ou usuários de demonstração desativados após o primeiro acesso.
- [ ] `SHOW_DEMO_CREDENTIALS=false`.
- [ ] Acesso ao `/admin/login` restrito ao proprietário; nunca compartilhar credenciais master com clientes.
- [ ] Revisar periodicamente `/admin/logs` para acompanhar acessos administrativos e impersonações.
- [ ] HTTPS habilitado no domínio (o cookie de sessão passa a usar `Secure` automaticamente via `X-Forwarded-Proto`).
- [ ] Backups automáticos do PostgreSQL configurados.
- [ ] Volume persistente de uploads (`/app/uploads`) montado e incluído na rotina de backup.
- [ ] Uma única réplica da aplicação (ou adapter Redis do Socket.IO se escalar horizontalmente; com múltiplas réplicas, o diretório de uploads também precisa ser compartilhado).
- [ ] Health check `/api/health` monitorado.

### Deploy seguro em VPS com HTTPS automático (produção)

O repositório inclui `docker-compose.prod.yml` e `deploy/Caddyfile` para uma implantação de produção fechada: **somente o Caddy publica portas (80/443)**; PostgreSQL e aplicação ficam em rede interna, com HTTPS automático (Let's Encrypt), HSTS e cabeçalhos de segurança.

Pré-requisitos: VPS Linux com Docker + Docker Compose, portas 80 e 443 liberadas no firewall e um registro DNS do domínio apontando para o IP do servidor.

```bash
# 1. Clone o repositório no servidor
git clone https://github.com/carloshen525/pedeja.git && cd pedeja

# 2. Crie o arquivo de ambiente de produção (não versionado)
cp .env.production.example .env.production
# Edite .env.production e preencha DOMAIN, ACME_EMAIL, senhas fortes e secrets.
# Gere valores aleatórios com:
#   openssl rand -base64 36
#   openssl rand -hex 24

# 3. Suba o stack de produção (build + migrations + seed + Caddy/HTTPS)
docker compose --env-file .env.production -f docker-compose.prod.yml up -d --build

# 4. Acompanhe logs e saúde
docker compose --env-file .env.production -f docker-compose.prod.yml ps
docker compose --env-file .env.production -f docker-compose.prod.yml logs -f app proxy
```

Observações de segurança do stack de produção:

- `SESSION_SECRET`, `POSTGRES_PASSWORD` e todas as senhas `SEED_*` são obrigatórios (`${VAR:?}`); não há valores padrão fracos.
- `ALLOW_INSECURE_SEED_DEFAULTS=false` e `SHOW_DEMO_CREDENTIALS=false` são fixados no compose de produção.
- O Postgres e a aplicação não expõem portas no host; o acesso externo passa apenas pelo Caddy com TLS.
- Volumes persistentes: `pedeja_prod_postgres_data`, `pedeja_prod_uploads_data`, `pedeja_prod_caddy_data` e `pedeja_prod_caddy_config`.
- Atualizações: `git pull` e `docker compose --env-file .env.production -f docker-compose.prod.yml up -d --build` (dados e uploads preservados).
- Backup do banco: `docker compose --env-file .env.production -f docker-compose.prod.yml exec -T db pg_dump -U "$POSTGRES_USER" -d "$POSTGRES_DB" -Fc > backup-$(date +%F).dump` (agende no cron e guarde fora do servidor). Faça também backup do volume de uploads.
- Após o primeiro deploy, acesse `https://SEU_DOMINIO/admin/login`, troque a senha do master e desative/altere os acessos de demonstração da empresa padrão. Opcionalmente defina `SEED_DATABASE=false`.

> O `docker-compose.yml` da raiz é destinado a desenvolvimento/demonstração local (porta 3100 publicada, credenciais padrão e seed permissivo). Não o utilize em produção.

## Qualidade e testes

O projeto foi validado com:

- `npm run typecheck` — sem erros de TypeScript.
- `npm run lint` — sem avisos/erros de ESLint.
- `npm run build` — build de produção do Next.js concluído.
- `docker build` + container de produção saudável (`/api/health`) com migrations e seed aplicados.
- **Teste de fumaça das empresas** (`npm run test:smoke`): 121 verificações cobrindo login, perfis, permissões, fluxo completo da comanda, eventos Socket.IO em múltiplos clientes, dashboard, relatórios, produtos, categorias, usuários, revogação de acesso, logout e módulo de imagens (upload multipart, validação de formato/tamanho/corrupção, redimensionamento, miniatura 4:3, troca, remoção, bloqueio de exclusão de produto vendido e limpeza de arquivos). O teste remove os dados que cria.
- **Teste de fumaça do Painel Master** (`npm run test:admin`): 123 verificações cobrindo login master por email, bloqueio de acesso de usuários comuns às APIs administrativas, dashboard e gráficos, planos, criação de empresa com logo e administrador inicial, login no ambiente isolado, bloqueio de acesso cruzado entre empresas (comandas, produtos, categorias, usuários), limites de plano, Socket.IO isolado por empresa + atividade master, impersonação e retorno, auditoria, bloqueio/reativação de empresa e assinatura, edição/logo de empresa, gestão de usuários e permissões, configurações/branding e restauração. O teste remove os dados que cria.
- **Teste de fumaça do Marketing Inteligente** (`npm run test:marketing`): cobre autenticação e configuração, sincronização da base de clientes, modelos de mensagem, criação/duplicação/ativação/pausa/finalização de campanhas, link rastreável individual, registro de cliques/cardápio/produtos/tempo de permanência, webhooks da Evolution (entrega, leitura e resposta), atribuição automática de pedido com receita e cliente reativado, comparação, relatórios, insights e histórico. O teste usa dados isolados e remove tudo o que cria.
- **Testes de navegador** (Playwright, execução local): fluxo completo das empresas com quatro sessões simultâneas, atualizações em tempo real, tema escuro, layout mobile e fluxos de imagem; 22 verificações do Painel Master (login, proteção de rotas, dashboard com gráficos, empresas, detalhes, impersonação com aviso e retorno, bloqueio/reativação, usuários, planos, logs, configurações com aplicação de cores/logo em tempo real, responsividade e logout); e 28 verificações do Cardápio Digital/Marketing (página pública sem login, busca em tempo real, modal de produto, WhatsApp, QR Code PNG/SVG, upload de banner/favicon, configuração e teste de Pixel/CAPI/GTM/GA4/Clarity, consentimento LGPD bloqueando scripts/eventos antes do aceite, eventos `PageView`, `ViewContent`, `Search`, `Contact` e `GenerateLead`, recusa de cookies e isolamento de scripts).
- **Validação da API do Cardápio/Marketing:** 25 verificações cobrindo permissões (somente Admin da empresa), slug inválido, SEO/Open Graph/JSON-LD, ausência de scripts no HTML do servidor, QR Code, uploads, proteção do token CAPI, teste de integração e endpoint de eventos.

Para rodar os testes de fumaça com a aplicação em execução:

```bash
# Com a aplicação em http://localhost:3000
npm run test:smoke
npm run test:admin
npm run test:marketing

# Ou apontando para outro endereço
SMOKE_BASE_URL=http://localhost:3100 npm run test:smoke
SMOKE_BASE_URL=http://localhost:3100 npm run test:admin
SMOKE_BASE_URL=http://localhost:3100 npm run test:marketing
```

> O teste de fumaça acessa o banco configurado em `DATABASE_URL` (arquivo `.env`) para limpar os registros criados. Use-o em ambiente de desenvolvimento/homologação e não contra dados reais.

## Segurança e operação

- Senhas armazenadas com bcrypt; nunca retornadas pela API.
- Sessões em cookies `httpOnly`, `SameSite=Lax`, `Secure` em HTTPS: `comanda_session` para empresas/impersonação (12h; impersonação 2h) e `pedeja_admin_session` para o Painel Master (12h). Os tokens têm `surface` (`tenant`, `impersonation`, `admin`) e o servidor sempre confirma usuário, papel, empresa e assinatura no banco.
- **Separação de superfícies**: middleware, layouts e APIs validam o cookie e a superfície corretos; `/admin` nunca aceita sessão de empresa e `/api/admin/*` responde `401` sem sessão master. Um Super Admin não consegue entrar pelo login comum e um usuário comum não acessa o painel nem por URL manual.
- **Isolamento por tenant**: `companyId` vem sempre da sessão validada no banco (nunca de parâmetros do cliente); locks de linha e filtros por empresa impedem leitura/alteração cruzada. Sockets são separados por sala de empresa.
- **Impersonação auditada**: token de curta duração, cookie separado do master, aviso visual, botão de retorno, isolamento na empresa escolhida e registros de entrada/saída.
- **Proteções administrativas**: impossibilidade de rebaixar/bloquear o último administrador ativo de uma empresa; usuários comuns não editam o próprio perfil/status; bloqueio de empresa encerra sessões e sockets.
- Validação de dados com Zod em todas as rotas de escrita; uploads validados por tipo, tamanho e conteúdo real via Sharp, com nomes UUID e reescrita para WebP.
- Consultas parametrizadas via Prisma; logs de erro no servidor sem exposição de detalhes internos ao cliente.

## Próximos passos para a plataforma SaaS

A base multiempresa já está implementada (empresas, planos, assinaturas, auditoria, impersonação, branding, limites e isolamento). Para evoluir a operação comercial:

1. Integrar gateway de pagamento (Stripe, Asaas, Mercado Pago) para cobrança recorrente, faturas e webhooks de renovação/atraso.
2. Adicionar rotina agendada para atualizar `subscriptionStatus` para `EXPIRED` e enviar avisos de vencimento (o bloqueio por data já é aplicado no login).
3. Usar Redis adapter no Socket.IO e armazenamento de uploads compartilhado (S3/volume compartilhado) para múltiplas réplicas.
4. Evoluir o cadastro de clientes da empresa (`customers`) e vincular comandas a `customer_id` na interface.
5. Adicionar resolução de tenant por subdomínio, Row Level Security no PostgreSQL e testes automatizados em CI.
6. Implementar autenticação em dois fatores para o Super Admin e políticas de senha/expiração configuráveis.

---

**PedeJá** — comandas em tempo real, do salão à cozinha, ao caixa e ao crescimento da sua plataforma SaaS.
