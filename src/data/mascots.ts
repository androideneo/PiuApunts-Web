import type { AppLanguage, MascotId } from '../types/piu';

export interface MascotDefinition {
  id: MascotId;
  name: string;
  tagline: string;
  description: string;
  specialty: string;
  cost: number;
  src: string;
  hasWhiteBackground: boolean;
  accentColor: string;
  rarity: 'inicial' | 'comu' | 'rar' | 'epic';
}

export const MASCOT_CATALOG: MascotDefinition[] = [
  {
    id: 'piu',
    name: 'Piu (Pollibro)',
    tagline: 'Cada llibre és una porta a un món nou',
    description:
      'El pollet oficial de PiuApunts. Amigable, expressiu i sempre a punt per ajudar-te a estudiar una mica cada dia.',
    specialty: 'Organització diària i ratxes',
    cost: 0,
    src: '/assets/aistudio/chickstatic_dd7aad42.png',
    hasWhiteBackground: true,
    accentColor: '#F5C84C',
    rarity: 'inicial',
  },
  {
    id: 'gatia',
    name: 'GATIA',
    tagline: 'No deixis mai de preguntar',
    description:
      'Amant de la informàtica i les matemàtiques. Curiosa, enèrgica i escurridissa: alimenta-la amb bones preguntes!',
    specialty: 'Matemàtiques, tecnologia i IA',
    cost: 150,
    src: '/assets/aistudio/GATIA_7cf3c5d4.png',
    hasWhiteBackground: true,
    accentColor: '#38BDF8',
    rarity: 'comu',
  },
  {
    id: 'borradog',
    name: 'Borradog',
    tagline: 'Tot ho corregeix amb bon humor',
    description:
      'Perfeccionista i entranyable. Revisa els teus apunts i tasques amb ull crític perquè no se t’escapi ni un detall.',
    specialty: 'Repàs d’exàmens i correccions',
    cost: 220,
    src: '/assets/aistudio/Borradog_8aea0715.png',
    hasWhiteBackground: true,
    accentColor: '#D97706',
    rarity: 'comu',
  },
  {
    id: 'plumagrafica',
    name: 'PlumaGrafica',
    tagline: 'Expandeix les ales i crea',
    description:
      'Amable, creativa i amant de l’art i l’escriptura. Ideal per a redaccions, resums visuals i projectes.',
    specialty: 'Llengües, redaccions i esquemes',
    cost: 300,
    src: '/assets/aistudio/PlumaGrafica_d49e6d09.png',
    hasWhiteBackground: true,
    accentColor: '#EAB308',
    rarity: 'rar',
  },
  {
    id: 'wakapaint',
    name: 'Waka Paint',
    tagline: 'L’art també és una forma d’aprendre',
    description:
      'Curiós i ple de colors vibrants. Deixa que les teves idees i mapes conceptuals parlin per tu!',
    specialty: 'Mapes conceptuals i creativitat',
    cost: 420,
    src: '/assets/aistudio/Waka_Paint_17116223.png',
    hasWhiteBackground: true,
    accentColor: '#22C55E',
    rarity: 'epic',
  },
];

export const MASCOT_MAP: Record<MascotId, MascotDefinition> = MASCOT_CATALOG.reduce(
  (acc, item) => {
    acc[item.id] = item;
    return acc;
  },
  {} as Record<MascotId, MascotDefinition>,
);

export function getMascotDef(id?: MascotId | string): MascotDefinition {
  if (id && id in MASCOT_MAP) {
    return MASCOT_MAP[id as MascotId];
  }
  return MASCOT_MAP.piu;
}

export interface ImageBlendPreset {
  id: string;
  label: string;
  hex: string;
}

/**
 * GameMaker-style `image_blend` presets.
 * `#FFFFFF` leaves sprite colors completely untouched.
 */
export const IMAGE_BLEND_PRESETS: ImageBlendPreset[] = [
  { id: 'original', label: 'Original', hex: '#FFFFFF' },
  { id: 'or', label: 'Or solar', hex: '#FFD670' },
  { id: 'cel', label: 'Blau cel', hex: '#7DD3FC' },
  { id: 'rosa', label: 'Rosa pastel', hex: '#FDA4AF' },
  { id: 'menta', label: 'Verd menta', hex: '#6EE7B7' },
  { id: 'lavanda', label: 'Lavanda', hex: '#C4B5FD' },
  { id: 'corall', label: 'Corall', hex: '#FDBA74' },
  { id: 'gel', label: 'Blau gel', hex: '#BFDBFE' },
  { id: 'nit', label: 'Gris plata', hex: '#CBD5E1' },
];

export function tintLegacyToBlendHex(tint?: string): string {
  switch (tint) {
    case 'blau':
      return '#7DD3FC';
    case 'rosa':
      return '#FDA4AF';
    case 'menta':
      return '#6EE7B7';
    case 'blanc':
      return '#E2E8F0';
    case 'groc':
    default:
      return '#FFFFFF';
  }
}

export function getAiThinkingPhrases(language: AppLanguage, mascotName: string): string[] {
  const m = mascotName.trim() || 'Piu';
  if (language === 'es') {
    return [
      `${m} está leyendo tus apuntes con lupa...`,
      `${m} está conectando las ideas clave...`,
      `${m} está escribiendo una explicación paso a paso...`,
      `Preparando ejemplos claros para que lo entiendas a la primera...`,
      `Casi listo... ¡dando los últimos retoques!`,
    ];
  }
  if (language === 'en') {
    return [
      `${m} is reviewing your notes carefully...`,
      `${m} is connecting the key ideas...`,
      `${m} is writing a step-by-step explanation...`,
      `Finding clear examples so it clicks right away...`,
      `Almost ready... polishing the final answer!`,
    ];
  }
  if (language === 'pt') {
    return [
      `${m} está a ler os teus apontamentos...`,
      `${m} está a ligar as ideias principais...`,
      `${m} está a escrever uma explicação passo a passo...`,
      `A preparar exemplos claros para ti...`,
      `Quase pronto... a afinar os detalhes!`,
    ];
  }
  if (language === 'gl') {
    return [
      `${m} está lendo os teus apuntes...`,
      `${m} está conectando as ideas clave...`,
      `${m} está escribindo unha explicación paso a paso...`,
      `Preparando exemplos claros...`,
      `Case listo... dando os últimos retoques!`,
    ];
  }
  if (language === 'eu') {
    return [
      `${m} zure apunteak aztertzen ari da...`,
      `${m} ideia nagusiak lotzen ari da...`,
      `${m} pausoz pauso azalpena idazten ari da...`,
      `Adibide argiak prestatzen...`,
      `Ia prest... azken ukituak ematen!`,
    ];
  }
  if (language === 'ar') {
    return [
      `${m} يراجع ملاحظاتك بعناية...`,
      `${m} يربط الأفكار الأساسية...`,
      `${m} يكتب لك شرحًا خطوة بخطوة...`,
      `جارٍ تجهيز أمثلة واضحة...`,
      `اقتربنا من الانتهاء...`,
    ];
  }
  return [
    `${m} està repassant els teus apunts amb lupa...`,
    `${m} està connectant les idees clau...`,
    `${m} està escrivint una explicació pas a pas...`,
    `Buscant exemples clars perquè ho entenguis a la primera...`,
    `Gairebé llest... donant els últims retocs!`,
  ];
}
