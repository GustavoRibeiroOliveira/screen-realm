/**
 * Dados das raças jogáveis de D&D 5e (edição em português), extraídos do
 * Livro do Jogador, Capítulo 2 (Raças). Catálogo de referência estático,
 * compartilhado entre todas as campanhas — não confundir com os dados de
 * uma ficha de personagem específica (esses ficam no Postgres via Prisma).
 *
 * Observação sobre `abilityBonuses`: as chaves usam os nomes das
 * habilidades em INGLÊS minúsculo (strength, dexterity, constitution,
 * intelligence, wisdom, charisma), para bater com a convenção do resto do
 * projeto (ver `src/lib/dnd.ts`), mesmo o livro estando em português.
 *
 * Observação sobre Meio-Elfo: além do bônus fixo de +2 Carisma, a raça
 * concede +1 em outros dois valores de habilidade à escolha do jogador.
 * Como `abilityBonuses` é um mapa fixo, esse bônus de escolha livre não
 * pode ser representado ali — ele está descrito em um traço textual
 * ("Aumento no Valor de Habilidade (Adicional)").
 */

import type { RaceDefinition } from "./types";

const DARKVISION_PADRAO =
  "Acostumado à vida subterrânea, você tem uma visão superior no escuro e na penumbra. Você enxerga na penumbra a até 18 metros como se fosse luz plena, e no escuro como se fosse na penumbra. Você não pode discernir cores no escuro, apenas tons de cinza.";

export const RACES: RaceDefinition[] = [
  {
    key: "anao",
    name: "Anão",
    abilityBonuses: { constitution: 2 },
    age: "Anões tornam-se maduros na mesma proporção que os humanos, mas são considerados jovens até atingirem a idade de 50 anos. Em média, eles vivem 350 anos.",
    alignment:
      "A maioria dos anões é leal, pois acredita firmemente nos benefícios de uma sociedade bem organizada. Eles tendem para o bem, com um forte senso de honestidade e uma crença de que todos merecem compartilhar os benefícios de uma ordem social justa.",
    size: "Médio",
    speed: 7.5,
    languages: ["Comum", "Anão"],
    weaponProficiencyNames: ["Machado de Batalha", "Machadinha", "Martelo Leve", "Martelo de Guerra"],
    traits: [
      {
        name: "Visão no Escuro",
        description: DARKVISION_PADRAO,
      },
      {
        name: "Resiliência Anã",
        description:
          "Você possui vantagem em testes de resistência contra venenos e resistência contra dano de veneno.",
      },
      {
        name: "Treinamento Anão em Combate",
        description:
          "Você tem proficiência com machados de batalha, machadinhas, martelos leves e martelos de guerra.",
      },
      {
        name: "Proficiência com Ferramentas",
        description:
          "Você tem proficiência em uma ferramenta de artesão à sua escolha entre: ferramentas de ferreiro, suprimentos de cervejeiro ou ferramentas de pedreiro.",
      },
      {
        name: "Especialização em Rochas",
        description:
          "Sempre que você realizar um teste de Inteligência (História) relacionado à origem de um trabalho em pedra, você é considerado proficiente na perícia História e adiciona o dobro do seu bônus de proficiência ao teste, ao invés do seu bônus de proficiência normal.",
      },
      {
        name: "Sem Penalidade de Armadura Pesada",
        description:
          "Seu deslocamento não é reduzido quando estiver usando armadura pesada.",
      },
    ],
    subraces: [
      {
        key: "anao-da-colina",
        name: "Anão da Colina",
        abilityBonuses: { wisdom: 1 },
        traits: [
          {
            name: "Tenacidade Anã",
            description:
              "Seu máximo de pontos de vida aumenta em 1, e cada vez que você sobe de nível, você recebe 1 ponto de vida adicional.",
          },
        ],
      },
      {
        key: "anao-da-montanha",
        name: "Anão da Montanha",
        abilityBonuses: { strength: 2 },
        traits: [
          {
            name: "Treinamento Anão com Armaduras",
            description: "Você adquire proficiência em armaduras leves e médias.",
          },
        ],
      },
    ],
  },
  {
    key: "elfo",
    name: "Elfo",
    abilityBonuses: { dexterity: 2 },
    age: "Embora os elfos atinjam a maturidade física com praticamente a mesma idade dos humanos, a compreensão élfica da idade adulta vai além da maturidade física, abrangendo sua experiência sobre o mundo. Um elfo tipicamente assume a idade adulta e um nome adulto com cerca de 100 anos de idade e pode viver até 750 anos.",
    alignment:
      "Elfos amam a liberdade, a diversidade e a expressão pessoal, então eles inclinam-se forte e suavemente para aspectos do caos. Eles valorizam e protegem a liberdade dos outros como a sua própria, e são geralmente mais bondosos que o contrário. Os drow são exceção: seu exílio no Subterrâneo fez deles perversos e perigosos, sendo geralmente mais maus que o contrário.",
    size: "Médio",
    speed: 9,
    languages: ["Comum", "Élfico"],
    skillProficiencies: ["perception"],
    traits: [
      {
        name: "Visão no Escuro",
        description:
          "Acostumado às florestas crepusculares e ao céu noturno, você possui uma visão superior em condições de escuridão e na penumbra. Você pode enxergar na penumbra a até 18 metros como se fosse na luz plena, e no escuro como se fosse na penumbra. Você não pode discernir cores no escuro, apenas tons de cinza.",
      },
      {
        name: "Sentidos Aguçados",
        description: "Você tem proficiência na perícia Percepção.",
      },
      {
        name: "Ancestral Feérico",
        description:
          "Você tem vantagem nos testes de resistência para resistir a ser enfeitiçado, e magias não podem colocá-lo para dormir.",
      },
      {
        name: "Transe",
        description:
          "Elfos não precisam dormir. Ao invés disso, eles meditam profundamente, permanecendo semiconscientes, durante 4 horas por dia (a palavra em idioma comum para tal meditação é \"transe\"). Depois de descansar dessa forma, você ganha os mesmos benefícios que um humano depois de 8 horas de sono.",
      },
    ],
    subraces: [
      {
        key: "alto-elfo",
        name: "Alto Elfo",
        abilityBonuses: { intelligence: 1 },
        traits: [
          {
            name: "Treinamento Élfico com Armas",
            description:
              "Você possui proficiência com espadas longas, espadas curtas, arcos longos e arcos curtos.",
          },
          {
            name: "Truque",
            description:
              "Você conhece um truque, à sua escolha, da lista de truques do mago. Inteligência é a habilidade usada para conjurar este truque.",
          },
          {
            name: "Idioma Adicional",
            description: "Você pode falar, ler e escrever um idioma adicional à sua escolha.",
          },
        ],
      },
      {
        key: "elfo-da-floresta",
        name: "Elfo da Floresta",
        abilityBonuses: { wisdom: 1 },
        traits: [
          {
            name: "Treinamento Élfico com Armas",
            description:
              "Você possui proficiência com espadas longas, espadas curtas, arcos longos e arcos curtos.",
          },
          {
            name: "Pés Ligeiros",
            description: "Seu deslocamento base de caminhada aumenta para 10,5 metros.",
          },
          {
            name: "Máscara da Natureza",
            description:
              "Você pode tentar se esconder mesmo quando estiver apenas levemente obscurecido por folhagem, chuva forte, neve caindo, névoa ou outro fenômeno natural.",
          },
        ],
      },
      {
        key: "elfo-negro",
        name: "Elfo Negro (Drow)",
        abilityBonuses: { charisma: 1 },
        traits: [
          {
            name: "Visão no Escuro Superior",
            description: "Sua visão no escuro tem alcance de 36 metros de raio.",
          },
          {
            name: "Sensibilidade à Luz Solar",
            description:
              "Você possui desvantagem nas jogadas de ataque e testes de Sabedoria (Percepção) relacionados à visão quando você, o alvo do seu ataque, ou qualquer coisa que você está tentando perceber, esteja sob luz solar direta.",
          },
          {
            name: "Magia Drow",
            description:
              "Você possui o truque globos de luz. Quando você alcança o 3º nível, você pode conjurar a magia fogo das fadas. Quando você alcança o 5º nível, você pode conjurar escuridão. Você precisa terminar um descanso longo para poder conjurar as magias desse traço novamente. Carisma é sua habilidade chave para conjurar essas magias.",
          },
          {
            name: "Treinamento Drow com Armas",
            description:
              "Você possui proficiência com rapieiras, espadas curtas e bestas de mão.",
          },
        ],
      },
    ],
  },
  {
    key: "halfling",
    name: "Halfling",
    abilityBonuses: { dexterity: 2 },
    age: "Um halfling atinge a idade adulta aos 20 anos e pode chegar a viver até 150 anos.",
    alignment:
      "A maioria dos halflings é leal e boa. Via de regra, eles possuem um bom coração e são amáveis, odeiam ver o sofrimento dos outros e não toleram a opressão. Eles também são muito ordeiros e tradicionais, fortemente apegados à sua comunidade e ao conforto de suas antigas tradições.",
    size: "Pequeno",
    speed: 7.5,
    languages: ["Comum", "Halfling"],
    traits: [
      {
        name: "Sortudo",
        description:
          "Quando você obtiver um 1 natural em uma jogada de ataque, teste de habilidade ou teste de resistência, você pode jogar de novo o dado e deve utilizar o novo resultado.",
      },
      {
        name: "Bravura",
        description: "Você tem vantagem em testes de resistência contra ficar amedrontado.",
      },
      {
        name: "Agilidade Halfling",
        description:
          "Você pode mover-se através do espaço de qualquer criatura que for de um tamanho maior que o seu.",
      },
    ],
    subraces: [
      {
        key: "pes-leves",
        name: "Pés-Leves",
        abilityBonuses: { charisma: 1 },
        traits: [
          {
            name: "Furtividade Natural",
            description:
              "Você pode tentar se esconder mesmo quando possuir apenas a cobertura de uma criatura que for no mínimo um tamanho maior que o seu.",
          },
        ],
      },
      {
        key: "robusto",
        name: "Robusto",
        abilityBonuses: { constitution: 1 },
        traits: [
          {
            name: "Resiliência dos Robustos",
            description:
              "Você tem vantagem em testes de resistência contra veneno e tem resistência contra dano de veneno.",
          },
        ],
      },
    ],
  },
  {
    key: "humano",
    name: "Humano",
    abilityBonuses: {
      strength: 1,
      dexterity: 1,
      constitution: 1,
      intelligence: 1,
      wisdom: 1,
      charisma: 1,
    },
    age: "Os humanos chegam à idade adulta no final da adolescência e vivem menos de um século.",
    alignment:
      "Os humanos não possuem inclinação a nenhuma tendência em especial. Os melhores e os piores são encontrados entre eles.",
    size: "Médio",
    speed: 9,
    languages: ["Comum", "um idioma adicional à sua escolha"],
    traits: [],
  },
  {
    key: "draconato",
    name: "Draconato",
    abilityBonuses: { strength: 2, charisma: 1 },
    age: "Draconatos jovens crescem rapidamente: eles caminham horas após nascerem, adquirem tamanho e desenvolvimento semelhante ao de uma criança humana de 10 anos aos 3 anos de idade, e alcançam a maturidade aos 15. Eles costumam viver até os 80 anos.",
    alignment:
      "Os draconatos tendem aos extremos, realizando uma escolha consciente de um lado ou do outro da guerra cósmica entre o bem e o mal (representada por Bahamut e Tiamat, respectivamente). A maioria dos draconatos é boa, mas os que vão para o lado de Tiamat podem se tornar vilões terríveis.",
    size: "Médio",
    speed: 9,
    languages: ["Comum", "Dracônico"],
    traits: [
      {
        name: "Ancestral Dracônico",
        description:
          "Você possui um ancestral dracônico. Escolha um tipo de dragão: Azul (dano Elétrico, arma de sopro em linha), Branco (Frio, cone), Bronze (Elétrico, linha), Cobre (Ácido, linha), Latão (Fogo, linha), Negro (Ácido, linha), Ouro (Fogo, cone), Prata (Frio, cone), Verde (Veneno, cone) ou Vermelho (Fogo, cone). Sua arma de sopro e resistência a dano são determinadas por esse tipo.",
      },
      {
        name: "Arma de Sopro",
        description:
          "Você pode usar uma ação para exalar energia destrutiva, cujo tamanho, formato e tipo de dano são determinados pelo seu ancestral dracônico. Cada criatura na área deve realizar um teste de resistência (CD 8 + seu modificador de Constituição + seu bônus de proficiência), sofrendo 2d6 de dano num fracasso (metade desse dano num sucesso). O dano aumenta para 3d6 no 6° nível, 4d6 no 11° nível e 5d6 no 16° nível. Depois de usar sua arma de sopro, você não poderá utilizá-la novamente até completar um descanso curto ou longo.",
      },
      {
        name: "Resistência a Dano",
        description: "Você possui resistência ao tipo de dano associado ao seu ancestral dracônico.",
      },
    ],
  },
  {
    key: "gnomo",
    name: "Gnomo",
    abilityBonuses: { intelligence: 2 },
    age: "Gnomos amadurecem na mesma proporção que os humanos e a maioria atinge a idade adulta por volta dos 40 anos. Eles podem viver entre 350 e 500 anos.",
    alignment:
      "Os gnomos geralmente são bons. Os que tendem para a ordem são sábios, engenheiros, pesquisadores, escolásticos, investigadores ou inventores. Os que tendem ao caos são menestréis, engenhoqueiros, andarilhos ou joalheiros caprichosos. Gnomos são bons de coração e, até mesmo os trapaceiros entre eles, tendem a ser mais brincalhões que perversos.",
    size: "Pequeno",
    speed: 7.5,
    languages: ["Comum", "Gnômico"],
    traits: [
      {
        name: "Visão no Escuro",
        description: DARKVISION_PADRAO,
      },
      {
        name: "Esperteza Gnômica",
        description:
          "Você possui vantagem em todos os testes de resistência de Inteligência, Sabedoria e Carisma contra magia.",
      },
    ],
    subraces: [
      {
        key: "gnomo-da-floresta",
        name: "Gnomo da Floresta",
        abilityBonuses: { dexterity: 1 },
        traits: [
          {
            name: "Ilusionista Nato",
            description:
              "Você conhece o truque ilusão menor. Inteligência é a sua habilidade usada para conjurá-la.",
          },
          {
            name: "Falar com Bestas Pequenas",
            description:
              "Através de sons e gestos, você pode comunicar ideias simples para bestas pequenas ou menores.",
          },
        ],
      },
      {
        key: "gnomo-das-rochas",
        name: "Gnomo das Rochas",
        abilityBonuses: { constitution: 1 },
        traits: [
          {
            name: "Conhecimento de Artífice",
            description:
              "Toda vez que você fizer um teste de Inteligência (História) relacionado a itens mágicos, objetos alquímicos ou mecanismos tecnológicos, você pode adicionar o dobro do seu bônus de proficiência, ao invés de qualquer bônus de proficiência que você normalmente use.",
          },
          {
            name: "Engenhoqueiro",
            description:
              "Você possui proficiência com ferramentas de artesão (ferramentas de engenhoqueiro). Usando essas ferramentas, você pode gastar 1 hora e 10 po em materiais para construir um mecanismo Miúdo (CA 5, 1 pv) - um brinquedo mecânico, um isqueiro mecânico ou uma caixa de música. O mecanismo para de funcionar após 24 horas (a não ser que você gaste 1 hora reparando-o), ou quando você usa sua ação para desmantelá-lo, recuperando o material usado para criá-lo. Você pode ter até três desses mecanismos ativos ao mesmo tempo.",
          },
        ],
      },
    ],
  },
  {
    key: "meio-elfo",
    name: "Meio-Elfo",
    abilityBonuses: { charisma: 2 },
    age: "Meio-elfos atingem a maturidade ao mesmo tempo que os humanos atingem a idade adulta, por volta dos 20 anos. Eles vivem muito mais que os humanos, no entanto, raramente ultrapassam os 180 anos.",
    alignment:
      "Meio-elfos compartilham a veia caótica da sua herança élfica. Eles valorizam tanto a sua liberdade quanto sua expressão criativa, não demonstrando qualquer apreço por líderes ou seguidores. Eles se irritam com regras, ressentindo exigências de outros e, às vezes, se provam incertos, ou pelo menos, imprevisíveis.",
    size: "Médio",
    speed: 9,
    languages: ["Comum", "Élfico", "um idioma adicional à sua escolha"],
    traits: [
      {
        name: "Aumento no Valor de Habilidade (Adicional)",
        description:
          "Além do bônus de +2 em Carisma, dois outros valores de habilidade, à sua escolha, aumentam em 1 cada.",
      },
      {
        name: "Visão no Escuro",
        description:
          "Graças ao seu sangue élfico, você tem uma visão superior no escuro e na penumbra. Você enxerga na penumbra a até 18 metros como se fosse luz plena, e no escuro como se fosse na penumbra. Você não pode discernir cores no escuro, apenas tons de cinza.",
      },
      {
        name: "Ancestral Feérico",
        description:
          "Você possui vantagem em testes de resistência contra encantamento, e magia não pode colocá-lo para dormir.",
      },
      {
        name: "Versatilidade em Perícia",
        description: "Você ganha proficiência em duas perícias, à sua escolha.",
      },
    ],
  },
  {
    key: "meio-orc",
    name: "Meio-Orc",
    abilityBonuses: { strength: 2, constitution: 1 },
    age: "Os meio-orcs amadurecem um pouco antes dos humanos, atingindo a idade adulta aos 14 anos. Eles envelhecem notavelmente mais rápido e raramente vivem mais de 75 anos.",
    alignment:
      "Meio-orcs têm uma tendência inata ao caos devido aos seus parentes orcs e não são fortemente inclinados ao bem. Meio-orcs que cresceram entre orcs e desejam viver e passar sua vida entre eles tendem a ser malignos.",
    size: "Médio",
    speed: 9,
    languages: ["Comum", "Orc"],
    skillProficiencies: ["intimidation"],
    traits: [
      {
        name: "Visão no Escuro",
        description:
          "Graças ao seu sangue orc, você tem uma visão superior no escuro e na penumbra. Você enxerga na penumbra a até 18 metros como se fosse luz plena, e no escuro como se fosse na penumbra. Você não pode discernir cores no escuro, apenas tons de cinza.",
      },
      {
        name: "Ameaçador",
        description: "Você adquire proficiência na perícia Intimidação.",
      },
      {
        name: "Resistência Implacável",
        description:
          "Quando você é reduzido a 0 pontos de vida mas não é completamente morto, você pode voltar para 1 ponto de vida. Você não pode usar essa característica novamente até completar um descanso longo.",
      },
      {
        name: "Ataques Selvagens",
        description:
          "Quando você atinge um ataque crítico com uma arma corpo-a-corpo, você pode rolar um dos dados de dano da arma mais uma vez e adicioná-lo ao dano extra causado pelo acerto crítico.",
      },
    ],
  },
  {
    key: "tiefling",
    name: "Tiefling",
    abilityBonuses: { intelligence: 1, charisma: 2 },
    age: "Os tieflings amadurecem ao mesmo tempo que os humanos, mas vivem alguns anos a mais.",
    alignment:
      "Tieflings não possuem uma tendência inata ao mal, mas muitos acabam por abraçá-lo. Maligno ou não, uma natureza independente inclina a maioria dos tieflings ao alinhamento caótico.",
    size: "Médio",
    speed: 9,
    languages: ["Comum", "Infernal"],
    traits: [
      {
        name: "Visão no Escuro",
        description:
          "Graças a sua herança infernal, você tem uma visão superior no escuro e na penumbra. Você enxerga na penumbra a até 18 metros como se fosse luz plena, e no escuro como se fosse na penumbra. Você não pode discernir cores no escuro, apenas tons de cinza.",
      },
      {
        name: "Resistência Infernal",
        description: "Você possui resistência a dano de fogo.",
      },
      {
        name: "Legado Infernal",
        description:
          "Você conhece o truque taumaturgia. Quando você atingir o 3° nível, você poderá conjurar a magia repreensão infernal como uma magia de 2° nível. Quando você atingir o 5° nível, você também poderá conjurar a magia escuridão. Você precisa terminar um descanso longo para poder usar as magias desse traço novamente. Sua habilidade de conjuração para essas magias é Carisma.",
      },
    ],
  },
];
