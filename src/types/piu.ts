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
export type PlanId = 'closca' | 'pollet' | 'gall' | 'familiar' | 'centres';
export type MascotVariant = 'static' | 'happy' | 'thinking' | 'celebrating';
export type MascotAccessory = 'cap' | 'ulleres' | 'corbata' | 'gorra' | 'brillantor';
export type MascotTint = 'groc' | 'blanc' | 'blau' | 'rosa' | 'menta';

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
  birthYear?: string;
  subjects: string[];
  streak: number;
  points: number;
  planId: PlanId;
  mascotName: string;
  mascotAccessory: MascotAccessory;
  mascotTint: MascotTint;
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

export interface SubjectData {
  id: string;
  name: string;
  shortName: string;
  color: string;
  teacherRole: string;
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
  text: string;
  timestamp: string;
  attachment?: ChatAttachment;
}

export interface ConversationThread {
  id: string;
  kind: 'professor' | 'company';
  name: string;
  subtitle: string;
  subjectId?: string;
  unread: number;
  isDemoUser?: boolean;
  messages: ChatMessage[];
}

export interface AiChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  timestamp: string;
  sources?: string[];
  modelLabel?: string;
  isError?: boolean;
}

export interface AppSettings {
  theme: ThemeMode;
  fontSize: 'normal' | 'gran' | 'molt-gran';
  reducedMotion: boolean;
  highContrast: boolean;
  notifyHomework: boolean;
  notifyExams: boolean;
  notifyStreak: boolean;
  notifyChallenges: boolean;
  androidDownloadUrl: string;
}

export interface NotificationItem {
  id: string;
  title: string;
  body: string;
  time: string;
  read: boolean;
  targetSection: NavSection;
}

export interface FriendDuelState {
  friendName: string;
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
