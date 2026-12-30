import type { AppLanguage, NavSection } from '../types/piu';

export interface LanguageMeta {
  code: AppLanguage;
  nativeName: string;
  shortLabel: string;
  dir: 'ltr' | 'rtl';
  aiName: string;
}

export const SUPPORTED_LANGUAGES: LanguageMeta[] = [
  { code: 'ca', nativeName: 'Català', shortLabel: 'CA', dir: 'ltr', aiName: 'català (Catalunya)' },
  { code: 'va', nativeName: 'Valencià', shortLabel: 'VA', dir: 'ltr', aiName: 'valencià' },
  { code: 'es', nativeName: 'Español', shortLabel: 'ES', dir: 'ltr', aiName: 'español (España)' },
  { code: 'gl', nativeName: 'Galego', shortLabel: 'GL', dir: 'ltr', aiName: 'galego' },
  { code: 'eu', nativeName: 'Euskara', shortLabel: 'EU', dir: 'ltr', aiName: 'euskara' },
  { code: 'oc', nativeName: 'Aranès (Occità)', shortLabel: 'OC', dir: 'ltr', aiName: 'aranés / occità' },
  { code: 'en', nativeName: 'English', shortLabel: 'EN', dir: 'ltr', aiName: 'English' },
  { code: 'pt', nativeName: 'Português', shortLabel: 'PT', dir: 'ltr', aiName: 'português' },
  { code: 'ar', nativeName: 'العربية', shortLabel: 'AR', dir: 'rtl', aiName: 'العربية (Arabic)' },
];

export interface UiDictionary {
  tagline: string;
  slogan: string;
  nav: Record<NavSection, string>;
  androidApp: string;
  downloadAndroid: string;
  continueWeb: string;
  notifications: string;
  markRead: string;
  openProfile: string;
  languageLabel: string;
  languageDesc: string;
  themeTitle: string;
  lightMode: string;
  lightDesc: string;
  darkMode: string;
  darkDesc: string;
  systemMode: string;
  systemDesc: string;
  settingsTitle: string;
  settingsSubtitle: string;
  accessibility: string;
  fontSize: string;
  fontNormal: string;
  fontLarge: string;
  fontXLarge: string;
  reducedMotion: string;
  highContrast: string;
  notificationsTitle: string;
  privacyTitle: string;
  signOut: string;
  cloudSynced: string;
  localStored: string;
  adminApkTitle: string;
  adminApkOnlyBadge: string;
  adminApkDesc: string;
  previewModal: string;
  saveLink: string;
  resetOfficialLink: string;
  linkSaved: string;
  greetingMorning: string;
  dailyChallengeBtn: string;
  openAiBtn: string;
  streakLabel: string;
  pointsLabel: string;
  dailyGoalLabel: string;
  daysUnit: string;
  aiTitle: string;
  aiHistory: string;
  newChat: string;
  allSubjects: string;
  topicPlaceholder: string;
  chatPlaceholder: string;
  authWelcome: string;
  authSubtitle: string;
  signInGoogle: string;
  createAccountEmail: string;
  alreadyHaveAccount: string;
  openDemo: string;
  directSchoolLocation: string;
  directSchoolLocationPlaceholder: string;
  useMyLocation: string;
  locating: string;
  back: string;
  next: string;
  createMyAccount: string;
  saveChanges: string;
}

const CA: UiDictionary = {
  tagline: 'Estudia, avança i guanya',
  slogan: "Menys estudi d'última hora, més aprenentatge cada dia.",
  nav: {
    inici: 'Inici',
    assignatures: 'Assignatures',
    apunts: 'Apunts',
    tasques: 'Tasques',
    calendari: 'Calendari',
    'estudi-ia': 'Estudi IA',
    comunicacio: 'Comunicació',
    reptes: 'Reptes',
    plans: 'Plans',
    perfil: 'Perfil',
    configuracio: 'Configuració',
  },
  androidApp: 'App Android',
  downloadAndroid: "Descarrega l'app Android",
  continueWeb: 'Continua a la versió web',
  notifications: 'Notificacions',
  markRead: 'Marca llegides',
  openProfile: 'Obre el perfil',
  languageLabel: 'Idioma de la plataforma',
  languageDesc: "Tria l'idioma de la interfície i de les respostes d'Estudi IA.",
  themeTitle: 'Aparença',
  lightMode: 'Mode clar',
  lightDesc: 'Fons càlid i lluminós',
  darkMode: 'Mode fosc',
  darkDesc: 'Ideal per estudiar al vespre',
  systemMode: 'Sistema',
  systemDesc: 'Segueix el teu dispositiu',
  settingsTitle: 'Configuració',
  settingsSubtitle: "Ajusta l'idioma, el tema visual, l'accessibilitat i les notificacions.",
  accessibility: 'Accessibilitat',
  fontSize: 'Mida del text',
  fontNormal: 'Normal',
  fontLarge: 'Gran',
  fontXLarge: 'Molt gran',
  reducedMotion: "Reducció d'animacions",
  highContrast: 'Contrast reforçat',
  notificationsTitle: 'Notificacions i recordatoris',
  privacyTitle: 'Privadesa i sessió',
  signOut: 'Tanca sessió',
  cloudSynced: 'Sincronitzat al núvol (web + app Android amb el mateix compte).',
  localStored: 'Emmagatzemat localment en aquest navegador.',
  adminApkTitle: "Enllaç de descàrrega de l'app Android (APK)",
  adminApkOnlyBadge: 'Només administrador (androneogamer@gmail.com)',
  adminApkDesc:
    "Aquest apartat només és visible per al teu compte verificat de Google. Quan desis un nou enllaç, s'actualitza per a tothom al núvol.",
  previewModal: 'Previsualitza la finestra',
  saveLink: "Desa l'enllaç",
  resetOfficialLink: "Restableix l'enllaç oficial",
  linkSaved: 'Enllaç actualitzat al núvol per a tots els usuaris!',
  greetingMorning: 'Bon dia',
  dailyChallengeBtn: "Repte d'avui",
  openAiBtn: 'Obrir Estudi IA',
  streakLabel: 'Ratxa actual',
  pointsLabel: 'Punts totals',
  dailyGoalLabel: 'Objectiu diari',
  daysUnit: 'dies',
  aiTitle: 'Estudi IA de PiuApunts',
  aiHistory: 'Historial per assignatura',
  newChat: 'Nou xat',
  allSubjects: 'Totes les assignatures',
  topicPlaceholder: 'Tema del xat (ex. Polinomis)',
  chatPlaceholder: 'Pregunta un dubte sobre els teus apunts...',
  authWelcome: 'Benvingut/da a PiuApunts',
  authSubtitle: "Tria com vols accedir al teu espai d'estudi.",
  signInGoogle: 'Inicia la sessió amb Google',
  createAccountEmail: 'Crea un compte nou amb correu',
  alreadyHaveAccount: 'Ja tinc un perfil creat (correu)',
  openDemo: "Obre el perfil de mostra (Reinaldo · 4t d'ESO) →",
  directSchoolLocation: 'Ubicació directa del centre educatiu',
  directSchoolLocationPlaceholder: 'Ex. Av. de la Salle, Reus / Madrid / Bilbao...',
  useMyLocation: 'Detectar la meva ubicació',
  locating: 'Detectant...',
  back: 'Tornar',
  next: 'Següent',
  createMyAccount: 'Crear el meu compte',
  saveChanges: 'Desa els canvis',
};

const VA: UiDictionary = {
  ...CA,
  tagline: 'Estudia, avança i guanya',
  slogan: "Menys estudi d'última hora, més aprenentatge cada dia.",
  languageDesc: "Tria l'idioma de la interfície i de les respostes d'Estudi IA (valencià).",
  openDemo: "Obri el perfil de mostra (Reinaldo · 4t d'ESO) →",
  openAiBtn: 'Obrir Estudi IA',
  saveChanges: 'Guarda els canvis',
  saveLink: "Guarda l'enllaç",
};

const ES: UiDictionary = {
  tagline: 'Estudia, avanza y gana',
  slogan: 'Menos estudio de última hora, más aprendizaje cada día.',
  nav: {
    inici: 'Inicio',
    assignatures: 'Asignaturas',
    apunts: 'Apuntes',
    tasques: 'Tareas',
    calendari: 'Calendario',
    'estudi-ia': 'Estudio IA',
    comunicacio: 'Comunicación',
    reptes: 'Retos',
    plans: 'Planes',
    perfil: 'Perfil',
    configuracio: 'Configuración',
  },
  androidApp: 'App Android',
  downloadAndroid: 'Descarga la app Android',
  continueWeb: 'Continúa en la versión web',
  notifications: 'Notificaciones',
  markRead: 'Marcar leídas',
  openProfile: 'Abrir perfil',
  languageLabel: 'Idioma de la plataforma',
  languageDesc: 'Elige el idioma de la interfaz y de las respuestas de Estudio IA.',
  themeTitle: 'Apariencia',
  lightMode: 'Modo claro',
  lightDesc: 'Fondo cálido y luminoso',
  darkMode: 'Modo oscuro',
  darkDesc: 'Ideal para estudiar por la noche',
  systemMode: 'Sistema',
  systemDesc: 'Sigue tu dispositivo',
  settingsTitle: 'Configuración',
  settingsSubtitle: 'Ajusta el idioma, el tema visual, la accesibilidad y las notificaciones.',
  accessibility: 'Accesibilidad',
  fontSize: 'Tamaño del texto',
  fontNormal: 'Normal',
  fontLarge: 'Grande',
  fontXLarge: 'Muy grande',
  reducedMotion: 'Reducción de animaciones',
  highContrast: 'Contraste reforzado',
  notificationsTitle: 'Notificaciones y recordatorios',
  privacyTitle: 'Privacidad y sesión',
  signOut: 'Cerrar sesión',
  cloudSynced: 'Sincronizado en la nube (web + app Android con la misma cuenta).',
  localStored: 'Guardado localmente en este navegador.',
  adminApkTitle: 'Enlace de descarga de la app Android (APK)',
  adminApkOnlyBadge: 'Solo administrador (androneogamer@gmail.com)',
  adminApkDesc:
    'Este apartado solo es visible para tu cuenta verificada de Google. Al guardar un nuevo enlace, se actualiza para todos en la nube.',
  previewModal: 'Previsualizar ventana',
  saveLink: 'Guardar enlace',
  resetOfficialLink: 'Restablecer enlace oficial',
  linkSaved: '¡Enlace actualizado en la nube para todos los usuarios!',
  greetingMorning: 'Buenos días',
  dailyChallengeBtn: 'Reto de hoy',
  openAiBtn: 'Abrir Estudio IA',
  streakLabel: 'Racha actual',
  pointsLabel: 'Puntos totales',
  dailyGoalLabel: 'Objetivo diario',
  daysUnit: 'días',
  aiTitle: 'Estudio IA de PiuApunts',
  aiHistory: 'Historial por asignatura',
  newChat: 'Nuevo chat',
  allSubjects: 'Todas las asignaturas',
  topicPlaceholder: 'Tema del chat (ej. Polinomios)',
  chatPlaceholder: 'Pregunta una duda sobre tus apuntes...',
  authWelcome: 'Bienvenido/a a PiuApunts',
  authSubtitle: 'Elige cómo quieres acceder a tu espacio de estudio.',
  signInGoogle: 'Iniciar sesión con Google',
  createAccountEmail: 'Crear una cuenta nueva con correo',
  alreadyHaveAccount: 'Ya tengo un perfil creado (correo)',
  openDemo: 'Abrir perfil de muestra (Reinaldo · 4º ESO) →',
  directSchoolLocation: 'Ubicación directa del centro educativo',
  directSchoolLocationPlaceholder: 'Ej. Av. de la Salle, Reus / Madrid / Sevilla...',
  useMyLocation: 'Detectar mi ubicación',
  locating: 'Detectando...',
  back: 'Volver',
  next: 'Siguiente',
  createMyAccount: 'Crear mi cuenta',
  saveChanges: 'Guardar cambios',
};

const GL: UiDictionary = {
  ...ES,
  tagline: 'Estuda, avanza e gaña',
  slogan: 'Menos estudo de última hora, máis aprendizaxe cada día.',
  nav: {
    inici: 'Inicio',
    assignatures: 'Materias',
    apunts: 'Apuntamentos',
    tasques: 'Tarefas',
    calendari: 'Calendario',
    'estudi-ia': 'Estudo IA',
    comunicacio: 'Comunicación',
    reptes: 'Retos',
    plans: 'Plans',
    perfil: 'Perfil',
    configuracio: 'Configuración',
  },
  downloadAndroid: 'Descarga a app Android',
  continueWeb: 'Continúa na versión web',
  languageLabel: 'Idioma da plataforma',
  languageDesc: 'Escolle o idioma da interface e das respostas de Estudo IA.',
  themeTitle: 'Aparencia',
  lightMode: 'Modo claro',
  darkMode: 'Modo escuro',
  signOut: 'Pechar sesión',
  greetingMorning: 'Bos días',
  dailyChallengeBtn: 'Reto de hoxe',
  openAiBtn: 'Abrir Estudo IA',
  streakLabel: 'Racha actual',
  aiHistory: 'Historial por materia',
  newChat: 'Novo chat',
  authWelcome: 'Benvido/a a PiuApunts',
  signInGoogle: 'Iniciar sesión con Google',
  createAccountEmail: 'Crear unha conta nova con correo',
  directSchoolLocation: 'Localización directa do centro educativo',
  useMyLocation: 'Detectar a miña localización',
  back: 'Voltar',
  next: 'Seguinte',
  createMyAccount: 'Crear a miña conta',
  saveChanges: 'Gardar cambios',
};

const EU: UiDictionary = {
  ...ES,
  tagline: 'Ikasi, aurrera egin eta irabazi',
  slogan: 'Azken orduko ikasketa gutxiago, eguneroko ikaskuntza gehiago.',
  nav: {
    inici: 'Hasiera',
    assignatures: 'Ikasgaiak',
    apunts: 'Oharrak',
    tasques: 'Zereginak',
    calendari: 'Egutegia',
    'estudi-ia': 'IA Ikasketa',
    comunicacio: 'Komunikazioa',
    reptes: 'Erronkak',
    plans: 'Planak',
    perfil: 'Profila',
    configuracio: 'Ezarpenak',
  },
  downloadAndroid: 'Deskargatu Android aplikazioa',
  continueWeb: 'Jarraitu web bertsioan',
  notifications: 'Jakinarazpenak',
  languageLabel: 'Plataformaren hizkuntza',
  languageDesc: 'Aukeratu interfazearen eta IA Ikasketako erantzunen hizkuntza.',
  themeTitle: 'Itxura',
  lightMode: 'Modu argia',
  darkMode: 'Modu iluna',
  systemMode: 'Sistema',
  settingsTitle: 'Ezarpenak',
  signOut: 'Saioa itxi',
  greetingMorning: 'Egun on',
  dailyChallengeBtn: 'Gaurko erronka',
  openAiBtn: 'Ireki IA Ikasketa',
  streakLabel: 'Uneko bolada',
  pointsLabel: 'Puntu guztiak',
  daysUnit: 'egun',
  aiHistory: 'Historia ikasgaika',
  newChat: 'Txat berria',
  authWelcome: 'Ongi etorri PiuApuntsera',
  signInGoogle: 'Hasi saioa Googlerekin',
  createAccountEmail: 'Sortu kontu berria posta elektronikoz',
  directSchoolLocation: 'Ikastetxearen kokapen zuzena',
  useMyLocation: 'Detektatu nire kokapena',
  back: 'Itzuli',
  next: 'Hurrengoa',
  createMyAccount: 'Sortu nire kontua',
  saveChanges: 'Gorde aldaketak',
};

const OC: UiDictionary = {
  ...CA,
  tagline: 'Estúdia, auança e ganha',
  slogan: 'Mens estudi de darrèra ora, mès aprenentatge cada dia.',
  nav: {
    inici: 'Inici',
    assignatures: 'Assignatures',
    apunts: 'Apunts',
    tasques: 'Hèts',
    calendari: 'Calendari',
    'estudi-ia': 'Estudi IA',
    comunicacio: 'Comunicacion',
    reptes: 'Rèptes',
    plans: 'Plans',
    perfil: 'Perfil',
    configuracio: 'Configuracion',
  },
  languageLabel: 'Lengua dera plataforma',
  greetingMorning: 'Bon dia',
  settingsTitle: 'Configuracion',
  authWelcome: 'Benvingut/da a PiuApunts',
  directSchoolLocation: 'Localizacion dirècta deth centre educatiu',
  saveChanges: 'Sauvar es cambis',
};

const EN: UiDictionary = {
  tagline: 'Study, progress and win',
  slogan: 'Less last-minute studying, more learning every day.',
  nav: {
    inici: 'Home',
    assignatures: 'Subjects',
    apunts: 'Notes',
    tasques: 'Tasks',
    calendari: 'Calendar',
    'estudi-ia': 'AI Study',
    comunicacio: 'Messages',
    reptes: 'Challenges',
    plans: 'Plans',
    perfil: 'Profile',
    configuracio: 'Settings',
  },
  androidApp: 'Android App',
  downloadAndroid: 'Download Android app',
  continueWeb: 'Continue on web version',
  notifications: 'Notifications',
  markRead: 'Mark all read',
  openProfile: 'Open profile',
  languageLabel: 'Platform language',
  languageDesc: 'Choose the interface language and AI Study reply language.',
  themeTitle: 'Appearance',
  lightMode: 'Light mode',
  lightDesc: 'Warm bright canvas',
  darkMode: 'Dark mode',
  darkDesc: 'Great for evening study',
  systemMode: 'System',
  systemDesc: 'Follow device setting',
  settingsTitle: 'Settings',
  settingsSubtitle: 'Adjust language, visual theme, accessibility, and notifications.',
  accessibility: 'Accessibility',
  fontSize: 'Text size',
  fontNormal: 'Normal',
  fontLarge: 'Large',
  fontXLarge: 'Extra large',
  reducedMotion: 'Reduce animations',
  highContrast: 'High contrast',
  notificationsTitle: 'Notifications & reminders',
  privacyTitle: 'Privacy & session',
  signOut: 'Sign out',
  cloudSynced: 'Synced to cloud (web + Android app with the same account).',
  localStored: 'Stored locally in this browser.',
  adminApkTitle: 'Android APK download link',
  adminApkOnlyBadge: 'Admin only (androneogamer@gmail.com)',
  adminApkDesc:
    'This section is only visible to your verified Google account. Saving a new link updates it in the cloud for everyone.',
  previewModal: 'Preview dialog',
  saveLink: 'Save link',
  resetOfficialLink: 'Reset official link',
  linkSaved: 'Link updated in the cloud for all users!',
  greetingMorning: 'Good morning',
  dailyChallengeBtn: 'Daily challenge',
  openAiBtn: 'Open AI Study',
  streakLabel: 'Current streak',
  pointsLabel: 'Total points',
  dailyGoalLabel: 'Daily goal',
  daysUnit: 'days',
  aiTitle: 'PiuApunts AI Study',
  aiHistory: 'History by subject',
  newChat: 'New chat',
  allSubjects: 'All subjects',
  topicPlaceholder: 'Chat topic (e.g. Polynomials)',
  chatPlaceholder: 'Ask a question about your notes...',
  authWelcome: 'Welcome to PiuApunts',
  authSubtitle: 'Choose how you want to access your study workspace.',
  signInGoogle: 'Sign in with Google',
  createAccountEmail: 'Create account with email',
  alreadyHaveAccount: 'I already have a profile (email)',
  openDemo: 'Open sample profile (Reinaldo · 4th ESO) →',
  directSchoolLocation: 'Direct school location',
  directSchoolLocationPlaceholder: 'e.g. Reus, Tarragona / Madrid / London...',
  useMyLocation: 'Detect my location',
  locating: 'Detecting...',
  back: 'Back',
  next: 'Next',
  createMyAccount: 'Create my account',
  saveChanges: 'Save changes',
};

const PT: UiDictionary = {
  tagline: 'Estuda, avança e ganha',
  slogan: 'Menos estudo de última hora, mais aprendizagem todos os dias.',
  nav: {
    inici: 'Início',
    assignatures: 'Disciplinas',
    apunts: 'Apontamentos',
    tasques: 'Tarefas',
    calendari: 'Calendário',
    'estudi-ia': 'Estudo IA',
    comunicacio: 'Mensagens',
    reptes: 'Desafios',
    plans: 'Planos',
    perfil: 'Perfil',
    configuracio: 'Definições',
  },
  androidApp: 'App Android',
  downloadAndroid: 'Descarregar app Android',
  continueWeb: 'Continuar na versão web',
  notifications: 'Notificações',
  markRead: 'Marcar como lidas',
  openProfile: 'Abrir perfil',
  languageLabel: 'Idioma da plataforma',
  languageDesc: 'Escolhe o idioma da interface e das respostas do Estudo IA.',
  themeTitle: 'Aparência',
  lightMode: 'Modo claro',
  lightDesc: 'Fundo quente e luminoso',
  darkMode: 'Modo escuro',
  darkDesc: 'Ideal para estudar à noite',
  systemMode: 'Sistema',
  systemDesc: 'Segue o teu dispositivo',
  settingsTitle: 'Definições',
  settingsSubtitle: 'Ajusta o idioma, o tema, a acessibilidade e as notificações.',
  accessibility: 'Acessibilidade',
  fontSize: 'Tamanho do texto',
  fontNormal: 'Normal',
  fontLarge: 'Grande',
  fontXLarge: 'Muito grande',
  reducedMotion: 'Reduzir animações',
  highContrast: 'Alto contraste',
  notificationsTitle: 'Notificações e lembretes',
  privacyTitle: 'Privacidade e sessão',
  signOut: 'Terminar sessão',
  cloudSynced: 'Sincronizado na nuvem (web + app Android com a mesma conta).',
  localStored: 'Guardado localmente neste navegador.',
  adminApkTitle: 'Ligação de descarga do APK Android',
  adminApkOnlyBadge: 'Apenas administrador (androneogamer@gmail.com)',
  adminApkDesc:
    'Esta secção só é visível para a tua conta Google verificada. Ao guardar uma nova ligação, atualiza-se na nuvem para todos.',
  previewModal: 'Pré-visualizar janela',
  saveLink: 'Guardar ligação',
  resetOfficialLink: 'Repor ligação oficial',
  linkSaved: 'Ligação atualizada na nuvem para todos os utilizadores!',
  greetingMorning: 'Bom dia',
  dailyChallengeBtn: 'Desafio de hoje',
  openAiBtn: 'Abrir Estudo IA',
  streakLabel: 'Sequência atual',
  pointsLabel: 'Pontos totais',
  dailyGoalLabel: 'Objetivo diário',
  daysUnit: 'dias',
  aiTitle: 'Estudo IA PiuApunts',
  aiHistory: 'Histórico por disciplina',
  newChat: 'Novo chat',
  allSubjects: 'Todas as disciplinas',
  topicPlaceholder: 'Tema do chat (ex. Polinómios)',
  chatPlaceholder: 'Faz uma pergunta sobre os teus apontamentos...',
  authWelcome: 'Bem-vindo/a ao PiuApunts',
  authSubtitle: 'Escolhe como queres aceder ao teu espaço de estudo.',
  signInGoogle: 'Iniciar sessão com o Google',
  createAccountEmail: 'Criar conta nova com email',
  alreadyHaveAccount: 'Já tenho um perfil criado (email)',
  openDemo: 'Abrir perfil de demonstração (Reinaldo · 4.º ESO) →',
  directSchoolLocation: 'Localização direta da escola',
  directSchoolLocationPlaceholder: 'Ex. Reus, Tarragona / Lisboa / Porto...',
  useMyLocation: 'Detetar a minha localização',
  locating: 'A detetar...',
  back: 'Voltar',
  next: 'Seguinte',
  createMyAccount: 'Criar a minha conta',
  saveChanges: 'Guardar alterações',
};

const AR: UiDictionary = {
  tagline: 'ادرس، تقدّم واربح',
  slogan: 'دراسة أقل في اللحظة الأخيرة، وتعلّم أكثر كل يوم.',
  nav: {
    inici: 'الرئيسية',
    assignatures: 'المواد الدراسية',
    apunts: 'الملاحظات',
    tasques: 'المهام',
    calendari: 'التقويم',
    'estudi-ia': 'الدراسة بالذكاء الاصطناعي',
    comunicacio: 'التواصل',
    reptes: 'التحديات',
    plans: 'الخطط',
    perfil: 'الملف الشخصي',
    configuracio: 'الإعدادات',
  },
  androidApp: 'تطبيق أندرويد',
  downloadAndroid: 'تحميل تطبيق أندرويد',
  continueWeb: 'المتابعة في نسخة الويب',
  notifications: 'الإشعارات',
  markRead: 'تحديد كمقروءة',
  openProfile: 'فتح الملف الشخصي',
  languageLabel: 'لغة المنصة',
  languageDesc: 'اختر لغة الواجهة ولغة ردود مساعد الدراسة الذكي.',
  themeTitle: 'المظهر',
  lightMode: 'الوضع الفاتح',
  lightDesc: 'خلفية دافئة ومشرقة',
  darkMode: 'الوضع الداكن',
  darkDesc: 'مثالي للدراسة مساءً',
  systemMode: 'النظام',
  systemDesc: 'يتبع إعدادات جهازك',
  settingsTitle: 'الإعدادات',
  settingsSubtitle: 'اضبط اللغة والمظهر وإمكانية الوصول والإشعارات.',
  accessibility: 'إمكانية الوصول',
  fontSize: 'حجم الخط',
  fontNormal: 'عادي',
  fontLarge: 'كبير',
  fontXLarge: 'كبير جداً',
  reducedMotion: 'تقليل الحركات',
  highContrast: 'تباين عالٍ',
  notificationsTitle: 'الإشعارات والتذكيرات',
  privacyTitle: 'الخصوصية والجلسة',
  signOut: 'تسجيل الخروج',
  cloudSynced: 'متزامن عبر السحابة (الويب + تطبيق أندرويد بنفس الحساب).',
  localStored: 'محفوظ محلياً في هذا المتصفح.',
  adminApkTitle: 'رابط تحميل تطبيق أندرويد (APK)',
  adminApkOnlyBadge: 'للمشرف فقط (androneogamer@gmail.com)',
  adminApkDesc:
    'هذا القسم مرئي فقط لحساب Google الموثّق الخاص بك. عند حفظ رابط جديد يتم تحديثه للجميع في السحابة.',
  previewModal: 'معاينة النافذة',
  saveLink: 'حفظ الرابط',
  resetOfficialLink: 'استعادة الرابط الرسمي',
  linkSaved: 'تم تحديث الرابط في السحابة لجميع المستخدمين!',
  greetingMorning: 'صباح الخير',
  dailyChallengeBtn: 'تحدي اليوم',
  openAiBtn: 'فتح الدراسة الذكية',
  streakLabel: 'السلسلة الحالية',
  pointsLabel: 'مجموع النقاط',
  dailyGoalLabel: 'الهدف اليومي',
  daysUnit: 'أيام',
  aiTitle: 'الدراسة الذكية من PiuApunts',
  aiHistory: 'السجل حسب المادة',
  newChat: 'محادثة جديدة',
  allSubjects: 'جميع المواد',
  topicPlaceholder: 'موضوع المحادثة (مثال: كثيرات الحدود)',
  chatPlaceholder: 'اطرح سؤالاً حول ملاحظاتك...',
  authWelcome: 'مرحباً بك في PiuApunts',
  authSubtitle: 'اختر طريقة الدخول إلى مساحة دراستك.',
  signInGoogle: 'تسجيل الدخول عبر Google',
  createAccountEmail: 'إنشاء حساب جديد بالبريد الإلكتروني',
  alreadyHaveAccount: 'لدي ملف شخصي بالفعل (بريد إلكتروني)',
  openDemo: 'فتح الملف التجريبي (Reinaldo) ←',
  directSchoolLocation: 'موقع المدرسة المباشر',
  directSchoolLocationPlaceholder: 'مثال: ريوس، تاراغونا / مدريد...',
  useMyLocation: 'تحديد موقعي',
  locating: 'جارٍ التحديد...',
  back: 'رجوع',
  next: 'التالي',
  createMyAccount: 'إنشاء حسابي',
  saveChanges: 'حفظ التغييرات',
};

const DICTIONARIES: Record<AppLanguage, UiDictionary> = {
  ca: CA,
  va: VA,
  es: ES,
  gl: GL,
  eu: EU,
  oc: OC,
  en: EN,
  pt: PT,
  ar: AR,
};

export function getTranslations(lang: AppLanguage | undefined): UiDictionary {
  return DICTIONARIES[lang || 'ca'] || CA;
}

export function getLanguageMeta(lang: AppLanguage | undefined): LanguageMeta {
  return SUPPORTED_LANGUAGES.find((l) => l.code === lang) || SUPPORTED_LANGUAGES[0];
}
