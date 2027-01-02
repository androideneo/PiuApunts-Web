export type NavSection =
  | 'inici'
  | 'assignatures'
  | 'apunts'
  | 'tasques'
  | 'calendari'
  | 'estudi-ia'
  | 'comunicacio'
  | 'reptes'
  | 'plans'
  | 'perfil'
  | 'configuracio';

export type ThemeMode = 'clar' | 'fosc' | 'sistema';
export type AppLanguage =
  | 'ca'
  | 'va'
  | 'es'
  | 'gl'
  | 'eu'
  | 'oc'
  | 'en'
  | 'pt'
  | 'fr'
  | 'it'
  | 'de'
  | 'zh'
  | 'ar';
export type PlanId = 'closca' | 'pollet' | 'gall' | 'familiar' | 'centres';
export type MascotId = 'none' | 'piu' | 'gatia' | 'borradog' | 'plumagrafica' | 'wakapaint';
export type MascotVariant = 'static' | 'happy' | 'thinking' | 'celebrating' | 'writing' | 'sad' | 'angry';
export type MascotAccessory = 'cap' | 'ulleres' | 'corbata' | 'gorra' | 'brillantor';
export type MascotTint = 'groc' | 'blanc' | 'blau' | 'rosa' | 'menta';

export interface XpHistoryEntry {
  id: string;
  label: string;
  amount: number;
  createdAt: string;
}

export interface CustomSubjectTopic {
  id: string;
  title: string;
  description: string;
  progress: number;
}

export interface CustomSubjectDef {
  id: string;
  name: string;
  shortName: string;
  color: string;
  topics: CustomSubjectTopic[];
}

export interface UserProfile {
  fullName: string;
  email: string;
  course: string;
  stage: string;
  school: string;
  region: string;
  province: string;
  comarca: string;
  municipality: string;
  schoolLocation?: string;
  birthYear?: string;
  subjects: string[];
  hiddenSubjectIds?: string[];
  customSubjects?: CustomSubjectDef[];
  customTopicsMap?: Record<string, CustomSubjectTopic[]>;
  streak: number;
  dailyStudyMinutes?: number;
  dailyStudyAccumulatedSec?: number;
  dailyStudyAccumulatedDate?: string;
  completedStreakDates?: string[];
  frozenStreakDates?: string[];
  streakFreezeDaysUsed?: number;
  points: number;
  spendablePoints?: number;
  streakFreezes?: number;
  lastDailyClaimDate?: string;
  dailyXp?: number;
  dailyXpDate?: string;
  xpHistory?: XpHistoryEntry[];
  planId: PlanId;
  mascotId?: MascotId;
  mascotName: string;
  mascotAccessory: MascotAccessory;
  mascotTint: MascotTint;
  mascotBlendColor?: string;
  mascotBlendStrength?: number;
  purchasedBlendColors?: string[];
  mascotBlendColors?: Partial<Record<Exclude<MascotId, 'none'>, string>>;
  purchasedColorsByMascot?: Partial<Record<Exclude<MascotId, 'none'>, string[]>>;
  unlockedMascots?: MascotId[];
  language?: AppLanguage;
  emailCodeVerified?: boolean;
  isDemoData: boolean;
}

export interface QuizQuestion {
  id: string;
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
  concept: string;
}

export interface SubjectTopic {
  id: string;
  title: string;
  description: string;
  progress: number;
}

export interface SubjectSummary {
  title: string;
  intro: string;
  sections: Array<{
    heading: string;
    body: string;
    formula?: string;
  }>;
  keyIdeas: string[];
}

export interface SubjectOfficeHours {
  startHour: number;
  endHour: number;
  label: string;
}

export interface SubjectData {
  id: string;
  name: string;
  shortName: string;
  color: string;
  teacherRole: string;
  isOptional?: boolean;
  isCustom?: boolean;
  officeHours?: SubjectOfficeHours;
  progress: number;
  topics: SubjectTopic[];
  summary: SubjectSummary;
  quiz: QuizQuestion[];
}

export type NoteFileType =
  | 'pdf'
  | 'docx'
  | 'xlsx'
  | 'pptx'
  | 'txt'
  | 'jpg'
  | 'png'
  | 'audio'
  | 'resum';

export interface StudyNote {
  id: string;
  title: string;
  subjectId: string;
  topic: string;
  fileType: NoteFileType;
  content: string;
  sourceLabel: string;
  uploadedAt: string;
  aiExtractable: boolean;
  bookmarked?: boolean;
  isSample?: boolean;
}

export type TaskPriority = 'baixa' | 'mitjana' | 'alta';
export type TaskStatus = 'pendent' | 'en_curs' | 'completada';

export interface StudyTask {
  id: string;
  title: string;
  subjectId: string;
  description: string;
  dueDate: string;
  priority: TaskPriority;
  status: TaskStatus;
}

export type CalendarEventKind = 'examen' | 'entrega' | 'estudi' | 'repte';

export interface CalendarEventItem {
  id: string;
  title: string;
  subjectId: string;
  date: string;
  time: string;
  kind: CalendarEventKind;
  notes: string;
}

export interface QuizAttempt {
  id: string;
  subjectId: string;
  topic: string;
  correct: number;
  total: number;
  durationSec: number;
  mastered: string[];
  toReview: string[];
  createdAt: string;
}

export interface ChallengeItem {
  id: string;
  period: 'diari' | 'setmanal' | 'mensual';
  title: string;
  description: string;
  rewardPoints: number;
  progress: number;
  goal: number;
  claimed: boolean;
}

export interface OpenChallengePrompt {
  id: string;
  subjectId: string;
  title: string;
  question: string;
  hint: string;
}

export interface OpenChallengeGradeResult {
  promptId: string;
  score0to10: number;
  passed: boolean;
  pointsDelta: number;
  feedback: string;
  gradedAt: string;
}

export interface AchievementItem {
  id: string;
  title: string;
  description: string;
  unlocked: boolean;
  iconKey: 'passes' | 'ratxa' | 'apunts' | 'test' | 'ordre' | 'equip';
}

export interface ChatAttachment {
  name: string;
  type: string;
  sizeLabel: string;
}

export interface ChatMessage {
  id: string;
  sender: 'me' | 'other';
  senderName: string;
  senderEmail?: string;
  text: string;
  timestamp: string;
  createdAtMs?: number;
  status?: 'sent' | 'delivered' | 'read';
  attachment?: ChatAttachment;
  challengeUrl?: string;
  challengeTitle?: string;
  replyToId?: string;
  replyToText?: string;
  replyToSender?: string;
  reactions?: Record<string, string[]>;
  readBy?: string[];
}

export interface ConversationThread {
  id: string;
  kind: 'professor' | 'company';
  name: string;
  email?: string;
  subtitle: string;
  school?: string;
  subjectId?: string;
  officeHours?: SubjectOfficeHours;
  mascotId?: MascotId;
  mascotBlendColor?: string;
  isOnline?: boolean;
  isCloudSynced?: boolean;
  unread: number;
  isDemoUser?: boolean;
  messages: ChatMessage[];
}

export interface OrganizedNoteRef {
  noteId: string;
  title: string;
  subjectId: string;
  subjectName: string;
  topic: string;
}

export interface AiChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  timestamp: string;
  sources?: string[];
  modelLabel?: string;
  isError?: boolean;
  attachmentName?: string;
  attachmentType?: string;
  organizedNote?: OrganizedNoteRef;
  animateTyping?: boolean;
  pointsAwarded?: number;
  pointsReason?: string;
}

export interface AiChatThread {
  id: string;
  title: string;
  subjectId: string;
  topic: string;
  messages: AiChatMessage[];
  updatedAt: string;
}

export interface AppSettings {
  theme: ThemeMode;
  language: AppLanguage;
  fontSize: 'normal' | 'gran' | 'molt-gran';
  reducedMotion: boolean;
  highContrast: boolean;
  notifyHomework: boolean;
  notifyExams: boolean;
  notifyStreak: boolean;
  notifyChallenges: boolean;
  notifyAiComplete?: boolean;
  browserNotifications?: boolean;
  soundMuted?: boolean;
  soundVolume?: number;
  petSoundsEnabled?: boolean;
  notificationSoundsEnabled?: boolean;
  uiSoundsEnabled?: boolean;
  androidDownloadUrl: string;
}

export type AiStudioTab = 'xat' | 'eines' | 'recerca' | 'fitxers';

export interface AiFlashcard {
  front: string;
  back: string;
}

export interface OutlineSubSection {
  id: string;
  title: string;
  bullets: string[];
}

export interface OutlineSection {
  id: string;
  title: string;
  bullets: string[];
  children?: OutlineSubSection[];
}

export interface OutlineDocument {
  title: string;
  rootTitle: string;
  sections: OutlineSection[];
}

export interface ConceptMapNode {
  id: string;
  label: string;
  x: number;
  y: number;
  color?: string;
}

export interface ConceptMapEdge {
  id: string;
  from: string;
  to: string;
  label: string;
}

export interface ConceptMapDocument {
  title: string;
  nodes: ConceptMapNode[];
  edges: ConceptMapEdge[];
}

export interface SavedConceptMap extends ConceptMapDocument {
  id: string;
  subjectId: string;
  topic?: string;
  createdAt: string;
  updatedAt: string;
}

export interface AiBackgroundJob {
  id: string;
  kind: AiStudioTab;
  label: string;
  threadId?: string;
  startedAt: number;
}

export interface NotificationItem {
  id: string;
  title: string;
  body: string;
  time: string;
  read: boolean;
  targetSection: NavSection;
  targetAiTab?: AiStudioTab;
  targetChatId?: string;
}

export interface ChallengeParticipantResult {
  email: string;
  name: string;
  mascotId: MascotId;
  mascotBlendColor: string;
  score: number;
  timeSec: number;
  finishedAt: string;
}

export interface ShareableChallenge {
  id: string;
  title: string;
  subjectId: string;
  subjectName: string;
  topic: string;
  creatorName: string;
  creatorEmail: string;
  creatorMascotId: MascotId;
  creatorBlendColor: string;
  creatorScore: number | null;
  creatorTimeSec: number | null;
  opponentName?: string;
  opponentEmail?: string;
  opponentMascotId?: MascotId;
  opponentBlendColor?: string;
  opponentScore?: number | null;
  opponentTimeSec?: number | null;
  participants?: ChallengeParticipantResult[];
  settled?: boolean;
  questions: QuizQuestion[];
  createdAt: string;
  status: 'open' | 'completed';
  isCloudSynced?: boolean;
}

export interface PublicRankingEntry {
  uid: string;
  email: string;
  displayName: string;
  school: string;
  course: string;
  mascotId: MascotId;
  mascotBlendColor: string;
  streak: number;
  points: number;
}

export interface FriendDuelState {
  challengeId?: string;
  shareUrl?: string;
  isRealChallenge?: boolean;
  friendName: string;
  friendEmail?: string;
  friendMascotId?: MascotId;
  friendBlendColor?: string;
  subjectId: string;
  startedAt: number;
  currentIndex: number;
  myCorrect: number;
  myAnswered: number;
  myDoneTimeSec: number | null;
  friendCorrect: number;
  friendAnswered: number;
  friendDoneTimeSec: number | null;
  finished: boolean;
  questions: QuizQuestion[];
}

export type StudentStatusKind = 'apunts' | 'mascota' | 'ratxa';

export interface StudentStatus {
  id: string;
  authorUid?: string;
  authorEmail: string;
  authorName: string;
  authorMascotId: MascotId;
  authorBlendColor: string;
  kind: StudentStatusKind;
  title: string;
  subtitle: string;
  noteId?: string;
  noteContent?: string;
  mascotId?: Exclude<MascotId, 'none'>;
  streakCount?: number;
  createdAtIso: string;
  expiresAtIso: string;
}
