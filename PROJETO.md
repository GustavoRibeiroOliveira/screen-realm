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

## Fase 4 completa

Todo o escopo original da Fase 4 (ficha inteligente) está feito, incluindo a rodada de correções da 4.7:
catálogo de regras extraído do livro, ataque com arma logado no chat, conjuração com gestão automática de
espaços e campos derivados da classe, descanso curto/longo automático, log de eventos estruturado no chat,
inventário em aba própria, e a tela de sessão com ícones. Próximo passo: Fase 2 (tempo real) ou Fase 3
(grid/mapa) — o grid da tela de sessão hoje é só um placeholder estático.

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
