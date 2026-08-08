/**
 * Efeitos de dano/cura de magias que escalam com o nível do espaço usado
 * (upcasting) - Livro do Jogador, seção "Em Níveis Superiores" de cada magia.
 * Cobre todas as magias (das 99 com texto de "Em Níveis Superiores") que
 * escalam em dado simples, mesmo tamanho de dado entre base e bônus, um
 * nível extra pra cada dado extra, e dano/cura resolvido no momento da
 * conjuração (mesmo que o efeito real só dispare depois, como Muralha de
 * Fogo/Espíritos Guardiões/Névoa Mortal - o valor calculado aqui serve de
 * referência pra aplicar quando o gatilho acontecer). Ficam de fora, por não
 * caber nesse formato:
 * - escala em algo que não é dado de dano/cura (alvos extras, duração, área,
 *   bônus numérico fixo) - ex: Bênção, Invisibilidade, Círculo Mágico;
 * - dado extra por criatura/raio adicional em vez de dado maior no mesmo
 *   golpe - Mísseis Mágicos, Raio Ardente, Corrente de Relâmpagos;
 * - dois tipos de dano na mesma magia (cada um escalando separado ou não) -
 *   Tempestade de Gelo, Coluna de Chamas, Muralha de Espinhos/Gelo;
 * - escala a cada 2 níveis em vez de a cada 1 - Arma Espiritual, Lâmina
 *   Flamejante;
 * - dano condicionado a um ataque de arma separado (golpes divinos/"smite"),
 *   não à própria conjuração - Destruição Lancinante, Golpe Constritor,
 *   Marca da Punição, Saraivada de Espinhos;
 * - múltiplos modos de efeito à escolha (Mão de Bigby) ou gatilho manual
 *   posterior sem dano nenhum na conjuração (Glifo de Vigilância).
 * Continuam sendo conjuradas sem dano automático, como qualquer magia fora
 * dessa lista.
 */

export type SpellEffectKind = "damage" | "healing";

export interface SpellEffectRule {
  name: string;
  kind: SpellEffectKind;
  /** Nível mínimo em que a magia pode ser conjurada - referência pro cálculo de níveis extras. */
  baseLevel: number;
  /** Dado base no nível mínimo, ex: "8d6". */
  baseDice: string;
  /** Dado adicional por nível de espaço acima do mínimo - sempre do mesmo tamanho do dado base. */
  extraDicePerLevel: string;
  damageType?: string;
  /** Cura soma o modificador de habilidade de conjuração; dano de magia não. */
  addAbilityModifier?: boolean;
  /** Bônus fixo somado ao total, além dos dados - só Desintegrar usa (10d6 + 40). */
  flatBonus?: number;
}

export const SPELL_EFFECTS: SpellEffectRule[] = [
  { name: "Mãos Flamejantes", kind: "damage", baseLevel: 1, baseDice: "3d6", extraDicePerLevel: "1d6", damageType: "fogo" },
  { name: "Onda Trovejante", kind: "damage", baseLevel: 1, baseDice: "2d8", extraDicePerLevel: "1d8", damageType: "trovão" },
  { name: "Raio Guiador", kind: "damage", baseLevel: 1, baseDice: "4d6", extraDicePerLevel: "1d6", damageType: "radiante" },
  { name: "Braços de Hadar", kind: "damage", baseLevel: 1, baseDice: "2d6", extraDicePerLevel: "1d6", damageType: "necrótico" },
  { name: "Infligir Ferimentos", kind: "damage", baseLevel: 1, baseDice: "3d10", extraDicePerLevel: "1d10", damageType: "necrótico" },
  { name: "Orbe Cromática", kind: "damage", baseLevel: 1, baseDice: "3d8", extraDicePerLevel: "1d8" },
  { name: "Raio Adoecente", kind: "damage", baseLevel: 1, baseDice: "2d8", extraDicePerLevel: "1d8", damageType: "veneno" },
  { name: "Raio de Bruxa", kind: "damage", baseLevel: 1, baseDice: "1d12", extraDicePerLevel: "1d12", damageType: "elétrico" },
  { name: "Repreensão Infernal", kind: "damage", baseLevel: 1, baseDice: "2d10", extraDicePerLevel: "1d10", damageType: "fogo" },
  { name: "Sussurros Dissonantes", kind: "damage", baseLevel: 1, baseDice: "3d6", extraDicePerLevel: "1d6", damageType: "psíquico" },
  { name: "Flecha Ácida de Melf", kind: "damage", baseLevel: 2, baseDice: "4d4", extraDicePerLevel: "1d4", damageType: "ácido" },
  { name: "Despedaçar", kind: "damage", baseLevel: 2, baseDice: "3d8", extraDicePerLevel: "1d8", damageType: "trovão" },
  { name: "Esfera Flamejante", kind: "damage", baseLevel: 2, baseDice: "2d6", extraDicePerLevel: "1d6", damageType: "fogo" },
  { name: "Esquentar Metal", kind: "damage", baseLevel: 2, baseDice: "2d8", extraDicePerLevel: "1d8", damageType: "fogo" },
  { name: "Nuvem de Adagas", kind: "damage", baseLevel: 2, baseDice: "4d4", extraDicePerLevel: "2d4", damageType: "cortante" },
  { name: "Raio Lunar", kind: "damage", baseLevel: 2, baseDice: "2d10", extraDicePerLevel: "1d10", damageType: "radiante" },
  { name: "Bola de Fogo", kind: "damage", baseLevel: 3, baseDice: "8d6", extraDicePerLevel: "1d6", damageType: "fogo" },
  { name: "Relâmpago", kind: "damage", baseLevel: 3, baseDice: "8d6", extraDicePerLevel: "1d6", damageType: "elétrico" },
  { name: "Toque Vampírico", kind: "damage", baseLevel: 3, baseDice: "3d6", extraDicePerLevel: "1d6", damageType: "necrótico" },
  { name: "Convocar Relâmpagos", kind: "damage", baseLevel: 3, baseDice: "3d10", extraDicePerLevel: "1d10", damageType: "elétrico" },
  { name: "Espíritos Guardiões", kind: "damage", baseLevel: 3, baseDice: "3d8", extraDicePerLevel: "1d8" },
  { name: "Assassino Fantasmagórico", kind: "damage", baseLevel: 4, baseDice: "4d10", extraDicePerLevel: "1d10", damageType: "psíquico" },
  { name: "Malogro", kind: "damage", baseLevel: 4, baseDice: "8d8", extraDicePerLevel: "1d8", damageType: "necrótico" },
  { name: "Muralha de Fogo", kind: "damage", baseLevel: 4, baseDice: "5d8", extraDicePerLevel: "1d8", damageType: "fogo" },
  { name: "Névoa Mortal", kind: "damage", baseLevel: 5, baseDice: "5d8", extraDicePerLevel: "1d8", damageType: "veneno" },
  { name: "Cone de Frio", kind: "damage", baseLevel: 5, baseDice: "8d8", extraDicePerLevel: "1d8", damageType: "frio" },
  { name: "Praga de Insetos", kind: "damage", baseLevel: 5, baseDice: "4d10", extraDicePerLevel: "1d10", damageType: "perfurante" },
  { name: "Círculo da Morte", kind: "damage", baseLevel: 6, baseDice: "8d6", extraDicePerLevel: "2d6", damageType: "necrótico" },
  { name: "Desintegrar", kind: "damage", baseLevel: 6, baseDice: "10d6", extraDicePerLevel: "3d6", damageType: "energia", flatBonus: 40 },
  { name: "Esfera Congelante de Otiluke", kind: "damage", baseLevel: 6, baseDice: "10d6", extraDicePerLevel: "1d6", damageType: "frio" },
  { name: "Bola de Fogo Controlável", kind: "damage", baseLevel: 7, baseDice: "12d6", extraDicePerLevel: "1d6", damageType: "fogo" },

  { name: "Curar Ferimentos", kind: "healing", baseLevel: 1, baseDice: "1d8", extraDicePerLevel: "1d8", addAbilityModifier: true },
  { name: "Palavra Curativa", kind: "healing", baseLevel: 1, baseDice: "1d4", extraDicePerLevel: "1d4", addAbilityModifier: true },
  { name: "Oração Curativa", kind: "healing", baseLevel: 2, baseDice: "2d8", extraDicePerLevel: "1d8", addAbilityModifier: true },
  { name: "Palavra Curativa em Massa", kind: "healing", baseLevel: 3, baseDice: "1d4", extraDicePerLevel: "1d4", addAbilityModifier: true },
  { name: "Curar Ferimentos em Massa", kind: "healing", baseLevel: 5, baseDice: "3d8", extraDicePerLevel: "1d8", addAbilityModifier: true },
];

export function getSpellEffect(name: string): SpellEffectRule | undefined {
  const normalized = name.trim().toLowerCase();
  return SPELL_EFFECTS.find((e) => e.name.toLowerCase() === normalized);
}
