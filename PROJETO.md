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
- Chat de texto compartilhado em tempo real, com histórico limitado à sessão
- Rolagem de dados automática vinculada à ficha (ataque, teste de perícia, dano) — clique no botão, já soma os modificadores certos
- Grid/mapa interativo: upload de imagem de mapa, grade quadriculada, arrastar e soltar tokens
- Tokens de jogador e de inimigos/NPCs no grid, sincronizados em tempo real para todos

### 2.2 Ferramentas de mestre
- Área de notas da campanha (história, acontecimentos, anotações privadas do mestre)
- Biblioteca de NPCs/monstros reutilizáveis (stat blocks)
- Rastreador de iniciativa/turnos
- ~~Fog of war / revelar áreas do mapa progressivamente~~ - fora de escopo (decisão do usuário, ver Fase 5)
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

### Fase 2 — Tempo real básico (em andamento, 2026-08-08)

- [x] Custom server (`server.ts`, na raiz): envolve o handler do Next.js num `http.Server` próprio pra
  anexar o Socket.IO na mesma porta (ver `node_modules/next/dist/docs/01-app/02-guides/custom-server.md` -
  essa versão do Next aceita `turbopack: boolean` na factory `next()`, então o dev server continua usando
  Turbopack normalmente). `npm run dev`/`npm run start` agora rodam `tsx server.ts` em vez de `next dev`/
  `next start` diretamente (`cross-env` cuida do `NODE_ENV` de produção entre Windows/Mac/Linux)
- [x] Servidor WebSocket (Socket.IO) com rooms por campanha (`campaign:<id>`) - o cliente entra na room via
  `join-campaign`, o servidor autentica lendo o cookie de sessão do Auth.js (`next-auth/jwt` `getToken`,
  sem precisar de uma segunda rota HTTP) e confirma que o usuário é membro (ou mestre) da campanha antes de
  deixar entrar - nunca confia em quem o cliente diz que é
- [x] `src/lib/socketServer.ts`: guarda a instância do Socket.IO em `globalThis` (mesmo padrão já usado pro
  Prisma Client em `src/lib/prisma.ts`, pra sobreviver a hot-reload do Turbopack em dev) com
  `broadcastCampaignUpdate(campaignId)` - toda rota que já criava `ChatMessage` (mensagens, ataque, magia,
  descanso, rolagem de teste/dado livre, level up) ganhou uma chamada a mais pra avisar a room depois de
  gravar no banco
- [x] `src/components/SessionRealtime.tsx` (cliente): entra na room ao montar a tela de sessão, escuta
  `campaign:update` e chama `router.refresh()` sozinho - qualquer ação de qualquer jogador aparece pra todo
  mundo conectado, sem precisar do botão manual "Atualizar" (que continua existindo como fallback)
- [x] Presença online: o servidor mantém em memória quem está conectado em cada campanha (por usuário, não
  por conexão - duas abas do mesmo jogador contam como uma presença só) e transmite a lista pra room a cada
  entrada/saída; a tela de sessão mostra "Online: Nome1, Nome2" ao lado do link de voltar
- [x] Chat em tempo real e rolagem de dados (ataque/magia/descanso/teste/dado livre) aparecendo pra todos -
  não é um payload de delta customizado por tipo de evento (como o diagrama original da seção 3.4 sugeria);
  é um sinal leve de "tem dado novo" que dispara um `router.refresh()` que já teria o mesmo efeito do botão
  manual - mais simples de manter com Server Components, e como o grupo é pequeno (≤ 6 pessoas) o custo de
  buscar a página de novo a cada evento é irrelevante
- [x] Testado de ponta a ponta: duas abas do navegador na mesma sessão, mensagem de chat enviada numa aba
  aparecendo sozinha na outra (sem clicar em nada), indicador de presença mostrando o nome certo do usuário
  (não confundir com o nome do personagem, que fica em outra parte da barra de ferramentas), `tsc --noEmit`/
  `eslint` limpos
- [x] Decidido não fazer `/r 1d20+5` como comando de texto no chat - a rolagem de dado livre já existe pelo
  painel "Rolar dados" da sessão, e digitar comando não agrega nada que o painel não resolva

### Fase 4.16 — Polimento visual + chat com limite (2026-08-08)
- [x] Checkbox custom no padrão visual do site (`appearance: none` + SVG de check embutido, estados
  `:checked`/`:disabled`/`:focus-visible`), substituindo o checkbox padrão do sistema operacional em todo o
  site (regra global em `input[type="checkbox"]`, com overrides de tamanho onde já existiam)
- [x] Setas de incremento/decremento do `input[type="number"]` redesenhadas no padrão visual do site
  (`::-webkit-inner/outer-spin-button` com SVG de seta embutido, variante clara/escura); Firefox não expõe
  pseudo-elemento pra redesenhar o spinner, então só ficou escondido lá (`-moz-appearance: textfield` -
  segue funcionando via teclado, só não tem o ícone customizado)
- [x] Corrigido o painel de chat da sessão crescer de tamanho conforme acumula mensagem, empurrando a
  página inteira pra exigir scroll - causa raiz era o `.session-layout` (grid) não ter uma altura de linha
  explícita, então a row de conteúdo virava `auto` (cresce com o conteúdo) mesmo tendo altura definida via
  flex ancestor; corrigido com `grid-template-rows: minmax(0, 1fr)`, mantendo o chat com scroll próprio
- [x] Limite de mensagens de chat: `src/lib/chat.ts` centraliza a criação de mensagem (`logChatMessage`,
  usado pelas 6 rotas que geravam `ChatMessage` - mensagens, ataque, magia, descanso, rolagem, level up) e
  apara as mais antigas além de `CHAT_HISTORY_LIMIT` (50) a cada inserção; segue salvo no banco (não é
  puramente em memória, pra não perder tudo num restart/reload do servidor), mas nunca guarda histórico
  além do necessário pra uma sessão de jogo

### Fase 4.17 — Vantagem/desvantagem certa por tipo de magia + upcast expandido (2026-08-08)
- [x] `getSpellCastKind()` em `src/data/dnd5e/spellMechanics.ts` classifica as 361 magias em "attack"
  (conjurador rola ataque de magia - vantagem/desvantagem afeta), "save" (só o alvo testa resistência contra
  a CD - vantagem/desvantagem do conjurador não faz nada) ou "support" (nem ataque nem resistência - também
  não se aplica); derivado direto de `attackType`/`saveAbility`, já presentes em `spellMechanics.ts` desde a
  Fase 4.15 (nenhum dado novo precisou ser coletado); confirmado que os 3 tipos cobrem as 361 magias sem
  sobra (23 attack, 125 save, 213 support) - as 5 magias com ataque e resistência secundária (ex: Praga)
  entram em "attack" porque é a rolagem do conjurador que importa pra vantagem, a resistência é do alvo
- [x] `src/app/api/characters/[id]/cast/route.ts` usa essa classificação pra só rolar d20 de ataque (com
  vantagem/desvantagem) em magias "attack", só mostrar "CD X" em magias "save" e não mostrar CD nem bônus de
  ataque em magias "support" - antes mostrava os dois extras pra qualquer magia, mesmo as de suporte puro
  (Bênção, Orientação) que não usam nenhum dos dois
- [x] `src/data/dnd5e/spellEffects.ts` (upcast automático) expandido de 15 para 36 magias - revisadas todas
  as 99 magias com texto "Em Níveis Superiores" do livro, mantendo só as que escalam em dado simples (mesmo
  tamanho de dado, dano/cura resolvido na conjuração); adicionado campo opcional `flatBonus` só pra
  Desintegrar (10d6 + 40, único caso com bônus fixo somado ao dado); documentado por que as demais ~60 ficam
  de fora (alvo extra/duração/área em vez de dado, dado extra por criatura à parte tipo Mísseis Mágicos, dois
  tipos de dano na mesma magia, escala a cada 2 níveis, dano de "smite" preso a um ataque de arma separado,
  múltiplos modos ou gatilho manual sem dano na conjuração)
- [x] Checkbox de salvaguarda contra morte também no painel flutuante "Ficha" da sessão (antes só existia na
  ficha completa), aparecendo só quando o personagem está a 0 PV; sucesso agora fica verde (`--success`) ao
  marcar, falha continua vermelha (`--danger`)
- [x] Corrigido checkbox do inventário (aba Inventário da ficha) com largura esticada pra 100% da célula da
  tabela - `table.sheet-table input { width: 100% }` não excluía checkboxes; virou
  `input:not([type="checkbox"])`
- [x] Corrigida seta de incremento/decremento do `input[type="number"]` "desaparecendo" depois do último
  clique - Chromium só mostra a seta nativa com opacidade 1 no hover (opacidade 0 em repouso via UA
  stylesheet); redesenhar o `background-image` não sobrescrevia essa opacidade herdada, então a seta
  desaparecia assim que o mouse saía de cima dela; corrigido com `opacity: 1` explícito no pseudo-elemento
- [x] Removido o checkbox "Equip." da tabela de itens do inventário (era um campo `equipped` por item, sem
  nenhum efeito em CA/proficiência) - quem equipa armadura/escudo de fato é a seção "Equipamento" (select de
  armadura + checkbox de escudo, ligados a `equippedArmorName`/`hasShieldEquipped` no personagem, únicos
  campos lidos por `computeArmorClass`/`hasArmorProficiencyPenalty`); campo `equipped` removido por completo
  do tipo `InventoryItem`, do schema de validação e de todo lugar que criava um item novo

### Fase 3 — Grid e mapa (2026-08-08) - concluída

`CampaignImage` (já existia desde a Fase 4.11, com `type: BATTLE_GRID | DISPLAY`) virou também a
entidade de "mapa" - evita um model `Map` redundante só pra guardar imagem+config de novo.

- [x] Upload de arquivo de verdade (`POST /api/campaigns/[id]/images/upload`, `request.formData()`
  nativo do Next.js, sem lib de multipart): valida mimetype (PNG/JPEG/WEBP/GIF) e tamanho (máx.
  10MB), salva em `public/uploads/campaign-images/` com nome gerado por `randomUUID()` (nunca usa o
  nome original, evita path traversal), servido de graça por estar em `public/` (mesmo esquema de
  acesso do fluxo por URL antigo - sem controle extra). `public/uploads/` entra no `.gitignore`. A
  rota antiga por URL (JSON) continua existindo no backend, só não fica mais exposta na UI -
  `CampaignMasterPanel` trocou o campo de URL por `<input type="file">` + campos de Colunas/Linhas
  (só quando o tipo é Grid de Batalha)
- [x] `CampaignImage` ganhou `gridColumns`/`gridRows` (default 20x20, só relevante em
  `BATTLE_GRID`); `Campaign` ganhou `activeMapImageId` (mapa selecionado pra sessão agora, null até
  o mestre escolher) e novo model `Token` (mapImageId, characterId OU label+color pra NPC/inimigo,
  posição em célula de grid - inteiro, não pixel, fiel ao movimento por quadrado de D&D)
- [x] `src/components/SessionMap.tsx` (via `react-konva`/Konva): mede o container com
  `ResizeObserver`, desenha a imagem do mapa + linhas de grid (célula = tamanho natural da imagem
  ÷ colunas/linhas) + um `Circle` por token (cor do NPC ou azul pro personagem, inicial do nome).
  Konva toca `window` na montagem - só existe no cliente; como `ssr:false` do `next/dynamic` não é
  permitido direto num Server Component (regra do Next.js 16, ver
  `node_modules/next/dist/docs/01-app/02-guides/lazy-loading.md`), o carregamento passa por um
  wrapper `"use client"` dedicado (`SessionMapLoader.tsx`)
- [x] Arrastar token sincronizado em tempo real sem sobrecarregar o sinal pesado `campaign:update`
  (que dispara `router.refresh()` da página inteira - inaceitável por frame de drag): durante o
  arraste, cada frame emite `token:move` (posição em pixel) por WebSocket, o servidor só
  re-transmite pra room (sem tocar no banco, valida que o socket já está naquela campanha) e quem
  mais estiver vendo a tela atualiza a posição local do token direto, sem re-render de página; no
  fim do arraste, a posição já ajustada pra célula de grid mais próxima é persistida via
  `PATCH /api/tokens/[id]`, que aí sim dispara `broadcastCampaignUpdate` - checkpoint único por
  arraste, exatamente o padrão de "deltas rápidos durante a interação + persistência no fim" que a
  seção 3.4 deste documento sempre descreveu
- [x] Permissão de mover token: mestre pode mover qualquer um; jogador só move o token cujo
  personagem é dele (mesmo padrão `canAct` já usado em ataque/magia/descanso/rolagem) - token vira
  `draggable` no Konva só quando a permissão permite, então quem não pode nem consegue tentar
  arrastar
- [x] Painel flutuante "Mapa" (`SessionMapControls.tsx`, só mestre, reaproveita `FloatingPanel`):
  select de mapa ativo, lista de personagens da campanha ainda não colocados no mapa com botão "+",
  campo de nome + paleta de 6 cores fixas pra NPC/inimigo, e lista dos tokens no mapa com botão "×"
  pra remover (`POST`/`DELETE /api/tokens`, só mestre)
- [x] Migration `add_tokens_and_map` - dessa vez o bug documentado do `template1` contaminado (seção
  6) não sumiu nem com `prisma dev rm default --force` + recriar (o "reset" não estava limpando os
  dados de fato, só as linhas - as tabelas/tipos continuavam existindo, contaminando também a shadow
  database do `migrate dev`); contornado com `prisma db push` (aplica o schema direto, sem shadow
  database) seguido de um migration SQL escrito à mão (conferido contra o padrão exato das
  migrations geradas antes) e `prisma migrate resolve --applied` pra manter o histórico de
  migrations consistente sem precisar re-executar nada
- [x] Testado de ponta a ponta: upload real de PNG (arquivo confirmado em disco + linha no banco),
  seleção de mapa ativo refletindo no `<select>` e no banco, mapa e grid renderizando no canvas (2
  layers Konva confirmadas no DOM), token de NPC criado pelo painel aparecendo na lista e no mapa,
  `PATCH` de posição persistindo célula de grid corretamente, `tsc --noEmit`/`eslint` limpos o tempo
  todo. **Não testado nesta rodada** (limitação da ferramenta de navegador usada pra verificação,
  sem captura de tela nem simulação de arrastar-e-soltar disponível nesta sessão): o arraste em si
  pelo mouse e a retransmissão ao vivo do `token:move` entre duas abas - a lógica do servidor
  (`server.ts`) e do componente foi revisada com cuidado e segue o mesmo padrão já comprovado de
  outros eventos Socket.IO do projeto, mas vale um teste manual rápido arrastando um token com duas
  abas abertas antes de confiar 100% nisso em uma sessão de jogo real

### Fase 3.5 — Modos de sessão (batalha/narrativa), iniciativa/turnos e itens com imagem (2026-08-08) - concluída

Pedido do usuário: a tela de sessão precisava de dois modos explícitos (batalha com grid/tokens/combate
e narrativa com imagem de cena em tela cheia) e uma forma do mestre mandar item com imagem (ex: um
bilhete) direto pro inventário de um jogador específico.

- [x] `Campaign` ganhou `mode` (enum `SessionMode`: `BATTLE`/`NARRATIVE`, default `BATTLE`),
  `activeDisplayImageId` (espelha `activeMapImageId`, mas só aceita imagem `type: DISPLAY`) e
  `combatState` (JSON solto - `{ round, currentIndex, order: [{tokenId, name, initiative}] }` -,
  mesmo estilo já usado em `attributes`/`inventory`/`spellSlots` do `Character`, por ser estado
  efêmero de sessão ao vivo, não histórico). `InventoryItem` ganhou `imageUrl?` opcional
- [x] Bug real encontrado e corrigido: `PATCH /api/campaigns/[id]` nunca chamava
  `broadcastCampaignUpdate` - trocar o mapa ativo só atualizava a tela de quem mexeu (via seu
  próprio `router.refresh()`), os outros jogadores não recebiam o evento `campaign:update` nenhum.
  Agora todo `PATCH` de campanha (mudar mapa, modo, imagem narrativa) propaga ao vivo pra todo mundo
  na room - confirmado com duas abas: mudar de Batalha pra Narrativa numa aba reflete na outra sem
  F5 manual
- [x] `SessionMapControls.tsx` virou o painel "Cena" (mesmo ícone/arquivo): toggle Batalha/Narrativa
  no topo; em Narrativa mostra um `<select>` das imagens `DISPLAY` da campanha; em Batalha mantém o
  select de mapa + tokens de sempre, mais a nova seção "Combate" (rolar iniciativa/rerolar, próximo
  turno, encerrar combate)
- [x] `POST /api/campaigns/[id]/combat` (`start`/`next`/`end`, só mestre): `start` rola iniciativa
  pra cada token do mapa ativo com `rollDie(20)` (`src/lib/dice.ts`) + `abilityModifier(dex)`
  (`src/lib/dnd.ts`) pra tokens de personagem (NPC não tem atributo guardado, rola só o d20 puro),
  ordena decrescente; `next` avança o índice e, ao passar do fim, zera e incrementa a rodada; trocar
  de mapa ativo (`activeMapImageId` diferente) reseta `combatState` pra não deixar ordem de turno
  referenciando token de outro mapa
- [x] `SessionTurnTracker.tsx` (novo, leitura pura): barra acima do mapa mostrando "Rodada N" + a
  ordem de iniciativa em pills, destacando quem joga agora - visível pra todo mundo, sem controles.
  `SessionMap.tsx` ganhou `activeTokenId`: o token da vez ganha um anel dourado extra no canvas
- [x] `POST /api/characters/[id]/inventory/gift` (novo, só mestre): recebe `FormData` (nome,
  quantidade, peso, categoria, arquivo de imagem opcional - mesma validação de mimetype/tamanho e
  mesmo padrão de nome via `randomUUID()` do upload de imagem de campanha, salvando em
  `public/uploads/item-images/`), busca o inventário **fresco do banco** (não confia em array vindo
  do client, pra não pisar em edição concorrente do próprio jogador na ficha) e faz append do item
- [x] `SessionGiftControls.tsx` (novo painel "Mandar item", só mestre): escolhe personagem-alvo,
  nome, quantidade/peso/categoria, imagem opcional, `POST` pra rota de presente
- [x] `ImageLightbox.tsx` (novo, reutilizável): clique numa miniatura de item (`.inventory-item-thumb`,
  28px) abre a imagem em overlay de tela cheia, fecha ao clicar fora - usado tanto na aba Inventário
  da ficha (`CharacterSheetForm.tsx`) quanto no painel de inventário da sessão
  (`SessionCharacterActions.tsx`)
- [x] Migration `add_session_modes_and_combat` - mesmo bug do `template1` contaminado da Fase 3
  apareceu de novo (`migrate dev` falhou com `type "CampaignRole" already exists` na shadow
  database); mesmo contorno: `prisma db push` + migration SQL escrita à mão + `migrate resolve
  --applied`
- [x] Testado de ponta a ponta pelo navegador (com fallback pra `fetch()` autenticado direto quando a
  ferramenta de navegador não suporta upload de arquivo nem captura de tela nesta sessão, igual na
  Fase 3): alternar Batalha/Narrativa, escolher imagem narrativa e ver renderizar em tela cheia,
  rolar iniciativa com token de NPC, avançar turno até a rodada incrementar, encerrar combate, mandar
  um item com imagem pra um personagem e confirmar que aparece tanto na ficha quanto no painel de
  inventário da sessão com a miniatura clicável abrindo o lightbox, e confirmado com duas abas que a
  troca de modo se propaga ao vivo (validando a correção do `broadcastCampaignUpdate`).
  `tsc --noEmit`/`eslint` limpos o tempo todo

### Fase 3.6 — Separar o servidor de socket pra rodar em produção (2026-08-08) - concluída

Motivação: o app foi pro GitHub e o projeto foi criado na Vercel, mas a Vercel não executa servidor
customizado (`server.ts`) - ela builda com `next build` e serve via função serverless. Sem separar,
chat ao vivo, presença online, arraste de token e todo `campaign:update` parariam de funcionar assim
que o app fosse pro ar. Decisão do usuário: Next.js + banco (Neon) na Vercel; o servidor de Socket.IO
roda localmente no PC do usuário durante as sessões, exposto via `cloudflared tunnel --url` (túnel
anônimo, sem custo, mas com URL nova a cada execução - ver seção 6.1 pra rotina completa).

- [x] Autenticação do socket parou de depender de cookie (só funcionava por app e socket serem o
  mesmo domínio). Novo fluxo, igual em dev e produção: cliente busca `GET /api/socket-token?campaignId=`
  (rota Next.js, confere pertencimento à campanha, já existia essa checagem só que inline no
  `server.ts`) que devolve um JWT de 5 min assinado com `AUTH_SECRET` via `jose` (`src/lib/socketAuth.ts`,
  já era dependência transitiva do `next-auth` v5); o socket manda esse token no `join-campaign` em
  vez do `campaignId` cru
- [x] `src/lib/socketRuntime.ts` (novo) - extraiu de dentro do `server.ts` toda a lógica de conexão
  (presença, `join-campaign` via token, relay de `token:move`, `disconnect`), agora compartilhada
  entre `server.ts` (dev) e `socket-server.ts` (novo, entrypoint só de Socket.IO, sem Next.js nem
  Prisma - roda localmente em produção)
- [x] `broadcastCampaignUpdate` (`src/lib/socketServer.ts`) virou `async` e passou a ramificar: se
  `SOCKET_SERVER_URL` estiver setada (produção), vira um `POST /internal/broadcast` autenticado por
  `INTERNAL_API_SECRET`; sem essa variável (dev), continua chamando `getIO()` direto, como sempre foi.
  Os 9 pontos que chamavam essa função sem `await` ganharam `await` - importante em ambiente
  serverless, onde a função da Vercel pode congelar logo depois de responder, então esse aviso precisa
  terminar antes da resposta, não depois
- [x] `socket-server.ts` não toca no banco - pertencimento à campanha já foi conferido na hora de
  emitir o token (que roda na Vercel, com acesso ao Prisma/Neon); o processo local só confere
  assinatura/validade do token, então não precisa de `DATABASE_URL` nem `@prisma/client`
- [x] `scripts/update-socket-url.ps1` (novo) - recebe a URL do túnel gerada pelo `cloudflared`,
  atualiza `NEXT_PUBLIC_SOCKET_URL`/`SOCKET_SERVER_URL` na Vercel via `vercel env` e dispara
  `vercel --prod` (obrigatório porque variável `NEXT_PUBLIC_*` fica fixada no build, não é lida em
  runtime - ver `node_modules/next/dist/docs/01-app/02-guides/environment-variables.md`)
- [x] Testado: dev local (`npm run dev`) sem nenhuma variável nova continua idêntico - chat, presença
  e `campaign:update` funcionando ao vivo entre duas abas, confirmando que o token novo em
  `/api/socket-token` não quebrou nada do fluxo já validado antes. `tsc --noEmit`/`eslint` limpos.
  **Não testado nesta rodada** (depende de infraestrutura do usuário - `cloudflared` instalado,
  Vercel CLI logado): a rotina completa de produção com o túnel de verdade. Passo a passo em 6.1.

### Fase 3.7 — Cloudflare R2 pra upload de imagem em produção (2026-08-08) - concluída

Motivação: `public/uploads/` (mapas, imagens de cena, imagens de item presenteadas) funciona em dev,
mas o filesystem da Vercel é efêmero - qualquer arquivo gravado lá some no próximo deploy/cold start.
Decisão do usuário: dev continua salvando em disco (sem mudança nenhuma); só produção usa R2.

- [x] `src/lib/storage.ts` (novo) - `validateImageFile()` (mimetype/tamanho, extraído das duas rotas
  de upload que tinham essa validação duplicada) e `saveUploadedImage()`, que decide entre disco
  (`process.env.NODE_ENV !== "production"`) e R2 num lugar só
- [x] `src/lib/r2.ts` (novo) - `uploadToR2()` via `@aws-sdk/client-s3` (API S3-compatível do R2,
  `region: "auto"`, endpoint `https://<R2_ACCOUNT_ID>.r2.cloudflarestorage.com`). Cliente só é
  construído na hora do upload (não no topo do módulo), pra não exigir as credenciais em ambientes
  que nunca sobem imagem de verdade
- [x] `src/app/api/campaigns/[id]/images/upload/route.ts` e
  `src/app/api/characters/[id]/inventory/gift/route.ts` passaram a usar `storage.ts` em vez de
  `mkdir`/`writeFile` inline - tira a duplicação de validação que existia entre as duas rotas
- [x] `.env.example` (novo, substituiu o antigo `.env.socket.example`) documenta todas as variáveis
  do projeto num lugar só, deixando claro quais são só-produção: `R2_ACCOUNT_ID`,
  `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET_NAME`, `R2_PUBLIC_URL_BASE`. `.gitignore`
  ajustado (`!.env*.example`) pra esses modelos ficarem commitados mesmo com `.env*` ignorado
- [x] Testado: `npm run dev` sem nenhuma credencial de R2 configurada continua salvando em
  `public/uploads/` normalmente (upload de imagem de campanha e de item testados de ponta a ponta,
  arquivo confirmado em disco) - confirma que o branch por `NODE_ENV` não quebrou o fluxo de dev.
  `tsc --noEmit`/`eslint` limpos. **Não testado nesta rodada**: o caminho de produção de verdade
  (subir pro R2), porque depende do usuário ter criado o bucket e as credenciais - só a lógica e o
  fallback de dev foram verificados.

### Fase 3.8 — Alcance/área/alvo de armas e magias no grid (2026-08-09) - concluída

Consumiu a base de dados parametrizada na Fase 4.15 (alcance de arma em metros, alcance/tipo de alvo
de magia), até então desconectada de qualquer tela. Escopo consciente: só ataque/magia de alvo único
(`targetType`: `single-creature`/`single-object`/`single-creature-or-object`) - área de efeito,
múltiplos alvos e o alcance alternativo de arremesso (`thrownRange`) ficam pra depois.

- [x] `src/lib/gridDistance.ts` (novo) - 1 quadrado de grid = 1,5 m (conversão que o catálogo já usa,
  conferida batendo `RaceDefinition.speed` com o padrão de `Character.speed`), distância entre
  tokens pela regra "5-5-5" do D&D 5e (`Math.max(|dx|, |dy|) * 1.5`)
- [x] `POST /api/characters/[id]/attack` e `.../cast` ganharam `targetTokenId` opcional - servidor
  busca os dois tokens no banco e recalcula a distância ele mesmo (nunca confia em nada vindo do
  client, mesmo padrão que a desvantagem de proficiência de armadura já seguia). Arma: dentro do
  alcance normal funciona igual a hoje; entre normal e longo força desvantagem (combinada via OU com
  a desvantagem de armadura já existente); além do alcance máximo rejeita com 400 sem rolar dado
  nenhum. Magia: só valida quando o alvo é único e o alcance é numérico (`"distancia"`) ou de toque
  (`"toque"` = 1,5 m) - as demais (pessoal/visão/ilimitado/especial, ou de área/múltiplos alvos) não
  validam nada, igual a hoje. Nome do alvo passou a aparecer na mensagem de chat e no `metadata`
- [x] `SessionCharacterActions.tsx` ganhou prop `mapTokens` (passada por `session/page.tsx` só
  quando `campaign.mode === "BATTLE"`) - campo "Alvo" nos painéis de Ataque e Magias com a distância
  calculada em tempo real; cada arma no painel de Ataque mostra a distância até o alvo escolhido e
  se está em alcance longo/fora de alcance, com o botão "Atacar" desabilitado quando fora de alcance
- [x] Testado de ponta a ponta com um mapa de batalha e três tokens (personagem + 2 NPCs a
  distâncias diferentes): seletor de alvo mostrando distância certa, ataque num alvo adjacente sem
  penalidade, ataque num alvo em alcance longo aplicando desvantagem automaticamente (confirmado na
  rolagem e na mensagem de chat), ataque num alvo fora de alcance rejeitado tanto pela UI (botão
  desabilitado) quanto direto na API (bypassando a UI, confirma que a validação é do servidor, não
  só decoração de tela), conjuração dentro e fora do alcance da magia, e o caso de regressão sem
  alvo selecionado funcionando idêntico a antes. `tsc --noEmit`/`eslint` limpos
- [x] Correção pedida pelo usuário: `SessionMap.tsx` calculava `cellWidth`/`cellHeight` separados
  (largura da imagem ÷ colunas, altura ÷ linhas), então uma imagem com proporção diferente da
  configuração de colunas×linhas saía com célula retangular, não quadrada (a distância em metros não
  era afetada, é calculada em coordenada de grid, não pixel - só o desenho ficava errado). Virou um
  único `cellSize = Math.min(largura/colunas, altura/linhas)`, usado em todo o arquivo (raio/texto do
  token, linhas do grid, snap de arraste) - garante quadrado de verdade sempre, mesmo que sobre uma
  margem fina de um lado quando a imagem não bate exatamente com colunas×linhas. Perguntei também se
  fazia sentido trocar 1 quadrado de 1,5 m pra 1 m (deixaria os números de distância sempre
  inteiros), mas o usuário decidiu manter 1,5 m - é a conversão de "1 quadrado = 5 pés" que os dados
  de alcance da Fase 4.15 já assumem, trocar não simplificaria a fórmula (mesma conta, só o valor da
  constante muda) e desalinharia dos alcances já extraídos do livro. Testado forçando uma imagem
  800×400 com grid 20×20 configurado: antes ficaria 40×20px por célula (esticada), depois do fix saiu
  20×20px exato (confirmado inspecionando a geometria das linhas do Konva em tempo de execução)

### Fase 3.9 — Arremesso, área e múltiplos alvos (2026-08-09) - concluída

Terminou o que a Fase 3.8 deixou de fora de propósito: alcance alternativo de arremesso
(`thrownRange`), magia de área (só formas sem direção - esfera/cubo/cilindro) e magia de múltiplos
alvos. Destaque visual de "quem está no alcance" desenhado no mapa continua fora do escopo (é
cosmético, não lógica de ataque/magia).

- [x] `POST /api/characters/[id]/attack` ganhou `thrown: boolean` - quando marcado e a arma tem
  `thrownRange` (ex: Adaga - corpo-a-corpo a 1,5 m OU arremessada a 6/18 m), a checagem de
  alcance/desvantagem usa `thrownRange` em vez de `range`; marcado numa arma sem `thrownRange`
  rejeita com 400. Sem essa opção, arma continua usando `range` normal, igual sempre foi
- [x] `POST /api/characters/[id]/cast` trocou `targetTokenId` por `targetTokenIds: string[]` -
  branch por `getSpellMechanics(spellName)?.targetType`: alvo único continua igual (primeiro id);
  `"area"` com forma `esfera`/`cubo`/`cilindro` (as únicas sem direção) trata o primeiro id como
  **centro** da área, busca todos os tokens do mesmo mapa e mantém os que caem dentro do raio
  (`size` pra esfera/cilindro, `size / 2` pra cubo - distância Chebyshev ≤ metade do lado já
  descreve um quadrado exato, encaixe natural com a regra "5-5-5" já usada); `multiple-creatures`
  valida cada id (até `maxTargets`) contra o alcance, igual a alvo único, só que em lista. `cone` e
  `linha` (dependem de direção, não só de um ponto) continuam sem validação, igual sempre foi.
  `metadata.targetName` virou `targetNames: string[]`, unidos com ", " na mensagem de chat
- [x] `SessionCharacterActions.tsx`: painel de Ataque ganhou checkbox "Arremessar" por arma (só
  aparece nas que têm `thrownRange`), com o texto de distância/alcance reagindo a qual range está
  ativo; painel de Magias trocou o `<select>` de alvo único por uma lista de checkbox (mesmo texto
  de distância de antes) - o mesmo controle serve pra alvo único, origem de área e múltiplos alvos,
  o servidor decide o que fazer com a lista de acordo com a magia escolhida
- [x] Testado de ponta a ponta: Adaga rejeitada em alcance corpo-a-corpo (1,5 m) contra alvo a
  7,5 m, aceita com desvantagem de alcance longo ao marcar "Arremessar" (thrownRange 6/18);
  Bola de Fogo (esfera, raio 6 m) centrada num token acertando os 2 tokens dentro do raio e
  ignorando corretamente um token a 10,5 m (fora); Ajuda (até 3 alvos, alcance 9 m) aceitando 2
  alvos dentro do alcance e rejeitando quando um dos alvos marcados está fora; fluxo completo pela
  UI de verdade (marcar checkbox de alvo + clicar Conjurar) reproduzindo o mesmo resultado dos
  testes diretos na API. `tsc --noEmit`/`eslint` limpos

### Fase 3.10 — Mirar ataque/magia direto no mapa (2026-08-09) - concluída

Pedido do usuário: em vez de escolher alvo numa lista/`<select>` no painel, clicar em "Atacar"/
"Conjurar" deveria trocar o cursor por uma espada/magia, passar o mouse sobre um inimigo no mapa
mostra se está no alcance (contorno verde/vermelho + texto perto do cursor), e clicar nele executa
a ação. Pra magia de área, passar o mouse sobre um alvo em potencial mostra a área desenhada e
destaca em verde quem seria atingido.

- [x] `src/components/SessionTargetingContext.tsx` (novo) - `SessionTargetingProvider`/
  `useSessionTargeting()`, estado só local do navegador (não sincroniza por socket - só o
  resultado final do ataque/magia precisa aparecer pra todo mundo, e isso já acontece pelo
  `broadcastCampaignUpdate` que as rotas já disparam). `confirmTarget` centraliza o mesmo `fetch`
  que `SessionCharacterActions` já fazia, reaproveitado tanto pelo clique no mapa quanto (indireta
  mente) pelo fluxo antigo
- [x] `session/page.tsx` envolve a página inteira no Provider, resolvendo o problema de
  `SessionMap` e `SessionCharacterActions` serem componentes irmãos sem estado em comum
- [x] `SessionCharacterActions.tsx`: quando o personagem tem token no mapa ativo, "Atacar" (arma) e
  "Conjurar" (magia de alvo único ou de área esfera/cubo/cilindro) chamam
  `startAttackTargeting`/`startCastTargeting` e fecham o painel, em vez de disparar a ação na hora.
  O `<select>` de alvo único do painel de Ataque virou desnecessário e foi removido (só existia
  quando havia token no mapa, exatamente a condição que agora sempre vira mira no mapa); a lista de
  checkbox do painel de Magias continua existindo só pra magia de múltiplos alvos, que não entrou
  no escopo desta rodada
- [x] `SessionMap.tsx` ganhou a parte visual: cursor nativo escondido (`cursor: none`) enquanto
  mirando, um `<div>` HTML flutuante seguindo o mouse com o ícone de espada/magia
  (`SessionIcons.tsx`) e borda verde/vermelha/cinza + texto curto; hover em cada token recalcula a
  distância com `gridDistanceMeters` (já existia) contra o alcance da arma/magia (mesma lógica das
  rotas de ataque/conjuração); pra magia de área desenha uma prévia semitransparente (círculo pra
  esfera/cilindro, quadrado pra cubo) centrada no token sob o mouse e destaca em verde todo mundo
  dentro do raio; clique confirma via `confirmTarget`. Esc cancela a qualquer momento. Tokens não
  ficam mais arrastáveis enquanto mirando, pra não confundir clique-pra-mirar com clique-pra-arrastar
- [x] Testado: `tsc --noEmit`/`eslint` limpos; confirmado que clicar em "Atacar"/"Conjurar" ativa a
  mira corretamente (painel fecha, cursor nativo some, `<div>` flutuante aparece) e que Esc cancela
  (cursor volta ao normal, `<div>` some) - ambos verificados disparando os eventos reais (clique,
  `keydown`) e inspecionando o DOM resultante. **Não testado nesta rodada** (mesma limitação já
  registrada na Fase 3 pro arraste de token): o hover/clique de verdade em cima de um token do
  Konva não responde a eventos de mouse simulados via JavaScript nesta ferramenta de navegador
  (testei `mousemove`/`pointermove` em vários alvos - canvas, wrapper do Konva - sem sucesso), e
  captura de tela/mouse nativo não está disponível nesta sessão pra simular de outro jeito. A
  lógica de alcance/área foi revisada com cuidado e reaproveita exatamente o que já foi testado nas
  Fases 3.8/3.9 (mesmas funções, mesmas regras), mas vale testar manualmente passando o mouse sobre
  os inimigos numa sessão de verdade antes de confiar 100% no feedback visual

### Fase 3.11 — Seis ajustes de teste real: chat, select, magia de área própria, cancelar com botão direito, alinhamento do mapa, fundo borrado (2026-08-09) - concluída

Lista de 6 ajustes vindos de teste real da sessão pelo usuário (bugs e refinamentos de UX que só
apareceriam usando a Fase 3.10 de verdade, algo que eu não conseguia testar sozinho por limitação
da ferramenta de navegador).

- [x] `ChatBox.tsx`: painel de mensagens ganhou `ref` + `useEffect` que faz `scrollTop =
  scrollHeight` sempre que a última mensagem mudar - rola sozinho pra mensagem mais nova
- [x] `globals.css`: `select.input:focus`/`:focus-within` unificado pra usar exatamente o mesmo
  `outline: 2px solid var(--accent); outline-offset: 1px` que `.input:focus` já usava (antes o
  select tinha `box-shadow` num estilo diferente, deixando o contorno nativo do navegador
  aparecer por baixo em alguns temas de SO)
- [x] Magia de área centrada no próprio conjurador (`rangeType: "pessoal"`, ex: Onda Trovejante)
  agora funciona: `SessionMap.tsx` ganhou o conceito de `areaOriginMode: "hover" | "self"` -
  "hover" é o comportamento antigo (escolher um token-alvo como centro, ex: Bola de Fogo,
  `rangeType: "distancia"`), "self" mostra a prévia da área direto centrada no próprio token ao
  entrar em mira (sem precisar passar o mouse em nada) e qualquer clique no mapa confirma a
  conjuração. `POST /api/characters/[id]/cast` ganhou o mesmo branch pra `rangeType === "pessoal"`,
  sem checagem de distância (a área sempre nasce no próprio conjurador)
- [x] Botão direito cancela a mira: `onContextMenu` no `Stage` chama `preventDefault()` (não abre o
  menu do navegador) e `cancelTargeting()`. Esc continua funcionando também, só o texto do cursor
  flutuante que passou a anunciar "botão direito cancela" em vez de "Esc cancela"
- [x] Suspeita de desalinhamento entre grid/token e posição real de clique quando a imagem do mapa
  não tem a mesma proporção do grid configurado: `Stage` ganhou `x`/`y` calculados
  (`stageX`/`stageY`) pra centralizar o conteúdo escalado dentro da caixa disponível, em vez de
  ficar grudado no canto superior esquerdo. Por ser deslocamento do `Stage` inteiro (não cálculo
  manual por elemento), Konva ajusta desenho e detecção de clique/hover juntos automaticamente -
  esse é meu palpite mais concreto pro bug relatado, mas não é uma causa-raiz 100% confirmada
  (mesma limitação de mouse simulado abaixo)
- [x] Fundo desfocado (`object-fit: cover` + `blur(24px)` + leve `scale(1.1)`, atrás do conteúdo
  principal via ordem no DOM) nas duas telas onde uma imagem pode sobrar espaço vazio: mapa de
  batalha (`SessionMap.tsx`, atrás do `Stage`) e imagem de narrativa (`session/page.tsx`,
  `.session-display-image`, que ganhou duas `<img>` - `-backdrop` e `-foreground` - em vez de uma só)
- [x] Testado: `tsc --noEmit`/`eslint` limpos. No navegador, com clique real (não só evento
  simulado) trazendo foco de verdade pra aba - descobri nesta rodada que `document.hasFocus()`
  precisa ser `true` pra `:focus` bater em `getComputedStyle`, então usei clique real + Tab pra
  navegar entre campos: confirmei que `<select>` focado mostra exatamente `outline: 2px solid
  rgb(122, 31, 31)` (mesma cor/largura/offset do `<input>` de texto ao lado). Enviei mensagem nova
  no chat e confirmei `scrollTop + clientHeight === scrollHeight` depois do refresh (rolou sozinho
  até o fim). Inspecionei o DOM do mapa de batalha e confirmei que o `<img class="session-map-
  backdrop">` existe com `object-fit: cover; filter: blur(24px) brightness(0.6); transform:
  scale(1.1)` computados corretamente atrás do canvas do Konva. **Não testado nesta rodada** (mesma
  limitação já registrada na Fase 3.10): hover/clique de verdade em cima de um token do Konva não
  responde a eventos de mouse simulados via JavaScript nesta ferramenta, então não deu pra
  confirmar ao vivo a prévia de área da Onda Trovejante, o cancelamento com botão direito, nem se
  o alinhamento clique-vs-token realmente ficou certo com uma imagem de proporção bem diferente do
  grid (o mapa usado no teste já tinha proporção igual ao container, então o deslocamento
  `stageX`/`stageY` calculado foi 0 - não é um caso de teste forte pra essa correção específica).
  Vale confirmar manualmente numa sessão de verdade, em especial testar com uma imagem de mapa que
  não bata com a proporção do grid configurado.

### Fase 3.12 — Investigação a fundo dos 2 bugs que sobraram da Fase 3.11 (2026-08-09) - concluída

O usuário testou a Fase 3.11 e relatou que dois dos seis itens continuavam quebrados: Onda
Trovejante ainda conjurava sozinha ao clicar em "Conjurar" (sem mostrar prévia nem esperar um
segundo clique), e o ataque continuava com a posição de clique errada. Dessa vez, em vez de só
revisar o código, criei uma conta e campanha de teste descartáveis (via UI real + algumas
chamadas diretas à API REST do próprio app, autenticado no navegador - sem tocar em nenhum dado
do usuário real) pra reproduzir os dois bugs ao vivo.

- [x] **Onda Trovejante**: reproduzido do zero (personagem Mago nível 1 com a magia preparada,
  token próprio + token de goblin no grid) - clicar em "Conjurar" **não conjura mais sozinho**:
  entra em modo de mira (cursor nativo some, ícone flutuante aparece), a prévia da área (um
  quadrado verde no grid, do tamanho certo do cubo de 4,5m) já aparece centrada no próprio
  personagem sem precisar de nenhum hover, e um clique em qualquer lugar do mapa conjura de
  verdade (confirmado via rede: `POST /api/characters/.../cast` só dispara nesse clique, nunca no
  clique do botão `"Conjurar"`) - o efeito, os alvos atingidos (o próprio + o goblin adjacente) e o
  dano saíram certos no chat. Ou seja, esse bug **não reproduziu** com o código atual - a suspeita
  mais forte é que o relato do usuário foi contra uma versão desatualizada (servidor de
  desenvolvimento sem pegar o HMR mais recente, ou teste antes da Fase 3.11 realmente estar no ar)
- [x] **Alinhamento do clique no ataque - causa raiz encontrada e corrigida de verdade dessa vez**:
  ao investigar o `<Stage x={stageX} y={stageY}>` que eu tinha adicionado na Fase 3.11 pra
  centralizar o mapa, descobri (inspecionando o Konva por dentro, via `stage.getIntersection()`
  contra `shape.intersects()` no mesmo ponto) que passar `x`/`y` direto nas props do `Stage`
  deixa o canvas de detecção de clique (hit canvas) do Konva fora de sincronia com o canvas visível
  - a forma confirma "esse ponto está dentro de mim" mas o `Stage` não encontra ela ali. Corrigido
  substituindo o deslocamento de centralização por um `<div>` HTML normal ao redor do `Stage`
  (`position:absolute; left/top` calculados), com o próprio `Stage` sempre nascendo em `x=0,y=0` e
  só usando `scaleX`/`scaleY` - assim a centralização vira posicionamento comum de DOM (que o
  navegador sempre acerta) em vez de mexer no sistema de coordenadas interno do Konva
- [x] Também corrigido, nessa mesma investigação: o cursor flutuante de mira (`.session-target-
  cursor`) tinha `transform: translate(14px, 14px)`, ou seja, o ícone visível (espada/estrela)
  ficava desenhado 14px pra baixo/direita da posição real do mouse (nativo escondido via
  `cursor:none`) - o jogador mira pelo que VÊ (o ícone), mas quem decide o que está "sob o mouse"
  é a posição real, 14px mais acima/esquerda. Trocado pra `translate(-17px,-17px)` (metade do
  tamanho do ícone de 34px), centralizando o ícone exatamente em cima do ponto real - isso pode ter
  contribuído tanto quanto (ou mais que) o bug do `Stage x/y` pro sintoma relatado ("preciso
  clicar em outro lugar que não o inimigo")
- [x] Testado ao vivo (não só código): usando clique/hover reais via automação do navegador (não
  eventos JS sintéticos), consegui confirmar 100% o fluxo completo da Onda Trovejante (clique no
  botão → mira → prévia → clique no mapa → conjuração/dano corretos) e o alinhamento entre
  render e Stage após a correção. **Uma limitação nova, mais específica, ficou clara nessa
  investigação**: hover sobre um token específico (`onMouseEnter`/`onMouseLeave` do Konva, usado
  pra alvo único tipo ataque corpo-a-corpo) não dispara de forma confiável nesta ferramenta de
  automação de navegador, mesmo com clique/hover "de verdade" (via CDP, não só JS) - o hit canvas
  do Konva por trás de cada forma simplesmente não é redesenhado a tempo do teste, algo que forcei
  manualmente via `layer.drawHit()` só pra depuração. Isso é consistente com a limitação já
  registrada nas Fases 3/3.10 (Konva não responde bem a interação simulada aqui), agora com mais
  detalhe técnico: é especificamente a sincronização do hit canvas por forma que falha, não o
  `Stage` como um todo (o clique de confirmação em modo "self", que não depende de hover em cima
  de um token específico, funcionou perfeitamente). Ou seja, **o alinhamento hover-em-cima-do-
  inimigo continua sem confirmação 100% ao vivo**, mas as duas causas mais prováveis e concretas
  (Stage x/y dessincronizando o hit canvas, cursor visual desalinhado do mouse real) foram
  encontradas com evidência técnica direta e corrigidas - vale confirmar numa sessão de verdade.
- [x] Conta, campanha, personagem e imagens de teste usados nessa investigação ficaram isolados
  (conta `debug-tester@example.com`, sem relação com nenhuma campanha real do usuário) - não
  precisam de limpeza, mas também não foram removidos.

### Fase 3.13 — Causa raiz de verdade: hover/clique por-forma do Konva trocado por cálculo manual (2026-08-09) - concluída

O usuário testou a Fase 3.12 de novo: Onda Trovejante (mira "self", sem precisar de hover)
continuou funcionando, mas **as outras magias de área** (mira "hover", ex: Bola de Fogo) ainda não
mostravam a prévia, e o ataque continuava com a posição de clique errada. Isso é uma pista muito
forte: a única diferença entre "self" e "hover" é que "hover" depende de saber qual token está
embaixo do mouse - e é exatamente esse mecanismo (junto com o clique em cima de um token
específico, usado pelo ataque) que dependia do sistema de hit-test **por forma** do próprio Konva
(`onMouseEnter`/`onMouseLeave`/`onClick` em cada `<Circle>`).

Investigando por dentro do Konva (`layer.getHitCanvas()`, pixel a pixel), descobri que esse hit
canvas - o canvas interno e separado que o Konva usa só pra decidir "qual forma está embaixo do
mouse", diferente do canvas que é realmente desenhado na tela - simplesmente não é redesenhado de
forma confiável depois da primeira renderização nesta aplicação (confirmado: o pixel no centro
exato de um token, no hit canvas, aparecia totalmente transparente até eu forçar
`layer.drawHit()` manualmente). Isso explica os dois sintomas de uma vez: sem hover funcionando,
nem a prévia de área "hover" aparece, nem o alvo do ataque é encontrado onde o token realmente
está.

- [x] `SessionMap.tsx`: substituí todo o hover/clique por-forma do Konva por um cálculo manual de
  distância. A posição de cada token já é guardada em `positions` (espaço natural da imagem, o
  mesmo que os `<Circle>` usam pra desenhar); agora o `onMouseMove` do `<Stage>` (que sempre
  funcionou de forma confiável, diferente do hit-test por forma) converte a posição do ponteiro pra
  esse mesmo espaço (`pointer.x / scale`, `pointer.y / scale`) e acha o token mais próximo dentro
  de um raio de clique (`cellSize * 0.5`) via `findTokenNear()`. O clique de confirmação também
  virou só um handler no `<Stage>` (`handleStageClick`), unificando o modo "self" (qualquer clique
  confirma) e o modo "hover"/ataque (confirma em cima do `hoveredTokenId` calculado). Os
  `<Circle>` de cada token perderam `onMouseEnter`/`onMouseLeave`/`onClick`/`onTap` (só sobrou
  `draggable`/`onDragStart`/`onDragMove`/`onDragEnd`, que nunca dependeram do hit-test problemático
  - por isso arrastar token sempre funcionou normalmente)
- [x] Testado ao vivo, de ponta a ponta, os 3 fluxos (personagem, campanha e mapa de teste
  descartáveis, apagados no fim): magia de área "hover" (Bola de Fogo) agora mostra a prévia
  corretamente centrada no token sob o mouse assim que ele entra no alcance, destaca em verde quem
  seria atingido, e conjura certo ao clicar (confirmado no chat: alvos e dano corretos); ataque
  corpo-a-corpo (Adaga) agora encontra o inimigo exatamente onde ele está sem precisar de nenhum
  ajuste de posição (confirmado: `d20` rolado e dano aplicado no goblin certo); magia de área
  "self" (Onda Trovejante) continua funcionando como antes. `tsc --noEmit`/`eslint` limpos.

### Fase 3.14 — Raio de clique generoso pra grid denso (revertida) + esclarecimento de magia cone (2026-08-09)

Com prints reais do usuário deu pra achar uma causa plausível do "preciso clicar longe do
inimigo": o mapa dele tem um grid com muitas colunas (célula pequena), então metade de uma célula
em espaço natural da imagem vira só uns poucos pixels na tela depois de escalado. Testei
aumentando o raio mínimo de clique (`Math.max(cellSize * 0.5, 22 / scale)`) e confirmei ao vivo
que isso tornava o hover mais tolerante num mapa de teste com grid denso - **mas o usuário
reportou que essa mudança piorou o problema na sessão real dele**, então foi revertida
(`findTokenNear()` voltou a usar só `cellSize * 0.5`). Ou seja, o raio de clique não era (ou não
era só) a causa raiz.

- [ ] **Pendente**: o ataque corpo-a-corpo ainda erra a posição do inimigo pro usuário ("preciso
  colocar o mouse numa posição diferente da que o inimigo está") mesmo depois de: (a) trocar o
  hover/clique por-forma do Konva por cálculo manual de distância (Fase 3.13, testado e confirmado
  funcionando nos meus próprios testes), e (b) tentar (e reverter, Fase 3.14) um raio de clique
  maior. A causa raiz de verdade ainda não foi encontrada - as duas tentativas anteriores
  melhoraram cenários que eu conseguia reproduzir, mas não bateram com o que acontece de verdade
  na sessão do usuário. Retomar isso depois, com mais dados/prints do ambiente real dele
- [x] Esclarecido com o usuário: "Mãos Flamejantes" não era bug - era uma magia de área em formato
  de **cone**, que até esta fase não entrava no escopo da mira no mapa (precisa de uma direção, não
  só um ponto). Virou o ponto de partida da Fase 3.15 (mira direcional pra cone/linha)

### Fase 3.15 — Mira direcional no mapa pra magia de cone/linha (2026-08-09) - concluída

Cone/linha nunca tinham entrado no escopo da mira no mapa (precisam de uma direção, não só um
ponto) - essa fase implementa isso pras magias com `rangeType: "pessoal"` (origem sempre no
próprio conjurador, cobre `CONE DE FRIO`, `CONJURAR RAJADA`, `LEQUE CROMÁTICO`, `MÃOS
FLAMEJANTES`, `MEDO`, `RAJADA PRISMÁTICA`, `LUFADA DE VENTO`, `RAIO SOLAR`, `RELÂMPAGO` - 9 das 11
magias de cone/linha do catálogo).

- [x] `src/lib/gridDistance.ts`: `isPointInCone()` e `isPointInLine()` - geometria compartilhada
  entre cliente (prévia) e servidor (validação), usando a mesma convenção de ângulo
  (`Math.atan2(dy, dx)`, 0°=direita, 90°=baixo). Cone usa meio-ângulo de 26,565° (mesma convenção
  do Foundry VTT pra grid quadriculado: largura na ponta = comprimento, forma um triângulo
  isósceles). Linha projeta o alvo no eixo da direção (`along`) e mede a distância perpendicular
  (`perp`), afeta quem estiver dentro do comprimento e da metade da largura
- [x] `SessionCharacterActions.tsx`: `isMapTargetableSpell()` agora também reconhece cone/linha
  com `rangeType: "pessoal"` como mirável no mapa
- [x] `SessionMap.tsx`: novo `areaOriginMode: "directional"` - a cada movimento do mouse calcula o
  ângulo de mira a partir da posição do próprio personagem, desenha a prévia (`Wedge` do Konva pro
  cone, `Line` grossa pra linha) e calcula quem seria atingido com `isPointInCone`/`isPointInLine`.
  Clique em qualquer lugar confirma (igual ao modo "self", não precisa acertar um token)
- [x] `SessionTargetingContext.tsx`: novo `confirmDirectionalCast(aimAngleDeg)`, que manda
  `aimAngleDeg` em vez de `targetTokenIds` pro servidor
- [x] `POST /api/characters/[id]/cast`: novo branch pra área cone/linha com `rangeType:
  "pessoal"` - recalcula quem é atingido a partir do próprio token do conjurador e do ângulo
  recebido, nunca confiando na lista que o cliente mandaria (aliás nem manda mais nada, só o
  ângulo)
- [x] **Fora do escopo por enquanto**: cone/linha com `rangeType` "distancia"/"visão"
  (`BARREIRA DE LÂMINAS`, `TSUNAMI`) ainda não têm como escolher a origem no mapa (precisariam de
  dois cliques - um pra origem, outro pra direção) - continuam pelo fluxo antigo de conjuração
  direta
- [x] Testado ao vivo, de ponta a ponta: Mãos Flamejantes (cone) e Relâmpago (linha) - prévia
  aparece corretamente centrada/alinhada no personagem, aponta na direção do mouse, destaca quem
  seria atingido, e o clique conjura com os alvos e dano certos no chat

### Fase 3.16 — Corrigir outline amarelo persistente no select (2026-08-09) - concluída

O usuário mandou print mostrando o contorno ainda "amarelo" num `<select>` focado, mesmo depois da
Fase 3.11 ter unificado o outline com o dos outros campos. Causa: o CSS do select tinha um
`border-color: var(--accent-strong)` a mais no estado `:focus`, que o `.input:focus` normal não
tem - no tema escuro, `--accent-strong` é `#d4af5a` (dourado/amarelo), diferente do `--accent`
usado no outline (`#d9704f`, laranja). Removido esse `border-color` extra - `select.input:focus`
agora usa exatamente a mesma regra que `.input:focus` (só o outline, sem mexer na borda).

### Fase 3.17 — Notas de campanha visíveis pros jogadores (2026-08-09) - concluída

Primeiro item da Fase 5 (Ferramentas de mestre) - checado o que já existia antes de começar:
rastreador de iniciativa já estava pronto desde a Fase 3.5 (checklist da Fase 5 estava
desatualizado nesse item). Notas de campanha existiam só como "História da campanha", um campo
`story` visível apenas pro mestre (nunca exibido pros jogadores em lugar nenhum).

- [x] `prisma/schema.prisma`: novo campo `Campaign.playerNotes` (`String?`), **separado** de
  `story` de propósito - `story` continua sendo anotação 100% privada do mestre (a ideia original,
  "anotações privadas do mestre" no escopo do projeto), então não tem risco de o mestre vazar
  segredo sem querer ao usar o campo novo. Aplicado com `prisma db push` (a contaminação da shadow
  database em `template1`, já documentada nesta seção, impediu `migrate dev` de novo)
- [x] `PATCH /api/campaigns/[id]`: aceita `playerNotes` no corpo, mesma validação/permissão (só o
  mestre) que os outros campos
- [x] `CampaignMasterPanel.tsx`: novo campo "Notas para os jogadores" na Área do Mestre, autosave
  com o mesmo padrão (debounce) do campo de história privada
- [x] `campaigns/[id]/page.tsx`: novo card "Notas da campanha" visível pra **todo mundo** da
  campanha (mestre e jogadores), só aparece quando o campo não está vazio
- [x] Testado ao vivo: preenchido via UI, `PATCH` retornando os dados certos, card aparecendo
  corretamente na página depois de recarregar. Achado e corrigido de passagem: o servidor de
  desenvolvimento local estava com o Prisma Client desatualizado (rodava havia um tempo, antes de
  eu rodar `prisma generate` pro campo novo) - dava 500 sem corpo de resposta até eu reiniciar o
  processo. `tsc --noEmit`/`eslint` limpos

### Fase 3.18 — Biblioteca de criaturas reutilizáveis (2026-08-09) - concluída

Último item pendente da Fase 5 antes do fog of war: NPC/monstro no mapa até aqui era só um
marcador visual (`label` + `color`, sem PV/CA/ataque nenhum) - cada inimigo tinha que ser recriado
do zero toda sessão, sem forma de guardar um "modelo" de goblin/lobo/etc pra reusar.

- [x] `prisma/schema.prisma`: novo model `Monster` (biblioteca por campanha - nome, CA, PV máximo,
  deslocamento opcional, lista de ataques em JSON, notas, cor). `Token` ganhou `monsterId`
  (`onDelete: SetNull` - apagar o modelo não some com tokens já colocados) e `hpCurrent` (vida
  *daquele* token especificamente, pra dois goblins do mesmo modelo levarem dano de forma
  independente). Aplicado via `db push` (mesma contaminação de shadow database já documentada)
- [x] `POST/GET /api/campaigns/[id]/monsters` e `PATCH/DELETE /api/monsters/[id]` - CRUD da
  biblioteca, só o mestre
- [x] `POST /api/tokens` aceita `monsterId` (em vez de `characterId`/`label`) - cria o token com
  `hpCurrent = monster.hpMax` e nome/cor padrão vindos do modelo (`label` continua podendo
  sobrescrever, pra apelidos tipo "Goblin Batedor")
- [x] `POST /api/tokens/[id]/attack` - rola um dos ataques cadastrados da criatura (d20 + acerto,
  dano com o dado configurado) e loga no chat, mesmo padrão de ataque de personagem. Não aplica
  dano automaticamente em nada (mesma filosofia já usada pra personagem - só rola e loga, o ajuste
  de vida continua manual)
- [x] `PATCH /api/tokens/[id]` ganhou `hpCurrent` opcional (só o mestre pode mexer)
- [x] `MonsterLibraryPanel.tsx` (novo, na página da campanha, só mestre) - CRUD completo com lista
  de ataques dinâmica (adicionar/remover linhas)
- [x] `SessionMapControls.tsx` - nova seção "Adicionar da biblioteca" (dropdown + botão, ao lado do
  "Adicionar NPC/inimigo" antigo que continua existindo pra inimigo descartável sem ficha); lista
  "Tokens no mapa" mostra CA/PV pra token de criatura, com campo de vida editável (rascunho local,
  só manda pro servidor ao sair do campo - evitar recarregar a página a cada dígito digitado) e
  dropdown+botão pra rolar qualquer ataque cadastrado
- [x] Testado ao vivo, de ponta a ponta: criei um "Goblin" (CA 15, PV 7, ataque "Cimitarra" +4
  1d6+2 cortante) na biblioteca, adicionei ao mapa pelo painel de Cena, confirmei CA/PV aparecendo
  certo, rolei o ataque (log correto no chat) e ajustei a vida manualmente (PV 7/7 → 3/7,
  persistiu depois de recarregar). `tsc --noEmit`/`eslint` limpos
- [x] Achado e corrigido de passagem: o servidor de desenvolvimento (mesmo processo compartilhado
  usado pra testar) ficou com o Prisma Client desatualizado por um tempo entre o `db push` e o
  `prisma generate` - deu erro real na campanha de verdade do usuário nesse intervalo. Resolvido
  rodando `prisma generate` de novo; vale sempre lembrar de rodar os dois passos juntos (e
  reiniciar o `next dev`, já que o processo não recarrega o client gerado sozinho) depois de
  qualquer mudança de schema

### Fase 3.19 — Catálogo completo do Manual dos Monstros + XP de batalha (2026-08-09) - concluída

A biblioteca da Fase 3.18 só guardava criatura homebrew (cadastrada uma a uma, à mão). Pedido:
poder invocar qualquer criatura do Manual dos Monstros real (PDF), com o máximo de informação
extraída e normalizada, cálculo de XP de batalha, e suporte a várias instâncias independentes da
mesma criatura (ex: 5 goblins simultâneos, cada um com vida própria).

- [x] Extração do PDF (`pdftotext -enc UTF-8`, o `-enc UTF-8` é essencial pra não corromper
  acento) + parser dedicado orientado a regex (`scratchpad/parse-monsters.ts`,
  `generate-catalog.ts`) - deliberadamente mecânico, nunca transcrito de memória, pra não arriscar
  alucinar estatística. Cobriu as irregularidades reais do texto extraído (score de atributo às
  vezes deslocado de posição pelo layout de coluna do PDF, parênteses de modificador corrompidos,
  variação "de dano de X" vs "de dano X" no português) - modificador de atributo nunca é
  confiado do texto extraído, sempre recalculado pela fórmula padrão a partir do score bruto
- [x] `src/data/dnd5e/monsters.ts` (novo, ~1.1MB/27k linhas, gerado, não editado à mão) - catálogo
  estático com as 416 criaturas do livro principal + apêndices. Ataques com jogada de acerto
  ficam estruturados (`MonsterAttackDef[]`, padrão fixo do livro, confiável); traços/ações
  sem jogada de acerto ficam como texto corrido (negrito do PDF original se perde na extração de
  texto puro, não dá pra separar em entradas nomeadas com segurança). ~1-2% das criaturas têm
  lacuna conhecida (CR/XP ou ataque não recuperado do texto) - fica `null` em vez de valor
  inventado. Consumido só no servidor (rotas de API), nunca importado em componente cliente
- [x] `prisma/schema.prisma`: `Monster` ganhou `catalogKey` (referência a `MonsterDefinition.key`,
  null pra homebrew puro) e `xp` (XP que a criatura vale sozinha, preenchido do catálogo ao
  clonar). Aplicado via `db push` + `prisma generate`
- [x] `GET /api/campaigns/[id]/monster-catalog?q=` - busca por nome no catálogo estático, só
  mestre, resultado leve (até 40, com CA/PV/CD/XP) pra alimentar a busca ao vivo
- [x] `POST /api/campaigns/[id]/monster-catalog/spawn` - dado `catalogKey` + quantidade, reaproveita
  o `Monster` já clonado nessa campanha (se o mestre já pegou essa criatura antes) ou clona um novo
  a partir do catálogo, depois cria N `Token`s independentes (cada um com `hpCurrent = monster.hpMax`
  próprio) - isso já resolve "5 goblins simultâneos e independentes" sozinho, sem duplicar o
  modelo: o design da Fase 3.18 (vida por token, não por modelo) já dava conta disso
- [x] `SessionMapControls.tsx` - nova seção "Adicionar do Manual dos Monstros" com busca ao vivo
  (debounce de 300ms) + campo de quantidade, ao lado do dropdown antigo de biblioteca homebrew
- [x] `POST /api/campaigns/[id]/xp/award` - calcula XP da batalha a partir do que está no mapa de
  batalha ativo agora (tokens de criatura vs. tokens de personagem): soma o XP base das criaturas,
  aplica o multiplicador de encontro da DMG (regra padrão, não vem do livro - tabela ajustada por
  tamanho de grupo, hardcoded) e distribui em partes iguais, incrementando
  `Character.experiencePoints` de cada personagem no mapa. Loga o resultado no chat (mesmo padrão
  de evento de sistema já usado em ataque/magia)
- [x] `MonsterLibraryPanel.tsx` ganhou campo de XP opcional (criatura homebrew também pode valer
  XP, não só a do catálogo)
- [x] Testado ao vivo, de ponta a ponta, na Debug Campaign: busca "goblin" no catálogo retornou
  Chefe Goblin/Goblin/Hobgoblin/Hobgoblin Capitão/Hobgoblin Senhor da Guerra com CA/PV/CD/XP reais
  batendo com o livro; adicionei 3 Goblins de uma vez (quantidade=3) e confirmei que cada um tem PV
  7/7 independente (baixei um pra 4/7, os outros dois continuaram em 7/7); removi o token de vida
  reduzida e adicionei outro - voltou fresco em 7/7 (nenhum estado sobrevive à remoção do token,
  como pedido); "Distribuir XP da batalha" com 4 criaturas (150 XP base) + 1 personagem no mapa deu
  multiplicador ×2.5 → 375 XP, confirmado persistido em `Character.experiencePoints` no banco.
  `tsc --noEmit`/`eslint` limpos
- [x] Achado de passagem: o processo de dev server compartilhado (usado pra testar sessões
  anteriores) ainda tinha o Prisma Client de antes do `catalogKey`/`xp` em cache - reiniciado antes
  do teste ao vivo pra não repetir o mesmo incidente já documentado na Fase 3.18

### Fase 3.20 — Sete ajustes de teste real 2: contorno amarelo, XP manual, magia (nível/dano), tamanho de token, iniciativa e encerramento de batalha (2026-08-09) - concluída

Segunda rodada de ajustes vindos de teste real da sessão (depois da Fase 3.19).

- [x] **Contorno amarelo do select persistente (de novo)**: a Fase 3.16 tinha corrigido o `:focus`,
  mas `select.input:open` (Chromium com `appearance: base-select`) ainda setava
  `border-color: var(--accent-strong)` - dourado/amarelo nos dois temas. Removido; sobrou só a
  troca do ícone do chevron ao abrir
- [x] **Mandar XP manualmente pros jogadores**: nova aba "Item"/"XP" em `SessionGiftControls.tsx` -
  checkbox + campo de quantidade por personagem, `POST /api/campaigns/[id]/xp/gift` (novo) aplica
  em lote e loga um resumo no chat. Complementa o `.../xp/award` (cálculo automático a partir do
  que está no mapa) sem substituir - o mestre pode ajustar na mão quando quiser
- [x] **Seletor de nível de espaço de magia**: trocado o botão "espaço N1" (que quebrava linha,
  feio) por só "N1"/"N3" compacto; abaixo de cada magia com upcast aparece o texto de "Em Níveis
  Superiores" já extraído do livro (`SpellDefinition.higherLevels`), mostrando exatamente o ganho
  por nível (ex: "+1d8 de dano por nível acima do 1°")
- [x] **Dano das magias de ataque no painel de conjurar**: `extractSpellDamage()` (novo, em
  `SessionCharacterActions.tsx`) extrai um resumo curto (ex: "8d6 fogo", "2d8 fogo + 2d8 frio") da
  descrição já extraída do livro via regex ("NdM de dano [de] tipo", mesmo padrão usado no parser
  dos monstros) - puramente informativo, nunca usado pra rolar nada. Testado contra as 361 magias
  do catálogo antes de integrar (107 com dano reconhecido; o resto não tem dano direto mesmo -
  buff/utilidade)
- [x] **Tamanho do token de monstro condizente com o tamanho real**: `Monster.size` novo campo
  (Miúdo/Pequeno/Médio/Grande/Enorme/Imenso - termos do próprio Manual dos Monstros), preenchido
  automaticamente ao invocar do catálogo, editável em criatura homebrew.
  `gridSpanForMonsterSize()` (`src/lib/dnd.ts`) mapeia pro padrão do livro: até Médio = 1 célula,
  Grande = 2×2, Enorme = 3×3, Imenso = 4×4. `SessionMap.tsx` desenha, arrasta e detecta clique no
  token proporcionalmente a esse tamanho (`gridX`/`gridY` viram o canto superior-esquerdo do
  quadrado NxN, centro/raio/fonte da label escalam com o span). Testado ao vivo: Ogro (Grande)
  renderizou com raio exatamente 2× o de um token comum (confirmado via `window.Konva.stages`)
- [x] **Iniciativa interativa**: "Iniciar batalha" (renomeado de "Rolar iniciativa") agora só rola
  automático pra criatura/NPC; token de personagem entra pendente (`initiative: null`) até o
  próprio jogador rolar - novo botão "Rolar iniciativa" em `SessionCharacterActions.tsx` (só
  aparece quando pendente), `POST /api/characters/[id]/roll-initiative` (novo) rola d20+DES,
  reordena a lista e preserva de quem é o turno atual por `tokenId` (não por índice, que mudaria
  com o reordenamento). `SessionTurnTracker` mostra "?" pra quem ainda não rolou
- [x] **Encerrar batalha distribui XP e limpa os monstros automaticamente**: lógica de
  `.../xp/award` extraída pra `src/lib/battleXp.ts` (reutilizável) - a action "end" de
  `.../combat` agora chama essa lib (silenciosa se não houver criatura/personagem no mapa, encerrar
  nunca deve falhar por isso), depois deleta todos os `Token` com `monsterId` preenchido do mapa
  ativo (token de personagem e de NPC livre continuam)
- [x] Testado ao vivo, de ponta a ponta, na Debug Campaign: "Iniciar batalha" com 6 tokens rolou
  iniciativa certa pras 5 criaturas/NPC e deixou "Maga Debug" pendente; rolei a iniciativa dela
  (d20 [6] +2 = 8) e ela entrou na posição certa da ordem sem bagunçar o turno em andamento
  (`currentIndex` continuou apontando pro mesmo token); "Encerrar batalha" com 5 criaturas (600 XP
  base) e 1 personagem no mapa deu multiplicador ×2.5 = 1500 XP, distribuído e logado no chat, e
  removeu as 5 criaturas do mapa mantendo personagem + NPC livre. `tsc --noEmit`/`eslint` limpos

### Fase 4 — Ficha inteligente (priorizada — feita antes das Fases 2 e 3)

> **Mudança de prioridade (2026-08-07):** a pedido do usuário, a Fase 4 passou a ser feita antes das Fases 2
> (tempo real) e 3 (grid/mapa). A ideia: antes de sincronizar múltiplos jogadores em tempo real, a ficha já
> precisa "fazer coisas" por conta própria — calcular ataque, gerenciar espaços de magia, gerenciar descanso —
> e tudo isso deve gerar um log formatado no chat (ex: "Elenwen atacou com Machado de Batalha: 1d20+5 = 17,
> dano 1d8+3 = 9 cortante"). Isso é essencialmente construir um pequeno "motor de regras" de D&D 5e.

**Fonte de dados:** [Livro do Jogador D&D 5E em PT-BR](C:\Users\Gustavo\Downloads\dd-5e-livro-do-jogador-fundo-branco-biblioteca-c3a9lfica.pdf)
(fornecido pelo usuário). Texto extraído via `pdftotext -enc UTF-8 -layout` para facilitar a leitura/parsing
(poppler `pdftoppm` não está instalado nessa máquina, então a extração é por texto, não por imagem de página —
funciona bem porque o PDF é nativamente texto, não escaneado).

Mapa de linhas do texto extraído (para retomar a extração sem reler o livro do início):
| Seção | Linhas (arquivo de texto extraído) | Páginas do livro |
|---|---|---|
| Cap. 3 — Classes (as 12 classes) | 2310–8575 | 45–122 |
| Cap. 4 — Antecedentes | 8576–9769 | 123–144 |
| Cap. 5 — Equipamento (armas ~10190–10300) | 9770–12107 | 145–164 |
| Cap. 8 — Aventurando-se (descanso ~pág. 188) | 12108–12595 | 183–190 |
| Cap. 9 — Combate (ataques ~pág. 195, dano ~pág. 198) | 12596–13406 | 191–200 |
| Cap. 10 — Conjurando Magias (regras gerais) | 13407–13772 | 203–208 |
| Cap. 11 — Magias: lista por classe | 13773–~14180 | 209–214 |
| Cap. 11 — Magias: descrições (ordem alfabética, ~300 magias) | ~14180–20050 | 215–290 |
| Apêndices (condições, deuses, planos, criaturas) | 20051+ | 291+ |

### 4.0 — Catálogo de regras (dados estáticos, não por-campanha) — concluída
- [x] `src/data/dnd5e/types.ts` — tipos `WeaponDefinition`, `ClassDefinition`, `SpellDefinition`
- [x] `src/data/dnd5e/weapons.ts` — 37 armas (simples/marciais, corpo-a-corpo/à distância), extraídas e
  conferidas campo a campo contra as regras oficiais (4 pequenas correções manuais após a extração automática)
- [x] `src/data/dnd5e/classes.ts` — as 12 classes básicas: dado de vida, habilidade primária, salvaguardas,
  proficiências de arma/armadura, atributo de conjuração (8 classes conjuradoras), tabela de progressão de
  espaços de magia por nível (conjurador completo/parcial/Magia de Pacto do Bruxo), lista de magias da classe —
  conferido contra as tabelas oficiais, tudo bateu certo
- [x] `src/data/dnd5e/spells.ts` — catálogo de 361 magias (nome, círculo, escola, ritual, tempo de conjuração,
  alcance, componentes, duração, concentração, descrição, "em níveis superiores") parseadas
  programaticamente do PDF — mais que as ~300 esperadas porque essa edição inclui magias suplementares
  além do PHB básico
- [x] `src/data/dnd5e/index.ts` — cruza `classes.ts` e `spells.ts` pra popular `classes` em cada magia
  (os dois catálogos foram extraídos por agentes diferentes e usaram convenções de capitalização
  diferentes nos nomes — o índice normaliza na comparação; 840 referências de magia por classe,
  100% batendo depois de corrigir 5 divergências de grafia)

**Nota de qualidade:** todo o catálogo foi conferido por amostragem contra o conhecimento das regras
oficiais de D&D 5e (armas, dado de vida, habilidades primárias, salvaguardas, progressão de espaços de
magia, e várias magias individuais como Bola de Fogo, Mísseis Mágicos, Curar Ferimentos, Escudo Arcano) —
tudo bateu. Não foi feita uma auditoria exaustiva de cada uma das ~840 referências de magia por classe
nem de cada um dos 361 textos de descrição; se algo parecer errado numa magia específica durante o uso,
vale checar contra o livro e corrigir o registro em `spells.ts`/`classes.ts` diretamente.

### 4.1 — Ataque com arma registrada → rolagem logada no chat (concluída)
- [x] `Character.weapons` (substituiu o campo genérico `attacks`): lista estruturada referenciando o catálogo
  (`weaponName`, `ability`, `proficient`, `magicBonus`) — armas customizadas fora do catálogo ficaram de fora
  do escopo por agora
- [x] Botão "Atacar" na ficha: calcula 1d20 + modificador de habilidade (Força ou Destreza — escolha livre,
  ainda não restringe automaticamente por Acuidade) + bônus de proficiência + bônus mágico, rola o dado de
  dano da arma, posta no chat como mensagem de sistema formatada (`ChatMessage.type = ROLL`)
- [x] Rolagem feita inteiramente no servidor (`POST /api/characters/[id]/attack`) — o cliente nunca envia o
  resultado, só qual arma usar
- [x] `ChatMessage` ganhou `type` (TEXT/ROLL) + `metadata` estruturada; `ChatBox` já renderiza rolagens com
  destaque visual (🎲) — isso adianta parte da Fase 4.4
- [x] Testado no navegador de ponta a ponta

**Pendente para depois:** restringir automaticamente Força/Destreza pela propriedade "acuidade" da arma
(hoje é escolha livre do jogador); suporte a arma customizada fora do catálogo.

### 4.2 — Lançar magia → gasta espaço, loga no chat (concluída)
- [x] Botão "Conjurar" em cada truque/magia da ficha (nomes continuam texto livre — não trocamos por um
  seletor do catálogo, pra não precisar carregar as 361 magias no bundle do cliente): verifica espaço
  disponível no círculo certo, incrementa `spellSlots.used` no servidor, posta no chat com CD/ataque mágico
  quando preenchidos na ficha
- [x] Truques (círculo 0) não gastam espaço de magia
- [x] Botão desabilita automaticamente quando não há espaços disponíveis no círculo

**Pendente para depois:** ligar a lista de magias da ficha ao catálogo (`src/data/dnd5e/spells.ts`) pra
mostrar descrição/CD sugerido ao lado de cada magia, sem pagar o custo de bundle no cliente — provavelmente
via uma rota de API que devolve só os dados da magia buscada por nome, em vez de importar o catálogo inteiro.

### 4.3 — Descanso curto/longo automático (concluída)
- [x] Botão "Descanso Curto": jogador escolhe quantos Dados de Vida gastar, cada um rola (dado da ficha +
  mod. de Constituição, mínimo 1), soma no PV atual (sem passar do máximo), atualiza `hitDiceUsed`, loga
  no chat
- [x] Botão "Descanso Longo": restaura PV ao máximo, recupera metade dos Dados de Vida (mínimo 1), zera
  todos os `spellSlots.used`, zera salvaguardas de morte, loga no chat
- [x] Caso especial: Bruxo (Magia de Pacto) recupera espaços de magia também no descanso curto — detectado
  pelo nome da classe conter "bruxo" (heurística de texto, já que `class` é campo livre na ficha)
- [x] Testado no navegador: descanso curto e longo, valores de PV/dados de vida/espaços de magia todos
  corretos

### 4.4 — Log de eventos estruturado no chat (concluída, adiantada pelas Fases 4.1/4.2)
- [x] `ChatMessage.type` (TEXT/SYSTEM) + `metadata` estruturada (`kind`: attack/cast/rest + detalhes)
- [x] `ChatBox` renderiza eventos de sistema com ícone por tipo (🎲 ataque, ✨ conjuração, 💤 descanso) e
  destaque visual (`.chat-event`)

### 4.5 — Inventário (concluída)
- [x] `Character.inventory`: lista estruturada de itens (nome, quantidade, peso, categoria, equipado) —
  `equipment` continua existindo como campo livre pra anotações que não caibam num item
- [x] Cálculo de carga total (peso) — soma quantidade × peso de cada item, exibido embaixo da tabela
- [x] Testado no navegador: item adicionado, peso total correto, persistência confirmada

### 4.6 — Tela de sessão (parte visual, decorrelacionada das regras) — concluída
- [x] Layout novo: grid/mapa (placeholder por agora) à esquerda, chat à direita, barra de botões para abrir
  ficha do próprio personagem (rota `/campaigns/[id]/session`)
- [x] Botões trocados por ícones sem texto (📜 ficha, 🎒 inventário, ⚔️ ataque, ✨ magia) — ver 4.7

### 4.7 — Correções de "inteligência" da ficha (feedback do usuário, 2026-08-07) — concluída

Depois da Fase 4 "fechada", o usuário testou e apontou que a ficha não estava realmente inteligente:
faltava dropdown de classe/magia, os campos de conjuração não se atualizavam automaticamente, e os
ícones da tela de sessão precisavam ser só ícone (sem texto). Correções:

- [x] `class` agora é um `<select>` com as 12 classes do catálogo (criação de personagem e ficha),
  em vez de texto livre
- [x] Atributo de conjuração, CD e bônus de ataque mágico **removidos como colunas do banco** — agora são
  sempre derivados de classe + atributos + bônus de proficiência (`src/lib/spellcasting.ts`), somente
  leitura na ficha, nunca podem ficar desatualizados
- [x] Truques e magias por círculo agora são um `<select>` com as magias da lista da classe naquele
  círculo específico, via `GET /api/spells?classKey=X&level=Y` (só nomes — o catálogo de 361 magias
  nunca é carregado no navegador do jogador)
- [x] Nova aba "Inventário" separada de "Principal", com deep-link via `?tab=`
- [x] Ícones da tela de sessão sem texto (📜/🎒/⚔️/✨), preparando o vocabulário visual pra integração
  futura com o grid (Fase 3) — hoje ⚔️ e 📜 apontam pro mesmo lugar (aba Principal, onde ficam as armas),
  isso deve evoluir quando o grid existir
- [x] Permissões de edição auditadas e testadas com duas contas reais (mestre + jogador) — já estavam
  corretas, nenhum bug encontrado

### 4.8 — Criação guiada + separação ficha/sessão (feedback do usuário, 2026-08-07) — concluída

Segunda rodada de feedback: raça/antecedente/alinhamento precisavam vir de listas oficiais (não texto
livre), a ficha devia ensinar as regras sem precisar do livro, e ações dinâmicas (atacar, conjurar,
descansar) não deveriam existir na ficha — só na tela de sessão, onde o jogo realmente acontece.

- [x] `src/data/dnd5e/races.ts` (9 raças + 7 sub-raças) e `src/data/dnd5e/backgrounds.ts` (13 antecedentes)
  extraídos do livro; raça/antecedente/alinhamento agora são `<select>` tanto na criação quanto na ficha,
  com um painel abaixo mostrando bônus raciais, traços, perícias e característica do antecedente escolhido
- [x] `AbilityScoreRoller` (`src/components/AbilityScoreRoller.tsx`): os 3 métodos oficiais de geração de
  atributos do capítulo 1 (4d6 descartando o menor, conjunto padrão 15/14/13/12/10/8, compra por pontos —
  27 pontos), com um ícone de dado 🎲 pra abrir/fechar, disponível na criação e na ficha
- [x] Deslocamento agora é preenchido automaticamente pela raça (em metros, aceita meio-metro pra Anão/
  Halfling/Gnomo = 7.5m) e Idade/Altura/Peso ganharam rótulos de unidade (anos/m/kg)
- [x] Iniciativa deixou de ser um campo editável — é sempre o modificador de Destreza, calculado ao vivo
  (coluna `Character.initiativeBonus` removida do banco)
- [x] Conversão de moedas exibida na aba Inventário (1 PL = 10 PO = 20 PE = 100 PP = 1000 PC, etc.) ao lado
  do valor total já convertido pra peças de ouro
- [x] Centralização da página de criação de personagem corrigida (`display:flex; flexDirection:column;
  alignItems:center` na `<main>`, envolvendo um container de `maxWidth: 560`)
- [x] Botões de Atacar/Conjurar/Descanso Curto/Descanso Longo **removidos da ficha** — a ficha agora só
  exibe os dados (arma, magia, PV) pra consulta; toda a interação de jogo migrou pra tela de sessão
- [x] Novo componente `SessionCharacterActions` (`src/components/SessionCharacterActions.tsx`) na tela de
  sessão: ícones ⚔️/✨/💤 abrem um painel inline por personagem que reaproveita as mesmas rotas de API
  (`/api/characters/[id]/attack|cast|rest`) que já existiam — nenhuma lógica de regra foi duplicada
- [x] "Resumo" de arma/magia na sessão: o painel de ataque mostra bônus de ataque + dano direto do catálogo
  local (`weapons.ts`, já é seguro pro cliente); o painel de magia busca um resumo compacto (círculo, escola,
  alcance, duração) via novo endpoint `GET /api/spells/detail?name=X`, sem carregar o catálogo de 361 magias
- [x] Botão "?" (`SpellHelp`, `src/components/SpellHelp.tsx`) na ficha, ao lado de cada truque/magia
  selecionada: busca a descrição completa sob demanda no mesmo endpoint `/api/spells/detail` — a ficha
  ensina o que a magia faz sem precisar do livro. Armas ganharam uma linha similar na ficha (categoria,
  custo, peso, propriedades), usando dados que já estavam no cliente
- [x] Bug real encontrado e corrigido durante o teste: os `<input type="number">` de deslocamento (criação
  e ficha) não tinham `step`, então o valor padrão de step (1) rejeitava silenciosamente 7.5m via validação
  nativa do HTML5 — o formulário nunca disparava o submit e não mostrava nenhum erro visível. Corrigido com
  `step={0.5}` nos dois lugares
- [x] Testado de ponta a ponta no navegador (conta nova, já que o schema mudou): criação de personagem com
  rolador de atributos, ficha de guerreiro com arma, ataque/descanso pela sessão, ficha de mago com truque,
  conjuração pela sessão, "?" de magia na ficha, conversão de moedas — tudo funcionando e logando no chat

### 4.9 — Criação automática, permissões de build e sessão flutuante (feedback do usuário, 2026-08-07) — concluída

Terceira rodada de feedback: a criação de personagem ainda deixava campos manuais que deveriam ser
automáticos (atributos, nível, PV, CA, deslocamento); a ficha deixava jogadores editarem dados de build
(classe, raça, atributos...) que só fazem sentido o mestre corrigir; e a tela de sessão tinha emojis
coloridos, navegava de página ao clicar nos ícones e duplicava o log de ações.

- [x] Criação: atributos só podem vir do `AbilityScoreRoller` (inputs numéricos removidos); o método 4d6
  rola os 6 valores uma única vez (botão "Rolar de novo" removido); bônus racial é somado automaticamente
  aos atributos finais (sem depender do jogador lembrar)
- [x] Criação: nível sempre 1 (sem input); PV máximo = máximo do dado de vida da classe + modificador de
  Constituição, calculado automaticamente; itens do equipamento inicial do antecedente e as perícias
  concedidas (`matchSkillKeysFromText`) são aplicados automaticamente no personagem criado
- [x] Novo catálogo `src/data/dnd5e/armor.ts` (13 armaduras + escudo do PHB) e `src/lib/armorClass.ts`
  (`computeArmorClass`): CA deixou de ser um número editável — é sempre 10 + Destreza sem armadura, ou a CA
  da armadura marcada como equipada no inventário (+ escudo, se houver). Coluna `Character.armorClass`
  removida do banco, junto com o `initiativeBonus` da rodada anterior — tudo que é regra pura nunca é
  coluna editável, sempre derivado ao vivo (mesmo princípio já usado pra iniciativa e conjuração)
- [x] Bônus de proficiência também deixou de ser editável — computado a partir do nível
  (`proficiencyBonusForLevel`), igual iniciativa/CA
- [x] Permissões de build na ficha: `CharacterSheetForm` ganhou a prop `isMaster`; classe, raça, antecedente,
  alinhamento, nível, atributos, PV máximo e proficiências (salvaguardas/perícias) ficam bloqueados
  (`disabled`) pro dono-jogador e livres só pro mestre — campos dinâmicos (PV atual, inventário, magias
  preparadas, personalidade etc.) continuam editáveis pelo jogador normalmente
- [x] Ficha ganhou link "← Voltar para a campanha" e autosave: qualquer edição dispara um PATCH debounced
  (900ms) automaticamente, com indicador "Salvando.../Salvo" — botão manual de salvar removido. Bug
  encontrado no processo: os handlers de "adicionar" (arma/item/truque/magia) nunca marcavam o formulário
  como alterado, então itens novos ficavam sem salvar até outro campo ser editado — corrigido
- [x] Tela de sessão: os 5 ícones (ficha/inventário/ataque/magia/descanso) agora ficam todos na mesma linha
  por personagem, com ícones SVG monocromáticos (`src/components/SessionIcons.tsx`) em vez de emoji coloridos
- [x] Painéis de ação viraram janelas flutuantes (`src/components/FloatingPanel.tsx`): `position: fixed`,
  arrastáveis pelo cabeçalho, `resize: both` nativo (o jogador escolhe o tamanho), abrem/fecham no toggle do
  ícone e podem ficar abertas durante a sessão inteira, sem empurrar conteúdo nem navegar de página. Ficha e
  inventário (antes `<Link>` que navegava) agora também são painéis flutuantes com resumo somente leitura +
  link "abrir em nova aba" pra ficha completa
- [x] Bug real encontrado e corrigido: capturar `event.currentTarget` dentro do callback de `setState` (pra
  posicionar o painel) retorna `null`, porque o React limpa esse campo do evento sintético depois do handler
  retornar — precisa ler a posição antes de chamar `setState`, não dentro do callback
- [x] Log duplicado removido: o resultado de ataque/conjuração/descanso não aparece mais dentro do painel,
  só no chat. Mensagens reformatadas pra mostrar a rolagem bruta entre colchetes + modificador explícito
  (ex: "d20: [7] +2 = 9", "gastou 1x d10: [10] +2 cada") em vez de só a fórmula. Nomes de magia (armazenados
  em CAIXA ALTA no catálogo) exibidos com capitalização normal (`formatSpellName`) pra não parecer grito
- [x] Testado de ponta a ponta com duas contas reais (mestre + jogador): criação completa com antecedente
  aplicando item/perícia automaticamente, CA mudando ao equipar armadura, autosave confirmado via rede,
  campos de build bloqueados pro jogador e livres pro mestre, painéis flutuantes sem redirect, chat com
  rolagens explícitas

### 4.10 — Polimento de textos, inventário inteligente e idiomas (feedback do usuário, 2026-08-07) — concluída

Quarta rodada de feedback: textos redundantes na UI, itens do antecedente ainda chegavam como uma linha só
de inventário, faltava impedir equipar duas armaduras ao mesmo tempo, e faltava uma seção de
proficiências/idiomas com escolha real na criação (não só texto informativo).

- [x] Removidos os textos "(já somado nos atributos abaixo)", "(já aplicadas)", o indicador de
  "Salvo"/"Salvando" na ficha (autosave continua funcionando, só não fala mais nada), o rolador de
  atributos da ficha já criada (só existe na criação agora) e os avisos "Conjurar magias/truques é feito
  na tela de sessão" nas abas de conjuração
- [x] `BackgroundDefinition` ganhou `equipmentItems: {name, quantity}[]` e `startingGold: number` — os 13
  antecedentes foram todos re-mapeados item por item (em vez de uma descrição só) e o ouro da algibeira vai
  direto pro campo de moedas, não pro inventário
- [x] Novo catálogo `src/data/dnd5e/armor.ts` já existia (Fase 4.9); agora `updateInventoryItem` impede
  equipar duas armaduras corporais ao mesmo tempo — marcar uma como equipada desmarca automaticamente
  qualquer outra do mesmo tipo (corporal vs. escudo são slots independentes)
- [x] `LANGUAGES` (16 idiomas do capítulo 4 do PHB) + `getRaceLanguageGrant`/`getBackgroundLanguageChoices`
  (`src/lib/dnd.ts`) separam idiomas fixos de idiomas "à sua escolha" nos dados de raça/antecedente já
  extraídos. Novo campo `Character.languages: Json`. Na criação, cada escolha de idioma vira um `<select>`
  de verdade (ex: Acólito = 2 selects, excluindo os idiomas fixos da raça); na ficha, os idiomas aparecem
  como selects num card "Proficiências e Idiomas" (build data — só o mestre edita depois de criado)
- [x] Escopo definido conscientemente: proficiência de ferramentas/armas/armaduras continua como texto
  informativo (não ganhou o mesmo mecanismo de "escolha" dos idiomas) — a maioria dos casos de antecedente
  já é fixa, e os poucos casos de escolha (comida de subclasse, feats) não são modelados neste app
- [x] Testado de ponta a ponta: Acólito + Anão mostrando 2 selects de idioma (excluindo Comum/Anão fixos),
  personagem criado com 4 idiomas certos, 5 itens de inventário separados do antecedente, 15 po direto no
  campo de moedas, e equipar duas armaduras corporais confirmado desequipando a anterior automaticamente

### 4.11 — Campanha do mestre, CA por select e espaços de magia automáticos (feedback do usuário, 2026-08-07) — concluída

Quinta rodada de feedback: a tela de campanha ainda não tinha nada pro mestre além dos membros/personagens,
o mecanismo de armadura equipada (escanear o inventário) era frágil, faltava mostrar as proficiências de
armadura/arma da classe, os painéis flutuantes da sessão abriam fora da tela em ícones à direita, e os
espaços de magia ficavam zerados esperando preenchimento manual.

- [x] Chat removido da tela de campanha (só existe na sessão agora). Nova "Área do Mestre" (só visível pro
  mestre): campo de história da campanha (`Campaign.story`, autosave) e um gerenciador de imagens com dois
  tipos - Grid de Batalha e Visualização (`CampaignImage`: nome, URL, tipo). Sem storage de arquivo
  configurado ainda, então por ora a imagem é cadastrada por URL - upload de arquivo de verdade é um passo
  futuro (Fase 3, quando o grid interativo existir de fato)
- [x] CA deixou de escanear o inventário genérico por um item "equipado" - virou dois campos dedicados no
  Character (`equippedArmorName`, `hasShieldEquipped`) com um select de armadura + checkbox de escudo no
  card Equipamento da aba Inventário, exatamente como o usuário pediu. `computeArmorClass` agora recebe
  esses dois valores direto, sem varredura nem ambiguidade sobre exclusividade
- [x] Card "Proficiências e Idiomas" ganhou uma linha com `classDefinition.armorAndWeaponProficiencies` (ex:
  "Mago: Nenhuma armadura. Adagas, dardos, fundas, bordões e bestas leves.") - antes esse dado só existia
  internamente e nunca era mostrado pro jogador
- [x] Painéis flutuantes da sessão agora abrem centralizados na viewport (`window.innerWidth/2`,
  `window.innerHeight/2`), com um leve escalonamento por painel já aberto pra não empilhar perfeitamente -
  antes abriam ancorados no ícone clicado e estouravam a tela em ícones da direita
- [x] Espaços de magia do 1º nível preenchidos automaticamente na criação, direto da tabela de progressão da
  classe (`classDefinition.spellSlotProgression`) - antes ficavam todos zerados. Painel de magias da sessão
  agora mostra um resumo "Círculo N: X/Y espaços restantes" antes da lista de magias daquele círculo
- [x] Textos redundantes removidos: aviso de permissão do jogador na ficha, "Ataques com esta arma são
  feitos na tela de sessão"; e o uso de "—" (travessão) foi trocado por "-" em todo texto exibido ao usuário
  (~36 ocorrências em 12 arquivos - comentários de código foram deixados de lado, não afetam a UI)
- [x] Testado de ponta a ponta: área do mestre com história (autosave confirmado via rede) e imagem de grid
  cadastrada, personagem Humano+Mago criado com 4 idiomas (1 da raça + 3 do antecedente), proficiências de
  armadura/arma exibidas, CA mudando ao selecionar armadura no select dedicado, 2 espaços de círculo 1
  preenchidos automaticamente, e painel flutuante de magias abrindo centralizado mostrando os espaços

### 4.12 — Progressão de nível, level up e proficiências de arma/armadura (feedback do usuário, 2026-08-07) — concluída

Sexta rodada de feedback: reformular a exibição de espaços de magia (badge compacto "N1 - 01/02", sem
contagem no log de chat), filtro de magia por nível, gastar dinheiro/adicionar item pelo painel de sessão,
rolagem de teste de atributo/perícia com vantagem/desvantagem e dado livre sem modificador - e, o núcleo
desta rodada, tornar a ficha fiel ao livro de regras nível a nível: características automáticas, botão de
level up, e proficiência de arma/armadura estruturada com efeito mecânico real.

- [x] "Círculo" renomeado para "nível" em toda a UI de conjuração (rótulos, não o texto/nomes oficiais de
  magia como "Círculo Mágico"); espaços restantes exibidos como badges `N{nível} - {usado}/{total}` no
  painel de conjuração da sessão, sem mais contar espaços no log do chat (só "conjurou X (nível N)")
- [x] Filtro de nível no painel de magias da sessão (`spellLevelFilter`) e, no painel de inventário, campos
  para adicionar item novo e gastar moeda direto pelo painel flutuante (reaproveitando o `PATCH` genérico)
- [x] Novo `POST /api/characters/[id]/roll`: rolagem de teste de atributo/perícia (bônus certo, com
  vantagem/desvantagem) e rolagem de dado livre sem modificador (`2d4`, `1d8`), ambas logadas no chat com a
  mesma convenção de rolagem explícita das demais ações
- [x] Pesquisa no Livro do Jogador (capítulo 3) da progressão nível-a-nível das 12 classes básicas (só
  características de classe base, sem detalhar conteúdo de subclasse): `ClassDefinition.featureProgression`,
  `abilityScoreImprovementLevels` (a maioria 4/8/12/16/19; Guerreiro ganha 2 extras em 6/14, Ladino 1 extra em
  10), `extraAttackLevels` (Guerreiro escala 5→11→20; Bárbaro/Monge/Paladino/Patrulheiro só em 5) e
  `FIGHTING_STYLES` (6 opções do capítulo 3, com o nível/lista de opções por classe: Guerreiro no 1º
  com todas, Paladino/Patrulheiro no 2º com um subconjunto)
- [x] "Características & Talentos" da ficha deixou de ser texto livre editável - `featuresAndTraits` foi
  removida do banco e a seção passou a ser 100% computada (`buildFeaturesAndTraitsText` em
  `src/lib/classProgression.ts`) a partir de raça + antecedente + progressão de classe até o nível atual +
  estilo de luta escolhido, seguindo o mesmo princípio de nunca deixar dado derivado de regra ser editável
- [x] Botão "Subir de nível" na ficha (só mestre, campo de nível deixou de ser editável por digitação direta):
  novo `POST /api/characters/[id]/level-up` recalcula PV máximo (média fixa do dado de vida + mod.
  Constituição, regra alternativa à rolagem), dado de vida, bônus de proficiência e espaços de magia da
  classe pro novo nível; se o nível exige Estilo de Luta ou Incremento no Valor de Habilidade, a ficha pede
  a escolha antes de confirmar (a escolha de Estilo de Luta fica salva em `Character.fightingStyle` e é
  lembrada - não pergunta de novo). Guerreiro escolhe Estilo de Luta já na criação (ganha no 1º nível), as
  outras classes recebem a escolha depois, pelo próprio level up. Cada level up loga no chat
- [x] Proficiência de arma/armadura deixou de ser só texto - `ClassDefinition` ganhou
  `armorProficiencyTier`/`shieldProficiency`/`simpleWeaponProficiency`/`martialWeaponProficiency`/
  `weaponProficiencyNames` (mesmo princípio de dados estruturados já usado pra idiomas). O checkbox manual
  "Proficiente" de cada arma na ficha foi removido - `isProficientWithWeapon` deriva isso da classe e afeta
  de fato o bônus de ataque (sem bônus de proficiência se não for proficiente) tanto na ficha quanto na
  rolagem real (`POST /api/characters/[id]/attack`)
- [x] Efeito de armadura sem proficiência implementado fielmente ao livro (`hasArmorProficiencyPenalty`):
  vestir armadura/escudo fora da proficiência da classe dá desvantagem em qualquer teste, salvaguarda ou
  jogada de ataque de Força ou Destreza (a ficha mostra um aviso; ataque e teste de atributo/perícia
  realmente rolam 2d20 e ficam com o menor, combinando corretamente com vantagem/desvantagem explícita - as
  duas se cancelam se o jogador pedir vantagem) e impede conjurar magias (`cast` retorna erro 400)
- [x] Migration com reset completo do banco de dev (bug recorrente do `template1` contaminado, ver seção 6) -
  personagens de teste anteriores foram perdidos, mas era só dado de dev
- [x] Testado de ponta a ponta: Guerreiro criado escolhendo Estilo de Luta (Defesa) na criação, características
  computadas mostrando raça+antecedente+nível 1, level up pro nível 2 confirmado (PV 13→22, dado de vida
  1d10→2d10, nova característica "Surto de Ação"), troca pra Mago sem proficiência de armadura pesada
  mostrando o aviso na CA, conjuração bloqueada pela API, teste de Força forçado em desvantagem (e cancelado
  corretamente ao pedir vantagem), teste de Sabedoria sem penalidade, e Espada Longa (marcial) corretamente
  sem bônus de proficiência tanto na ficha quanto na rolagem de ataque real (com a desvantagem de armadura
  também aplicada na mesma rolagem)

### 4.13 - Subclasses, magias por tipo de conjurador, upcasting e redesenho de ícones (feedback do usuário, 2026-08-08) - concluída

Sétima rodada de feedback: o level up ainda não era fiel de verdade - faltava escolha de subclasse (e suas
características reais), Especialização do Ladino, e o sistema de magias não deixava o jogador escolher o
que aprende nem na criação nem ao subir de nível. Também faltava upcasting (conjurar magia em espaço
superior ao nível dela, com efeito maior), proficiências de raça que só apareciam como texto em
Características e Talentos, e os ícones de log do chat ainda eram emoji, destoando do resto do site.

- [x] Pesquisa no Livro do Jogador de todas as subclasses do PHB core (39 no total, ~3-8 por classe):
  `src/data/dnd5e/subclasses.ts` (`SUBCLASSES`), cada uma com nome exato em PT-BR e características por
  nível (`featureProgression`), e as que concedem magia automática - Domínios do Clérigo e Juramentos do
  Paladino - com `grantedSpellsByLevel` (a lista exata de magias por tier de nível de personagem). Escopo
  assumido conscientemente e documentado no topo do arquivo: sub-escolhas dentro de uma subclasse que
  exigem sua própria lista extensa (as ~16 manobras do Mestre de Batalha, as disciplinas do Monge dos
  Quatro Elementos, o totem do Bárbaro, a ancestralidade do Feiticeiro) ficam só como lembrete no nome da
  característica, sem seletor estruturado dedicado; a conjuração paralela de Cavaleiro Arcano/Trapaceiro
  Arcano também não ganhou um segundo bloco de magia na ficha
- [x] `ClassDefinition.subclassChoiceLevel` (1º pra Bruxo/Clérigo/Feiticeiro, 2º pra Druida/Mago, 3º para o
  resto) - escolha aparece na criação para as classes de 1º nível, e no level up pras demais, exatamente no
  nível certo. Escolher a subclasse já grava as magias de domínio/juramento daquele tier automaticamente
  como "sempre preparadas" (não contam na cota de magias conhecidas) - e cada tier seguinte (3º/5º/7º/9º
  nível de personagem) some junto no level up
- [x] Especialização (Expertise) do Ladino: escolha real de 2 perícias já proficientes no 1º nível (criação)
  e mais 2 no 6º (level up) - dobra o bônus de proficiência dessas perícias, mostrado em Características e
  Talentos
- [x] Sistema unificado de cota de magias conhecidas/preparadas (`getCantripQuota`/`getKnownSpellQuota` em
  `src/lib/classProgression.ts`): conjuradores "de magias conhecidas" (Bardo/Bruxo/Feiticeiro/Patrulheiro)
  usam a tabela; "preparados" (Clérigo/Druida) usam mod. de habilidade + nível; Paladino usa mod. de Carisma
  + metade do nível; Mago usa o tamanho do grimório (6 no 1º, +2 por nível). Na criação, classes que já
  conjuram no 1º nível (Bardo/Bruxo/Clérigo/Druida/Feiticeiro/Mago) escolhem de fato os truques e magias
  iniciais certos (excluindo as já concedidas por domínio); no level up, se a cota crescer, a ficha exige
  escolher exatamente a diferença de magias novas antes de confirmar - segue a mesma cota pra qualquer
  magia dentro do nível já conjurável, fiel à flexibilidade real do livro
- [x] Upcasting: `src/data/dnd5e/spellEffects.ts` mapeia 15 magias de dano/cura (as mais usadas com escala em
  dado simples e mesmo tamanho de dado - Bola de Fogo, Curar Ferimentos, Relâmpago, Cone de Frio etc.) com
  dado base e dado extra por nível de espaço acima do mínimo. O painel de conjuração da sessão deixa
  escolher lançar num espaço de nível maior que o da magia (`castAtLevel`), a rota de conjurar consome o
  espaço certo e calcula o dano/cura já com os dados extras (soma modificador de habilidade só na cura,
  igual ao livro) - cura também é aplicada de fato no PV atual do personagem. Magias fora dessa lista de 15
  continuam sendo conjuradas normalmente, só sem o dano automático (eram assim antes desta rodada também)
- [x] Proficiências de arma da raça: `RaceDefinition.weaponProficiencyNames` (Anão: machado de batalha,
  machadinha, martelo leve, martelo de guerra) e `skillProficiencies` (Elfo: Percepção; Meio-Orc:
  Intimidação) - estruturado igual classe, entra automaticamente na perícia/proficiência de arma real, não
  só no texto de Características e Talentos. Escopo assumido: proficiências específicas de sub-raça (Elfo
  Alto/da Floresta/Negro, armadura pesada do Anão da Montanha) ficam de fora porque sub-raça ainda não é
  armazenada no personagem (limitação preexistente, não desta rodada) - assim como escolhas livres de
  perícia (Meio-Elfo escolhe 2 quaisquer)
- [x] Ícones de log do chat trocados de emoji pra SVG monocromático, reaproveitando os mesmos ícones da sessão
  (espada, brilho, lua, dado, novo ícone de "subir de nível" com chevrons duplos) - consistente com o resto
  do site
- [x] Corrigido alinhamento do ícone de descanso (lua): o caminho SVG original não nascia centrado no
  viewBox 24x24 (bbox real ficava ~2 unidades acima do centro) - `transform="translate(0.73, 2)"` recentra
  exatamente em (12,12), igual aos outros ícones da mesma linha
- [x] Migration com mais um reset completo do banco de dev (mesmo bug do `template1`, ver seção 6)
- [x] Testado de ponta a ponta via chamadas diretas às rotas e pela UI de criação: Clériga Elfa criada
  escolhendo Domínio da Vida (características do domínio aparecendo em Características e Talentos, magias
  de domínio do 1º tier auto-concedidas), Percepção da raça Elfo aplicada automaticamente (+4 na perícia),
  truques e magias de nível 1 escolhidos de fato pelo jogador; subida de nível 1→2→3 exigindo e aceitando
  escolha de nova magia a cada cota crescente, tier de magia de domínio do 3º nível (Restauração Menor, Arma
  Espiritual) auto-concedido no level up; upcasting de Curar Ferimentos num espaço de 2º nível calculando
  2d8+mod corretamente (dado extra aplicado, cura de fato somada ao PV)

### 4.14 - Selects, dinheiro, PV manual, vantagem e painel de rolagem (feedback do usuário, 2026-08-08) - concluída

Oitava rodada de feedback: os `<select>` do site tinham a seta colada na borda e contorno de foco laranja
pesado ao clicar; o select de moeda do inventário da sessão ainda ficava mais alto que os outros; faltava
opção de remover item do inventário, de ajustar PV manualmente pela sessão, e de atacar/conjurar com
vantagem; e o painel de rolar dados não mostrava modificador nos truques/perícias nem oferecia salvaguarda.

- [x] `select.input` reformulado em `globals.css`: sem contorno de foco duro (troca por `box-shadow` sutil
  na cor de destaque), seta que inverte de direção quando o menu abre (`select:open`, via
  `appearance: base-select` nos navegadores que já suportam - com `@supports` cobrindo o fallback sem
  suporte) e menu de opções restilizado (`::picker(select)`) pra combinar com o tema do site
- [x] Bug de especificidade CSS raiz-causa corrigido: a regra `.input, textarea.input, select.input { ... }`
  tinha mais especificidade que `.input-sm` só pros elementos com qualificador de tag (`select.input`),
  então a versão pequena do select nunca herdava padding/tamanho de fonte reduzidos - a régua base virou só
  `.input` (sem qualificadores de tag), resolvendo o select de moeda do inventário ficar mais alto que os
  demais campos de vez
- [x] Barras de rolagem (scrollbar) do site inteiro restilizadas (`scrollbar-color`/`::-webkit-scrollbar`)
  pra combinar com o tema, em vez da barra padrão do sistema operacional
- [x] Botão de remover item (`×`) em cada linha do inventário da sessão, ao lado do já existente "+ Item"
- [x] Botões "+ PV"/"- PV" no painel de ficha da sessão, com `PATCH` direto em `hpCurrent` (limitado a
  `[0, hpMax]`) - antes só dava pra ajustar PV entrando na ficha completa
- [x] Checkbox "com vantagem" nos painéis de Ataque e Conjurar: `POST /attack` e `POST /cast` aceitam
  `advantage: boolean`, combinando corretamente com a desvantagem forçada por armadura sem proficiência (se
  vantagem e desvantagem coincidirem, se cancelam, regra padrão). Conjuração só rola de fato um d20 de
  ataque de magia pras 3 magias do catálogo que realmente exigem ataque com a magia (Raio Guiador, Flecha
  Ácida de Melf, Toque Vampírico) - as demais continuam só mostrando CD, fiel ao livro (a maioria das magias
  de dano usa teste de resistência do alvo, não ataque do conjurador)
- [x] Painel de "Rolar dados": opção "Teste bruto de atributo" renomeada pra só "Atributo"; select de
  atributo mostra o modificador (`Força (+2)`); select de perícia mostra atributo-base + modificador já
  considerando proficiência (`Persuasão (CAR | +3)`); nova opção "Salvaguarda" (`POST /roll` ganhou
  `checkType: "save"`) - testes de resistência são o terceiro tipo de rolagem d20 do livro, faltava
  cobrir junto de teste de atributo/perícia
- [x] Testado de ponta a ponta no navegador: seta do select invertendo ao abrir, select/input com altura
  idêntica (medida via `getComputedStyle`), gastar moeda sem ter a denominação exata convertendo
  automaticamente (testado com sucesso e com erro de saldo insuficiente), ataque com vantagem rolando 2d20 e
  ficando com o maior, Raio Guiador rolando ataque de magia à parte do dano, Chama Sagrada (teste de
  resistência) sem rolar ataque nenhum, PV ajustado manualmente, item removido do inventário, e salvaguarda
  de Força/Carisma exibindo o bônus certo antes de rolar

### 4.15 - Dados parametrizados de armas e magias para combate futuro no grid (feedback do usuário, 2026-08-08) - concluída

Nona rodada: preparação de dados para quando o grid de batalha (Fase 3) existir de fato e for possível
atacar/conjurar dinamicamente contra inimigos no tabuleiro - hoje as ações de ataque/magia funcionam, mas o
alcance, área de efeito e tipo de alvo de cada arma/magia não estavam parametrizados de forma que um
sistema de grid consiga calcular automaticamente (quem está no alcance, quem a área de efeito atinge).

- [x] `WeaponDefinition` ganhou `range: {normal, long}` (alcance corpo-a-corpo de toque/estendido, ou faixa
  normal/longa de munição à distância) e `thrownRange` (faixa de arremesso separada, pra armas
  corpo-a-corpo que também podem ser arremessadas, ex: Adaga ataca a 1,5 m OU é arremessada a até 6/18 m) -
  as 37 armas do catálogo foram todas preenchidas, direto do texto já extraído nas propriedades
- [x] Novo catálogo `src/data/dnd5e/spellMechanics.ts` (companheiro de `spells.ts`, sem alterar nada nele):
  `SpellMechanics` por magia com `rangeType`/`rangeMeters`, `area` (formato geométrico + tamanho -
  esfera/cone/cubo/cilindro/linha), `targetType` (só o conjurador, uma criatura, várias criaturas nomeadas,
  área, objeto, ponto do ambiente, ou caso especial) + `maxTargets` + `targetRestriction` (texto curto pra
  restrições como "besta", "humanoide", "criatura voluntária"), `attackType` (ataque de magia corpo-a-corpo/
  à distância/nenhum) e `saveAbility`/`saveEffect` (atributo que o alvo usa pra resistir e o que um sucesso
  faz) - todas as 361 magias classificadas, extraído do texto de `range`/`description`/`higherLevels` que já
  estava no catálogo (não é pesquisa nova de regra, é estruturação do que já tinha sido extraído do livro)
- [x] Trabalho paralelizado em 10 sub-agentes de pesquisa (cada um lendo uma fatia do arquivo e devolvendo só
  o texto classificado, sem escrever em disco) pra acelerar a classificação das 361 magias, com a
  gravação real do arquivo sempre feita de forma centralizada (evita qualquer risco de escrita concorrente
  corrompendo dados)
- [x] Verificação de cobertura 1:1 entre `spells.ts` e `spellMechanics.ts` (361/361, sem magia faltando, sem
  duplicata, sem entrada extra) e checagem em runtime (via transpile + import) de que as 10 chaves do
  schema estão sempre presentes em toda entrada, além de `tsc --noEmit`/`eslint` limpos
- [x] Escopo definido conscientemente: nada disso está ligado à UI ou às rotas de ataque/conjuração ainda -
  é só a base de dados esperando a Fase 3 (grid) pra ser consumida

## Fase 4 completa

Todo o escopo original da Fase 4 (ficha inteligente) está feito, incluindo as rodadas de correção 4.7-4.15:
catálogo de regras extraído do livro (incluindo alcance/área/alvo parametrizados de armas e magias, pronto
pro grid), ataque com arma logado no chat (com vantagem opcional), conjuração com gestão automática de
espaços e campos derivados da classe (com vantagem e ataque de magia real pras 3 magias que exigem), descanso
curto/longo automático, log de eventos estruturado no chat, inventário em aba própria com remoção de item, e
a tela de sessão com ícones e ajuste manual de PV. Próximo passo: Fase 2 (tempo real) - o grid da tela de
sessão hoje ainda é só um placeholder estático, e a Fase 3 vai consumir o trabalho de dados da 4.15.

### Fase 5 — Ferramentas de mestre
- [x] Notas de campanha (história, acontecimentos) com visibilidade mestre/jogador - feito na Fase
  3.17: `Campaign.playerNotes` (campo separado de `story`, que continua 100% privado do mestre) -
  o mestre edita em "Notas para os jogadores" na Área do Mestre (autosave, mesmo padrão da
  história privada), aparece pra todo mundo na campanha (mestre e jogadores) num card "Notas da
  campanha" na página principal da campanha, só quando não está vazio
- [x] Rastreador de iniciativa - já feito na Fase 3.5, junto com modos de sessão/combate
  (`SessionTurnTracker.tsx`, `Campaign.combatState`)
- [x] Biblioteca de NPCs/monstros reutilizáveis - feito na Fase 3.18: model `Monster` por
  campanha (CA/PV/ataques/notas), CRUD em `MonsterLibraryPanel.tsx`, instanciável no mapa quantas
  vezes precisar com vida própria por token, ataques roláveis do painel de Cena
- [x] Catálogo completo do Manual dos Monstros (416 criaturas reais, extraídas do PDF) + cálculo
  de XP de batalha - feito na Fase 3.19: busca ao vivo no catálogo, instanciação com quantidade
  (várias instâncias independentes de uma vez), XP calculado pela regra de multiplicador de
  encontro da DMG e distribuído automaticamente pros personagens no mapa
- [x] Iniciativa interativa (cada jogador rola a própria) e encerramento de batalha automático (XP
  + limpeza de criaturas) - feito na Fase 3.20

**Fase 5 completa** (2026-08-09) - fog of war ficou fora de escopo por decisão do usuário, não é
mais um item pendente.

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
Se `template1` já tem tabelas nossas, a shadow database nasce "contaminada" com elas e o diff falha. Primeira
tentativa: `npx prisma dev rm default --force` (remove o servidor local todo — só perde dados de dev),
`npx prisma dev -d` (recria), `npx prisma migrate dev --name init` **imediatamente**, sem nenhum outro comando
de banco entre um passo e outro.

Se isso não bastar (aconteceu na Fase 3: o "reset" limpou as linhas mas as tabelas/tipos continuaram existindo,
então a shadow database nascia contaminada de novo com o mesmo erro) - contorne o `migrate dev` inteiramente:
1. `npx prisma db push` (aplica o schema atual direto no banco principal, sem shadow database nenhuma)
2. Escreva a migration SQL à mão em `prisma/migrations/<timestamp>_nome/migration.sql`, seguindo o estilo
   exato da migration mais recente já commitada (mesma convenção de nomes de constraint, tipos, etc.)
3. `npx prisma migrate resolve --applied <timestamp>_nome` pra marcar como aplicada sem re-executar (o banco
   já está com o schema certo pelo passo 1) - se aparecer que uma migration *anterior* também ficou "não
   aplicada" (o reset pode ter limpado a tabela `_prisma_migrations` inteira), resolva ela também antes

## 6.1 Deploy em produção (Vercel + socket local via túnel)

Arquitetura: Next.js + banco na Vercel (usando um Postgres hospedado, ex: Neon); o servidor de
Socket.IO **não vai pra nenhuma nuvem** - roda no PC do usuário durante as sessões
(`socket-server.ts`), exposto via túnel anônimo do Cloudflare. Motivo completo em "Fase 3.6" acima.

**Configuração inicial (só uma vez):**
1. Criar um Postgres hospedado (Neon, Supabase ou Railway) e pegar a `DATABASE_URL` de produção.
2. Instalar o `cloudflared` (https://developers.cloudflare.com/cloudflare-one/connections/connect-networks/downloads/) -
   não precisa de conta Cloudflare pro túnel anônimo (`cloudflared tunnel --url`).
3. Instalar e logar no Vercel CLI: `npm i -g vercel`, `vercel login`, e dentro da pasta do projeto
   `vercel link` (associa essa pasta ao projeto já criado no painel).
4. Criar o bucket no Cloudflare R2 + um API Token com permissão "Object Read & Write" restrita a
   esse bucket (nunca "Admin"), e ativar o subdomínio público `r2.dev` (ou um domínio customizado).
   Cadastrar na Vercel (Project Settings → Environment Variables, ambiente Production):
   `DATABASE_URL`, `AUTH_SECRET` (gera um valor aleatório, ex: `openssl rand -hex 32`),
   `INTERNAL_API_SECRET` (outro valor aleatório, só esse app usa), `R2_ACCOUNT_ID`,
   `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET_NAME`, `R2_PUBLIC_URL_BASE`.
5. Rodar `npx prisma migrate deploy` apontando `DATABASE_URL` pro banco de produção (aplica todas as
   migrations já commitadas, sem gerar nenhuma nova).
6. No `.env` local, adicionar as variáveis do R2 e do `socket-server.ts` - ver `.env.example` (R2:
   credenciais do bucket com permissão "Object Read & Write"; socket: mesmo `AUTH_SECRET`/
   `INTERNAL_API_SECRET` da Vercel, mais `APP_ORIGIN` = URL de produção da Vercel).

**Toda vez que for jogar:**
1. `npm run socket` (sobe o servidor de socket local na porta 4000).
2. Em outro terminal: `cloudflared tunnel --url http://localhost:4000` - copia a URL que aparece
   (tipo `https://palavras-aleatorias.trycloudflare.com`).
3. `.\scripts\update-socket-url.ps1 -Url "<url copiada>"` - atualiza `NEXT_PUBLIC_SOCKET_URL` e
   `SOCKET_SERVER_URL` na Vercel e já dispara o redeploy (obrigatório: variável `NEXT_PUBLIC_*` fica
   fixada no build, então uma URL de túnel nova só passa a valer depois de rebuildar).
4. Esperar o deploy terminar (~1-2 min, dá pra acompanhar em `vercel` ou no painel) antes de chamar a
   galera - só depois disso o chat/presença/tokens ao vivo funcionam com a URL nova.
5. No fim da sessão, pode derrubar o `cloudflared` e o `npm run socket` - não precisa deixar ligado
   fora do horário de jogo.

## 7. Próximos passos imediatos

1. ~~Confirmar a stack e criar o repositório~~ - feito.
2. ~~Construir a Fase 1 completa (auth, campanhas, ficha estática, chat)~~ - feito.
3. ~~Redesenho visual + ficha completa de D&D 5e (Fase 1.5)~~ - feito.
4. ~~Fase 4 completa: ficha inteligente (regras, ataque/magia/descanso automáticos, dados parametrizados de
   armas/magias pro grid futuro)~~ - feito.
5. ~~Fase 2: servidor Socket.IO com rooms por campanha, presença online, chat em tempo real e rolagem de
   dados aparecendo pra todos~~ - feito (decidido não fazer comando de texto `/r`, o painel "Rolar dados" já
   resolve).
6. ~~Fase 4.16: checkbox/spinner de número no padrão visual do site, chat com altura fixa e scroll próprio,
   limite de 50 mensagens salvas por campanha~~ - feito.
7. ~~Fase 3: mapa de batalha (upload de imagem + grid configurável), tokens no canvas (Konva),
   arrastar-e-soltar em tempo real, mestre adiciona/remove tokens~~ - feito. Falta só testar manualmente o
   arraste ao vivo com duas abas (ver nota no fim da seção Fase 3).
8. ~~Fase 3.5: modos de sessão (batalha/narrativa), iniciativa/turnos e itens com imagem no
   inventário~~ - feito, testado com duas abas inclusive pro broadcast ao vivo.
9. ~~Fase 3.6: separar o servidor de socket do Next.js pra funcionar em produção (Vercel + túnel
   local)~~ - código e script prontos, testado em dev; falta só você rodar a configuração inicial
   (banco hospedado, Vercel CLI, variáveis) e a primeira rotina de sessão de verdade - passo a passo
   na seção 6.1.
10. ~~Fase 3.7: Cloudflare R2 pra upload de imagem em produção~~ - código pronto, testado o fallback
    de dev (disco); falta você criar o bucket/credenciais de verdade (passo 4 da seção 6.1) pra
    testar o caminho de produção.
11. ~~Fase 3.8: consumir a base de alcance/área/alvo de armas e magias (Fase 4.15) no grid~~ - feito
    e testado de ponta a ponta (seletor de alvo, desvantagem em alcance longo, rejeição de alvo fora
    de alcance validada tanto na UI quanto direto na API).
12. ~~Fase 3.9: arremesso, magia de área (esfera/cubo/cilindro) e magia de múltiplos alvos~~ - feito
    e testado de ponta a ponta, incluindo pela UI de verdade (não só direto na API).
13. ~~Fase 3.10: mirar ataque/magia direto no mapa (cursor customizado, contorno verde/vermelho,
    prévia de área de efeito)~~ - feito; `tsc`/`eslint` limpos e a ativação/cancelamento da mira
    testados de verdade, mas o hover/clique em cima de um token do Konva não pôde ser testado com
    interação de mouse real nesta rodada (mesma limitação da ferramenta já registrada pro arraste de
    token na Fase 3) - vale um teste manual antes de confiar 100% no feedback visual.
14. ~~Fase 3.11-3.19: mira direcional de cone/linha, ajustes de sessão real (chat, select, área
    pessoal, alinhamento do mapa), biblioteca de criaturas e catálogo completo do Manual dos
    Monstros com cálculo de XP de batalha~~ - feito, ver seções `### Fase 3.11` a `### Fase 3.19`
    acima pro detalhe de cada rodada.
15. ~~Fase 5 completa: notas de campanha, rastreador de iniciativa, biblioteca de NPCs/monstros
    reutilizáveis, catálogo do Manual dos Monstros + XP de batalha, iniciativa interativa e
    encerramento de batalha automático (Fase 3.20)~~ - feito. **Fog of war ficou fora de escopo**,
    por decisão do usuário (não é mais um item pendente do roadmap original da seção 2.2)
16. Pendente, sem rodada dedicada ainda: o bug de clique/hover do ataque corpo-a-corpo relatado em
    sessão real (Fase 3.14) - causa raiz ainda não encontrada, precisa de mais dados do ambiente
    real do usuário pra investigar de novo
17. Daqui pra frente, a partir daqui é Fase 6 (polimento, sem prioridade definida ainda):
    iluminação dinâmica, áudio ambiente, macros customizados, compêndio de itens/magias/monstros,
    responsivo pra tablet - ver checklist na seção "Fase 6" acima.

---
*Última atualização: 2026-08-09.*
