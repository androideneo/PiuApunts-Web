import type {
  AchievementItem,
  CalendarEventItem,
  ChallengeItem,
  ConversationThread,
  NotificationItem,
  OpenChallengePrompt,
  PlanId,
  PublicRankingEntry,
  StudyNote,
  StudyTask,
  SubjectData,
  UserProfile,
} from '../types/piu';
import { EXTRA_ESO_SUBJECTS, SUBJECT_OFFICE_HOURS, getOfficeHoursForSubject } from './esoSubjects';

export const MASCOT_ASSETS = {
  icon: '/assets/aistudio/Estudia__avan_a_i_guanya_en_un_piu__4ad9aa75.png',
  static: '/assets/aistudio/chickstatic_dd7aad42.png',
  happy: '/assets/aistudio/chick1_b70f4dc0.gif',
  thinking: '/assets/aistudio/chick2_b879eb42.gif',
  celebrating: '/assets/aistudio/chick3_cb5229ac.gif',
  sketchesBanner: '/assets/aistudio/Banner_sketches.jpg',
} as const;

export const DEFAULT_ANDROID_APK_URL =
  'https://raw.githubusercontent.com/androideneo/PiuApunts-App/refs/heads/main/app-debug.apk';

const LEGACY_ANDROID_APK_URL_MARKERS = ['1-V23pTLB2bt9TIvkfo3LITJvSxVu2C-Y'];

export function resolveActiveAndroidApkUrl(candidate?: string | null): string {
  const trimmed = typeof candidate === 'string' ? candidate.trim() : '';
  if (!trimmed) return DEFAULT_ANDROID_APK_URL;
  if (LEGACY_ANDROID_APK_URL_MARKERS.some((marker) => trimmed.includes(marker))) {
    return DEFAULT_ANDROID_APK_URL;
  }
  return trimmed;
}

export const PRESET_SAVI_PASSWORD = 'Tejup7403';

export interface PresetSaviAccountSeed {
  email: string;
  fullName: string;
  course: string;
  school: string;
  dailyStudyMinutes: number;
}

export const PRESET_SAVI_ACCOUNTS: PresetSaviAccountSeed[] = [
  {
    email: 'reinaldo_puente_e23@savi.cat',
    fullName: 'Reinaldo Puente Quintana',
    course: "4t d'ESO",
    school: 'Institut Salvador Vilaseca (Reus)',
    dailyStudyMinutes: 25,
  },
  {
    email: 'eric.cid@savi.cat',
    fullName: 'Eric Cid',
    course: "4t d'ESO",
    school: 'Institut Salvador Vilaseca (Reus)',
    dailyStudyMinutes: 25,
  },
  {
    email: 'alitson@savi.cat',
    fullName: 'Alitson',
    course: "4t d'ESO",
    school: 'Institut Salvador Vilaseca (Reus)',
    dailyStudyMinutes: 25,
  },
];

export function findPresetSaviAccount(email?: string | null): PresetSaviAccountSeed | null {
  const clean = (email || '').trim().toLowerCase();
  return PRESET_SAVI_ACCOUNTS.find((a) => a.email === clean) || null;
}

export const DEFAULT_USER_SUBJECT_IDS = [
  'matematiques',
  'catala',
  'castella',
  'angles',
  'socials',
  'biologia',
  'tecnologia',
  'fisica-quimica',
  'educacio-fisica',
  'musica',
  'plastica',
  'valors',
];

export const INITIAL_PROFILE: UserProfile = {
  fullName: 'Reinaldo Puente Quintana',
  email: 'reinaldo_puente_e23@savi.cat',
  course: "4t d'ESO",
  stage: 'ESO',
  school: 'Institut Salvador Vilaseca (Reus)',
  region: 'Catalunya',
  province: 'Tarragona',
  comarca: 'Baix Camp',
  municipality: 'Reus',
  subjects: [...DEFAULT_USER_SUBJECT_IDS],
  hiddenSubjectIds: [],
  customSubjects: [],
  customTopicsMap: {},
  streak: 0,
  dailyStudyMinutes: 25,
  completedStreakDates: [],
  points: 0,
  spendablePoints: 0,
  streakFreezes: 0,
  dailyXp: 0,
  dailyXpDate: '',
  xpHistory: [],
  planId: 'closca',
  mascotId: 'none',
  mascotName: 'Sense mascota',
  mascotAccessory: 'cap',
  mascotTint: 'groc',
  mascotBlendColor: '#FFFFFF',
  mascotBlendStrength: 85,
  purchasedBlendColors: ['#FFFFFF'],
  unlockedMascots: [],
  emailCodeVerified: true,
  isDemoData: true,
};

export function createSeedProfileForSavi(seed: PresetSaviAccountSeed): UserProfile {
  return {
    ...INITIAL_PROFILE,
    fullName: seed.fullName,
    email: seed.email,
    course: seed.course,
    school: seed.school,
    dailyStudyMinutes: seed.dailyStudyMinutes,
    subjects: [...DEFAULT_USER_SUBJECT_IDS],
    hiddenSubjectIds: [],
    customSubjects: [],
    customTopicsMap: {},
    streak: 0,
    completedStreakDates: [],
    points: 0,
    spendablePoints: 0,
    streakFreezes: 0,
    xpHistory: [],
    mascotId: 'none',
    mascotName: 'Sense mascota',
    unlockedMascots: [],
    purchasedBlendColors: ['#FFFFFF'],
    emailCodeVerified: true,
    isDemoData: false,
  };
}

export const SUBJECTS_DATA: SubjectData[] = [
  {
    id: 'matematiques',
    name: 'Matemàtiques',
    shortName: 'Mates',
    color: '#2563EB',
    teacherRole: 'Professor/a de Matemàtiques',
    progress: 72,
    topics: [
      { id: 'polinomis', title: 'Polinomis i factorització', description: 'Suma, resta, producte, identitats notables i regla de Ruffini.', progress: 84 },
      { id: 'equacions', title: 'Equacions de segon grau', description: 'Fórmula general, discriminant i resolució de problemes.', progress: 70 },
      { id: 'proporcionalitat', title: 'Proporcionalitat i percentatges', description: 'Regles de tres, augments i disminucions encadenades.', progress: 88 },
      { id: 'funcions', title: 'Funcions lineals i quadràtiques', description: 'Pendent, ordenada a l’origen, vèrtex i representació gràfica.', progress: 56 },
      { id: 'geometria', title: 'Geometria i trigonometria', description: 'Teorema de Tales, sinus, cosinus i tangent en triangles rectangles.', progress: 60 },
    ],
    summary: {
      title: 'Resum: Polinomis i equacions de 2n grau',
      intro: 'Els polinomis permeten generalitzar càlculs amb variables i resoldre situacions reals mitjançant equacions. Aquest resum és un material de mostra adaptat a 4t d’ESO.',
      sections: [
        {
          heading: 'Operacions amb polinomis',
          body: 'Per sumar o restar polinomis, agrupem **monomis semblants** (mateixa variable i mateix exponent). En multiplicar, apliquem la propietat distributiva.',
          formula: '(3x² + 2x) + (5x² - x) = 8x² + x',
        },
        {
          heading: 'Identitats notables',
          body: 'Estalvien càlculs i són clau per factoritzar: quadrat d’una suma, quadrat d’una diferència i suma per diferència.',
          formula: '(a + b)² = a² + 2ab + b²  ·  (a - b)(a + b) = a² - b²',
        },
        {
          heading: 'Fórmula general i discriminant',
          body: 'El **discriminant (Δ)** indica quantes solucions reals té una equació de segon grau: dues si `Δ > 0`, una doble si `Δ = 0` i cap real si `Δ < 0`.',
          formula: 'x = (-b ± √(b² - 4ac)) / (2a)   ·   Δ = b² - 4ac',
        },
      ],
      keyIdeas: [
        'Ordena sempre els polinomis de major a menor grau abans d’operar.',
        'Comprova el signe menys davant d’un parèntesi: canvia tots els signes interiors.',
        'En una equació incompleta (`ax² + bx = 0`), treu factor comú `x` abans d’aplicar la fórmula.',
      ],
    },
    quiz: [
      {
        id: 'm1',
        question: 'Quin és el resultat de sumar `3x² + 2x` i `5x² - x`?',
        options: ['8x² + x', '8x² + 3x', '2x² + x', '15x² - 2x'],
        correctIndex: 0,
        explanation: 'Sumem els coeficients dels monomis semblants: (3+5)x² = 8x² i (2-1)x = x.',
        concept: 'Suma de polinomis',
      },
      {
        id: 'm2',
        question: 'Quin desenvolupament correspon a `(x - 4)²`?',
        options: ['x² - 16', 'x² - 8x + 16', 'x² + 8x + 16', 'x² - 4x + 16'],
        correctIndex: 1,
        explanation: 'Aplicant `(a-b)² = a² - 2ab + b²` obtenim `x² - 8x + 16`.',
        concept: 'Identitats notables',
      },
      {
        id: 'm3',
        question: 'Si el discriminant d’una equació de segon grau és `Δ = 0`, quantes solucions reals té?',
        options: ['Cap solució real', 'Una solució real doble', 'Dues solucions diferents', 'Infinites solucions'],
        correctIndex: 1,
        explanation: 'Quan `b² - 4ac = 0`, l’arrel s’anul·la i queda `x = -b/(2a)`, una única solució doble.',
        concept: 'Discriminant',
      },
      {
        id: 'm4',
        question: 'Quin és el grau del polinomi `4x³ - 2x⁵ + 7x - 1`?',
        options: ['3', '4', '5', '7'],
        correctIndex: 2,
        explanation: 'El grau d’un polinomi és l’exponent més gran amb coeficient no nul: 5.',
        concept: 'Grau d’un polinomi',
      },
      {
        id: 'm5',
        question: 'Quines són les solucions de `x² - 9 = 0`?',
        options: ['Només x = 3', 'x = 3 i x = -3', 'x = 9 i x = -9', 'No té solució'],
        correctIndex: 1,
        explanation: 'Factoritzant com `(x-3)(x+3) = 0`, obtenim `x = 3` i `x = -3`.',
        concept: 'Equacions incompletes',
      },
    ],
  },
  {
    id: 'catala',
    name: 'Llengua catalana',
    shortName: 'Català',
    color: '#DC2626',
    teacherRole: 'Professor/a de Llengua catalana',
    progress: 78,
    topics: [
      { id: 'accentuacio', title: 'Accentuació i dièresi', description: 'Paraules agudes, planes, esdrúixoles i accents diacrítics.', progress: 90 },
      { id: 'pronoms', title: 'Pronoms febles', description: 'Usos bàsics i combinacions freqüents a l’escrit.', progress: 65 },
      { id: 'literatura', title: 'Literatura catalana moderna', description: 'Renaixença, Modernisme i Noucentisme.', progress: 78 },
      { id: 'sintaxi', title: 'Oració composta', description: 'Coordinades, subordinades substantives i adjectives.', progress: 76 },
    ],
    summary: {
      title: 'Resum: Accentuació, diacrítics i literatura',
      intro: 'Repàs essencial de normativa i contextos literaris de 4t d’ESO (material de mostra).',
      sections: [
        {
          heading: 'Normes generals d’accentuació',
          body: 'Les **agudes** porten accent si acaben en vocal, `-as, -es, -is, -os, -us, -en, -in`. Les **planes**, quan NO acaben en aquestes terminacions. Totes les **esdrúixoles** s’accentuen.',
        },
        {
          heading: 'Modernisme i Noucentisme',
          body: 'El **Modernisme** (fin. s. XIX) defensa la llibertat creativa i la transformació social. El **Noucentisme** (inicis s. XX) aposta per l’ordre, el classicisme i la llengua normativa de Pompeu Fabra.',
        },
        {
          heading: 'Els pronoms febles clau',
          body: '`hi` substitueix complements de lloc o règim; `en` substitueix partitius o procedència; `ho` substitueix el complement directe neutre.',
        },
      ],
      keyIdeas: [
        'Recorda els diacrítics principals: `més/mes`, `són/son`, `què/que`, `bé/be`, `sí/si`.',
        'Abans de l’examen, rellegeix sempre la concordança verbal i els accents.',
      ],
    },
    quiz: [
      {
        id: 'c1',
        question: 'Quina d’aquestes paraules és esdrúixola i, per tant, sempre porta accent?',
        options: ['Cafè', 'Música', 'Examen', 'Cantó'],
        correctIndex: 1,
        explanation: '«Música» té la síl·laba tònica a l’antepenúltima síl·laba.',
        concept: 'Accentuació',
      },
      {
        id: 'c2',
        question: 'Quin accent diacrític és correcte a la frase: «Aquest curs ___ que m’organitzaré millor»?',
        options: ['si', 'sí', 'sì', 'sï'],
        correctIndex: 1,
        explanation: '«Sí» d’afirmació porta accent diacrític per diferenciar-se de la conjunció «si».',
        concept: 'Accents diacrítics',
      },
      {
        id: 'c3',
        question: 'Quin moviment cultural va impulsar la normativització de la llengua de Pompeu Fabra?',
        options: ['Barroc', 'Romanticisme', 'Noucentisme', 'Realisme'],
        correctIndex: 2,
        explanation: 'El Noucentisme va promoure la modernització cultural i l’obra normativa de Fabra.',
        concept: 'Literatura catalana',
      },
      {
        id: 'c4',
        question: 'Quin pronom feble substitueix «de pomes» a «Compro tres quilos de pomes»?',
        options: ['ho', 'hi', 'en', 'li'],
        correctIndex: 2,
        explanation: 'El pronom «en» substitueix complements introduïts per «de» o quantificats.',
        concept: 'Pronoms febles',
      },
      {
        id: 'c5',
        question: 'Quina forma verbal és correcta?',
        options: ['Hem vist el vídeo', 'Em vist el vídeo', 'Hem vist-lo', 'Anem a veurel'],
        correctIndex: 0,
        explanation: 'El verb auxiliar és «hem» (d’haver), mai «em».',
        concept: 'Normativa verbal',
      },
    ],
  },
  {
    id: 'castella',
    name: 'Llengua castellana',
    shortName: 'Castellà',
    color: '#D97706',
    teacherRole: 'Professor/a de Llengua castellana',
    progress: 64,
    topics: [
      { id: 'oracion-simple', title: 'Sintaxi de l’oració simple i composta', description: 'CD, CI, CC, predicat nominal i proposicions subordinades.', progress: 68 },
      { id: 'generacion-98', title: 'Generació del 98 i Modernisme', description: 'Context històric, temes i autors principals.', progress: 60 },
      { id: 'argumentacio', title: 'Textos argumentatius', description: 'Tesi, arguments, connectors i conclusió.', progress: 64 },
    ],
    summary: {
      title: 'Resum: Sintaxi i textos argumentatius',
      intro: 'Eines pràctiques per analitzar oracions i estructurar comentaris de text (contingut de mostra).',
      sections: [
        {
          heading: 'Identificació de complements',
          body: 'El **CD** es substitueix per `lo, la, los, las`; el **CI** per `le, les`; l’**atribut** només apareix amb verbs copulatius (`ser, estar, parecer`).',
        },
        {
          heading: 'Estructura argumentativa',
          body: 'Un bon text argumentatiu inclou: **introducció** (presentació del tema), **tesi** (postura), **cos argumentatiu** (dades i exemples) i **conclusió**.',
        },
      ],
      keyIdeas: [
        'Comprova sempre la concordança subjecte-verb canviant el nombre del verb.',
        'Utilitza connectors variats: *además, sin embargo, por consiguiente*.',
      ],
    },
    quiz: [
      {
        id: 'cs1',
        question: 'Quin pronom substitueix el Complement Directe en «Entregué los apuntes»?',
        options: ['Les entregué', 'Los entregué', 'Se entregué', 'Lo entregué'],
        correctIndex: 1,
        explanation: '«Los apuntes» és masculí plural, per tant se substitueix per «los».',
        concept: 'Complement Directe',
      },
      {
        id: 'cs2',
        question: 'Quin d’aquests verbs és copulatiu?',
        options: ['Correr', 'Estudiar', 'Parecer', 'Escribir'],
        correctIndex: 2,
        explanation: 'Els verbs copulatius són ser, estar i parecer.',
        concept: 'Predicat nominal',
      },
      {
        id: 'cs3',
        question: 'Quina part d’un text argumentatiu expressa la idea principal que defensa l’autor?',
        options: ['Tesi', 'Refutació', 'Connector', 'Anècdota'],
        correctIndex: 0,
        explanation: 'La tesi recull la postura central del text.',
        concept: 'Argumentació',
      },
      {
        id: 'cs4',
        question: 'Quin tret caracteritza la Generació del 98?',
        options: ['Optimisme tecnològic', 'Preocupació per la crisi i el paisatge castellà', 'Només poesia humorística', 'Rebuig total de la literatura'],
        correctIndex: 1,
        explanation: 'Reflexionen sobre la identitat i la situació d’Espanya després del 1898.',
        concept: 'Generació del 98',
      },
      {
        id: 'cs5',
        question: 'Quin connector expressa oposició o contrast?',
        options: ['Por lo tanto', 'Sin embargo', 'Además', 'En primer lugar'],
        correctIndex: 1,
        explanation: '«Sin embargo» introdueix un contrast respecte a la idea anterior.',
        concept: 'Connectors',
      },
    ],
  },
  {
    id: 'angles',
    name: 'Anglès',
    shortName: 'Anglès',
    color: '#0D9488',
    teacherRole: "Professor/a d'Anglès",
    progress: 80,
    topics: [
      { id: 'tenses', title: 'Temps verbals i contrast', description: 'Past Simple vs Present Perfect i futurs.', progress: 86 },
      { id: 'conditionals', title: 'Conditionals (0, 1st & 2nd)', description: 'Estructures i usos reals o hipotètics.', progress: 74 },
      { id: 'passive', title: 'Passive Voice & Reported Speech', description: 'Transformacions clau per a 4t d’ESO.', progress: 78 },
    ],
    summary: {
      title: 'Resum: Conditionals i Present Perfect',
      intro: 'Guia ràpida de gramàtica anglesa orientada a comprensió i expressió escrita (material de mostra).',
      sections: [
        {
          heading: 'First & Second Conditional',
          body: '**1st Conditional** (situació probable): `If + Present Simple, will + verb`. **2nd Conditional** (hipòtesi): `If + Past Simple, would + verb`.',
        },
        {
          heading: 'Past Simple vs Present Perfect',
          body: 'Usem **Past Simple** amb temps acabat (`yesterday, in 2024`) i **Present Perfect** (`have/has + participle`) per experiències o accions amb connexió amb el present (`already, yet, since, for`).',
        },
      ],
      keyIdeas: [
        'Amb *if* mai no posem *will* en la clàusula condicional estàndard.',
        'Recorda la diferència: `since` + punt concret (since 2023) i `for` + durada (for two years).',
      ],
    },
    quiz: [
      {
        id: 'en1',
        question: 'Completa: «If I ___ hard every day, I will pass the exam.»',
        options: ['studied', 'study', 'will study', 'am studying'],
        correctIndex: 1,
        explanation: 'Al primer condicional utilitzem Present Simple després de «if».',
        concept: 'First Conditional',
      },
      {
        id: 'en2',
        question: 'Quina opció és correcta?',
        options: ['I have lived here since 5 years.', 'I have lived here for 5 years.', 'I live here since 5 years.', 'I lived here for yesterday.'],
        correctIndex: 1,
        explanation: '«For» indica durada temporal (5 anys) i combina amb Present Perfect.',
        concept: 'Since vs For',
      },
      {
        id: 'en3',
        question: 'Com es diu en veu passiva: «Students upload notes every week»?',
        options: ['Notes are uploaded every week.', 'Notes were upload every week.', 'Notes uploaded by students.', 'Notes is uploaded every week.'],
        correctIndex: 0,
        explanation: 'Present passive plural: `are + past participle` (uploaded).',
        concept: 'Passive Voice',
      },
      {
        id: 'en4',
        question: 'Completa el 2n condicional: «If she ___ more time, she would join the club.»',
        options: ['has', 'had', 'will have', 'have'],
        correctIndex: 1,
        explanation: 'El segon condicional usa Past Simple (`had`) a la condició.',
        concept: 'Second Conditional',
      },
      {
        id: 'en5',
        question: 'Quin adverb s’utilitza sovint en frases negatives amb Present Perfect al final?',
        options: ['already', 'ever', 'yet', 'since'],
        correctIndex: 2,
        explanation: '«Yet» apareix al final de frases negatives i preguntes.',
        concept: 'Present Perfect',
      },
    ],
  },
  {
    id: 'socials',
    name: 'Ciències socials',
    shortName: 'Socials',
    color: '#9333EA',
    teacherRole: 'Professor/a de Ciències socials',
    progress: 58,
    topics: [
      { id: 'revolucio-ind', title: 'Revolució Industrial', description: 'Causes, màquina de vapor, fàbriques i canvis socials.', progress: 72 },
      { id: 'guerra-mundial', title: 'Primera i Segona Guerra Mundial', description: 'Causes, blocs, conseqüències i memòria històrica.', progress: 50 },
      { id: 'geografia-cat', title: 'Territori i economia de Catalunya', description: 'Sectors econòmics, sostenibilitat i Agenda 2030.', progress: 52 },
    ],
    summary: {
      title: 'Resum: De la Revolució Industrial al món actual',
      intro: 'Eix cronològic i causes clau per comprendre els canvis socials contemporanis (material de mostra).',
      sections: [
        {
          heading: 'La Revolució Industrial',
          body: 'Iniciada a la Gran Bretanya (s. XVIII), passa d’una economia agrària a una **economia industrial i urbana**, impulsada pel carbó, el vapor i el ferrocarril.',
        },
        {
          heading: 'Objectius de Desenvolupament Sostenible',
          body: 'L’Agenda 2030 proposa 17 ODS, com l’**ODS 4 (Educació de qualitat)**, **ODS 9 (Innovació)** i **ODS 11 (Comunitats sostenibles)**.',
        },
      ],
      keyIdeas: [
        'Relaciona sempre cada fet històric amb les seves **causes**, **desenvolupament** i **conseqüències**.',
        'L’industrialització també va comportar el naixement del moviment obrer.',
      ],
    },
    quiz: [
      {
        id: 'so1',
        question: 'A quin país va començar principalment la Primera Revolució Industrial?',
        options: ['França', 'Gran Bretanya', 'Itàlia', 'Espanya'],
        correctIndex: 1,
        explanation: 'Gran Bretanya tenia carbó, capital, innovació tècnica i una xarxa comercial extensa.',
        concept: 'Revolució Industrial',
      },
      {
        id: 'so2',
        question: 'Quina font d’energia va ser clau durant la Primera Revolució Industrial?',
        options: ['Energia solar', 'Carbó', 'Petroli nuclear', 'Energia eòlica marina'],
        correctIndex: 1,
        explanation: 'El carbó alimentava les màquines de vapor i els primers ferrocarrils.',
        concept: 'Fonts d’energia',
      },
      {
        id: 'so3',
        question: 'Quin ODS promou una educació inclusiva, equitativa i de qualitat?',
        options: ['ODS 4', 'ODS 6', 'ODS 12', 'ODS 15'],
        correctIndex: 0,
        explanation: 'L’ODS 4 està dedicat específicament a l’educació de qualitat.',
        concept: 'Agenda 2030',
      },
      {
        id: 'so4',
        question: 'Quina conseqüència social va provocar l’èxode rural?',
        options: ['Desaparició de les ciutats', 'Creixement ràpid dels nuclis urbans i barris obrers', 'Reducció del comerç', 'Fi de les fàbriques'],
        correctIndex: 1,
        explanation: 'Milions de persones es van traslladar del camp a les ciutats industrials.',
        concept: 'Canvis socials',
      },
      {
        id: 'so5',
        question: 'Quin sector econòmic inclou serveis educatius, tecnològics i comercials?',
        options: ['Sector primari', 'Sector secundari', 'Sector terciari', 'Sector mineral'],
        correctIndex: 2,
        explanation: 'El sector terciari agrupa tots els serveis.',
        concept: 'Sectors econòmics',
      },
    ],
  },
  {
    id: 'biologia',
    name: 'Biologia i geologia',
    shortName: 'Biologia',
    color: '#16A34A',
    teacherRole: 'Professor/a de Biologia i geologia',
    progress: 69,
    topics: [
      { id: 'genetica', title: 'ADN, gens i herència', description: 'Estructura de la doble hèlix, mutacions i lleis de Mendel.', progress: 74 },
      { id: 'cellula', title: 'Divisió cel·lular: mitosi i meiosi', description: 'Diferències clau i funció biològica.', progress: 70 },
      { id: 'tectonica', title: 'Tectònica de plaques', description: 'Límits divergents, convergents i falles transformants.', progress: 62 },
    ],
    summary: {
      title: 'Resum: Genètica bàsica i divisió cel·lular',
      intro: 'Els conceptes fonamentals de l’ADN i les lleis de Mendel explicats clarament (material de mostra).',
      sections: [
        {
          heading: 'Estructura de l’ADN',
          body: 'L’ADN és una doble hèlix formada per nucleòtids amb quatre bases nitrogenades complementàries: **A amb T** i **C amb G**.',
        },
        {
          heading: 'Mitosi vs Meiosi',
          body: 'La **mitosi** genera 2 cèl·lules idèntiques per créixer i reparar teixits. La **meiosi** genera 4 gàmetes haploides amb variabilitat genètica.',
        },
      ],
      keyIdeas: [
        'Un gen és un fragment d’ADN que conté informació per a una característica.',
        'La complementarietat (`A-T`, `C-G`) garanteix la còpia fidel del material genètic.',
      ],
    },
    quiz: [
      {
        id: 'bi1',
        question: 'Amb quina base s’aparella l’Adenina (A) en la doble hèlix d’ADN?',
        options: ['Guanina (G)', 'Citosina (C)', 'Timina (T)', 'Uracil (U)'],
        correctIndex: 2,
        explanation: 'A l’ADN, A s’aparella amb T i C amb G.',
        concept: 'Estructura de l’ADN',
      },
      {
        id: 'bi2',
        question: 'Quantes cèl·lules filles idèntiques produeix la mitosi?',
        options: ['1', '2', '4', '8'],
        correctIndex: 1,
        explanation: 'La mitosi dona lloc a dues cèl·lules genèticament idèntiques.',
        concept: 'Mitosi',
      },
      {
        id: 'bi3',
        question: 'Com s’anomena el conjunt d’al·lels que presenta un individu?',
        options: ['Fenotip', 'Genotip', 'Cromatina', 'Enzim'],
        correctIndex: 1,
        explanation: 'El genotip és la informació genètica; el fenotip és la seva expressió observable.',
        concept: 'Genètica',
      },
      {
        id: 'bi4',
        question: 'Quin tipus de límit tectònic forma dorsals oceàniques?',
        options: ['Convergent', 'Divergent', 'Transformant', 'Inert'],
        correctIndex: 1,
        explanation: 'En els límits divergents les plaques se separen i aflora magma nou.',
        concept: 'Tectònica de plaques',
      },
      {
        id: 'bi5',
        question: 'Quina divisió cel·lular redueix el nombre de cromosomes a la meitat?',
        options: ['Mitosi', 'Meiosi', 'Gemmació', 'Fissió simple'],
        correctIndex: 1,
        explanation: 'La meiosi forma gàmetes haploides (n) a partir de cèl·lules diploides (2n).',
        concept: 'Meiosi',
      },
    ],
  },
  {
    id: 'tecnologia',
    name: 'Tecnologia',
    shortName: 'Tecno',
    color: '#0284C7',
    teacherRole: 'Professor/a de Tecnologia',
    progress: 82,
    topics: [
      { id: 'electronica', title: 'Circuits i llei d’Ohm', description: 'Resistències, díodes, condensadors i càlculs.', progress: 88 },
      { id: 'programacio', title: 'Algorismes i automatismes', description: 'Sensors, actuadors i lògica condicional.', progress: 80 },
      { id: 'projecte-tec', title: 'Disseny digital i sostenibilitat', description: 'Cicle de vida dels productes i eco-disseny.', progress: 76 },
    ],
    summary: {
      title: 'Resum: Electrònica bàsica i llei d’Ohm',
      intro: 'Relació entre voltatge, intensitat i resistència amb exemples pràctics de taller (material de mostra).',
      sections: [
        {
          heading: 'La llei d’Ohm',
          body: 'Relaciona la **tensió (`V`)**, la **intensitat (`I`)** i la **resistència (`R`)** en un circuit elèctric.',
          formula: 'V = I · R   ·   I = V / R   ·   R = V / I',
        },
        {
          heading: 'Sensors i actuadors',
          body: 'Els **sensors** recullen informació de l’entorn (llum, temperatura). Els **actuadors** executen accions (motors, LED, brunzidors).',
        },
      ],
      keyIdeas: [
        'Comprova sempre les unitats al Sistema Internacional: volts (V), amperes (A) i ohms (Ω).',
        'Un díode LED sempre necessita una resistència en sèrie per evitar que es cremi.',
      ],
    },
    quiz: [
      {
        id: 'te1',
        question: 'Si una resistència és de `10 Ω` i hi passa un corrent de `2 A`, quin voltatge té?',
        options: ['5 V', '12 V', '20 V', '8 V'],
        correctIndex: 2,
        explanation: 'Segons la llei d’Ohm: `V = I · R = 2 · 10 = 20 V`.',
        concept: 'Llei d’Ohm',
      },
      {
        id: 'te2',
        question: 'Quin component permet el pas del corrent en un sol sentit?',
        options: ['Resistència', 'Díode', 'Interruptor', 'Polsador'],
        correctIndex: 1,
        explanation: 'El díode deixa passar el corrent només en polarització directa.',
        concept: 'Components electrònics',
      },
      {
        id: 'te3',
        question: 'Quina és la unitat de la intensitat de corrent elèctric?',
        options: ['Volt (V)', 'Ohm (Ω)', 'Ampere (A)', 'Watt (W)'],
        correctIndex: 2,
        explanation: 'La intensitat es mesura en amperes (A).',
        concept: 'Unitats elèctriques',
      },
      {
        id: 'te4',
        question: 'Una LDR és un sensor que varia la seva resistència segons...',
        options: ['La llum', 'El so', 'La pressió', 'La humitat'],
        correctIndex: 0,
        explanation: 'LDR significa *Light Dependent Resistor*.',
        concept: 'Sensors',
      },
      {
        id: 'te5',
        question: 'En un circuit en sèrie, com és la intensitat que travessa cada component?',
        options: ['Diferent a cada tram', 'La mateixa a tot el circuit', 'Sempre zero', 'Es multiplica per dos'],
        correctIndex: 1,
        explanation: 'Com que només hi ha un camí, la intensitat és constant en tots els elements.',
        concept: 'Circuits en sèrie',
      },
    ],
  },
  {
    id: 'fisica-quimica',
    name: 'Física i química',
    shortName: 'Física i Q.',
    color: '#E11D48',
    teacherRole: 'Professor/a de Física i química',
    progress: 61,
    topics: [
      { id: 'cinematica', title: 'Cinemàtica: MRU i MRUA', description: 'Velocitat, acceleració i gràfiques posició-temps.', progress: 64 },
      { id: 'forces', title: 'Forces i lleis de Newton', description: 'Inèrcia, F = m·a i acció-reacció.', progress: 62 },
      { id: 'enllacos', title: 'Taula periòdica i enllaç químic', description: 'Enllaç iònic, covalent i metàl·lic.', progress: 56 },
    ],
    summary: {
      title: 'Resum: Forces, moviment i enllaç químic',
      intro: 'Fórmules essencials de cinemàtica i dinàmica per a problemes de 4t d’ESO (material de mostra).',
      sections: [
        {
          heading: 'Moviment rectilini uniforme (MRU)',
          body: 'La velocitat és constant i no hi ha acceleració.',
          formula: 'v = Δx / Δt   ·   x = x₀ + v · t',
        },
        {
          heading: 'Segona llei de Newton',
          body: 'La força neta aplicada sobre un cos és proporcional a la massa i a l’acceleració que adquireix.',
          formula: 'F = m · a   (Newtons = kg · m/s²)',
        },
      ],
      keyIdeas: [
        'Passa sempre de `km/h` a `m/s` dividint entre `3,6`.',
        'En un enllaç **iònic** es transfereixen electrons (metall + no-metall). En un **covalent** es comparteixen.',
      ],
    },
    quiz: [
      {
        id: 'fq1',
        question: 'A quants `m/s` equivalen `72 km/h`?',
        options: ['10 m/s', '20 m/s', '25 m/s', '36 m/s'],
        correctIndex: 1,
        explanation: 'Dividim 72 entre 3,6 i obtenim 20 m/s.',
        concept: 'Conversió d’unitats',
      },
      {
        id: 'fq2',
        question: 'Quina força cal per accelerar una massa de `4 kg` a `3 m/s²`?',
        options: ['7 N', '12 N', '1,3 N', '24 N'],
        correctIndex: 1,
        explanation: 'Aplicant `F = m · a = 4 · 3 = 12 N`.',
        concept: '2a llei de Newton',
      },
      {
        id: 'fq3',
        question: 'Quin tipus d’enllaç es forma entre dos àtoms no-metàl·lics que comparteixen electrons?',
        options: ['Iònic', 'Covalent', 'Metàl·lic', 'Nuclear'],
        correctIndex: 1,
        explanation: 'A l’enllaç covalent els àtoms comparteixen parells d’electrons.',
        concept: 'Enllaç químic',
      },
      {
        id: 'fq4',
        question: 'En un MRU, com és l’acceleració?',
        options: ['Constant positiva', 'Nul·la (0 m/s²)', 'Negativa sempre', 'Igual a la massa'],
        correctIndex: 1,
        explanation: 'Al MRU la velocitat no canvia, per tant `a = 0`.',
        concept: 'MRU',
      },
      {
        id: 'fq5',
        question: 'Quina partícula subatòmica té càrrega negativa?',
        options: ['Protó', 'Neutró', 'Electró', 'Nucli'],
        correctIndex: 2,
        explanation: 'Els electrons orbiten al voltant del nucli amb càrrega negativa.',
        concept: 'Estructura atòmica',
      },
    ],
  },
];

export const ALL_BASE_SUBJECTS: SubjectData[] = [
  ...SUBJECTS_DATA.map((s) => ({
    ...s,
    officeHours: SUBJECT_OFFICE_HOURS[s.id] || getOfficeHoursForSubject(s.id),
  })),
  ...EXTRA_ESO_SUBJECTS,
];

export const INITIAL_NOTES: StudyNote[] = [
  {
    id: 'note-polinomis-3',
    title: 'Tema 3 — Polinomis i factorització',
    subjectId: 'matematiques',
    topic: 'Polinomis i factorització',
    fileType: 'pdf',
    content:
      'Un polinomi és una expressió algebraica formada per la suma de diversos monomis. El grau ve donat per l’exponent més alt.\n\n**Operacions principals**:\n- Suma i resta: s’agrupen monomis semblants. Exemple: `(3x² + 2x) + (5x² - x) = 8x² + x`.\n- Producte: apliquem la propietat distributiva terme a terme.\n- Identitats notables: `(a + b)² = a² + 2ab + b²`, `(a - b)² = a² - 2ab + b²`, `(a + b)(a - b) = a² - b²`.\n\n**Factorització**: Treure factor comú, aplicar identitats notables o utilitzar la regla de Ruffini per trobar arrels enteres.',
    sourceLabel: 'Apunts de mostra · Classe 4t ESO',
    uploadedAt: '2026-12-18',
    aiExtractable: true,
    bookmarked: true,
    isSample: true,
  },
  {
    id: 'note-modernisme-cat',
    title: 'Modernisme i Noucentisme a Catalunya',
    subjectId: 'catala',
    topic: 'Literatura catalana moderna',
    fileType: 'docx',
    content:
      'El **Modernisme** es desenvolupa aproximadament entre 1892 i 1911. Busca modernitzar la cultura catalana i connectar-la amb Europa. Autors destacats: Santiago Rusiñol, Víctor Català i Joan Maragall.\n\nEl **Noucentisme** sorgeix a partir de 1906 amb Eugeni d’Ors i aposta per l’ordre, el civisme, la claredat i la normativització lingüística de **Pompeu Fabra**.',
    sourceLabel: 'Apunts de mostra · Classe 4t ESO',
    uploadedAt: '2026-12-20',
    aiExtractable: true,
    isSample: true,
  },
  {
    id: 'note-adn-bio',
    title: 'ADN, gens i lleis de Mendel',
    subjectId: 'biologia',
    topic: 'ADN, gens i herència',
    fileType: 'pdf',
    content:
      'L’ADN emmagatzema la informació hereditària en una doble hèlix de nucleòtids. Les bases s’aparellen sempre `A-T` i `C-G`.\n\n**Genotip**: combinació d’al·lels d’un individu (ex. `Aa`). **Fenotip**: tret visible resultat del genotip i l’ambient. La **mitosi** genera 2 cèl·lules idèntiques i la **meiosi** 4 gàmetes haploides.',
    sourceLabel: 'Apunts de mostra · Classe 4t ESO',
    uploadedAt: '2026-12-21',
    aiExtractable: true,
    bookmarked: true,
    isSample: true,
  },
  {
    id: 'note-ohm-tec',
    title: 'Pràctica de taller: Llei d’Ohm i LEDs',
    subjectId: 'tecnologia',
    topic: 'Circuits i llei d’Ohm',
    fileType: 'txt',
    content:
      'Recordatori per al muntatge de la placa protoboard:\n1. Fòrmula clau: `V = I · R`.\n2. Per a una font de `5 V` i un LED vermell de `2 V` i `15 mA`, necessitem una resistència de `(5 - 2) / 0,015 = 200 Ω` (posem `220 Ω` comercial).\n3. Recorda que la pota llarga del LED és l’ànode (+).',
    sourceLabel: 'Apunts propis de mostra',
    uploadedAt: '2026-12-22',
    aiExtractable: true,
    isSample: true,
  },
  {
    id: 'note-conditionals-en',
    title: 'Grammar Sheet: Conditionals & Passive',
    subjectId: 'angles',
    topic: 'Conditionals (0, 1st & 2nd)',
    fileType: 'pdf',
    content:
      'First Conditional (probable): `If + Present Simple, will + infinitive`. Example: *If we review every day, we will remember better.*\n\nSecond Conditional (hypothetical): `If + Past Simple, would + infinitive`. Example: *If I had more time, I would prepare flashcards.*\n\nPassive voice: `be + past participle`.',
    sourceLabel: 'Apunts de mostra · Anglès',
    uploadedAt: '2026-12-24',
    aiExtractable: true,
    isSample: true,
  },
  {
    id: 'note-rev-ind',
    title: 'Esquema: Revolució Industrial i ODS',
    subjectId: 'socials',
    topic: 'Revolució Industrial',
    fileType: 'pptx',
    content:
      'La Primera Revolució Industrial comença a la Gran Bretanya al segle XVIII amb la màquina de vapor i el carbó. L’èxode rural transforma les ciutats i apareix el moviment obrer.\n\nConnexió amb l’Agenda 2030: ODS 4 (Educació de qualitat), ODS 8 (Treball digne), ODS 9 (Innovació i infraestructures) i ODS 11 (Comunitats sostenibles).',
    sourceLabel: 'Apunts de mostra · Socials',
    uploadedAt: '2026-12-26',
    aiExtractable: true,
    isSample: true,
  },
];

export const INITIAL_TASKS: StudyTask[] = [
  {
    id: 'task-1',
    title: 'Exercicis de factorització de polinomis (pàg. 48)',
    subjectId: 'matematiques',
    description: 'Resol els apartats a, b, c i d aplicant identitats notables o Ruffini.',
    dueDate: '2026-12-30',
    priority: 'alta',
    status: 'en_curs',
  },
  {
    id: 'task-2',
    title: 'Redacció: Comparativa Modernisme vs Noucentisme',
    subjectId: 'catala',
    description: 'Extensió aproximada de 250 paraules amb connectors textuals i revisió d’accents.',
    dueDate: '2027-01-03',
    priority: 'mitjana',
    status: 'pendent',
  },
  {
    id: 'task-3',
    title: 'Preparar preguntes de genètica per al control',
    subjectId: 'biologia',
    description: 'Repassar els quadres de Punnett i fer el test de Biologia a PiuApunts.',
    dueDate: '2027-01-05',
    priority: 'alta',
    status: 'pendent',
  },
  {
    id: 'task-4',
    title: 'Informe del circuit amb LED i resistència de 220 Ω',
    subjectId: 'tecnologia',
    description: 'Adjuntar càlcul de la llei d’Ohm i captura de la simulació.',
    dueDate: '2026-12-28',
    priority: 'baixa',
    status: 'completada',
  },
  {
    id: 'task-5',
    title: 'Listening & Writing: Conditional sentences',
    subjectId: 'angles',
    description: 'Completar la fitxa de primer i segon condicional.',
    dueDate: '2027-01-07',
    priority: 'mitjana',
    status: 'pendent',
  },
];

export const INITIAL_EVENTS: CalendarEventItem[] = [
  {
    id: 'ev-1',
    title: 'Examen de Polinomis i equacions',
    subjectId: 'matematiques',
    date: '2027-01-08',
    time: '09:00',
    kind: 'examen',
    notes: 'Repassar discriminant, Ruffini i identitats notables.',
  },
  {
    id: 'ev-2',
    title: 'Entrega redacció Modernisme',
    subjectId: 'catala',
    date: '2027-01-03',
    time: '23:59',
    kind: 'entrega',
    notes: 'Recordar revisar accents diacrítics.',
  },
  {
    id: 'ev-3',
    title: 'Sessió curta de repàs (20 min)',
    subjectId: 'biologia',
    date: '2026-12-30',
    time: '17:30',
    kind: 'estudi',
    notes: 'Llegir esquema d’ADN i fer 5 targetes d’estudi.',
  },
  {
    id: 'ev-4',
    title: 'Control de Forces i MRU',
    subjectId: 'fisica-quimica',
    date: '2027-01-12',
    time: '11:15',
    kind: 'examen',
    notes: 'Portar calculadora i repassar conversió km/h -> m/s.',
  },
  {
    id: 'ev-5',
    title: 'Repte cooperatiu setmanal',
    subjectId: 'angles',
    date: '2026-12-31',
    time: '18:00',
    kind: 'repte',
    notes: 'Partida amistosa de condicionals amb els companys.',
  },
];

export const INITIAL_CHALLENGES: ChallengeItem[] = [
  {
    id: 'ch-daily-1',
    period: 'diari',
    title: 'Completa el repte diari d’Estudi IA',
    description: 'Resol 5 preguntes generades per avui sense presses.',
    rewardPoints: 40,
    progress: 0,
    goal: 1,
    claimed: false,
  },
  {
    id: 'ch-daily-2',
    period: 'diari',
    title: 'Repassa 10 minuts uns apunts',
    description: 'Obre qualsevol document d’una assignatura i revisa les idees clau.',
    rewardPoints: 30,
    progress: 1,
    goal: 1,
    claimed: false,
  },
  {
    id: 'ch-daily-3',
    period: 'diari',
    title: 'Completa una tasca pendent',
    description: 'Marca una activitat com a completada a l’apartat de Tasques.',
    rewardPoints: 25,
    progress: 0,
    goal: 1,
    claimed: false,
  },
  {
    id: 'ch-week-1',
    period: 'setmanal',
    title: 'Constància setmanal: 5 activitats',
    description: 'Completa 5 activitats repartides en dies diferents.',
    rewardPoints: 120,
    progress: 3,
    goal: 5,
    claimed: false,
  },
  {
    id: 'ch-week-2',
    period: 'setmanal',
    title: 'Estudia 3 assignatures diferents',
    description: 'Equilibra el repàs entre ciències, llengües i tecnologia.',
    rewardPoints: 90,
    progress: 2,
    goal: 3,
    claimed: false,
  },
  {
    id: 'ch-month-1',
    period: 'mensual',
    title: 'Organitza 10 materials del trimestre',
    description: 'Mantén tots els PDFs i resums classificats per assignatura i tema.',
    rewardPoints: 250,
    progress: 6,
    goal: 10,
    claimed: false,
  },
];

export const INITIAL_ACHIEVEMENTS: AchievementItem[] = [
  { id: 'ach-1', title: 'Primers passos', description: 'Has configurat el teu perfil i assignatures.', unlocked: true, iconKey: 'passes' },
  { id: 'ach-2', title: 'Sis dies seguits', description: 'Mantens una rutina constant d’estudi diari.', unlocked: true, iconKey: 'ratxa' },
  { id: 'ach-3', title: 'Amant dels apunts', description: 'Tens 5 o més documents organitzats per tema.', unlocked: true, iconKey: 'apunts' },
  { id: 'ach-4', title: 'Mestre dels tests', description: 'Supera 3 qüestionaris interactius de diferents matèries.', unlocked: false, iconKey: 'test' },
  { id: 'ach-5', title: 'Sempre preparat', description: 'Completa una tasca abans de la data d’entrega.', unlocked: true, iconKey: 'ordre' },
  { id: 'ach-6', title: 'Esperit d’equip', description: 'Completa un repte amistós amb un company.', unlocked: false, iconKey: 'equip' },
];

export function buildDefaultThreadsForUser(
  currentEmail: string,
  subjects: SubjectData[],
): ConversationThread[] {
  const normalizedMe = (currentEmail || '').trim().toLowerCase();

  const classmateSeeds: Array<{
    id: string;
    name: string;
    email: string;
    firstMsg: string;
    attachment?: { name: string; type: string; sizeLabel: string };
  }> = [
    {
      id: 'th-peer-reinaldo',
      name: 'Reinaldo Puente',
      email: 'reinaldo_puente_e23@savi.cat',
      firstMsg: 'Ei, quan acabis els apunts fem un repte ràpid de mates.',
    },
    {
      id: 'th-peer-eric',
      name: 'Eric Cid',
      email: 'eric.cid@savi.cat',
      firstMsg: 'Et passo el resum de la llei d’Ohm que hem vist a classe.',
      attachment: { name: 'llei_ohm_resum.txt', type: 'TXT', sizeLabel: '18 KB' },
    },
    {
      id: 'th-peer-alitson',
      name: 'Alitson',
      email: 'alitson@savi.cat',
      firstMsg: 'T’apuntes a fer un test de repàs aquesta tarda?',
    },
  ];

  const classmates: ConversationThread[] = classmateSeeds
    .filter((c) => c.email !== normalizedMe)
    .map((c) => ({
      id: c.id,
      kind: 'company',
      name: c.name,
      email: c.email,
      subtitle: 'Company de classe · 4t ESO',
      school: 'Institut Salvador Vilaseca',
      mascotId: 'none',
      mascotBlendColor: '#FFFFFF',
      isOnline: true,
      isCloudSynced: true,
      unread: 0,
      messages: [
        {
          id: `${c.id}-init`,
          sender: 'other',
          senderName: c.name,
          senderEmail: c.email,
          text: c.firstMsg,
          timestamp: '10:15',
          attachment: c.attachment,
        },
      ],
    }));

  const teachers: ConversationThread[] = subjects.map((subj) => {
    const hours = subj.officeHours || getOfficeHoursForSubject(subj.id);
    return {
      id: `th-prof-${subj.id}`,
      kind: 'professor',
      name: subj.teacherRole || `Professor/a de ${subj.name}`,
      email: `${subj.id}.prof@savi.cat`,
      subtitle: `Horari de dubtes: ${hours.label}`,
      school: 'Institut Salvador Vilaseca',
      subjectId: subj.id,
      officeHours: hours,
      mascotId: 'none',
      mascotBlendColor: '#FFFFFF',
      isOnline: true,
      unread: 0,
      messages: [
        {
          id: `prof-${subj.id}-welcome`,
          sender: 'other',
          senderName: subj.teacherRole || `Professor/a de ${subj.name}`,
          senderEmail: `${subj.id}.prof@savi.cat`,
          text: `Bon dia. Responc dubtes de ${subj.name} en horari de ${hours.label}. Escriu aquí la pregunta concreta.`,
          timestamp: hours.label.split('–')[0].trim(),
        },
      ],
    };
  });

  return [...classmates, ...teachers];
}

export const INITIAL_THREADS: ConversationThread[] = buildDefaultThreadsForUser(
  INITIAL_PROFILE.email,
  ALL_BASE_SUBJECTS.filter((s) => DEFAULT_USER_SUBJECT_IDS.includes(s.id)),
);

export const OPEN_CHALLENGE_PROMPTS: OpenChallengePrompt[] = [
  {
    id: 'open-mat-1',
    subjectId: 'matematiques',
    title: 'Equacions de 2n grau pas a pas',
    question:
      'Resol l’equació `2x² - 7x + 3 = 0` calculant primer el discriminant (Δ) i explicant quantes solucions té.',
    hint: 'Recorda `Δ = b² - 4ac` i `x = (-b ± √Δ) / (2a)`.',
  },
  {
    id: 'open-cat-1',
    subjectId: 'catala',
    title: 'Accents diacrítics i pronoms',
    question:
      'Explica la diferència entre «més / mes» i «són / son» i posa una frase curta correcta amb cadascun.',
    hint: 'Pensa en quan porta accent el diacrític i quin significat té.',
  },
  {
    id: 'open-bio-1',
    subjectId: 'biologia',
    title: 'Mitosi vs Meiosi',
    question:
      'Digues dues diferències clares entre mitosi i meiosi (nombre de cèl·lules finals, càrrega genètica i funció).',
    hint: 'Relaciona diploide (2n) vs haploide (n).',
  },
  {
    id: 'open-fq-1',
    subjectId: 'fisica-quimica',
    title: 'Conversió i 2a llei de Newton',
    question:
      'Un patinet de 15 kg passa de 0 a 18 km/h en 5 segons. Passa la velocitat a m/s, troba l’acceleració i la força neta.',
    hint: 'Divideix km/h entre 3,6 per passar a m/s.',
  },
  {
    id: 'open-en-1',
    subjectId: 'angles',
    title: 'First & Second Conditional',
    question:
      'Write two short sentences: one using the 1st Conditional about tomorrow’s exam and one using the 2nd Conditional about a hypothetical superpower.',
    hint: '1st: If + present, will... / 2nd: If + past, would...',
  },
];

export const DEFAULT_RANKING_SEED: PublicRankingEntry[] = PRESET_SAVI_ACCOUNTS.map((acc) => ({
  uid: `seed_${acc.email.replace(/[^a-z0-9]/g, '_')}`,
  email: acc.email,
  displayName: acc.fullName,
  school: acc.school,
  course: acc.course,
  mascotId: 'none',
  mascotBlendColor: '#FFFFFF',
  streak: 0,
  points: 0,
}));

export const INITIAL_NOTIFICATIONS: NotificationItem[] = [
  {
    id: 'notif-1',
    title: 'Sessió d’estudi preparada',
    body: 'Comença el temporitzador diari des d’Inici per sumar la teva primera ratxa.',
    time: 'Ara',
    read: false,
    targetSection: 'inici',
  },
  {
    id: 'notif-2',
    title: 'Missatge de l’Alitson',
    body: 'T’ha escrit per fer un test de repàs aquesta tarda.',
    time: 'Fa 20 min',
    read: false,
    targetSection: 'comunicacio',
  },
];

export const WEEKLY_ACTIVITY_SAMPLE = [
  { day: 'Dl', minutes: 25, points: 65 },
  { day: 'Dt', minutes: 15, points: 45 },
  { day: 'Dc', minutes: 35, points: 110 },
  { day: 'Dj', minutes: 20, points: 60 },
  { day: 'Dv', minutes: 30, points: 95 },
  { day: 'Ds', minutes: 15, points: 40 },
  { day: 'Dg', minutes: 25, points: 75 },
];

export interface SubscriptionPlan {
  id: PlanId;
  name: string;
  tagline: string;
  demoPrice: string;
  audience: string;
  highlighted?: boolean;
  features: string[];
}

export const SIMULATED_PLANS: SubscriptionPlan[] = [
  {
    id: 'closca',
    name: 'Closca',
    tagline: 'Gratuït per a tothom',
    demoPrice: '0 € / mes (simulació)',
    audience: 'Estudiants',
    features: [
      'Assignatures, apunts, tasques i calendari complets',
      'Ús essencial de l’assistent Estudi IA (quota gratuïta)',
      'Tests interactius i seguiment bàsic de progrés',
      'Reptes diaris, punts i personalització estàndard del pollet',
    ],
  },
  {
    id: 'pollet',
    name: 'Pollet',
    tagline: 'Pla intermedi proposat',
    demoPrice: '2,99 € / mes (simulació)',
    audience: 'Estudiants constants',
    features: [
      'Tot el que inclou Closca',
      'Sense patrocinadors ni anuncis',
      'Més generacions de resums, esquemes i targetes',
      'Més espai simulat d’emmagatzematge per a PDFs',
      'Estadístiques detallades de millora per tema',
      'Accessoris i tints addicionals per a la mascota',
    ],
  },
  {
    id: 'gall',
    name: 'Gall',
    tagline: 'Pla avançat proposat',
    demoPrice: '5,99 € / mes (simulació)',
    audience: 'Preparació intensiva',
    highlighted: true,
    features: [
      'Tot el que inclou Pollet',
      'Sense patrocinadors ni anuncis',
      'Punts infinits (∞) per comprar mascotes, colors i congeladors',
      'Quota ampliada simulada per a consultes i tests adaptatius',
      'Emmagatzematge ampliat per a tot el curs',
      'Plans de repàs personalitzats abans d’exàmens',
      'Personalització exclusiva de la mascota i reptes extra',
    ],
  },
  {
    id: 'familiar',
    name: 'Pla Familiar',
    tagline: 'Fins a 4 perfils d’estudiants',
    demoPrice: '7,99 € / mes (simulació)',
    audience: 'Famílies',
    features: [
      'Sense patrocinadors per a tots els perfils',
      'Espais independents i privats per a cada estudiant',
      'Gestió compartida d’una única subscripció simulada',
      'Resum opcional de constància i hàbits d’estudi',
    ],
  },
  {
    id: 'centres',
    name: 'Centres educatius',
    tagline: 'Llicència institucional B2B2C',
    demoPrice: 'A mida segons centre (simulació)',
    audience: 'Instituts i professorat',
    features: [
      'Sense patrocinadors per a tot el centre',
      'Comptes per a alumnat i professorat per grups',
      'Materials i avisos compartits per assignatura',
      'Eines de gestió i visió agregada de l’aula',
      'Protecció de dades i gestió centralitzada',
    ],
  },
];

export interface FictionalSponsor {
  id: string;
  name: string;
  category: string;
  tagline: string;
  offer: string;
  accent: string;
}

export const FICTIONAL_SPONSORS: FictionalSponsor[] = [
  {
    id: 'sp-lapis',
    name: 'Llapislàb',
    category: 'Papereria escolar',
    tagline: 'Quaderns reciclats de paper suau i retoladors que no traspassen.',
    offer: 'Mostra fictícia: 15% de descompte estudiant en packs de trimestre.',
    accent: '#2563EB',
  },
  {
    id: 'sp-motxilla',
    name: 'CampNord Motxilles',
    category: 'Equipament d’estudi',
    tagline: 'Motxilles ergonòmiques pensades per a portàtil, llibres i ampolla.',
    offer: 'Mostra fictícia: edició tardor amb butxaca impermeable.',
    accent: '#0D9488',
  },
  {
    id: 'sp-escriptori',
    name: 'LlumClara Desk',
    category: 'Accessoris d’estudi',
    tagline: 'Llum de lectura càlida per reduir la fatiga visual a les tardes.',
    offer: 'Mostra fictícia: mode nit compatible amb sessions curtes.',
    accent: '#D97706',
  },
  {
    id: 'sp-llibres',
    name: 'Llibreria Marín & Fills',
    category: 'Llibres i lectures',
    tagline: 'Lectures obligatòries, diccionaris i guies de Selectivitat.',
    offer: 'Mostra fictícia: reserva anticipada de llibres de text sense cua.',
    accent: '#7C3AED',
  },
  {
    id: 'sp-auriculars',
    name: 'EcoSo Focus',
    category: 'Tecnologia educativa',
    tagline: 'Auriculars lleugers amb cancel·lació suau per concentrar-te.',
    offer: 'Mostra fictícia: mode estudiant amb temporitzador Pomodoro.',
    accent: '#0284C7',
  },
  {
    id: 'sp-agenda',
    name: 'Brot Paper',
    category: 'Planificació i agendes',
    tagline: 'Agendes setmanals i targetes de repàs amb paper certificable.',
    offer: 'Mostra fictícia: pack de 200 flashcards de colors incloses.',
    accent: '#16A34A',
  },
  {
    id: 'sp-tassa',
    name: 'PausaCàlida',
    category: 'Benestar estudiantil',
    tagline: 'Ampolles tèrmiques i infusions suaus per a llargues tardes de repàs.',
    offer: 'Mostra fictícia: ampolla reutilitzable amb marcador d’hidratació.',
    accent: '#EA580C',
  },
  {
    id: 'sp-acad',
    name: 'Acadèmia Pont',
    category: 'Reforç i idiomes',
    tagline: 'Sessions pràctiques de conversa en anglès i taller de matemàtiques.',
    offer: 'Mostra fictícia: primera classe de prova gratuïta per a registrats.',
    accent: '#DB2777',
  },
  {
    id: 'sp-bici',
    name: 'RodaVerda Campus',
    category: 'Mobilitat sostenible',
    tagline: 'Llums, cadenats i tallers de bici per anar segur a l’institut.',
    offer: 'Mostra fictícia: revisió bàsica de frens gratuïta a inici de curs.',
    accent: '#059669',
  },
];

/**
 * Real aggregated results from the uploaded student survey CSV
 * ("PiuApunts: Formulari per a Estudiants — 17 respostes, 18–25 desembre 2026").
 */
export const SURVEY_REAL_RESULTS = {
  totalResponses: 17,
  period: '18 – 25 desembre 2026',
  rating5: 10,
  rating4: 7,
  ratingUnder4: 0,
  usefulYes: 11,
  usefulProbably: 4,
  usefulDontKnow: 2,
  styleGamified: 11,
  styleTraditional: 4,
  styleOther: 2,
  multiDeviceYes: 14,
  multiDeviceProbably: 2,
  multiDeviceDontKnow: 1,
  aiToolsUsage: [
    { name: 'ChatGPT', count: 12 },
    { name: 'Gemini', count: 7 },
    { name: 'Claude', count: 3 },
    { name: 'Meta AI', count: 3 },
    { name: 'Grok', count: 2 },
    { name: 'Copilot / NotebookLM / Altres', count: 4 },
  ],
};

export const INJUÈ_TEAM = [
  { name: 'Alitson', role: 'Creativitat i recerca d’idees' },
  { name: 'Eric Cid', role: 'Idees i tasques pràctiques' },
  { name: 'Reinaldo', role: 'Gestió, desenvolupament i multimèdia' },
  { name: 'Maria Andrea', role: 'Direcció artística i creativa' },
];
