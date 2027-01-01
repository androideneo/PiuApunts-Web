import type { SubjectData, SubjectOfficeHours } from '../types/piu';

export const SUBJECT_OFFICE_HOURS: Record<string, SubjectOfficeHours> = {
  matematiques: { startHour: 16, endHour: 17, label: '16:00 – 17:00' },
  catala: { startHour: 9, endHour: 11, label: '09:00 – 11:00' },
  castella: { startHour: 11, endHour: 13, label: '11:00 – 13:00' },
  angles: { startHour: 13, endHour: 15, label: '13:00 – 15:00' },
  socials: { startHour: 15, endHour: 16, label: '15:00 – 16:00' },
  biologia: { startHour: 17, endHour: 18, label: '17:00 – 18:00' },
  tecnologia: { startHour: 18, endHour: 20, label: '18:00 – 20:00' },
  'fisica-quimica': { startHour: 17, endHour: 19, label: '17:00 – 19:00' },
  'educacio-fisica': { startHour: 8, endHour: 10, label: '08:00 – 10:00' },
  musica: { startHour: 12, endHour: 14, label: '12:00 – 14:00' },
  plastica: { startHour: 14, endHour: 16, label: '14:00 – 16:00' },
  valors: { startHour: 10, endHour: 12, label: '10:00 – 12:00' },
  frances: { startHour: 19, endHour: 21, label: '19:00 – 21:00' },
  alemany: { startHour: 20, endHour: 22, label: '20:00 – 22:00' },
  'cultura-classica': { startHour: 15, endHour: 17, label: '15:00 – 17:00' },
  llati: { startHour: 16, endHour: 18, label: '16:00 – 18:00' },
  economia: { startHour: 18, endHour: 19, label: '18:00 – 19:00' },
  digitalitzacio: { startHour: 21, endHour: 23, label: '21:00 – 23:00' },
  'arts-esceniques': { startHour: 13, endHour: 14, label: '13:00 – 14:00' },
  religio: { startHour: 11, endHour: 12, label: '11:00 – 12:00' },
};

export function getOfficeHoursForSubject(subjectId: string): SubjectOfficeHours {
  if (SUBJECT_OFFICE_HOURS[subjectId]) return SUBJECT_OFFICE_HOURS[subjectId];
  // Deterministic realistic hour window for custom subjects
  let hash = 0;
  for (let i = 0; i < subjectId.length; i++) hash = (hash * 31 + subjectId.charCodeAt(i)) % 13;
  const start = 8 + hash;
  const pad = (n: number) => String(n).padStart(2, '0');
  return { startHour: start, endHour: start + 1, label: `${pad(start)}:00 – ${pad(start + 1)}:00` };
}

export function isWithinOfficeHours(
  hours: SubjectOfficeHours | undefined,
  now: Date = new Date(),
): boolean {
  if (!hours) return true;
  const h = now.getHours();
  return h >= hours.startHour && h < hours.endHour;
}

export const EXTRA_ESO_SUBJECTS: SubjectData[] = [
  {
    id: 'educacio-fisica',
    name: 'Educació Física',
    shortName: 'Ed. Física',
    color: '#10B981',
    teacherRole: "Professor/a d'Educació Física",
    officeHours: SUBJECT_OFFICE_HOURS['educacio-fisica'],
    progress: 0,
    topics: [
      { id: 'ef-condicio', title: 'Condició física i escalfament', description: 'Resistència aeròbica, força, flexibilitat i prevenció de lesions.', progress: 0 },
      { id: 'ef-esports', title: 'Esports d’equip i reglament', description: 'Tàctica bàsica i joc net.', progress: 0 },
    ],
    summary: {
      title: 'Resum: Escalfament i capacitats físiques bàsiques',
      intro: 'Base teòrica d’Educació Física a l’ESO.',
      sections: [
        { heading: 'Escalfament general i específic', body: 'Prepara el sistema cardiovascular i articular abans de l’esforç intens.' },
        { heading: 'Freqüència cardíaca', body: 'La FC màxima estimada es calcula com `220 - edat`.' },
      ],
      keyIdeas: ['Hidratació constant i tècnica postural abans que càrrega màxima.'],
    },
    quiz: [
      { id: 'ef1', question: 'Quina és una capacitat física bàsica?', options: ['Resistència', 'Ortografia', 'Acústica', 'Solfeig'], correctIndex: 0, explanation: 'Les 4 capacitats físiques bàsiques són resistència, força, velocitat i flexibilitat.', concept: 'Capacitats físiques' },
      { id: 'ef2', question: 'Quina fórmula orientativa estima la freqüència cardíaca màxima?', options: ['220 - edat', '100 + pes', 'edat x 10', '220 + edat'], correctIndex: 0, explanation: 'Tradicionalment s’usa 220 menys l’edat.', concept: 'Salut esportiva' },
      { id: 'ef3', question: 'Per a què serveix l’escalfament?', options: ['Augmentar risc de lesió', 'Preparar músculs i articulacions', 'Substituir el descans', 'Baixar la temperatura corporal'], correctIndex: 1, explanation: 'Augmenta el flux sanguini i prepara el cos progressivament.', concept: 'Escalfament' },
    ],
  },
  {
    id: 'musica',
    name: 'Música',
    shortName: 'Música',
    color: '#EC4899',
    teacherRole: 'Professor/a de Música',
    officeHours: SUBJECT_OFFICE_HOURS.musica,
    progress: 0,
    topics: [
      { id: 'mus-llenguatge', title: 'Llenguatge musical i ritme', description: 'Compàs, figures musicals, tonalitats i escales.', progress: 0 },
      { id: 'mus-historia', title: 'Història de la música', description: 'Del Barroc i Classicisme fins al segle XX.', progress: 0 },
    ],
    summary: {
      title: 'Resum: Figures, compassos i èpoques musicals',
      intro: 'Elements essencials de Música d’ESO.',
      sections: [
        { heading: 'Compàs de 4/4', body: 'Conté quatre pulsacions de negra per compàs.' },
        { heading: 'Èpoques principals', body: 'Barroc (Bach), Classicisme (Mozart), Romanticisme (Beethoven/Chopin).' },
      ],
      keyIdeas: ['La negra equival a 1 temps en un compàs de 4/4 i la blanca a 2 temps.'],
    },
    quiz: [
      { id: 'mu1', question: 'Quantes corxeres caben dins d’una negra?', options: ['1', '2', '4', '8'], correctIndex: 1, explanation: 'Cada negra es divideix en dues corxeres.', concept: 'Figures musicals' },
      { id: 'mu2', question: 'A quina època pertany Wolfgang Amadeus Mozart?', options: ['Barroc', 'Classicisme', 'Edat Mitjana', 'Segle XXI'], correctIndex: 1, explanation: 'Mozart és un dels màxims representants del Classicisme musical.', concept: 'Història de la música' },
      { id: 'mu3', question: 'Quina qualitat del so indica si una nota és greu o aguda?', options: ['Intensitat', 'Altura (to)', 'Durada', 'Timbre'], correctIndex: 1, explanation: 'L’altura depèn de la freqüència de vibració.', concept: 'Qualitats del so' },
    ],
  },
  {
    id: 'plastica',
    name: 'Educació Plàstica i Visual',
    shortName: 'Plàstica',
    color: '#F97316',
    teacherRole: 'Professor/a de Dibuix i Plàstica',
    officeHours: SUBJECT_OFFICE_HOURS.plastica,
    progress: 0,
    topics: [
      { id: 'pla-tecnic', title: 'Dibuix tècnic i perspectiva', description: 'Teorema de Tales, polígons regulars i sistema dièdric bàsic.', progress: 0 },
      { id: 'pla-color', title: 'Teoria del color i composició', description: 'Colors primaris, complementaris i llenguatge audiovisual.', progress: 0 },
    ],
    summary: {
      title: 'Resum: Geometria plana i teoria del color',
      intro: 'Eines visuals de Plàstica a l’ESO.',
      sections: [
        { heading: 'Colors primaris pigment', body: 'Cian, magenta i groc en síntesi subtractiva.' },
        { heading: 'Vistes dièdriques', body: 'Alçat, planta i perfil permeten representar peces 3D amb precisió.' },
      ],
      keyIdeas: ['Els colors complementaris es troben oposats al cercle cromàtic.'],
    },
    quiz: [
      { id: 'pl1', question: 'Quin és el color complementari del vermell al cercle cromàtic tradicional?', options: ['Verd', 'Taronja', 'Violeta', 'Groc'], correctIndex: 0, explanation: 'Vermell i verd són oposats i generen màxim contrast.', concept: 'Color' },
      { id: 'pl2', question: 'Com s’anomena la vista superior d’un objecte en dibuix tècnic?', options: ['Alçat', 'Planta', 'Perfil', 'Isometria'], correctIndex: 1, explanation: 'La planta projecta l’objecte des de dalt.', concept: 'Vistes' },
      { id: 'pl3', question: 'Quins instruments s’usen en paral·lel per traçar rectes perpendiculars?', options: ['Compàs i goma', 'Escaire i cartabó', 'Pinzell i paleta', 'Regle flexible'], correctIndex: 1, explanation: 'Escaire i cartabó permeten paral·leles i perpendiculars exactes.', concept: 'Dibuix tècnic' },
    ],
  },
  {
    id: 'valors',
    name: 'Valors Cívics i Ètics',
    shortName: 'Valors',
    color: '#6366F1',
    teacherRole: 'Professor/a de Valors i Filosofia',
    officeHours: SUBJECT_OFFICE_HOURS.valors,
    progress: 0,
    topics: [
      { id: 'val-drets', title: 'Drets humans i ciutadania', description: 'Convivència democràtica, igualtat i pensament crític.', progress: 0 },
      { id: 'val-etica', title: 'Dilemes ètics i sostenibilitat', description: 'Responsabilitat digital i respecte ambiental.', progress: 0 },
    ],
    summary: {
      title: 'Resum: Ètica, drets humans i pensament crític',
      intro: 'Conceptes principals de Valors Cívics i Ètics.',
      sections: [
        { heading: 'Drets Humans (1948)', body: 'Universals, inalienables i iguals per a totes les persones.' },
        { heading: 'Argumentació ètica', body: 'Distingeix entre fets comprovables i opinions personals.' },
      ],
      keyIdeas: ['Contrast de fonts abans de compartir informació a xarxes.'],
    },
    quiz: [
      { id: 'va1', question: 'En quin any es va aprovar la Declaració Universal dels Drets Humans?', options: ['1918', '1948', '1978', '2001'], correctIndex: 1, explanation: 'L’ONU la va aprovar el 10 de desembre de 1948.', concept: 'Drets humans' },
      { id: 'va2', question: 'Què implica l’empatia en la resolució de conflictes?', options: ['Imposar el criteri propi', 'Comprendre el punt de vista de l’altre', 'Evitar el diàleg', 'Ignorar les normes'], correctIndex: 1, explanation: 'Posar-se al lloc de l’altra persona facilita acords justos.', concept: 'Convivència' },
    ],
  },
  {
    id: 'frances',
    name: 'Francès (2a Llengua)',
    shortName: 'Francès',
    color: '#0EA5E9',
    teacherRole: 'Professor/a de Francès',
    isOptional: true,
    officeHours: SUBJECT_OFFICE_HOURS.frances,
    progress: 0,
    topics: [
      { id: 'fr-presents', title: 'Verbs être, avoir i primer grup (-er)', description: 'Conjugació en present i presentació personal.', progress: 0 },
      { id: 'fr-passe', title: 'Passé composé i vocabulari quotidià', description: 'Auxiliars avoir/être i participis bàsics.', progress: 0 },
    ],
    summary: {
      title: 'Resum: Gramàtica bàsica de Francès ESO',
      intro: 'Estructures essencials de Francès.',
      sections: [
        { heading: 'Negació en francès', body: 'S’envolta el verb amb `ne ... pas` (ex: *Je n’aime pas*).' },
      ],
      keyIdeas: ['La majoria de verbs del 1r grup acaben en `-er` i segueixen `e, es, e, ons, ez, ent`.'],
    },
    quiz: [
      { id: 'fr1', question: 'Completa: «Nous ___ étudiants au lycée.»', options: ['suis', 'es', 'sommes', 'sont'], correctIndex: 2, explanation: 'Amb «nous» el verb être és «sommes».', concept: 'Verb être' },
      { id: 'fr2', question: 'Com es diu «No tinc temps» en francès?', options: ['Je n’ai pas le temps', 'Je ne suis pas temps', 'J’ai non temps', 'Je pas ai temps'], correctIndex: 0, explanation: 'Negació `ne ... pas` envoltant el verb `ai`.', concept: 'Negació' },
    ],
  },
  {
    id: 'alemany',
    name: 'Alemany (2a Llengua)',
    shortName: 'Alemany',
    color: '#F59E0B',
    teacherRole: 'Professor/a d’Alemany',
    isOptional: true,
    officeHours: SUBJECT_OFFICE_HOURS.alemany,
    progress: 0,
    topics: [
      { id: 'de-casos', title: 'Articles der/die/das i present', description: 'Substantius en majúscula i ordre del verb en 2a posició.', progress: 0 },
    ],
    summary: {
      title: 'Resum: Ordre de la frase en alemany',
      intro: 'Norma V2 i verbs regulars.',
      sections: [{ heading: 'Posició del verb', body: 'En oracions enunciatives, el verb conjugat ocupa sempre la segona posició.' }],
      keyIdeas: ['Tots els substantius s’escriuen amb majúscula inicial.'],
    },
    quiz: [
      { id: 'de1', question: 'Quin lloc ocupa el verb conjugat en una frase afirmativa estàndard en alemany?', options: ['Final sempre', 'Segona posició', 'Primera sempre', 'Tercera'], correctIndex: 1, explanation: 'Regla V2: el verb conjugat va en segona posició.', concept: 'Sintaxi' },
      { id: 'de2', question: 'Quina forma correspon a «ich» per al verb «sein» (ser)?', options: ['bin', 'bist', 'ist', 'sind'], correctIndex: 0, explanation: '«Ich bin» significa «jo soc / estic».', concept: 'Verb sein' },
    ],
  },
  {
    id: 'cultura-classica',
    name: 'Cultura Clàssica',
    shortName: 'C. Clàssica',
    color: '#B45309',
    teacherRole: 'Professor/a de Cultura Clàssica',
    isOptional: true,
    officeHours: SUBJECT_OFFICE_HOURS['cultura-classica'],
    progress: 0,
    topics: [
      { id: 'cc-mitologia', title: 'Grècia, Roma i mitologia', description: 'Polis gregues, República romana i llegat cultural.', progress: 0 },
    ],
    summary: {
      title: 'Resum: Llegat grecoromà',
      intro: 'Bases culturals de Grècia i Roma.',
      sections: [{ heading: 'Democràcia i Dret', body: 'Atenes aporta la democràcia directa; Roma el Dret romà i el llatí.' }],
      keyIdeas: ['Gran part del vocabulari científic prové d’arrels gregues i llatines.'],
    },
    quiz: [
      { id: 'cc1', question: 'Quina ciutat grega és considerada bressol de la democràcia clàssica?', options: ['Esparta', 'Atenes', 'Troia', 'Corint'], correctIndex: 1, explanation: 'Atenes va desenvolupar les institucions democràtiques al s. V aC.', concept: 'Polis gregues' },
      { id: 'cc2', question: 'Qui era el déu romà equivalent al Zeus grec?', options: ['Mart', 'Júpiter', 'Neptú', 'Apol·lo'], correctIndex: 1, explanation: 'Júpiter equival a Zeus.', concept: 'Mitologia' },
    ],
  },
  {
    id: 'llati',
    name: 'Llatí',
    shortName: 'Llatí',
    color: '#92400E',
    teacherRole: 'Professor/a de Llatí',
    isOptional: true,
    officeHours: SUBJECT_OFFICE_HOURS.llati,
    progress: 0,
    topics: [
      { id: 'la-declinacions', title: 'Declinacions i casos llatins', description: 'Nominatiu, acusatiu, genitiu i evolució cap a les llengües romàniques.', progress: 0 },
    ],
    summary: {
      title: 'Resum: Casos principals en llatí',
      intro: 'Introducció al llatí de 4t d’ESO.',
      sections: [{ heading: 'Funció dels casos', body: 'Nominatiu = subjecte; Acusatiu = complement directe; Genitiu = complement del nom.' }],
      keyIdeas: ['La 1a declinació sol acabar en `-a` al nominatiu singular (ex: *puella*).'],
    },
    quiz: [
      { id: 'la1', question: 'Quin cas llatí expressa normalment el subjecte de l’oració?', options: ['Nominatiu', 'Acusatiu', 'Genitiu', 'Ablatiu'], correctIndex: 0, explanation: 'El nominatiu marca el subjecte.', concept: 'Declinacions' },
      { id: 'la2', question: 'Quina d’aquestes llengües NO prové del llatí?', options: ['Català', 'Castellà', 'Euskera', 'Francès'], correctIndex: 2, explanation: 'L’euskera és una llengua preromana no indoeuropea.', concept: 'Llengües romàniques' },
    ],
  },
  {
    id: 'economia',
    name: 'Economia i Emprenedoria',
    shortName: 'Economia',
    color: '#059669',
    teacherRole: 'Professor/a d’Economia',
    isOptional: true,
    officeHours: SUBJECT_OFFICE_HOURS.economia,
    progress: 0,
    topics: [
      { id: 'eco-pressupost', title: 'Finances personals i mercat', description: 'Pressupost, estalvi, oferta, demanda i projecte emprenedor.', progress: 0 },
    ],
    summary: {
      title: 'Resum: Economia bàsica i finances personals',
      intro: 'Gestió responsable i conceptes de mercat.',
      sections: [{ heading: 'Oferta i demanda', body: 'El preu d’equilibri s’ajusta segons la quantitat oferta i demandada.' }],
      keyIdeas: ['Distingeix entre despeses fixes (lloguer, subministraments) i variables (oci).'],
    },
    quiz: [
      { id: 'ec1', question: 'Quin és el principal efecte de la inflació sostinguda?', options: ['Augment del poder adquisitiu', 'Pujada generalitzada de preus', 'Desaparició dels impostos', 'Baixada de costos'], correctIndex: 1, explanation: 'La inflació implica una pujada general del nivell de preus.', concept: 'Macroeconomia' },
      { id: 'ec2', question: 'Què indica un pressupost personal equilibrat?', options: ['Despeses superiors als ingressos', 'Ingressos iguals o superiors a les despeses', 'Sense registre d’estalvi', 'Només deutes'], correctIndex: 1, explanation: 'Viure per sota o al nivell dels ingressos permet estalviar.', concept: 'Finances personals' },
    ],
  },
  {
    id: 'digitalitzacio',
    name: 'Digitalització',
    shortName: 'Digitalització',
    color: '#2563EB',
    teacherRole: 'Professor/a de Digitalització',
    isOptional: true,
    officeHours: SUBJECT_OFFICE_HOURS.digitalitzacio,
    progress: 0,
    topics: [
      { id: 'dig-seguretat', title: 'Ciberseguretat, xarxes i programació', description: 'Contrasenyes segures, privadesa i pensament computacional.', progress: 0 },
    ],
    summary: {
      title: 'Resum: Seguretat digital i xarxes',
      intro: 'Competència digital a 4t d’ESO.',
      sections: [{ heading: 'Autenticació en dos passos (2FA)', body: 'Afegeix una capa extra a la contrasenya per evitar accessos no autoritzats.' }],
      keyIdeas: ['Comprova sempre el domini HTTPS real abans d’introduir credencials.'],
    },
    quiz: [
      { id: 'di1', question: 'Què és el phishing?', options: ['Un protocol de còpia de seguretat', 'Engany per robar credencials suplantant un servei real', 'Un llenguatge de programació', 'Un tipus de cable de xarxa'], correctIndex: 1, explanation: 'El phishing simula missatges legítims per capturar contrasenyes o dades.', concept: 'Ciberseguretat' },
      { id: 'di2', question: 'Quants bits té 1 byte?', options: ['4', '8', '16', '32'], correctIndex: 1, explanation: 'Un byte agrupa 8 bits.', concept: 'Representació digital' },
    ],
  },
  {
    id: 'arts-esceniques',
    name: 'Arts Escèniques i Dansa',
    shortName: 'A. Escèniques',
    color: '#DB2777',
    teacherRole: 'Professor/a d’Arts Escèniques',
    isOptional: true,
    officeHours: SUBJECT_OFFICE_HOURS['arts-esceniques'],
    progress: 0,
    topics: [
      { id: 'art-expressio', title: 'Expressió corporal i posada en escena', description: 'Veu, espai escènic, improvisació i guió teatral.', progress: 0 },
    ],
    summary: {
      title: 'Resum: Elements de l’espai escènic',
      intro: 'Introducció a les Arts Escèniques.',
      sections: [{ heading: 'Projecció vocal', body: 'Respiració diafragmàtica i articulació clara per arribar a tot el públic.' }],
      keyIdeas: ['El treball en equip i l’escolta activa sostenen la improvisació.'],
    },
    quiz: [
      { id: 'ae1', question: 'Com s’anomena el text amb indicacions de moviment o llum dins d’una obra teatral?', options: ['Acotació', 'Monòleg', 'Pròleg', 'Estrofa'], correctIndex: 0, explanation: 'Les acotacions guien l’escenografia i la interpretació.', concept: 'Guió teatral' },
    ],
  },
  {
    id: 'religio',
    name: 'Religió / Atenció Educativa',
    shortName: 'Religió',
    color: '#7C3AED',
    teacherRole: 'Professor/a de Religió / Atenció Educativa',
    isOptional: true,
    officeHours: SUBJECT_OFFICE_HOURS.religio,
    progress: 0,
    topics: [
      { id: 'rel-cultura', title: 'Cultures, tradicions i diàleg interreligiós', description: 'Patrimoni cultural, valors i convivència respectuosa.', progress: 0 },
    ],
    summary: {
      title: 'Resum: Diàleg intercultural i patrimoni',
      intro: 'Estudi cultural de les principals tradicions.',
      sections: [{ heading: 'Respecte i convivència', body: 'Comprendre la diversitat cultural afavoreix el respecte mutu al centre educatiu.' }],
      keyIdeas: ['El patrimoni artístic i històric ajuda a entendre la societat actual.'],
    },
    quiz: [
      { id: 're1', question: 'Quin valor fomenta el diàleg respectuós entre persones de creences diverses?', options: ['Tolerància i empatia', 'Aïllament', 'Indiferència', 'Prejudici'], correctIndex: 0, explanation: 'El respecte mutu és clau per a la convivència.', concept: 'Convivència' },
    ],
  },
];
