/**
 * Antecedentes de personagem de D&D 5e (edição em português), extraídos do
 * Livro do Jogador, Capítulo 4 (Personalidades e Antecedentes). Catálogo de
 * referência estático, compartilhado entre todas as campanhas.
 *
 * Não inclui as tabelas aleatórias de traço de personalidade, ideal,
 * vínculo e defeito de cada antecedente (listas de sugestão 1d6/1d8) — a
 * ficha de personagem já possui campos de texto livre para isso. Também não
 * inclui variações de antecedente (ex: Espião, Pirata, Cavaleiro, Mercador
 * de Guilda, Gladiador), apenas os 13 antecedentes principais do capítulo.
 */

import type { BackgroundDefinition } from "./types";

export const BACKGROUNDS: BackgroundDefinition[] = [
  {
    key: "acolito",
    name: "Acólito",
    skillProficiencies: "Intuição e Religião",
    languages: "Dois à sua escolha",
    equipment:
      "Um símbolo sagrado (um presente dado quando você entrou no templo), um livro de preces ou uma conta de orações, 5 varetas de incenso, vestimentas, um conjunto de roupas comuns e uma algibeira contendo 15 po.",
    equipmentItems: [
      { name: "Símbolo sagrado", quantity: 1 },
      { name: "Livro de preces ou conta de orações", quantity: 1 },
      { name: "Vareta de incenso", quantity: 5 },
      { name: "Vestimentas", quantity: 1 },
      { name: "Conjunto de roupas comuns", quantity: 1 },
    ],
    startingGold: 15,
    featureName: "Abrigo dos Fiéis",
    featureDescription:
      "Você detém o respeito daqueles que compartilham de sua fé e pode realizar cerimônias de sua divindade. Você e seus companheiros de aventura podem receber cura e caridade de um templo, santuário ou outro posto de sua fé, embora devam fornecer quaisquer componentes materiais necessários para as magias. Aqueles que compartilham de sua religião garantirão a você (mas apenas você) um estilo de vida modesto. Você também pode possuir laços com um templo específico devotado à sua divindade ou panteão, e fixar residência nele, podendo solicitar assistência dos sacerdotes enquanto estiver em boa relação com o templo.",
    summary:
      "Você viveu a serviço de um templo de um deus ou panteão, agindo como intermediário entre o reino divino e o reino dos mortais, realizando rituais e ofertas.",
  },
  {
    key: "artesao-de-guilda",
    name: "Artesão de Guilda",
    skillProficiencies: "Intuição e Persuasão",
    toolProficiencies: "Um tipo de ferramenta de artesão",
    languages: "Uma, à sua escolha",
    equipment:
      "Um conjunto de ferramentas de artesão (à sua escolha), uma carta de apresentação da sua guilda, um conjunto de roupas de viajante e uma algibeira com 15 po.",
    equipmentItems: [
      { name: "Ferramentas de artesão (à sua escolha)", quantity: 1 },
      { name: "Carta de apresentação da guilda", quantity: 1 },
      { name: "Conjunto de roupas de viajante", quantity: 1 },
    ],
    startingGold: 15,
    featureName: "Associados da Guilda",
    featureDescription:
      "Como membro cativo e respeitado da guilda, você conta com certos benefícios: seus camaradas de guilda irão prové-lo com hospedagem e comida se necessário, e pagarão pelo seu funeral se preciso for. Um salão da guilda oferece um local para conhecer outros membros da profissão, patrões e aliados. Se você for acusado de um crime, sua guilda irá ampará-lo caso uma boa defesa possa ser apresentada, e você pode ter acesso a figuras políticas poderosas através da guilda. Em contrapartida, você deve pagar cotas de 5 po por mês à guilda.",
    summary:
      "Você é membro de uma guilda de artesãos, perito em um ofício específico e bem estabelecido no mundo mercantil graças a seus talentos e riqueza.",
  },
  {
    key: "artista",
    name: "Artista",
    skillProficiencies: "Acrobacia e Atuação",
    toolProficiencies: "Kit de disfarce e um tipo de instrumento musical",
    equipment:
      "Um instrumento musical (à sua escolha), um presente de um admirador (carta de amor, mecha de cabelo ou uma bijuteria), um traje e uma algibeira contendo 15 po.",
    equipmentItems: [
      { name: "Instrumento musical (à sua escolha)", quantity: 1 },
      { name: "Presente de um admirador", quantity: 1 },
      { name: "Traje", quantity: 1 },
    ],
    startingGold: 15,
    featureName: "Pela Demanda Popular",
    featureDescription:
      "Você sempre encontra um lugar para atuar, geralmente em tavernas ou estalagens, mas possivelmente em circos, teatros ou até em cortes nobres. Nesses lugares você recebe alojamento e comida modesta ou confortável de graça, contanto que atue a cada noite. Além disso, sua atuação torna você uma figura local: quando estranhos reconhecem você em uma cidade em que já atuou, eles geralmente gostam de você.",
    summary:
      "Você cresceu em frente a uma audiência e sabe como fascinar, entreter e inspirar as pessoas através de sua música, poesia, dança ou outra arte.",
  },
  {
    key: "charlatao",
    name: "Charlatão",
    skillProficiencies: "Enganação e Prestidigitação",
    toolProficiencies: "Kit de disfarce e kit de falsificação",
    equipment:
      "Um conjunto de roupas finas, um kit de disfarce, ferramentas de trapaça à sua escolha (dez garrafas tampadas preenchidas com líquidos coloridos, um conjunto de dados viciados, um baralho de cartas marcadas ou um anel de sinete de um duque imaginário) e uma algibeira contendo 15 po.",
    equipmentItems: [
      { name: "Conjunto de roupas finas", quantity: 1 },
      { name: "Kit de disfarce", quantity: 1 },
      { name: "Ferramentas de trapaça (à sua escolha)", quantity: 1 },
    ],
    startingGold: 15,
    featureName: "Identidade Falsa",
    featureDescription:
      "Você criou uma segunda identidade que inclui documentos, conhecidos estabelecidos e disfarces que possibilitam que você assuma essa persona. Além disso, você pode forjar documentos, incluindo papéis oficiais e cartas pessoais, contanto que tenha visto um exemplo desse tipo de documento ou a caligrafia de quem está tentando copiar.",
    summary:
      "Você sempre teve jeito com as pessoas, sabendo ler seus desejos e vendendo promessas boas demais para serem verdade.",
  },
  {
    key: "criminoso",
    name: "Criminoso",
    skillProficiencies: "Enganação e Furtividade",
    toolProficiencies: "Um tipo de kit de jogo e ferramentas de ladrão",
    equipment:
      "Um pé de cabra, um conjunto de roupas escuras comuns com capuz e uma algibeira contendo 15 po.",
    equipmentItems: [
      { name: "Pé de cabra", quantity: 1 },
      { name: "Conjunto de roupas escuras comuns com capuz", quantity: 1 },
    ],
    startingGold: 15,
    featureName: "Contato Criminal",
    featureDescription:
      "Você possui um contato de confiança que age como seu informante em uma rede criminosa. Você sabe como se comunicar com ele mesmo a grandes distâncias, e conhece em especial os mensageiros locais, mestres de caravana corruptos e marinheiros escusos que podem transmitir seus recados.",
    summary:
      "Você é um criminoso experiente com um histórico de contravenções, que mantém contato com o submundo do crime e sobreviveu desprezando a lei.",
  },
  {
    key: "eremita",
    name: "Eremita",
    skillProficiencies: "Medicina e Religião",
    toolProficiencies: "Kit de herbalismo",
    languages: "Um à sua escolha",
    equipment:
      "Um estojo de pergaminho cheio de notas dos seus estudos e orações, um cobertor de inverno, um conjunto de roupas comuns, um kit de herbalismo e 5 po.",
    equipmentItems: [
      { name: "Estojo de pergaminho com notas de estudos e orações", quantity: 1 },
      { name: "Cobertor de inverno", quantity: 1 },
      { name: "Conjunto de roupas comuns", quantity: 1 },
      { name: "Kit de herbalismo", quantity: 1 },
    ],
    startingGold: 5,
    featureName: "Descoberta",
    featureDescription:
      "A calma reclusão do seu eremitério prolongado lhe deu acesso a uma descoberta única e poderosa. Pode ser uma grande verdade sobre o cosmos, os deuses ou as forças da natureza, um local nunca visto por mais ninguém, um fato há muito esquecido, uma relíquia do passado, ou uma informação prejudicial às pessoas responsáveis pelo seu exílio. Converse com o Mestre para determinar os detalhes dessa descoberta e seu impacto na campanha.",
    summary:
      "Você viveu em reclusão, sozinho ou em uma comunidade isolada, por um período importante da sua vida, buscando quietude, solidão e respostas.",
  },
  {
    key: "forasteiro",
    name: "Forasteiro",
    skillProficiencies: "Atletismo e Sobrevivência",
    toolProficiencies: "Um tipo de instrumento musical",
    languages: "Um à sua escolha",
    equipment:
      "Um bordão, uma armadilha de caça, um fetiche de um animal que você matou, um conjunto de roupas de viajante e uma algibeira contendo 10 po.",
    equipmentItems: [
      { name: "Bordão", quantity: 1 },
      { name: "Armadilha de caça", quantity: 1 },
      { name: "Fetiche de um animal que você matou", quantity: 1 },
      { name: "Conjunto de roupas de viajante", quantity: 1 },
    ],
    startingGold: 10,
    featureName: "Andarilho",
    featureDescription:
      "Você tem uma memória excelente para mapas e geografia, e sempre pode recordar o plano geral de terrenos, assentamentos e outras características ao seu redor. Além disso, você pode encontrar comida e água fresca para você e até cinco outras pessoas a cada dia, considerando que a terra ofereça bagas, pequenas frutas, água e similares.",
    summary:
      "Você cresceu em uma área selvagem, longe da civilização, e é adepto da solidão e da sobrevivência em climas e terrenos extremos.",
  },
  {
    key: "heroi-do-povo",
    name: "Herói do Povo",
    skillProficiencies: "Adestrar Animais e Sobrevivência",
    toolProficiencies: "Um tipo de ferramenta de artesão e veículos (terrestre)",
    equipment:
      "Um conjunto de ferramentas de artesão (à sua escolha), uma pá, um pote de ferro, um conjunto de roupas comuns e uma algibeira contendo 10 po.",
    equipmentItems: [
      { name: "Ferramentas de artesão (à sua escolha)", quantity: 1 },
      { name: "Pá", quantity: 1 },
      { name: "Pote de ferro", quantity: 1 },
      { name: "Conjunto de roupas comuns", quantity: 1 },
    ],
    startingGold: 10,
    featureName: "Hospitalidade Rústica",
    featureDescription:
      "Já que você ascendeu da categoria de pessoas comuns até onde está agora, é fácil se misturar a elas. Você pode encontrar lugar entre os camponeses para se esconder, descansar ou se recuperar, a menos que isso ofereça um risco direto a eles. Eles o esconderão da lei e de qualquer um que venha perguntando por você, desde que não tenham que arriscar suas vidas.",
    summary:
      "Você veio de uma parcela humilde da sociedade, mas um evento marcante o destinou a grandes feitos, e o povo de sua vila já o reconhece como campeão.",
  },
  {
    key: "marinheiro",
    name: "Marinheiro",
    skillProficiencies: "Atletismo e Percepção",
    toolProficiencies: "Ferramentas de navegador e veículo (aquático)",
    equipment:
      "Uma malagueta (clava), 15 metros de corda de seda, um amuleto da sorte como um pé de coelho ou uma pequena pedra com um furo no centro (ou uma bugiganga), um conjunto de trajes comuns e uma algibeira contendo 10 po.",
    equipmentItems: [
      { name: "Malagueta (clava)", quantity: 1 },
      { name: "Corda de seda (15 metros)", quantity: 1 },
      { name: "Amuleto da sorte", quantity: 1 },
      { name: "Conjunto de trajes comuns", quantity: 1 },
    ],
    startingGold: 10,
    featureName: "Passagem de Navio",
    featureDescription:
      "Quando você precisar, pode conseguir passagem de graça em um navio para você e seus companheiros de aventura, desde que viaje no navio em que trabalhou ou em outro com o qual tenha boas relações. Por ser um favor, você não pode solicitar uma programação ou rota que atenda a todas as suas necessidades, e espera-se que você e seus companheiros ajudem a tripulação durante a viagem.",
    summary:
      "Você navegou em um navio pelo mar por anos, enfrentando tormentas e monstros das profundezas, e agora chegou a hora de pôr suas mãos em algo novo.",
  },
  {
    key: "nobre",
    name: "Nobre",
    skillProficiencies: "História e Persuasão",
    toolProficiencies: "Um tipo de kit de jogos",
    languages: "Um à sua escolha",
    equipment:
      "Um conjunto de trajes finos, um anel de sinete, um pergaminho de linhagem e uma algibeira contendo 25 po.",
    equipmentItems: [
      { name: "Conjunto de trajes finos", quantity: 1 },
      { name: "Anel de sinete", quantity: 1 },
      { name: "Pergaminho de linhagem", quantity: 1 },
    ],
    startingGold: 25,
    featureName: "Posição Privilegiada",
    featureDescription:
      "Graças à sua origem nobre, as pessoas tendem a pensar o melhor de você. Você é bem-vindo na alta sociedade e as pessoas assumem que você tem o direito de estar onde está. As pessoas comuns fazem esforços para acomodá-lo e evitar seu desprazer, e outros nobres o tratam como um membro da mesma classe social. Você pode conseguir uma audiência com um nobre local se precisar.",
    summary:
      "Você entende de riqueza, poder e privilégios, carregando um título de nobreza ligado à sua família, com terras, impostos e influência política.",
  },
  {
    key: "orfao",
    name: "Órfão",
    skillProficiencies: "Furtividade e Prestidigitação",
    toolProficiencies: "Kit de disfarce e ferramentas de ladrão",
    equipment:
      "Uma faca pequena, um mapa da cidade em que você cresceu, um rato de estimação, um pequeno objeto para lembrar de seus pais, um conjunto de roupas comuns e uma algibeira contendo 10 po.",
    equipmentItems: [
      { name: "Faca pequena", quantity: 1 },
      { name: "Mapa da cidade em que você cresceu", quantity: 1 },
      { name: "Rato de estimação", quantity: 1 },
      { name: "Objeto de lembrança dos seus pais", quantity: 1 },
      { name: "Conjunto de roupas comuns", quantity: 1 },
    ],
    startingGold: 10,
    featureName: "Segredos da Cidade",
    featureDescription:
      "Você conhece os padrões secretos e o fluxo das cidades e pode encontrar passagens através da expansão urbana que os outros deixariam passar. Quando não estiver em combate, você (e os companheiros que guiar) pode viajar entre dois locais quaisquer na cidade com o dobro da velocidade normalmente permitida.",
    summary:
      "Você cresceu nas ruas, sozinho, órfão e pobre, e aprendeu a se virar sozinho por meio de astúcia, força ou agilidade.",
  },
  {
    key: "sabio",
    name: "Sábio",
    skillProficiencies: "Arcanismo e História",
    languages: "Dois à sua escolha",
    equipment:
      "Um vidro de tinta escura, uma pena, uma faca pequena, uma carta de um falecido colega perguntando a você algo que nunca terá a chance de responder, um conjunto de roupas comuns e uma algibeira contendo 10 po.",
    equipmentItems: [
      { name: "Vidro de tinta escura", quantity: 1 },
      { name: "Pena", quantity: 1 },
      { name: "Faca pequena", quantity: 1 },
      { name: "Carta de um falecido colega", quantity: 1 },
      { name: "Conjunto de roupas comuns", quantity: 1 },
    ],
    startingGold: 10,
    featureName: "Pesquisador",
    featureDescription:
      "Quando tentar obter ou recuperar um fragmento de conhecimento que não saiba, você descobre onde e com quem pode obter essa informação. Normalmente ela será adquirida em bibliotecas, arquivos de escribas, universidades ou com outros sábios e pessoas aptas. O Mestre pode decidir que o conhecimento buscado está escondido em algum lugar quase inacessível, ou é simplesmente impossível de se obter - desvendar os segredos mais profundos do multiverso pode requerer uma campanha inteira.",
    summary:
      "Você passou anos aprendendo sobre o conhecimento do multiverso, estudando manuscritos e pergaminhos até se tornar um mestre em seu campo de estudo.",
  },
  {
    key: "soldado",
    name: "Soldado",
    skillProficiencies: "Atletismo e Intimidação",
    toolProficiencies: "Um tipo de kit de jogo e veículo (terrestre)",
    equipment:
      "Uma insígnia de patente, um fetiche obtido de um inimigo caído (uma adaga, lâmina partida ou tira de estandarte), um conjunto de dados de osso ou baralho, um conjunto de roupas comuns e uma algibeira contendo 10 po.",
    equipmentItems: [
      { name: "Insígnia de patente", quantity: 1 },
      { name: "Fetiche obtido de um inimigo caído", quantity: 1 },
      { name: "Conjunto de dados de osso ou baralho", quantity: 1 },
      { name: "Conjunto de roupas comuns", quantity: 1 },
    ],
    startingGold: 10,
    featureName: "Patente Militar",
    featureDescription:
      "Você possui uma patente militar da sua época como soldado. Soldados leais à sua antiga organização reconhecem sua autoridade e influência, e prestam deferência se forem de patente mais baixa. Você pode invocar sua patente para exercer influência sobre soldados, requisitar equipamentos simples ou cavalos para uso temporário, e ganhar acesso a acampamentos militares aliados e fortalezas onde sua patente é reconhecida.",
    summary:
      "A guerra esteve na sua vida desde que você se recorda: você foi treinado desde jovem no uso de armas e armaduras e em técnicas de sobrevivência no campo de batalha.",
  },
];
