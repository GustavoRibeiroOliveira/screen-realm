/**
 * Dados mecânicos das 12 classes básicas de D&D 5e (edição em português),
 * extraídos do Livro do Jogador, Capítulo 3 (Classes) e Capítulo 11
 * (Magias - listas de magias por classe). Catálogo de referência estático,
 * compartilhado entre todas as campanhas.
 *
 * Observação sobre subclasses conjuradoras parciais: Guerreiro (Cavaleiro
 * Arcano) e Ladino (Trapaceiro Arcano) ganham conjuração limitada através
 * de suas subclasses (arquétipos), não da classe base. Como este arquivo
 * modela apenas as classes básicas, essas magias de subclasse não estão
 * representadas aqui - `spellcastingAbility`/`spellSlotProgression` desses
 * duas classes ficam undefined.
 */

import type { ClassDefinition, ClassSpellSlotRow } from "./types";

// ---------------------------------------------------------------------------
// Progressões de espaço de magia (índice 0 = 1° círculo ... índice 8 = 9°)
// ---------------------------------------------------------------------------

/** Progressão padrão de conjurador completo (Bardo, Clérigo, Druida, Feiticeiro, Mago). */
const FULL_CASTER_SLOTS: number[][] = [
  [2, 0, 0, 0, 0, 0, 0, 0, 0], // 1
  [3, 0, 0, 0, 0, 0, 0, 0, 0], // 2
  [4, 2, 0, 0, 0, 0, 0, 0, 0], // 3
  [4, 3, 0, 0, 0, 0, 0, 0, 0], // 4
  [4, 3, 2, 0, 0, 0, 0, 0, 0], // 5
  [4, 3, 3, 0, 0, 0, 0, 0, 0], // 6
  [4, 3, 3, 1, 0, 0, 0, 0, 0], // 7
  [4, 3, 3, 2, 0, 0, 0, 0, 0], // 8
  [4, 3, 3, 3, 1, 0, 0, 0, 0], // 9
  [4, 3, 3, 3, 2, 0, 0, 0, 0], // 10
  [4, 3, 3, 3, 2, 1, 0, 0, 0], // 11
  [4, 3, 3, 3, 2, 1, 0, 0, 0], // 12
  [4, 3, 3, 3, 2, 1, 1, 0, 0], // 13
  [4, 3, 3, 3, 2, 1, 1, 0, 0], // 14
  [4, 3, 3, 3, 2, 1, 1, 1, 0], // 15
  [4, 3, 3, 3, 2, 1, 1, 1, 0], // 16
  [4, 3, 3, 3, 2, 1, 1, 1, 1], // 17
  [4, 3, 3, 3, 3, 1, 1, 1, 1], // 18
  [4, 3, 3, 3, 3, 2, 1, 1, 1], // 19
  [4, 3, 3, 3, 3, 2, 2, 1, 1], // 20
];

/** Progressão de conjurador parcial (Paladino, Patrulheiro) - começa no nível 2. */
const HALF_CASTER_SLOTS: number[][] = [
  [0, 0, 0, 0, 0, 0, 0, 0, 0], // 1 (ainda não conjura)
  [2, 0, 0, 0, 0, 0, 0, 0, 0], // 2
  [3, 0, 0, 0, 0, 0, 0, 0, 0], // 3
  [3, 0, 0, 0, 0, 0, 0, 0, 0], // 4
  [4, 2, 0, 0, 0, 0, 0, 0, 0], // 5
  [4, 2, 0, 0, 0, 0, 0, 0, 0], // 6
  [4, 3, 0, 0, 0, 0, 0, 0, 0], // 7
  [4, 3, 0, 0, 0, 0, 0, 0, 0], // 8
  [4, 3, 2, 0, 0, 0, 0, 0, 0], // 9
  [4, 3, 2, 0, 0, 0, 0, 0, 0], // 10
  [4, 3, 3, 0, 0, 0, 0, 0, 0], // 11
  [4, 3, 3, 0, 0, 0, 0, 0, 0], // 12
  [4, 3, 3, 1, 0, 0, 0, 0, 0], // 13
  [4, 3, 3, 1, 0, 0, 0, 0, 0], // 14
  [4, 3, 3, 2, 0, 0, 0, 0, 0], // 15
  [4, 3, 3, 2, 0, 0, 0, 0, 0], // 16
  [4, 3, 3, 3, 1, 0, 0, 0, 0], // 17
  [4, 3, 3, 3, 1, 0, 0, 0, 0], // 18
  [4, 3, 3, 3, 2, 0, 0, 0, 0], // 19
  [4, 3, 3, 3, 2, 0, 0, 0, 0], // 20
];

/**
 * Magia de Pacto do Bruxo: poucos espaços, todos do mesmo círculo, que sobe
 * de nível à medida que o bruxo avança (progressão bem diferente da dos
 * outros conjuradores).
 */
const PACT_MAGIC_SLOTS: number[][] = [
  [1, 0, 0, 0, 0, 0, 0, 0, 0], // 1 - 1 espaço de 1°
  [2, 0, 0, 0, 0, 0, 0, 0, 0], // 2 - 2 espaços de 1°
  [0, 2, 0, 0, 0, 0, 0, 0, 0], // 3 - 2 espaços de 2°
  [0, 2, 0, 0, 0, 0, 0, 0, 0], // 4
  [0, 0, 2, 0, 0, 0, 0, 0, 0], // 5 - 2 espaços de 3°
  [0, 0, 2, 0, 0, 0, 0, 0, 0], // 6
  [0, 0, 0, 2, 0, 0, 0, 0, 0], // 7 - 2 espaços de 4°
  [0, 0, 0, 2, 0, 0, 0, 0, 0], // 8
  [0, 0, 0, 0, 2, 0, 0, 0, 0], // 9 - 2 espaços de 5°
  [0, 0, 0, 0, 2, 0, 0, 0, 0], // 10
  [0, 0, 0, 0, 3, 0, 0, 0, 0], // 11 - 3 espaços de 5°
  [0, 0, 0, 0, 3, 0, 0, 0, 0], // 12
  [0, 0, 0, 0, 3, 0, 0, 0, 0], // 13
  [0, 0, 0, 0, 3, 0, 0, 0, 0], // 14
  [0, 0, 0, 0, 3, 0, 0, 0, 0], // 15
  [0, 0, 0, 0, 3, 0, 0, 0, 0], // 16
  [0, 0, 0, 0, 4, 0, 0, 0, 0], // 17 - 4 espaços de 5°
  [0, 0, 0, 0, 4, 0, 0, 0, 0], // 18
  [0, 0, 0, 0, 4, 0, 0, 0, 0], // 19
  [0, 0, 0, 0, 4, 0, 0, 0, 0], // 20
];

function buildRows(
  slots: number[][],
  cantripsKnown?: (number | undefined)[],
  spellsKnown?: (number | undefined)[],
): ClassSpellSlotRow[] {
  return slots.map((row, i) => {
    const entry: ClassSpellSlotRow = { level: i + 1, slots: row };
    if (cantripsKnown && cantripsKnown[i] !== undefined) {
      entry.cantripsKnown = cantripsKnown[i];
    }
    if (spellsKnown && spellsKnown[i] !== undefined) {
      entry.spellsKnown = spellsKnown[i];
    }
    return entry;
  });
}

const BARDO_CANTRIPS = [2, 2, 2, 3, 3, 3, 3, 3, 3, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4];
const BARDO_SPELLS_KNOWN = [4, 5, 6, 7, 8, 9, 10, 11, 12, 14, 15, 15, 16, 18, 19, 19, 20, 22, 22, 22];

const BRUXO_CANTRIPS = [2, 2, 2, 3, 3, 3, 3, 3, 3, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4];
const BRUXO_SPELLS_KNOWN = [2, 3, 4, 5, 6, 7, 8, 9, 10, 10, 11, 11, 12, 12, 13, 13, 14, 14, 15, 15];

const CLERIGO_CANTRIPS = [3, 3, 3, 4, 4, 4, 4, 4, 4, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5];

const DRUIDA_CANTRIPS = [2, 2, 2, 3, 3, 3, 3, 3, 3, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4];

const FEITICEIRO_CANTRIPS = [4, 4, 4, 5, 5, 5, 5, 5, 5, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6];
const FEITICEIRO_SPELLS_KNOWN = [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 12, 13, 13, 14, 14, 15, 15, 15, 15];

const MAGO_CANTRIPS = [3, 3, 3, 4, 4, 4, 4, 4, 4, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5];

const PATRULHEIRO_SPELLS_KNOWN: (number | undefined)[] = [
  undefined,
  2,
  3,
  3,
  4,
  4,
  5,
  5,
  6,
  6,
  7,
  7,
  8,
  8,
  9,
  9,
  10,
  10,
  11,
  11,
];

// ---------------------------------------------------------------------------
// Listas de magias por classe conjuradora (Capítulo 11 do Livro do Jogador)
// ---------------------------------------------------------------------------

const BARDO_SPELLS: string[] = [
  // Truques
  "Amizade", "Ataque Certeiro", "Consertar", "Globos de Luz", "Ilusão Menor", "Luz",
  "Mãos Mágicas", "Mensagem", "Prestidigitação", "Proteção contra Lâminas", "Zombaria Viciosa",
  // 1º círculo
  "Amizade Animal", "Compreender Idiomas", "Curar Ferimentos", "Detectar Magia", "Disfarçar-se",
  "Enfeitiçar Pessoa", "Escrita Ilusória", "Falar com Animais", "Fogo das Fadas", "Heroísmo",
  "Identificação", "Imagem Silenciosa", "Onda Trovejante", "Queda Suave", "Palavra Curativa",
  "Passos Longos", "Perdição", "Riso Histérico de Tasha", "Servo Invisível", "Sono",
  "Sussurros Dissonantes",
  // 2º círculo
  "Acalmar Emoções", "Aprimorar Habilidade", "Arrombar", "Boca Encantada", "Cativar",
  "Cegueira/Surdez", "Coroa da Loucura", "Esquentar Metal", "Despedaçar", "Força Fantasmagórica",
  "Detectar Pensamentos", "Imobilizar Pessoa", "Invisibilidade", "Localizar Animais ou Plantas",
  "Localizar Objeto", "Mensageiro Animal", "Nuvem de Adagas", "Restauração Menor", "Silêncio",
  "Sugestão", "Ver o Invisível", "Zona da Verdade",
  // 3º círculo
  "Ampliar Plantas", "Clarividência", "Dificultar Detecção", "Dissipar Magia", "Enviar Mensagem",
  "Falar com os Mortos", "Falar com Plantas", "Forjar Morte", "Glifo de Vigilância", "Idiomas",
  "Imagem Maior", "Medo", "Névoa Fétida", "Padrão Hipnótico", "Pequena Cabana de Leomund",
  "Rogar Maldição",
  // 4º círculo
  "Confusão", "Compulsão", "Movimentação Livre", "Invisibilidade Maior", "Localizar Criatura",
  "Metamorfose", "Porta Dimensional", "Terreno Alucinógeno",
  // 5º círculo
  "Âncora Planar", "Animar Objetos", "Círculo de Teletransporte", "Conhecimento Lendário",
  "Curar Ferimentos em Massa", "Despertar", "Despistar", "Dominar Pessoa", "Imobilizar Monstro",
  "Missão", "Modificar Memória", "Restauração Maior", "Reviver os Mortos", "Similaridade",
  "Sonho", "Vidência",
  // 6º círculo
  "Ataque Visual", "Dança Irresistível de Otto", "Encontrar o Caminho", "Ilusão Programada",
  "Proteger Fortaleza", "Sugestão em Massa", "Visão da Verdade",
  // 7º círculo
  "Espada de Mordenkainen", "Forma Etérea", "Miragem", "Mansão Magnifica de Mordenkainen",
  "Prisão de Energia", "Projetar Imagem", "Regeneração", "Ressurreição", "Símbolo", "Teletransporte",
  // 8º círculo
  "Dominar Monstro", "Enfraquecer Intelecto", "Limpar a Mente", "Loquacidade",
  "Palavra de Poder Atordoar",
  // 9º círculo
  "Palavra de Poder Curar", "Palavra de Poder Matar", "Metamorfose Verdadeira", "Sexto Sentido",
];

const BRUXO_SPELLS: string[] = [
  // Truques
  "Amizade", "Ataque Certeiro", "Ilusão Menor", "Mãos Mágicas", "Prestidigitação",
  "Proteção contra Lâminas", "Rajada de Veneno", "Rajada Mística", "Toque Arrepiante",
  // 1º círculo
  "Armadura de Agathys", "Braços de Hadar", "Bruxaria", "Compreender Idiomas", "Enfeitiçar Pessoa",
  "Escrita Ilusória", "Proteção contra o Bem e Mal", "Raio de Bruxa", "Recuo Acelerado",
  "Repreensão Infernal", "Servo Invisível",
  // 2º círculo
  "Cativar", "Coroa da Loucura", "Despedaçar", "Escuridão", "Imobilizar Pessoa", "Invisibilidade",
  "Nuvem de Adagas", "Passo Nebuloso", "Patas de Aranha", "Raio do Enfraquecimento", "Reflexos",
  "Sugestão",
  // 3º círculo
  "Círculo Mágico", "Contramágica", "Dissipar Magia", "Fome de Hadar", "Forma Gasosa", "Idiomas",
  "Imagem Maior", "Remover Maldição", "Medo", "Padrão Hipnótico", "Toque Vampírico", "Voo",
  // 4º círculo
  "Banimento", "Porta Dimensional", "Malogro", "Terreno Alucinógeno",
  // 5º círculo
  "Contato Extraplanar", "Imobilizar Monstro", "Sonho", "Vidência",
  // 6º círculo
  "Ataque Visual", "Círculo da Morte", "Conjurar Fada", "Criar Mortos-Vivos", "Carne para Pedra",
  "Portal Arcano", "Sugestão em Massa", "Visão da Verdade",
  // 7º círculo
  "Dedo da Morte", "Forma Etérea", "Prisão de Energia", "Viagem Planar",
  // 8º círculo
  "Dominar Monstro", "Enfraquecer Intelecto", "Loquacidade", "Palavra de Poder Atordoar",
  "Semiplano",
  // 9º círculo
  "Aprisionamento", "Metamorfose Verdadeira", "Palavra de Poder Matar", "Projeção Astral",
  "Sexto Sentido",
];

const CLERIGO_SPELLS: string[] = [
  // Truques
  "Chama Sagrada", "Consertar", "Estabilizar", "Luz", "Orientação", "Resistência", "Taumaturgia",
  // 1º círculo
  "Bênção", "Comando", "Criar ou Destruir Água", "Curar Ferimentos", "Detectar Magia",
  "Detectar o Bem e Mal", "Detectar Veneno e Doença", "Escudo da Fé", "Infligir Ferimentos",
  "Palavra Curativa", "Perdição", "Proteção contra o Bem e Mal", "Purificar Alimentos",
  "Raio Guiador", "Santuário",
  // 2º círculo
  "Acalmar Emoções", "Ajuda", "Aprimorar Habilidade", "Arma Espiritual", "Augúrio",
  "Cegueira/Surdez", "Chama Continua", "Encontrar Armadilhas", "Imobilizar Pessoa",
  "Localizar Objeto", "Oração Curativa", "Proteção contra Veneno", "Repouso Tranquilo",
  "Restauração Menor", "Silêncio", "Vínculo Protetor", "Zona da Verdade",
  // 3º círculo
  "Andar na Água", "Animar Mortos", "Círculo Mágico", "Clarividência", "Criar Alimentos",
  "Dissipar Magia", "Enviar Mensagem", "Espíritos Guardiões", "Falar com os Mortos",
  "Forjar Morte", "Glifo de Vigilância", "Idiomas", "Luz do Dia", "Mesclar-se às Rochas",
  "Palavra Curativa em Massa", "Proteção contra Energia", "Rogar Maldição", "Sinal de Esperança",
  "Remover Maldição", "Revivificar",
  // 4º círculo
  "Adivinhação", "Banimento", "Controlar a Água", "Localizar Criatura", "Guardião da Fé",
  "Moldar Rochas", "Movimentação Livre", "Proteção contra a Morte",
  // 5º círculo
  "Âncora Planar", "Coluna de Chamas", "Comunhão", "Conhecimento Lendário", "Consagrar",
  "Curar Ferimentos em Massa", "Dissipar o Bem e Mal", "Missão", "Praga", "Praga de Insetos",
  "Restauração Maior", "Reviver os Mortos", "Vidência",
  // 6º círculo
  "Aliado Planar", "Barreira de Lâminas", "Criar Mortos-Vivos", "Cura Completa",
  "Encontrar o Caminho", "Doença Plena", "Banquete de Heróis", "Palavra de Recordação",
  "Proibição", "Visão da Verdade",
  // 7º círculo
  "Conjurar Celestial", "Forma Etérea", "Palavra Divina", "Regeneração", "Ressurreição",
  "Símbolo", "Tempestade de Fogo", "Viagem Planar",
  // 8º círculo
  "Aura Sagrada", "Campo Antimagia", "Controlar o Clima", "Terremoto",
  // 9º círculo
  "Cura Completa em Massa", "Portal", "Projeção Astral", "Ressurreição Verdadeira",
];

const DRUIDA_SPELLS: string[] = [
  // Truques
  "Bordão Místico", "Chicote de Espinhos", "Consertar", "Criar Chamas", "Druidismo",
  "Orientação", "Rajada de Veneno",
  // 1º círculo
  "Amizade Animal", "Bom Fruto", "Constrição", "Criar ou Destruir Água", "Curar Ferimentos",
  "Detectar Magia", "Detectar Veneno e Doença", "Enfeitiçar Pessoa", "Falar com Animais",
  "Fogo das Fadas", "Névoa Obscurecente", "Onda Trovejante", "Palavra Curativa", "Passos Longos",
  "Purificar Alimentos", "Salto",
  // 2º círculo
  "Aprimorar Habilidade", "Crescer Espinhos", "Encontrar Armadilhas", "Esfera Flamejante",
  "Esquentar Metal", "Imobilizar Pessoa", "Lâmina Flamejante", "Localizar Animais ou Plantas",
  "Localizar Objeto", "Lufada de Vento", "Mensageiro Animal", "Passos sem Pegadas",
  "Pele de Árvore", "Proteção contra Veneno", "Raio Lunar", "Restauração Menor",
  "Sentido Bestial", "Visão no Escuro",
  // 3º círculo
  "Ampliar Plantas", "Andar na Água", "Conjurar Animais", "Convocar Relâmpagos",
  "Dissipar Magia", "Falar com Plantas", "Forjar Morte", "Luz do Dia", "Mesclar-se às Rochas",
  "Muralha de Vento", "Nevasca", "Proteção contra Energia", "Respirar na Água",
  // 4º círculo
  "Confusão", "Conjurar Elementais Menores", "Conjurar Seres da Floresta", "Controlar a Água",
  "Dominar Besta", "Inseto Gigante", "Localizar Criatura", "Malogro", "Metamorfose",
  "Moldar Rochas", "Movimentação Livre", "Muralha de Fogo", "Pele de Pedra",
  "Tempestade de Gelo", "Terreno Alucinógeno", "Vinha Esmagadora",
  // 5º círculo
  "Âncora Planar", "Caminhar em Árvores", "Conjurar Elemental", "Comunhão com a Natureza",
  "Cúpula Antivida", "Curar Ferimentos em Massa", "Despertar", "Missão", "Muralha de Pedra",
  "Praga", "Praga de Insetos", "Reencarnação", "Restauração Maior", "Vidência",
  // 6º círculo
  "Banquete de Heróis", "Caminhar no Vento", "Conjurar Fada", "Cura Completa",
  "Encontrar o Caminho", "Mover Terra", "Muralha de Espinhos", "Raio Solar",
  "Teletransporte por Árvores",
  // 7º círculo
  "Inverter a Gravidade", "Miragem", "Regeneração", "Tempestade de Fogo", "Viagem Planar",
  // 8º círculo
  "Antipatia/Simpatia", "Controlar o Clima", "Enfraquecer Intelecto", "Explosão Solar",
  "Formas Animais", "Terremoto", "Tsunami",
  // 9º círculo
  "Alterar Forma", "Ressurreição Verdadeira", "Sexto Sentido", "Tempestade da Vingança",
];

const FEITICEIRO_SPELLS: string[] = [
  // Truques
  "Amizade", "Ataque Certeiro", "Consertar", "Espirro Ácido", "Globos de Luz", "Ilusão Menor",
  "Luz", "Mãos Mágicas", "Mensagem", "Prestidigitação", "Proteção contra Lâminas",
  "Raio de Fogo", "Raio de Gelo", "Rajada de Veneno", "Toque Arrepiante", "Toque Chocante",
  // 1º círculo
  "Armadura Arcana", "Compreender Idiomas", "Detectar Magia", "Disfarçar-se", "Enfeitiçar Pessoa",
  "Escudo Arcano", "Imagem Silenciosa", "Leque Cromático", "Mãos Flamejantes", "Mísseis Mágicos",
  "Névoa Obscurecente", "Onda Trovejante", "Orbe Cromática", "Queda Suave", "Raio Adoecente",
  "Raio de Bruxa", "Recuo Acelerado", "Sono", "Salto", "Vitalidade Falsa",
  // 2º círculo
  "Alterar-se", "Aprimorar Habilidade", "Arrombar", "Aumentar/Reduzir", "Cegueira/Surdez",
  "Coroa da Loucura", "Despedaçar", "Detectar Pensamentos", "Escuridão", "Força Fantasmagórica",
  "Imobilizar Pessoa", "Invisibilidade", "Levitação", "Localizar Objeto", "Lufada de Vento",
  "Nublar", "Nuvem de Adagas", "Passo Nebuloso", "Patas de Aranha", "Raio Ardente",
  "Raio do Enfraquecimento", "Reflexos", "Sugestão", "Teia", "Visão no Escuro", "Ver o Invisível",
  // 3º círculo
  "Andar na Água", "Bola de Fogo", "Clarividência", "Contramágica", "Dissipar Magia",
  "Forma Gasosa", "Idiomas", "Imagem Maior", "Lentidão", "Luz do Dia", "Medo", "Nevasca",
  "Névoa Fétida", "Padrão Hipnótico", "Piscar", "Proteção contra Energia", "Relâmpago",
  "Respirar na Água", "Velocidade", "Voo",
  // 4º círculo
  "Banimento", "Confusão", "Dominar Besta", "Invisibilidade Maior", "Malogro", "Metamorfose",
  "Muralha de Fogo", "Pele de Pedra", "Porta Dimensional", "Tempestade de Gelo",
  // 5º círculo
  "Animar Objetos", "Círculo de Teletransporte", "Cone de Frio", "Criação", "Dominar Pessoa",
  // 6º círculo
  "Ataque Visual", "Carne para Pedra", "Círculo da Morte", "Corrente de Relâmpagos",
  "Desintegrar", "Globo de Invulnerabilidade", "Mover Terra", "Portal Arcano", "Raio Solar",
  "Sugestão em Massa", "Visão da Verdade",
  // 7º círculo
  "Bola de Fogo Controlável", "Dedo da Morte", "Forma Etérea", "Inverter a Gravidade",
  "Rajada Prismática", "Teletransporte", "Tempestade de Fogo", "Viagem Planar",
  // 8º círculo
  "Dominar Monstro", "Explosão Solar", "Nuvem Incendiária", "Palavra de Poder Atordoar",
  "Terremoto",
  // 9º círculo
  "Chuva de Meteoros", "Desejo", "Palavra de Poder Matar", "Parar o Tempo", "Portal",
];

const MAGO_SPELLS: string[] = [
  // Truques
  "Amizade", "Ataque Certeiro", "Consertar", "Espirro Ácido", "Globos de Luz", "Ilusão Menor",
  "Luz", "Mãos Mágicas", "Mensagem", "Prestidigitação", "Proteção contra Lâminas",
  "Raio de Fogo", "Raio de Gelo", "Rajada de Veneno", "Toque Arrepiante", "Toque Chocante",
  // 1º círculo
  "Alarme", "Área Escorregadia", "Armadura Arcana", "Compreender Idiomas", "Convocar Familiar",
  "Detectar Magia", "Disco Flutuante de Tenser", "Disfarçar-se", "Enfeitiçar Pessoa",
  "Escrita Ilusória", "Escudo Arcano", "Identificação", "Imagem Silenciosa", "Leque Cromático",
  "Mãos Flamejantes", "Mísseis Mágicos", "Névoa Obscurecente", "Onda Trovejante",
  "Orbe Cromática", "Passos Longos", "Proteção contra o Bem e Mal", "Queda Suave",
  "Raio Adoecente", "Raio de Bruxa", "Recuo Acelerado", "Riso Histérico de Tasha", "Salto",
  "Servo Invisível", "Sono", "Vitalidade Falsa",
  // 2º círculo
  "Alterar-se", "Arma Mágica", "Arrombar", "Aumentar/Reduzir", "Aura Mágica de Nystul",
  "Boca Encantada", "Cegueira/Surdez", "Chama Continua", "Coroa da Loucura", "Despedaçar",
  "Detectar Pensamentos", "Escuridão", "Esfera Flamejante", "Flecha Ácida de Melf",
  "Força Fantasmagórica", "Imobilizar Pessoa", "Invisibilidade", "Levitação", "Localizar Objeto",
  "Lufada de Vento", "Nublar", "Nuvem de Adagas", "Passo Nebuloso", "Patas de Aranha",
  "Raio Ardente", "Raio do Enfraquecimento", "Reflexos", "Repouso Tranquilo", "Sugestão", "Teia",
  "Tranca Arcana", "Truque de Corda", "Ver o Invisível", "Visão no Escuro",
  // 3º círculo
  "Andar na Água", "Animar Mortos", "Bola de Fogo", "Círculo Mágico", "Clarividência",
  "Contramágica", "Dificultar Detecção", "Dissipar Magia", "Enviar Mensagem", "Forjar Morte",
  "Forma Gasosa", "Glifo de Vigilância", "Idiomas", "Imagem Maior", "Lentidão",
  "Medo", "Montaria Fantasmagórica", "Nevasca", "Névoa Fétida", "Padrão Hipnótico",
  "Pequena Cabana de Leomund", "Piscar", "Proteção contra Energia", "Relâmpago",
  "Remover Maldição", "Respirar na Água", "Rogar Maldição", "Toque Vampírico", "Velocidade", "Voo",
  // 4º círculo
  "Arca Secreta de Leomund", "Assassino Fantasmagórico", "Banimento", "Cão Fiel de Mordenkainen",
  "Confusão", "Conjurar Elementais Menores", "Controlar a Água", "Escudo de Fogo",
  "Esfera Resiliente de Otiluke", "Fabricar", "Invisibilidade Maior", "Localizar Criatura",
  "Malogro", "Metamorfose", "Moldar Rochas", "Muralha de Fogo", "Olho Arcano", "Pele de Pedra",
  "Porta Dimensional", "Santuário Particular de Mordenkainen", "Tempestade de Gelo",
  "Tentáculos Negros de Evard", "Terreno Alucinógeno",
  // 5º círculo
  "Âncora Planar", "Animar Objetos", "Círculo de Teletransporte", "Cone de Frio",
  "Conhecimento Lendário", "Conjurar Elemental", "Contato Extraplanar", "Criação",
  "Criar Passagem", "Despistar", "Dominar Pessoa", "Imobilizar Monstro",
  "Ligação Telepática de Rary", "Mão de Bigby", "Missão", "Modificar Memória",
  "Muralha de Energia", "Muralha de Pedra", "Névoa Mortal", "Similaridade", "Sonho",
  "Telecinésia", "Vidência",
  // 6º círculo
  "Ataque Visual", "Carne para Pedra", "Círculo da Morte", "Contingência",
  "Corrente de Relâmpagos", "Criar Mortos-Vivos", "Dança Irresistível de Otto", "Desintegrar",
  "Esfera Congelante de Otiluke", "Globo de Invulnerabilidade", "Ilusão Programada",
  "Invocação Instantânea de Drawmij", "Mover Terra", "Muralha de Gelo", "Portal Arcano",
  "Proteger Fortaleza", "Raio Solar", "Recipiente Arcano", "Sugestão em Massa",
  "Visão da Verdade",
  // 7º círculo
  "Bola de Fogo Controlável", "Dedo da Morte", "Espada de Mordenkainen", "Forma Etérea",
  "Inverter a Gravidade", "Isolamento", "Mansão Magnifica de Mordenkainen", "Miragem",
  "Prisão de Energia", "Projetar Imagem", "Rajada Prismática", "Símbolo", "Simulacro",
  "Teletransporte", "Viagem Planar",
  // 8º círculo
  "Antipatia/Simpatia", "Campo Antimagia", "Clone", "Controlar o Clima", "Dominar Monstro",
  "Enfraquecer Intelecto", "Explosão Solar", "Labirinto", "Limpar a Mente",
  "Nuvem Incendiária", "Palavra de Poder Atordoar", "Semiplano", "Telepatia",
  // 9º círculo
  "Alterar Forma", "Aprisionamento", "Chuva de Meteoros", "Desejo",
  "Encarnação Fantasmagórica", "Metamorfose Verdadeira", "Muralha Prismática",
  "Palavra de Poder Matar", "Parar o Tempo", "Portal", "Projeção Astral", "Sexto Sentido",
];

const PALADINO_SPELLS: string[] = [
  // 1º círculo
  "Auxílio Divino", "Bênção", "Comando", "Curar Ferimentos", "Destruição Colérica",
  "Destruição Lancinante", "Destruição Trovejante", "Detectar o Bem e Mal",
  "Detectar Veneno e Doença", "Duelo Compelido", "Escudo da Fé", "Heroísmo",
  "Proteção contra o Bem e Mal", "Purificar Alimentos",
  // 2º círculo
  "Ajuda", "Arma Mágica", "Convocar Montaria", "Localizar Objeto", "Marca da Punição",
  "Proteção contra Veneno", "Restauração Menor", "Zona da Verdade",
  // 3º círculo
  "Arma Elemental", "Aura de Vitalidade", "Círculo Mágico", "Criar Alimentos",
  "Destruição Cegante", "Dissipar Magia", "Luz do Dia", "Manto do Cruzado", "Remover Maldição",
  "Revivificar",
  // 4º círculo
  "Aura de Pureza", "Aura de Vida", "Banimento", "Destruição Estonteante", "Localizar Criatura",
  "Proteção contra a Morte",
  // 5º círculo
  "Círculo de Poder", "Destruição Banidora", "Dissipar o Bem e Mal", "Missão",
  "Onda Destrutiva", "Reviver os Mortos",
];

const PATRULHEIRO_SPELLS: string[] = [
  // 1º círculo
  "Alarme", "Amizade Animal", "Bom Fruto", "Curar Ferimentos", "Detectar Veneno e Doença",
  "Falar com Animais", "Golpe Constritor", "Marca do Caçador", "Névoa Obscurecente",
  "Passos Longos", "Salto", "Saraivada de Espinhos",
  // 2º círculo
  "Cordão de Flechas", "Crescer Espinhos", "Encontrar Armadilhas", "Localizar Animais ou Plantas",
  "Localizar Objeto", "Mensageiro Animal", "Passos sem Pegadas", "Pele de Árvore",
  "Proteção contra Veneno", "Restauração Menor", "Sentido Bestial", "Silêncio",
  "Visão no Escuro",
  // 3º círculo
  "Ampliar Plantas", "Andar na Água", "Conjurar Animais", "Conjurar Rajada",
  "Dificultar Detecção", "Falar com Plantas", "Flecha Relampejante", "Luz do Dia",
  "Muralha de Vento", "Proteção contra Energia", "Respirar na Água",
  // 4º círculo
  "Conjurar Seres da Floresta", "Localizar Criatura", "Movimentação Livre", "Pele de Pedra",
  "Vinha Esmagadora",
  // 5º círculo
  "Aljava Veloz", "Caminhar em Árvores", "Comunhão com a Natureza", "Conjurar Saraivada",
];

// ---------------------------------------------------------------------------
// Definições das 12 classes
// ---------------------------------------------------------------------------

export const CLASSES: ClassDefinition[] = [
  {
    key: "barbaro",
    name: "Bárbaro",
    hitDie: "d12",
    primaryAbilities: ["strength"],
    savingThrowProficiencies: ["strength", "constitution"],
    armorAndWeaponProficiencies:
      "Armaduras leves e médias, escudos. Armas simples e marciais.",
    // Classe não conjuradora na base (sem magias na tabela de progressão).
  },
  {
    key: "bardo",
    name: "Bardo",
    hitDie: "d8",
    primaryAbilities: ["charisma"],
    savingThrowProficiencies: ["dexterity", "charisma"],
    armorAndWeaponProficiencies:
      "Armaduras leves. Armas simples, bestas de mão, espadas longas, rapieiras e espadas curtas. Três instrumentos musicais à escolha.",
    spellcastingAbility: "charisma",
    spellSlotProgression: buildRows(FULL_CASTER_SLOTS, BARDO_CANTRIPS, BARDO_SPELLS_KNOWN),
    spellListSpellNames: BARDO_SPELLS,
  },
  {
    key: "bruxo",
    name: "Bruxo",
    hitDie: "d8",
    primaryAbilities: ["charisma"],
    savingThrowProficiencies: ["wisdom", "charisma"],
    armorAndWeaponProficiencies: "Armaduras leves. Armas simples.",
    spellcastingAbility: "charisma",
    // Magia de Pacto: progressão própria, poucos espaços do mesmo círculo,
    // que sobe de nível conforme o bruxo avança (diferente dos demais
    // conjuradores, que ganham espaços em vários círculos simultaneamente).
    spellSlotProgression: buildRows(PACT_MAGIC_SLOTS, BRUXO_CANTRIPS, BRUXO_SPELLS_KNOWN),
    spellListSpellNames: BRUXO_SPELLS,
  },
  {
    key: "clerigo",
    name: "Clérigo",
    hitDie: "d8",
    primaryAbilities: ["wisdom"],
    savingThrowProficiencies: ["wisdom", "charisma"],
    armorAndWeaponProficiencies:
      "Armaduras leves e médias, escudos. Todas as armas simples.",
    spellcastingAbility: "wisdom",
    spellSlotProgression: buildRows(FULL_CASTER_SLOTS, CLERIGO_CANTRIPS),
    spellListSpellNames: CLERIGO_SPELLS,
  },
  {
    key: "druida",
    name: "Druida",
    hitDie: "d8",
    primaryAbilities: ["wisdom"],
    savingThrowProficiencies: ["intelligence", "wisdom"],
    armorAndWeaponProficiencies:
      "Armaduras leves e médias, escudos (não-metálicos). Clavas, adagas, dardos, azagaias, maças, bordões, cimitarras, foices, fundas e lanças. Kit de herbalismo.",
    spellcastingAbility: "wisdom",
    spellSlotProgression: buildRows(FULL_CASTER_SLOTS, DRUIDA_CANTRIPS),
    spellListSpellNames: DRUIDA_SPELLS,
  },
  {
    key: "feiticeiro",
    name: "Feiticeiro",
    hitDie: "d6",
    primaryAbilities: ["charisma"],
    savingThrowProficiencies: ["constitution", "charisma"],
    armorAndWeaponProficiencies:
      "Nenhuma armadura. Adagas, dardos, fundas, bordões e bestas leves.",
    spellcastingAbility: "charisma",
    spellSlotProgression: buildRows(FULL_CASTER_SLOTS, FEITICEIRO_CANTRIPS, FEITICEIRO_SPELLS_KNOWN),
    spellListSpellNames: FEITICEIRO_SPELLS,
  },
  {
    key: "guerreiro",
    name: "Guerreiro",
    hitDie: "d10",
    primaryAbilities: ["strength", "dexterity"],
    savingThrowProficiencies: ["strength", "constitution"],
    armorAndWeaponProficiencies:
      "Todas as armaduras, escudos. Armas simples e marciais.",
    // Classe não conjuradora na base. O arquétipo Cavaleiro Arcano ganha
    // conjuração limitada de mago, mas isso é característica de subclasse.
  },
  {
    key: "ladino",
    name: "Ladino",
    hitDie: "d8",
    primaryAbilities: ["dexterity"],
    savingThrowProficiencies: ["dexterity", "intelligence"],
    armorAndWeaponProficiencies:
      "Armaduras leves. Armas simples, bestas de mão, espadas longas, rapieiras e espadas curtas. Ferramentas de ladrão.",
    // Classe não conjuradora na base. O arquétipo Trapaceiro Arcano ganha
    // conjuração limitada de mago, mas isso é característica de subclasse.
  },
  {
    key: "mago",
    name: "Mago",
    hitDie: "d6",
    primaryAbilities: ["intelligence"],
    savingThrowProficiencies: ["intelligence", "wisdom"],
    armorAndWeaponProficiencies:
      "Nenhuma armadura. Adagas, dardos, fundas, bordões e bestas leves.",
    spellcastingAbility: "intelligence",
    spellSlotProgression: buildRows(FULL_CASTER_SLOTS, MAGO_CANTRIPS),
    spellListSpellNames: MAGO_SPELLS,
  },
  {
    key: "monge",
    name: "Monge",
    hitDie: "d8",
    primaryAbilities: ["dexterity", "wisdom"],
    savingThrowProficiencies: ["strength", "dexterity"],
    armorAndWeaponProficiencies:
      "Nenhuma armadura. Armas simples e espadas curtas. Um tipo de ferramenta de artesão ou instrumento musical.",
    // Classe não conjuradora na base (sem magias na tabela de progressão).
  },
  {
    key: "paladino",
    name: "Paladino",
    hitDie: "d10",
    primaryAbilities: ["strength", "charisma"],
    savingThrowProficiencies: ["wisdom", "charisma"],
    armorAndWeaponProficiencies:
      "Todas as armaduras, escudos. Armas simples e marciais.",
    spellcastingAbility: "charisma",
    // Conjurador parcial: só ganha espaços de magia a partir do 2° nível.
    spellSlotProgression: buildRows(HALF_CASTER_SLOTS),
    spellListSpellNames: PALADINO_SPELLS,
  },
  {
    key: "patrulheiro",
    name: "Patrulheiro",
    hitDie: "d10",
    primaryAbilities: ["dexterity", "wisdom"],
    savingThrowProficiencies: ["strength", "dexterity"],
    armorAndWeaponProficiencies:
      "Armaduras leves e médias, escudos. Armas simples e marciais.",
    spellcastingAbility: "wisdom",
    // Conjurador parcial: só ganha espaços de magia e magias conhecidas a
    // partir do 2° nível.
    spellSlotProgression: buildRows(HALF_CASTER_SLOTS, undefined, PATRULHEIRO_SPELLS_KNOWN),
    spellListSpellNames: PATRULHEIRO_SPELLS,
  },
];
