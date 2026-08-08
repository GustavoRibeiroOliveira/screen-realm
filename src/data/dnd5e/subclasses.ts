/**
 * Subclasses (Arquétipos/Domínios/Círculos/Origens/Tradições/Juramentos/Conclaves/Patronos)
 * das 12 classes básicas, só as impressas neste Livro do Jogador (PHB core, sem suplementos).
 * Extraídas e conferidas contra o mesmo texto usado em classes.ts (Capítulo 3).
 *
 * Escopo assumido conscientemente: cada subclasse aqui modela o NOME e as características por
 * nível (o suficiente pra "aplicar a diferença na ficha" via characteristicsAndTraits/level up).
 * Sub-escolhas dentro de uma subclasse que exigem sua própria lista extensa de opções mecânicas
 * (as ~16 manobras do Mestre de Batalha, as disciplinas elementais do Monge, o totem do Bárbaro
 * Guerreiro Totêmico, a ancestralidade dracônica do Feiticeiro, as táticas do Patrulheiro Caçador)
 * ficam anotadas como lembrete de escolha no próprio nome da característica, mas não têm um
 * seletor estruturado dedicado - o jogador anota a escolha e ela não afeta cálculo automático.
 * Missões de conjuração paralela concedidas por subclasse (Cavaleiro Arcano, Trapaceiro Arcano)
 * também ficam só como característica nomeada, sem um segundo bloco de conjuração na ficha.
 */

import type { ClassFeatureLevel, SubclassDefinition } from "./types";

function feat(level: number, ...features: string[]): ClassFeatureLevel {
  return { level, features };
}

function granted(level: number, ...spells: string[]) {
  return { level, spells };
}

export const SUBCLASSES: SubclassDefinition[] = [
  // ---------------------------------------------------------------------
  // Bárbaro (escolha no 3°) - Caminho Primitivo
  // ---------------------------------------------------------------------
  {
    key: "caminho-do-furioso",
    classKey: "barbaro",
    name: "Caminho do Furioso",
    featureProgression: [
      feat(3, "Frenesi"),
      feat(6, "Fúria Inconsciente"),
      feat(10, "Presença Intimidante"),
      feat(14, "Retaliação"),
    ],
  },
  {
    key: "caminho-do-guerreiro-totemico",
    classKey: "barbaro",
    name: "Caminho do Guerreiro Totêmico",
    featureProgression: [
      feat(3, "Conselheiro Espiritual", "Totem Espiritual (escolha: Águia / Lobo / Urso)"),
      feat(6, "Aspecto da Besta"),
      feat(10, "Andarilho Espiritual"),
      feat(14, "Sintonia Totêmica"),
    ],
  },

  // ---------------------------------------------------------------------
  // Bardo (escolha no 3°) - Colégio de Bardo
  // ---------------------------------------------------------------------
  {
    key: "colegio-do-conhecimento",
    classKey: "bardo",
    name: "Colégio do Conhecimento",
    featureProgression: [
      feat(3, "Proficiência Adicional (3 perícias)", "Palavras de Interrupção"),
      feat(6, "Segredos Mágicos Adicionais (2 magias de qualquer classe)"),
      feat(14, "Perícia Inigualável"),
    ],
  },
  {
    key: "colegio-da-bravura",
    classKey: "bardo",
    name: "Colégio da Bravura",
    featureProgression: [
      feat(3, "Proficiência Adicional (armadura média, escudos, armas marciais)", "Inspiração em Combate"),
      feat(6, "Ataque Extra"),
      feat(14, "Magia de Batalha"),
    ],
  },

  // ---------------------------------------------------------------------
  // Bruxo (escolha no 1°) - Patrono Transcendental
  // Listas expandidas dos patronos NÃO são auto-concedidas (o Bruxo ainda escolhe magias
  // conhecidas normalmente) - ficam só anotadas aqui como lembrete de opções extras disponíveis.
  // ---------------------------------------------------------------------
  {
    key: "arquifada",
    classKey: "bruxo",
    name: "Arquifada",
    featureProgression: [
      feat(
        1,
        "Presença Feérica",
        "Lista Expandida (fogo das fadas, sono, acalmar emoções, força fantasmagórica, piscar, ampliar plantas, dominar besta, invisibilidade maior, dominar pessoa, similaridade)"
      ),
      feat(6, "Névoa de Fuga"),
      feat(10, "Defesa Sedutora"),
      feat(14, "Delírio Sombrio"),
    ],
  },
  {
    key: "corruptor",
    classKey: "bruxo",
    name: "Corruptor",
    featureProgression: [
      feat(
        1,
        "Bênção do Obscuro",
        "Lista Expandida (mãos flamejantes, comando, cegueira/surdez, raio ardente, bola de fogo, névoa fétida, escudo de fogo, muralha de fogo, coluna de chamas, consagrar)"
      ),
      feat(6, "Sorte do Próprio Obscuro"),
      feat(10, "Resistência Demoníaca"),
      feat(14, "Lançar no Inferno"),
    ],
  },
  {
    key: "grande-antigo",
    classKey: "bruxo",
    name: "Grande Antigo",
    featureProgression: [
      feat(
        1,
        "Despertar a Mente",
        "Lista Expandida (sussurros dissonantes, riso histérico de Tasha, detectar pensamentos, força fantasmagórica, clarividência, enviar mensagem, dominar besta, tentáculos negros de Evard, dominar pessoa, telecinésia)"
      ),
      feat(6, "Proteção Entrópica"),
      feat(10, "Escudo de Pensamentos"),
      feat(14, "Criar Lacaio"),
    ],
  },

  // ---------------------------------------------------------------------
  // Clérigo (escolha no 1°) - Domínio Divino
  // Magias de domínio SÃO sempre preparadas (não contam na cota de magias conhecidas/preparadas).
  // ---------------------------------------------------------------------
  {
    key: "dominio-do-conhecimento",
    classKey: "clerigo",
    name: "Domínio do Conhecimento",
    featureProgression: [
      feat(1, "Bênçãos do Conhecimento (2 idiomas, 2 perícias, especialização)"),
      feat(2, "Canalizar Divindade: Conhecimento das Eras"),
      feat(6, "Canalizar Divindade: Ler Pensamentos"),
      feat(8, "Conjuração Poderosa"),
      feat(17, "Visões do Passado"),
    ],
    grantedSpellsByLevel: [
      granted(1, "Comando", "Identificação"),
      granted(3, "Augúrio", "Sugestão"),
      granted(5, "Dificultar Detecção", "Falar com os Mortos"),
      granted(7, "Olho Arcano", "Confusão"),
      granted(9, "Conhecimento Lendário", "Vidência"),
    ],
  },
  {
    key: "dominio-da-enganacao",
    classKey: "clerigo",
    name: "Domínio da Enganação",
    featureProgression: [
      feat(1, "Bênção do Trapaceiro"),
      feat(2, "Canalizar Divindade: Invocar Duplicidade"),
      feat(6, "Canalizar Divindade: Manto de Sombras"),
      feat(8, "Golpe Divino"),
      feat(17, "Duplicidade Aprimorada"),
    ],
    grantedSpellsByLevel: [
      granted(1, "Enfeitiçar Pessoa", "Disfarçar-se"),
      granted(3, "Reflexos", "Passos sem Pegadas"),
      granted(5, "Piscar", "Dissipar Magia"),
      granted(7, "Porta Dimensional", "Metamorfose"),
      granted(9, "Dominar Pessoa", "Modificar Memória"),
    ],
  },
  {
    key: "dominio-da-guerra",
    classKey: "clerigo",
    name: "Domínio da Guerra",
    featureProgression: [
      feat(1, "Proficiência Adicional (armas marciais, armaduras pesadas)", "Sacerdote da Guerra"),
      feat(2, "Canalizar Divindade: Ataque Dirigido"),
      feat(6, "Canalizar Divindade: Bênção do Deus da Guerra"),
      feat(8, "Golpe Divino"),
      feat(17, "Avatar da Batalha"),
    ],
    grantedSpellsByLevel: [
      granted(1, "Auxílio Divino", "Escudo da Fé"),
      granted(3, "Arma Mágica", "Arma Espiritual"),
      granted(5, "Manto do Cruzado", "Espíritos Guardiões"),
      granted(7, "Movimentação Livre", "Pele de Pedra"),
      granted(9, "Coluna de Chamas", "Imobilizar Monstro"),
    ],
  },
  {
    key: "dominio-da-luz",
    classKey: "clerigo",
    name: "Domínio da Luz",
    featureProgression: [
      feat(1, "Truque Adicional (Luz)", "Labareda Protetora"),
      feat(2, "Canalizar Divindade: Radiação do Amanhecer"),
      feat(6, "Labareda Aprimorada"),
      feat(8, "Conjuração Poderosa"),
      feat(17, "Coroa de Luz"),
    ],
    grantedSpellsByLevel: [
      granted(1, "Mãos Flamejantes", "Fogo das Fadas"),
      granted(3, "Esfera Flamejante", "Raio Ardente"),
      granted(5, "Luz do Dia", "Bola de Fogo"),
      granted(7, "Guardião da Fé", "Muralha de Fogo"),
      granted(9, "Coluna de Chamas", "Vidência"),
    ],
  },
  {
    key: "dominio-da-natureza",
    classKey: "clerigo",
    name: "Domínio da Natureza",
    featureProgression: [
      feat(1, "Acólito da Natureza (1 truque de druida, 1 perícia)", "Proficiência Adicional (armadura pesada)"),
      feat(2, "Canalizar Divindade: Enfeitiçar Animais e Plantas"),
      feat(6, "Amortecer Elementos"),
      feat(8, "Golpe Divino"),
      feat(17, "Senhor da Natureza"),
    ],
    grantedSpellsByLevel: [
      granted(1, "Amizade Animal", "Falar com Animais"),
      granted(3, "Pele de Árvore", "Crescer Espinhos"),
      granted(5, "Ampliar Plantas", "Muralha de Vento"),
      granted(7, "Dominar Besta", "Vinha Esmagadora"),
      granted(9, "Praga de Insetos", "Caminhar em Árvores"),
    ],
  },
  {
    key: "dominio-da-tempestade",
    classKey: "clerigo",
    name: "Domínio da Tempestade",
    featureProgression: [
      feat(1, "Proficiência Adicional (armas marciais, armaduras pesadas)", "Ira da Tormenta"),
      feat(2, "Canalizar Divindade: Ira Destruidora"),
      feat(6, "Golpe de Relâmpago"),
      feat(8, "Golpe Divino"),
      feat(17, "Filho da Tormenta"),
    ],
    grantedSpellsByLevel: [
      granted(1, "Névoa Obscurecente", "Onda Trovejante"),
      granted(3, "Lufada de Vento", "Despedaçar"),
      granted(5, "Convocar Relâmpagos", "Nevasca"),
      granted(7, "Controlar a Água", "Tempestade de Gelo"),
      granted(9, "Onda Destrutiva", "Praga de Insetos"),
    ],
  },
  {
    key: "dominio-da-vida",
    classKey: "clerigo",
    name: "Domínio da Vida",
    featureProgression: [
      feat(1, "Proficiência Adicional (armadura pesada)", "Discípulo da Vida"),
      feat(2, "Canalizar Divindade: Preservar a Vida"),
      feat(6, "Curandeiro Abençoado"),
      feat(8, "Golpe Divino"),
      feat(17, "Cura Suprema"),
    ],
    grantedSpellsByLevel: [
      granted(1, "Bênção", "Curar Ferimentos"),
      granted(3, "Restauração Menor", "Arma Espiritual"),
      granted(5, "Sinal de Esperança", "Revivificar"),
      granted(7, "Proteção contra a Morte", "Guardião da Fé"),
      granted(9, "Curar Ferimentos em Massa", "Reviver os Mortos"),
    ],
  },

  // ---------------------------------------------------------------------
  // Druida (escolha no 2°) - Círculo Druídico
  // ---------------------------------------------------------------------
  {
    key: "circulo-da-terra",
    classKey: "druida",
    name: "Círculo da Terra",
    featureProgression: [
      feat(2, "Truque Adicional", "Recuperação Natural", "Magias de Círculo (por terreno escolhido)"),
      feat(6, "Caminho da Floresta"),
      feat(10, "Proteção Natural"),
      feat(14, "Santuário Natural"),
    ],
  },
  {
    key: "circulo-da-lua",
    classKey: "druida",
    name: "Círculo da Lua",
    featureProgression: [
      feat(2, "Forma Selvagem de Combate", "Formas de Círculo"),
      feat(6, "Ataque Primordial"),
      feat(10, "Forma Selvagem de Elemental"),
      feat(14, "Mil Formas"),
    ],
  },

  // ---------------------------------------------------------------------
  // Feiticeiro (escolha no 1°) - Origem de Feitiçaria
  // ---------------------------------------------------------------------
  {
    key: "linhagem-draconica",
    classKey: "feiticeiro",
    name: "Linhagem Dracônica",
    featureProgression: [
      feat(1, "Ancestral Dracônico (escolha: tipo de dragão/dano)", "Resiliência Dracônica"),
      feat(6, "Afinidade Elemental"),
      feat(14, "Asas de Dragão"),
      feat(18, "Presença Dracônica"),
    ],
  },
  {
    key: "magia-selvagem",
    classKey: "feiticeiro",
    name: "Magia Selvagem",
    featureProgression: [
      feat(1, "Surto de Magia Selvagem", "Marés de Caos"),
      feat(6, "Dobrar a Sorte"),
      feat(14, "Caos Controlado"),
      feat(18, "Bombardeio de Magia"),
    ],
  },

  // ---------------------------------------------------------------------
  // Guerreiro (escolha no 3°) - Arquétipo Marcial
  // ---------------------------------------------------------------------
  {
    key: "campeao",
    classKey: "guerreiro",
    name: "Campeão",
    featureProgression: [
      feat(3, "Crítico Aprimorado (19-20)"),
      feat(7, "Atletismo Extraordinário"),
      feat(10, "Estilo de Luta Adicional"),
      feat(15, "Crítico Superior (18-20)"),
      feat(18, "Sobrevivente"),
    ],
  },
  {
    key: "mestre-de-batalha",
    classKey: "guerreiro",
    name: "Mestre de Batalha",
    featureProgression: [
      feat(3, "Superioridade em Combate (3 manobras à escolha, 4 dados de superioridade d8)", "Estudioso da Guerra"),
      feat(7, "Conheça seu Inimigo", "+2 manobras"),
      feat(10, "Superioridade em Combate Aprimorada (dado vira d10)", "+2 manobras"),
      feat(15, "Implacável", "+2 manobras"),
      feat(18, "Dado de superioridade vira d12"),
    ],
  },
  {
    key: "cavaleiro-arcano",
    classKey: "guerreiro",
    name: "Cavaleiro Arcano",
    featureProgression: [
      feat(3, "Conjuração (magias de mago, foco em abjuração/evocação)", "Vínculo com Arma"),
      feat(7, "Magia de Guerra"),
      feat(10, "Golpe Místico"),
      feat(15, "Investida Arcana"),
      feat(18, "Magia de Guerra Aprimorada"),
    ],
  },

  // ---------------------------------------------------------------------
  // Ladino (escolha no 3°) - Arquétipo de Ladino
  // ---------------------------------------------------------------------
  {
    key: "ladrao",
    classKey: "ladino",
    name: "Ladrão",
    featureProgression: [
      feat(3, "Mãos Rápidas", "Andarilho de Telhados"),
      feat(9, "Furtividade Suprema"),
      feat(13, "Usar Instrumento Mágico"),
      feat(17, "Reflexos de Ladrão"),
    ],
  },
  {
    key: "assassino",
    classKey: "ladino",
    name: "Assassino",
    featureProgression: [
      feat(3, "Proficiência Adicional (kit de disfarce, kit de venenos)", "Assassinar"),
      feat(9, "Especialização em Infiltração"),
      feat(13, "Impostor"),
      feat(17, "Golpe Letal"),
    ],
  },
  {
    key: "trapaceiro-arcano",
    classKey: "ladino",
    name: "Trapaceiro Arcano",
    featureProgression: [
      feat(3, "Conjuração (magias de mago, foco em encantamento/ilusão)", "Mãos Mágicas Malabaristas"),
      feat(9, "Emboscada Mágica"),
      feat(13, "Trapaceiro Versátil"),
      feat(17, "Ladrão de Magia"),
    ],
  },

  // ---------------------------------------------------------------------
  // Mago (escolha no 2°) - Tradição Arcana (as 8 escolas)
  // ---------------------------------------------------------------------
  {
    key: "abjuracao",
    classKey: "mago",
    name: "Abjuração",
    featureProgression: [
      feat(2, "Abjuração Instruída", "Proteção Arcana"),
      feat(6, "Proteção Projetada"),
      feat(10, "Abjuração Aprimorada"),
      feat(14, "Resistência à Magia"),
    ],
  },
  {
    key: "adivinhacao",
    classKey: "mago",
    name: "Adivinhação",
    featureProgression: [
      feat(2, "Adivinhação Instruída", "Prodígio"),
      feat(6, "Especialista em Adivinhação"),
      feat(10, "O Terceiro Olho"),
      feat(14, "Prodígio Maior"),
    ],
  },
  {
    key: "conjuracao-mago",
    classKey: "mago",
    name: "Conjuração",
    featureProgression: [
      feat(2, "Conjuração Instruída", "Conjuração Menor"),
      feat(6, "Transposição Benigna"),
      feat(10, "Conjuração Focada"),
      feat(14, "Invocações Resistentes"),
    ],
  },
  {
    key: "encantamento",
    classKey: "mago",
    name: "Encantamento",
    featureProgression: [
      feat(2, "Encantamento Instruído", "Olhar Hipnotizante"),
      feat(6, "Encanto Instintivo"),
      feat(10, "Dividir Encantamento"),
      feat(14, "Alterar Memórias"),
    ],
  },
  {
    key: "evocacao",
    classKey: "mago",
    name: "Evocação",
    featureProgression: [
      feat(2, "Evocação Instruída", "Esculpir Magias"),
      feat(6, "Truque Potente"),
      feat(10, "Evocação Potencializada"),
      feat(14, "Sobrecarga"),
    ],
  },
  {
    key: "ilusao",
    classKey: "mago",
    name: "Ilusão",
    featureProgression: [
      feat(2, "Ilusão Instruída", "Ilusão Menor Aprimorada"),
      feat(6, "Ilusões Moldáveis"),
      feat(10, "Eu Ilusório"),
      feat(14, "Realidade Ilusória"),
    ],
  },
  {
    key: "necromancia",
    classKey: "mago",
    name: "Necromancia",
    featureProgression: [
      feat(2, "Necromancia Instruída", "Colheita Sinistra"),
      feat(6, "Escravos Mortos-Vivos"),
      feat(10, "Acostumado à Morte-Vida"),
      feat(14, "Comandar Mortos-Vivos"),
    ],
  },
  {
    key: "transmutacao",
    classKey: "mago",
    name: "Transmutação",
    featureProgression: [
      feat(2, "Transmutação Instruída", "Alquimia Menor"),
      feat(6, "Pedra de Transmutador"),
      feat(10, "Metamorfo"),
      feat(14, "Mestre Transmutador"),
    ],
  },

  // ---------------------------------------------------------------------
  // Monge (escolha no 3°) - Tradição Monástica
  // ---------------------------------------------------------------------
  {
    key: "caminho-da-mao-aberta",
    classKey: "monge",
    name: "Caminho da Mão Aberta",
    featureProgression: [
      feat(3, "Técnica da Mão Aberta"),
      feat(6, "Integridade Corporal"),
      feat(11, "Tranquilidade"),
      feat(17, "Palma Vibrante"),
    ],
  },
  {
    key: "caminho-da-sombra",
    classKey: "monge",
    name: "Caminho da Sombra",
    featureProgression: [
      feat(3, "Artes Sombrias"),
      feat(6, "Passo das Sombras"),
      feat(11, "Manto de Sombras"),
      feat(17, "Oportunista"),
    ],
  },
  {
    key: "caminho-dos-quatro-elementos",
    classKey: "monge",
    name: "Caminho dos Quatro Elementos",
    featureProgression: [
      feat(3, "Discípulo dos Elementos (Sintonia Elemental + 1 disciplina à escolha)"),
      feat(6, "+1 disciplina elemental à escolha"),
      feat(11, "+1 disciplina elemental à escolha"),
      feat(17, "+1 disciplina elemental à escolha"),
    ],
  },

  // ---------------------------------------------------------------------
  // Paladino (escolha no 3°) - Juramento Sagrado
  // Magias de juramento SÃO sempre preparadas (não contam na cota de magias conhecidas).
  // ---------------------------------------------------------------------
  {
    key: "juramento-de-devocao",
    classKey: "paladino",
    name: "Juramento de Devoção",
    featureProgression: [
      feat(3, "Canalizar Divindade (Arma Sagrada, Expulsar o Profano)"),
      feat(7, "Aura de Devoção"),
      feat(15, "Pureza de Espírito"),
      feat(20, "Halo Sagrado"),
    ],
    grantedSpellsByLevel: [
      granted(3, "Proteção contra o Bem e Mal", "Santuário"),
      granted(5, "Restauração Menor", "Zona da Verdade"),
      granted(9, "Sinal de Esperança", "Dissipar Magia"),
      granted(13, "Movimentação Livre", "Guardião da Fé"),
      granted(17, "Comunhão", "Coluna de Chamas"),
    ],
  },
  {
    key: "juramento-dos-anciaos",
    classKey: "paladino",
    name: "Juramento dos Anciões",
    featureProgression: [
      feat(3, "Canalizar Divindade (Fúria da Natureza, Expulsar os Infiéis)"),
      feat(7, "Aura de Vigilância"),
      feat(15, "Sentinela Imortal"),
      feat(20, "Campeão dos Anciões"),
    ],
    grantedSpellsByLevel: [
      granted(3, "Golpe Constritor", "Falar com Animais"),
      granted(5, "Raio Lunar", "Passo Nebuloso"),
      granted(9, "Ampliar Plantas", "Proteção contra Energia"),
      granted(13, "Tempestade de Gelo", "Pele de Pedra"),
      granted(17, "Comunhão com a Natureza", "Caminhar em Árvores"),
    ],
  },
  {
    key: "juramento-de-vinganca",
    classKey: "paladino",
    name: "Juramento de Vingança",
    featureProgression: [
      feat(3, "Canalizar Divindade (Abjurar Inimigo, Voto de Inimizade)"),
      feat(7, "Vingador Implacável"),
      feat(15, "Alma de Vingança"),
      feat(20, "Anjo Vingador"),
    ],
    grantedSpellsByLevel: [
      granted(3, "Perdição", "Marca do Caçador"),
      granted(5, "Imobilizar Pessoa", "Passo Nebuloso"),
      granted(9, "Velocidade", "Proteção contra Energia"),
      granted(13, "Banimento", "Porta Dimensional"),
      granted(17, "Imobilizar Monstro", "Vidência"),
    ],
  },

  // ---------------------------------------------------------------------
  // Patrulheiro (escolha no 3°) - Conclave de Patrulheiro
  // ---------------------------------------------------------------------
  {
    key: "conclave-da-besta",
    classKey: "patrulheiro",
    name: "Conclave da Besta",
    featureProgression: [
      feat(3, "Companheiro Animal", "Vínculo com o Companheiro"),
      feat(5, "Ataque Coordenado"),
      feat(7, "Defesa da Besta"),
      feat(11, "Tempestade de Garras e Presas"),
      feat(15, "Defesa da Besta Superior"),
    ],
  },
  {
    key: "conclave-do-cacador",
    classKey: "patrulheiro",
    name: "Conclave do Caçador",
    featureProgression: [
      feat(3, "Presa do Caçador (escolha: Assassino de Colossos / Matador de Gigantes / Destruidor de Hordas)"),
      feat(7, "Táticas Defensivas (escolha: Escapar da Horda / Defesa Contra Múltiplos Ataques / Vontade de Aço)"),
      feat(11, "Ataque Múltiplo (escolha: Saraivada / Ataque Giratório)"),
      feat(15, "Defesa de Caçador Superior (escolha: Evasão / Manter-se Contra a Maré / Esquiva Sobrenatural)"),
    ],
  },
  {
    key: "conclave-do-rastreador-subterraneo",
    classKey: "patrulheiro",
    name: "Conclave do Rastreador Subterrâneo",
    featureProgression: [
      feat(3, "Batedor do Subterrâneo", "Magia do Rastreador Subterrâneo (visão no escuro 27m)"),
      feat(7, "Mente de Aço"),
      feat(11, "Rajada do Rastreador"),
      feat(15, "Esquiva do Rastreador"),
    ],
  },
];
