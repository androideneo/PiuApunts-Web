import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider, signInWithPopup, signOut } from 'firebase/auth';
import {
  getFirestore,
  doc,
  getDocFromServer,
  setDoc,
  serverTimestamp,
  collection,
  getDocs,
  query,
  where,
  limit,
  deleteDoc,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import type { CalendarEventItem, StudyNote, StudyTask, UserProfile } from '../types/piu';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null,
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export async function testConnection(): Promise<void> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error("Revisa la configuració de la base de dades: el client està fora de línia.");
    }
  }
}

export async function signInWithGoogle() {
  return signInWithPopup(auth, googleProvider);
}

export async function signOutFirebase() {
  return signOut(auth);
}

function safeDocId(id: string): string {
  const cleaned = id.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 100);
  return cleaned || `id_${Date.now()}`;
}

export async function syncProfileToCloud(uid: string, profile: UserProfile): Promise<void> {
  const path = `users/${uid}/private/profile`;
  try {
    await setDoc(doc(db, 'users', uid, 'private', 'profile'), {
      ownerId: uid,
      email: profile.email.slice(0, 160),
      fullName: profile.fullName.slice(0, 120) || 'Estudiant',
      course: profile.course.slice(0, 60) || "4t d'ESO",
      stage: profile.stage.slice(0, 60) || 'ESO',
      school: profile.school.slice(0, 160) || 'Institut Salvador Vilaseca',
      region: profile.region.slice(0, 80),
      province: profile.province.slice(0, 80),
      comarca: profile.comarca.slice(0, 80),
      municipality: profile.municipality.slice(0, 100),
      streak: Math.max(0, Math.floor(profile.streak)),
      points: Math.max(0, Math.floor(profile.points)),
      planId: profile.planId,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function syncNoteToCloud(uid: string, note: StudyNote): Promise<void> {
  const noteId = safeDocId(note.id);
  const path = `users/${uid}/notes/${noteId}`;
  try {
    await setDoc(doc(db, 'users', uid, 'notes', noteId), {
      ownerId: uid,
      title: note.title.slice(0, 160),
      subjectId: safeDocId(note.subjectId).slice(0, 64),
      topic: note.topic.slice(0, 120),
      fileType: note.fileType,
      content: note.content.slice(0, 12000),
      sourceLabel: note.sourceLabel.slice(0, 160),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteNoteFromCloud(uid: string, noteId: string): Promise<void> {
  const safeId = safeDocId(noteId);
  const path = `users/${uid}/notes/${safeId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'notes', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function syncTaskToCloud(uid: string, task: StudyTask): Promise<void> {
  const taskId = safeDocId(task.id);
  const path = `users/${uid}/tasks/${taskId}`;
  try {
    await setDoc(doc(db, 'users', uid, 'tasks', taskId), {
      ownerId: uid,
      title: task.title.slice(0, 160),
      subjectId: safeDocId(task.subjectId).slice(0, 64),
      description: (task.description || '').slice(0, 1000),
      dueDate: task.dueDate.slice(0, 32),
      priority: task.priority,
      status: task.status,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function syncEventToCloud(uid: string, ev: CalendarEventItem): Promise<void> {
  const eventId = safeDocId(ev.id);
  const path = `users/${uid}/events/${eventId}`;
  try {
    await setDoc(doc(db, 'users', uid, 'events', eventId), {
      ownerId: uid,
      title: ev.title.slice(0, 140),
      subjectId: safeDocId(ev.subjectId).slice(0, 64),
      date: ev.date.slice(0, 20),
      time: (ev.time || '').slice(0, 12),
      kind: ev.kind,
      notes: (ev.notes || '').slice(0, 500),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function loadCloudNotes(uid: string): Promise<StudyNote[]> {
  const path = `users/${uid}/notes`;
  try {
    const q = query(collection(db, 'users', uid, 'notes'), where('ownerId', '==', uid), limit(50));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        title: String(data.title || ''),
        subjectId: String(data.subjectId || 'matematiques'),
        topic: String(data.topic || 'General'),
        fileType: (data.fileType || 'txt') as StudyNote['fileType'],
        content: String(data.content || ''),
        sourceLabel: String(data.sourceLabel || 'Núvol'),
        uploadedAt: new Date().toISOString().slice(0, 10),
        aiExtractable: true,
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}
