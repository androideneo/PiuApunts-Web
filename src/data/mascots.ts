import type { AppLanguage, MascotId } from '../types/piu';

export interface MascotDefinition {
  id: Exclude<MascotId, 'none'>;
  name: string;
  tagline: string;
  description: string;
  specialty: string;
  cost: number;
  src: string;
  avatarSrc?: string;
  animations?: {
    happy?: string;
    thinking?: string;
    celebrating?: string;
    writing?: string;
    sad?: string;
    angry?: string;
  };
  sounds?: {
    tap?: string;
    happy?: string;
    thinking?: string;
    celebrate?: string;
  };
  hasWhiteBackground: boolean;
  accentColor: string;
  catchphrase: Record<AppLanguage, string>;
}

/**
 * Exact mascot order & pricing:
 * PiuSavi (100 pt) -> Borradog (500 pt) -> Waka Paint (750 pt) -> PlumaGrafica (1000 pt) -> GATIA (5000 pt)
 */
export const MASCOT_CATALOG: MascotDefinition[] = [
  {
    id: 'piu',
    name: 'PiuSavi',
    tagline: 'Cada llibre suma punts',
    description:
      'El pollito de PiuApunts. Clar, ràpid i perfecte per començar a organitzar els apunts.',
    specialty: 'Organització diària i ratxes',
    cost: 100,
    src: '/assets/aistudio/chickstatic_dd7aad42.png',
    animations: {
      happy: '/assets/aistudio/chick1_b70f4dc0.gif',
      thinking: '/assets/aistudio/3620347577080500_a0c7935d.gif',
      celebrating: '/assets/aistudio/chick2_b879eb42.gif',
      writing: '/assets/aistudio/chick3_cb5229ac.gif',
      sad: '/assets/aistudio/3620345440814853_fe516026.gif',
      angry: '/assets/aistudio/3620345024393114_64005aa3.gif',
    },
    sounds: {
      tap: '/assets/aistudio/nikin-short-chick-sound-171389_47053f71.mp3',
      happy: '/assets/aistudio/nikin-short-chick-sound-171389_47053f71.mp3',
      thinking: '/assets/aistudio/wings_of_freedom-chick-sound-462875_1aeb5d3e.mp3',
      celebrate: '/assets/aistudio/digitalstore07-chicken-430403_f1539241.mp3',
    },
    hasWhiteBackground: true,
    accentColor: '#F5C84C',
    catchphrase: {
      ca: 'Piu!',
      va: 'Piu!',
      es: 'Pío!',
      gl: 'Pío!',
      eu: 'Txio!',
      oc: 'Piu!',
      en: 'Cheep!',
      pt: 'Piu!',
      fr: 'Piou!',
      it: 'Pio!',
      de: 'Piep!',
      zh: '啾！',
      ar: 'بيو!',
    },
  },
  {
    id: 'borradog',
    name: 'Borradog',
    tagline: 'Zero errors abans de l’examen',
    description:
      'Repassa exercicis i corregeix dubtes perquè no fallis ni una pregunta fàcil.',
    specialty: 'Repàs d’exàmens i correccions',
    cost: 500,
    src: '/assets/aistudio/Borradog_8aea0715.png',
    avatarSrc: '/assets/aistudio/3_cb64e2b0.png',
    // Borradog has no GIFs; lively CSS bounce/hop/tilt animations are applied in MascotAvatar.
    sounds: {
      tap: '/assets/aistudio/dragon-studio-free-dog-bark-419014_e891f4f7.mp3',
      happy: '/assets/aistudio/dragon-studio-free-dog-bark-419014_e891f4f7.mp3',
      thinking: '/assets/aistudio/chakong-foley-dog-panting-breath-walk-sound-chakongaudio-182159_e64a67f2.mp3',
      celebrate: '/assets/aistudio/dragon-studio-free-dog-bark-419014_e891f4f7.mp3',
    },
    hasWhiteBackground: true,
    accentColor: '#D97706',
    catchphrase: {
      ca: 'Guau, repassem-ho!',
      va: 'Guau, repassem-ho!',
      es: 'Guau, vamos a ello!',
      gl: 'Guau, repasémolo!',
      eu: 'Au, berrikus dezagun!',
      oc: 'Guau, vegem-acò!',
      en: 'Woof, let’s check it!',
      pt: 'Au, vamos rever!',
      fr: 'Ouaf, on regarde ça!',
      it: 'Bau, rivediamolo!',
      de: 'Wuff, schauen wir rein!',
      zh: '汪，我们来看看！',
      ar: 'هاو، لنراجع ذلك!',
    },
  },
  {
    id: 'wakapaint',
    name: 'Waka Paint',
    tagline: 'Idees clares i a tot color',
    description:
      'Converteix qualsevol tema dens en mapes conceptuals fàcils de recordar.',
    specialty: 'Mapes conceptuals i esquemes',
    cost: 750,
    src: '/assets/aistudio/Waka_Paint_17116223.png',
    avatarSrc: '/assets/aistudio/2_3881f373.png',
    animations: {
      happy: '/assets/aistudio/3620517590872407_24911386.gif',
      thinking: '/assets/aistudio/3620517590872407_24911386.gif',
      celebrating: '/assets/aistudio/3620519155828583_0908741d.gif',
      writing: '/assets/aistudio/3620517590872407_24911386.gif',
      sad: '/assets/aistudio/3620518546555782_a686f869.gif',
      angry: '/assets/aistudio/3620518308997020_021a5765.gif',
    },
    sounds: {
      tap: '/assets/aistudio/yuliana-yurukova-bird-333090_9388e381.mp3',
      happy: '/assets/aistudio/yuliana-yurukova-bird-333090_9388e381.mp3',
      thinking: '/assets/aistudio/yuliana-yurukova-bird-333090_9388e381.mp3',
      celebrate: '/assets/aistudio/yuliana-yurukova-bird-333090_9388e381.mp3',
    },
    hasWhiteBackground: true,
    accentColor: '#22C55E',
    catchphrase: {
      ca: 'A tot color!',
      va: 'A tot color!',
      es: 'A todo color!',
      gl: 'A toda cor!',
      eu: 'Kolore bizian!',
      oc: 'A tota color!',
      en: 'In full color!',
      pt: 'A toda a cor!',
      fr: 'En couleur!',
      it: 'A tutto colore!',
      de: 'Volle Farbe!',
      zh: '多彩解析！',
      ar: 'بكل الألوان!',
    },
  },
  {
    id: 'plumagrafica',
    name: 'PlumaGrafica',
    tagline: 'Redaccions i apunts ben estructurats',
    description:
      'T’ajuda a sintetitzar textos llargs, comentaris i treballs sense donar voltes.',
    specialty: 'Llengües, redaccions i resums',
    cost: 1000,
    src: '/assets/aistudio/PlumaGrafica_d49e6d09.png',
    avatarSrc: '/assets/aistudio/4_036592ab.png',
    animations: {
      happy: '/assets/aistudio/3620515289831306_db90e8a0.gif',
      thinking: '/assets/aistudio/3620515289831306_db90e8a0.gif',
      celebrating: '/assets/aistudio/3620505503368443_eac3ff1b.gif',
      writing: '/assets/aistudio/3620515289831306_db90e8a0.gif',
      sad: '/assets/aistudio/3620506931386869_3dc6e20a.gif',
      angry: '/assets/aistudio/3620506262354219_22063bd4.gif',
    },
    sounds: {
      tap: '/assets/aistudio/yuliana-yurukova-bird-333090_9388e381.mp3',
      happy: '/assets/aistudio/yuliana-yurukova-bird-333090_9388e381.mp3',
      thinking: '/assets/aistudio/yuliana-yurukova-bird-333090_9388e381.mp3',
      celebrate: '/assets/aistudio/yuliana-yurukova-bird-333090_9388e381.mp3',
    },
    hasWhiteBackground: true,
    accentColor: '#EAB308',
    catchphrase: {
      ca: 'Ben apuntat!',
      va: 'Ben apuntat!',
      es: 'Apuntado!',
      gl: 'Ben apuntado!',
      eu: 'Ondo apuntatuta!',
      oc: 'Plan notat!',
      en: 'Noted!',
      pt: 'Anotado!',
      fr: 'Bien noté!',
      it: 'Segnato!',
      de: 'Notiert!',
      zh: '记好了！',
      ar: 'تم التدوين!',
    },
  },
  {
    id: 'gatia',
    name: 'GATIA',
    tagline: 'Càlculs i codi al mil·límetre',
    description:
      'La gata robot definitiva per a mates, física, química i tecnologia.',
    specialty: 'Matemàtiques, ciències i tecnologia',
    cost: 5000,
    src: '/assets/aistudio/GATIA_7cf3c5d4.png',
    avatarSrc: '/assets/aistudio/1_22a06329.png',
    animations: {
      happy: '/assets/aistudio/3620499494105070_7483897e.gif',
      thinking: '/assets/aistudio/3620502905128933_730402f2.gif',
      celebrating: '/assets/aistudio/3620497822269007_5e2e846a.gif',
      writing: '/assets/aistudio/3620502905128933_730402f2.gif',
      sad: '/assets/aistudio/3620498382028572_f292a29f.gif',
    },
    sounds: {
      tap: '/assets/aistudio/stu9-cute-cat-352656_a35a80e5.mp3',
      happy: '/assets/aistudio/stu9-cute-cat-352656_a35a80e5.mp3',
      thinking: '/assets/aistudio/dragon-studio-cat-meow-401729_1afdaec4.mp3',
      celebrate: '/assets/aistudio/dragon-studio-cat-meow-401729_1afdaec4.mp3',
    },
    hasWhiteBackground: true,
    accentColor: '#38BDF8',
    catchphrase: {
      ca: 'Miau, dades llestes!',
      va: 'Miau, dades llestes!',
      es: 'Miau, cálculo listo!',
      gl: 'Miau, datos listos!',
      eu: 'Miau, kalkulua prest!',
      oc: 'Miau, donadas prèstas!',
      en: 'Meow, data ready!',
      pt: 'Miau, tudo calculado!',
      fr: 'Miaou, calculs prêts!',
      it: 'Miao, calcoli pronti!',
      de: 'Miau, Daten bereit!',
      zh: '喵，计算就绪！',
      ar: 'مياو، البيانات جاهزة!',
    },
  },
];

export const MASCOT_MAP: Record<Exclude<MascotId, 'none'>, MascotDefinition> = MASCOT_CATALOG.reduce(
  (acc, item) => {
    acc[item.id] = item;
    return acc;
  },
  {} as Record<Exclude<MascotId, 'none'>, MascotDefinition>,
);

export function getMascotDef(id?: MascotId | string): MascotDefinition | null {
  if (!id || id === 'none') return null;
  if (id in MASCOT_MAP) {
    return MASCOT_MAP[id as Exclude<MascotId, 'none'>];
  }
  return null;
}

export function getMascotCatchphrase(id: MascotId | undefined, lang: AppLanguage): string {
  const def = getMascotDef(id);
  if (!def) return '';
  return def.catchphrase[lang] || def.catchphrase.ca;
}

export function applyMascotCatchphrase(
  text: string,
  mascotId: MascotId | undefined,
  lang: AppLanguage,
): string {
  const phrase = getMascotCatchphrase(mascotId, lang);
  if (!phrase) return text;
  const trimmed = text.trim();
  if (!trimmed) return text;
  if (trimmed.toLowerCase().startsWith(phrase.toLowerCase().slice(0, 4))) {
    return text;
  }
  return `${phrase} ${trimmed}`;
}

export interface ImageBlendPreset {
  id: string;
  label: string;
  hex: string;
}

/**
 * GameMaker-style `image_blend` presets.
 * `#FFFFFF` is always free; unlocking any other preset or custom hex costs 100 pt.
 */
export const IMAGE_BLEND_PRESETS: ImageBlendPreset[] = [
  { id: 'original', label: 'Original', hex: '#FFFFFF' },
  { id: 'or', label: 'Or', hex: '#FFD670' },
  { id: 'cel', label: 'Blau cel', hex: '#7DD3FC' },
  { id: 'rosa', label: 'Rosa', hex: '#FDA4AF' },
  { id: 'menta', label: 'Menta', hex: '#6EE7B7' },
  { id: 'lavanda', label: 'Lavanda', hex: '#C4B5FD' },
  { id: 'corall', label: 'Corall', hex: '#FDBA74' },
  { id: 'gel', label: 'Blau gel', hex: '#BFDBFE' },
  { id: 'nit', label: 'Plata', hex: '#CBD5E1' },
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

export function getAiThinkingPhrases(
  language: AppLanguage,
  mascotId?: MascotId,
  mascotName?: string,
): string[] {
  if (!mascotId || mascotId === 'none') {
    return ['...'];
  }
  const def = getMascotDef(mascotId);
  const m = (mascotName && mascotName.trim()) || def?.name || 'PiuSavi';
  if (language === 'es') {
    return [
      `${m} está revisando tus apuntes...`,
      `${m} está conectando las ideas clave...`,
      `${m} está redactando la explicación...`,
      `Casi listo...`,
    ];
  }
  if (language === 'en') {
    return [
      `${m} is checking your notes...`,
      `${m} is connecting the key ideas...`,
      `${m} is writing the explanation...`,
      `Almost ready...`,
    ];
  }
  if (language === 'fr') {
    return [
      `${m} analyse tes notes...`,
      `${m} relie les notions clés...`,
      `${m} rédige l'explication...`,
      `Presque prêt...`,
    ];
  }
  if (language === 'it') {
    return [
      `${m} sta controllando gli appunti...`,
      `${m} collega i concetti chiave...`,
      `${m} sta scrivendo la spiegazione...`,
      `Quasi pronto...`,
    ];
  }
  if (language === 'de') {
    return [
      `${m} prüft deine Notizen...`,
      `${m} verknüpft die Kernideen...`,
      `${m} schreibt die Erklärung...`,
      `Fast fertig...`,
    ];
  }
  if (language === 'zh') {
    return [
      `${m} 正在查看你的笔记...`,
      `${m} 正在整理核心知识点...`,
      `${m} 正在生成清晰讲解...`,
      `马上就好...`,
    ];
  }
  return [
    `${m} està revisant els teus apunts...`,
    `${m} està connectant les idees clau...`,
    `${m} està escrivint l’explicació...`,
    `Gairebé llest...`,
  ];
}
