# Screen Realm — VTT para campanhas de D&D

> Documento vivo de definição do projeto. Atualizar o checklist ao final conforme o trabalho avança. Este arquivo é a fonte da verdade sobre escopo, decisões técnicas e progresso — consulte-o antes de começar qualquer sessão de trabalho nova.

## 1. Visão geral

Site para o mestre rodar campanhas de D&D online com os amigos, no estilo Roll20: cada jogador entra numa sessão ao vivo, vê o mesmo mapa/grid, movimenta seu boneco, rola dados que puxam da própria ficha, e o mestre controla inimigos, mapa, história e narrativa central. Não é um produto comercial — é para um grupo fechado de amigos, o que **simplifica bastante** decisões de escala, monetização, moderação e multi-tenancy pesado.

Isso é essencially um **editor colaborativo em tempo real** (como Figma/Google Docs) aplicado a um tabuleiro de RPG. A dificuldade não está em nenhuma feature isolada, e sim em manter todo mundo vendo o mesmo estado ao mesmo tempo.

## 2. Escopo de funcionalidades (baseado no Roll20)

### 2.1 Núcleo (essencial, sem isso não é utilizável)
- Autenticação de usuários (mestre e jogadores)
- Criação/gestão de campanhas (o mestre cria, convida jogadores por link/código)
- Ficha de personagem D&D 5e: atributos, perícias, PV, CA, salvamentos, ataques, magias, inventário
- Editor de ficha (jogador edita a própria ficha; mestre pode editar qualquer uma)
- Sala de sessão em tempo real: todos conectados simultaneamente veem as mesmas mudanças
- Chat de texto compartilhado com comandos de rolagem de dados (`/r 1d20+5`)
- Rolagem de dados automática vinculada à ficha (ataque, teste de perícia, dano) — clique no botão, já soma os modificadores certos
- Grid/mapa interativo: upload de imagem de mapa, grade quadriculada, arrastar e soltar tokens
- Tokens de jogador e de inimigos/NPCs no grid, sincronizados em tempo real para todos

### 2.2 Ferramentas de mestre
- Área de notas da campanha (história, acontecimentos, anotações privadas do mestre)
- Biblioteca de NPCs/monstros reutilizáveis (stat blocks)
- Rastreador de iniciativa/turnos
- Fog of war / revelar áreas do mapa progressivamente
- Múltiplos mapas por campanha, trocar o mapa ativo da sessão
- Visão privada do mestre vs. visão dos jogadores (esconder tokens/informação)

### 2.3 Ferramentas de jogador
- Inventário do personagem (itens, peso, equipar/desequipar)
- Lista de magias conhecidas/preparadas com detalhes (custo, alcance, efeito)
- Histórico pessoal de rolagens

### 2.4 Nice-to-have (depois do essencial funcionar)
- Iluminação dinâmica (line-of-sight real, não só fog of war por área)
- Áudio ambiente / jukebox compartilhado
- Macros customizados
- Compêndio de itens/magias/monstros (busca e import para a ficha)
- Handouts (imagens/documentos que o mestre revela aos jogadores)
- Marcadores de medida de distância no grid (régua)
- Mobile/tablet responsivo
- Histórico de sessões passadas (replay do chat/log)

**Recomendação:** não tente construir 2.1–2.4 de uma vez. O roadmap na seção 5 quebra isso em fases entregáveis.

## 3. Arquitetura técnica

### 3.1 Visão de alto nível

```
┌─────────────┐        WebSocket (estado da sessão)       ┌──────────────┐
│  Cliente    │ ───────────────────────────────────────► │   Servidor    │
│  (Mestre)   │ ◄─────────────────────────────────────── │   Realtime    │
└─────────────┘                                            │  (Node.js)   │
                                                             └──────┬───────┘
┌─────────────┐        WebSocket (estado da sessão)              │
│  Cliente    │ ───────────────────────────────────────►         │
│ (Jogador 1) │ ◄───────────────────────────────────────         │
└─────────────┘                                                   │
                                                            ┌──────▼───────┐
┌─────────────┐        HTTP REST (CRUD: fichas,            │  API HTTP    │
│  Cliente    │        campanhas, mapas, auth)   ────────► │  (Node.js)   │
│ (Jogador 2) │ ◄─────────────────────────────────────────  └──────┬───────┘
└─────────────┘                                                     │
                                                          ┌──────────▼─────────┐
                                                          │  PostgreSQL          │
                                                          │  (dados persistentes)│
                                                          └──────────────────────┘
                                                          ┌──────────────────────┐
                                                          │  Object Storage (S3) │
                                                          │  (mapas, tokens, avatars)│
                                                          └──────────────────────┘
```

Dois planos distintos de dados:
- **Persistente** (REST + Postgres): fichas, campanhas, usuários, itens de inventário, notas — tudo que precisa sobreviver a um restart e ser consultável.
- **Efêmero/tempo real** (WebSocket): posição de token sendo arrastado, quem está online, initiative tracker ao vivo, chat. Sincronizado em memória no servidor e persistido em Postgres periodicamente ou ao final de ações relevantes (ex: soltar o token dispara o "salvar posição final").

### 3.2 Stack recomendada

| Camada | Escolha | Por quê |
|---|---|---|
| Frontend | **Next.js (React) + TypeScript** | SSR pra carregar rápido, ecossistema maduro, fácil deploy na Vercel |
| Renderização do grid/mapa | **Konva.js** (react-konva) ou **PixiJS** | Canvas 2D performático, drag-and-drop de tokens, zoom/pan, camadas (mapa, fog, tokens) prontos como conceito |
| Tempo real | **Socket.IO** (servidor Node dedicado) | Rooms nativos (1 room = 1 sessão de campanha), reconexão automática, fallback de transporte |
| Backend API | **Node.js + Fastify** (ou Next.js API routes se quiser 1 único deploy) | TypeScript compartilhado com o frontend, simples de manter sozinho |
| Banco de dados | **PostgreSQL** | Dados relacionais (fichas, campanhas, usuários) com integridade referencial |
| ORM | **Prisma** | Migrations tipadas, produtivo pra time pequeno/solo |
| Autenticação | **Auth.js (NextAuth)** ou **Clerk** | Login social (Google) + evita reinventar sessão/senha |
| Armazenamento de arquivos | **S3-compatible** (Cloudflare R2 é mais barato) | Upload de mapas e tokens |
| Hospedagem | **Vercel** (frontend/API) + **Railway/Fly.io** (WebSocket server + Postgres) | Free tier suficiente pro tamanho de um grupo de amigos |

**Por que não usar algo como Firebase/Supabase Realtime só?** Poderia — reduz o trabalho de infra do WebSocket, já vem com Postgres (Supabase) ou é NoSQL gerenciado (Firebase). Se você quer ir mais rápido e não se importa em depender de um vendor, **Supabase** é uma alternativa muito razoável: Postgres + Realtime (via replication) + Auth + Storage, tudo em um serviço só. Vale considerar para não ter que rodar servidor WebSocket próprio no início.

### 3.3 Modelo de dados (entidades principais)

```
User            (id, nome, email, senha_hash/oauth_id)
Campaign        (id, nome, descricao, master_id -> User, invite_code)
CampaignMember  (campaign_id, user_id, role: 'master'|'player')
Character       (id, campaign_id, owner_id -> User, nome, classe, nivel,
                 atributos JSON, pv_atual, pv_max, ca, deslocamento, ...)
Attack          (id, character_id, nome, bonus_ataque, dano, tipo_dano, alcance)
Spell           (id, character_id, nome, nivel, custo, descricao, preparada)
InventoryItem   (id, character_id, nome, quantidade, peso, equipado)
Map             (id, campaign_id, nome, imagem_url, grid_size, largura, altura)
Token           (id, map_id, character_id?|npc_id?, x, y, tamanho, cor_borda)
NPC             (id, campaign_id, nome, stat_block JSON, is_template)
Session         (id, campaign_id, mapa_ativo_id, iniciativa_ordem JSON, status)
ChatMessage     (id, campaign_id, autor_id, tipo: 'texto'|'rolagem', conteudo, criado_em)
CampaignNote    (id, campaign_id, autor_id, titulo, conteudo, visivel_jogadores: bool)
```

Pontos de atenção:
- `atributos` da ficha como JSON dá flexibilidade pra evoluir o sistema sem migration a cada campo novo, mas perde capacidade de query — ok para D&D 5e onde você já sabe o formato final.
- `Token` referencia ou um `Character` (jogador) ou um `NPC` (inimigo) — nunca os dois.
- Cálculo de ataque (bônus de ataque, dano) deve ser **derivado dos atributos + proficiência + itens equipados** no momento da rolagem, não um valor fixo salvo — senão desincroniza quando o personagem sobe de nível ou troca de arma.

### 3.4 Sincronização em tempo real — como pensar nisso

Este é o coração técnico do projeto e o que mais diferencia de um CRUD comum:

1. Cada campanha ativa = 1 **room** no Socket.IO (`campaign:<id>`).
2. Estado da sessão (posições de token, quem está online, turno atual) vive em memória no servidor enquanto a sessão está ativa — não bate no banco a cada pixel de movimento.
3. Cliente emite evento de intenção (`token:move`, `chat:send`, `dice:roll`) → servidor valida (é o dono do token? é a vez dele?) → servidor rebroadcast pro room → todos os clientes atualizam a UI local.
4. Persistência no Postgres acontece em pontos de checkpoint: ao soltar o token (não durante o drag), a cada mensagem de chat, ao fechar a sessão.
5. Ao entrar na sessão, o cliente busca o estado atual completo via REST (snapshot) e depois só escuta deltas via WebSocket — evita ter que "replayar" tudo.

Esse padrão (snapshot inicial via REST + deltas via WebSocket) é exatamente como Figma e Google Docs funcionam, adaptado pra escala bem menor (grupo de amigos, não milhares de usuários simultâneos).

## 4. Riscos e decisões a tomar cedo

- **Sistema de regras**: focar só em D&D 5e primeiro. Suportar sistemas genéricos (Roll20 faz isso) é um projeto à parte — não tente generalizar de início.
- **Fog of war / iluminação dinâmica** é a feature visualmente mais complexa (cálculo de linha de visão, raycasting no canvas). Deixe para depois do grid básico estar sólido.
- **Escala**: para um grupo de amigos (provavelmente ≤ 6 pessoas simultâneas por sessão), não se preocupe com escalabilidade horizontal, sharding de rooms, etc. Otimize para simplicidade de manutenção, não para escala.
- **Hospedagem própria do WebSocket server**: precisa ficar ligado durante as sessões de jogo. Serviços com free tier que "dormem" (como Render free) podem causar lag na primeira reconexão — vale considerar isso na escolha.

## 5. Roadmap por fases

### Fase 0 — Definição
- [x] Documento de definição do projeto (este arquivo)
- [x] Escolher stack definitiva (seção 3.2) e criar o repositório
- [x] Configurar Postgres local + Prisma + estrutura de pastas do projeto

### Fase 1 — MVP: conta, campanha, ficha estática e chat (concluída)
- [x] Autenticação (cadastro/login) — Auth.js (Credentials) + bcrypt, sessão JWT
- [x] CRUD de campanha (criar, convidar por código, entrar)
- [x] Ficha de personagem D&D 5e (criar/editar, sem cálculo automático ainda)
- [x] Chat de texto simples por campanha (sem tempo real ainda, botão "Atualizar" faz o refresh)

**Detalhes de implementação da Fase 1:**
- Next.js 16 (App Router, TypeScript, Turbopack) em `src/`
- Prisma 7 + PostgreSQL local via `npx prisma dev` (banco local sem precisar de Docker/instalação — ver seção 6)
- Modelos implementados: `User`, `Campaign`, `CampaignMember`, `Character`, `ChatMessage` (`prisma/schema.prisma`)
- Auth.js v5 (beta) com provider Credentials (email/senha com bcrypt), sessão JWT, config dividida em `src/auth.config.ts` (edge-safe, usado pelo `src/proxy.ts`) e `src/auth.ts` (com Prisma, usado nas rotas)
- Proteção de rotas via `src/proxy.ts` (convenção nova do Next.js 16, substitui o antigo `middleware.ts`)
- Rotas prontas: `/register`, `/login`, `/` (dashboard de campanhas), `/campaigns/new`, `/campaigns/join`, `/campaigns/[id]` (membros, personagens e chat), `/campaigns/[id]/characters/new`, `/campaigns/[id]/characters/[characterId]` (ficha editável)
- Testado manualmente de ponta a ponta no navegador: cadastro → login automático → criar campanha → criar personagem → editar e salvar ficha → enviar/receber mensagens no chat → persistência confirmada após reload

**Fase 1 concluída.**

### Fase 1.5 — Redesenho visual e ficha completa (concluída)

Antes de ir para tempo real, o site foi redesenhado visualmente e a ficha de personagem foi expandida para
cobrir (quase) tudo que está na [ficha oficial de D&D 5E em PT-BR](https://dnd.wizards.com/resources/character-sheets) —
a ficha anterior só tinha atributos, PV, CA e deslocamento.

- [x] Novo design system em `globals.css`: paleta com tema de fantasia (pergaminho claro / taverna escura via
  `prefers-color-scheme`), fonte serifada (Cinzel) para títulos + Inter no corpo, cards, abas, badges, tabelas
- [x] Ficha expandida no `prisma/schema.prisma` (`Character`) com: antecedente, alinhamento, XP, inspiração,
  proficiências de salvaguarda e perícia (18 perícias), PV temporário, dado de vida, sucessos/falhas de
  salvaguarda contra morte, lista de ataques, equipamento + 5 moedas, personalidade (traços/ideais/vínculos/
  fraquezas), aparência física, aliados/organizações, história, tesouros, e conjuração completa (classe,
  atributo, CD, ataque mágico, truques, espaços de magia por círculo 1–9 com lista de magias)
- [x] `src/lib/dnd.ts`: constantes compartilhadas (6 atributos, 18 perícias com seu atributo-base, modificador
  de habilidade, tipos de Ataque/Magia/Espaço de magia)
- [x] Formulário de criação de personagem simplificado (só o essencial); o resto é preenchido depois na ficha completa
- [x] Ficha completa em abas — **Principal** (atributos/salvaguardas/perícias/combate/ataques/equipamento/
  características), **Personalidade**, **Aparência & História**, **Conjuração** — com modificadores de perícia/
  salvaguarda/sabedoria passiva calculados no cliente a partir dos atributos (isso não conflita com a Fase 4:
  ali o objetivo é automatizar o *cálculo do ataque em si*; aqui só mostramos os modificadores derivados que
  qualquer ficha de papel também exige calcular)
- [x] Testado no navegador de ponta a ponta: criar personagem → editar todas as abas (ataques, truques, espaços
  de magia por círculo, traços de personalidade) → salvar → recarregar → tudo persistiu corretamente

Próximo passo: Fase 2 (Socket.IO, presença online, chat em tempo real, rolagem de dados).

### Fase 2 — Tempo real básico
- [ ] Servidor WebSocket (Socket.IO) com rooms por campanha
- [ ] Chat em tempo real
- [ ] Presença online (quem está na sessão agora)
- [ ] Rolagem de dados manual (`/r 1d20+5`) aparecendo pra todos em tempo real

### Fase 3 — Grid e mapa
- [ ] Upload de imagem de mapa + grid configurável
- [ ] Renderizar tokens no canvas (Konva/PixiJS)
- [ ] Arrastar e soltar token, sincronizado em tempo real pra todos
- [ ] Mestre adiciona/remove tokens de NPC/inimigo

### Fase 4 — Ficha inteligente
- [ ] Cálculo automático de ataque/dano a partir dos atributos da ficha
- [ ] Botão de rolagem de teste de perícia/salvamento direto da ficha
- [ ] Inventário (itens, peso, equipar)
- [ ] Lista de magias

### Fase 5 — Ferramentas de mestre
- [ ] Notas de campanha (história, acontecimentos) com visibilidade mestre/jogador
- [ ] Rastreador de iniciativa
- [ ] Biblioteca de NPCs/monstros reutilizáveis
- [ ] Fog of war básico (esconder/revelar áreas do mapa)

### Fase 6 — Polimento (depois de tudo acima funcionar de ponta a ponta)
- [ ] Iluminação dinâmica
- [ ] Áudio ambiente
- [ ] Macros customizados
- [ ] Compêndio de itens/magias/monstros
- [ ] Responsivo para tablet

## 6. Como rodar localmente

```bash
# 1. Instalar dependências (uma vez)
npm install

# 2. Subir o Postgres local do Prisma (deixa rodando em background)
npx prisma dev -d

# 3. Aplicar migrations (só quando o schema mudar)
npx prisma migrate dev

# 4. Rodar o servidor Next.js
npm run dev
```

Abra `http://localhost:3000`. Variáveis de ambiente ficam em `.env` (não commitado): `DATABASE_URL` (aponta pro Postgres local do `prisma dev`) e `AUTH_SECRET`.

O banco local do `npx prisma dev` roda como um processo separado e persiste os dados em disco entre reinícios do `npm run dev` — mas se você reiniciar a máquina ou matar o processo, rode `npx prisma dev -d` de novo antes de `npm run dev`. Use `npx prisma dev ls` para ver se já está rodando.

**Nota sobre produção:** este setup local (`prisma dev`) é só para desenvolvimento. Antes de colocar no ar pros seus amigos, será preciso um Postgres hospedado (Neon, Supabase, Railway ou Prisma Postgres via `npx create-db`) e apontar o `DATABASE_URL` de produção pra ele.

**Se `prisma migrate dev` falhar com `type "X" already exists` na shadow database:** é uma pegadinha do
`prisma dev` local — o banco padrão dele se chama `template1`, que no Postgres é literalmente o template usado
por padrão ao criar qualquer banco novo (inclusive a shadow database que o `migrate dev` cria pra validar).
Se `template1` já tem tabelas nossas, a shadow database nasce "contaminada" com elas e o diff falha. Conserto:
`npx prisma dev rm default --force` (remove o servidor local todo — só perde dados de dev), `npx prisma dev -d`
(recria limpo), e rode `npx prisma migrate dev --name init` **imediatamente**, sem nenhum outro comando de
banco entre um passo e outro.

## 7. Próximos passos imediatos

1. ~~Confirmar a stack e criar o repositório~~ — feito.
2. ~~Construir a Fase 1 completa (auth, campanhas, ficha estática, chat)~~ — feito.
3. ~~Redesenho visual + ficha completa de D&D 5e (Fase 1.5)~~ — feito.
4. Começar a Fase 2: servidor Socket.IO, presença online, chat em tempo real e rolagem de dados (`/r 1d20+5`) compartilhada.
5. Só depois da Fase 2 estar sólida, avançar pro grid/mapa (Fase 3) — é onde a maior parte dos projetos desse tipo trava.

---
*Última atualização: 2026-08-07.*
