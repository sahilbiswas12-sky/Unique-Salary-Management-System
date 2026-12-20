import { initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  sendPasswordResetEmail,
  sendEmailVerification,
  signOut,
  onAuthStateChanged,
  User,
} from 'firebase/auth';
import {
  getFirestore,
  doc,
  getDocFromServer,
  setDoc,
  deleteDoc,
  collection,
  query,
  where,
  limit,
  getDocs,
  serverTimestamp,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import { AuditLogEntry, ExpenseEntry, SalaryRecord } from '../types';

export const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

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
  path: string | null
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

export async function testConnection(): Promise<boolean> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
    return true;
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
    return false;
  }
}

export async function syncUserProfile(user: User) {
  const path = `users/${user.uid}`;
  try {
    const ref = doc(db, 'users', user.uid);
    const snap = await getDocFromServer(ref).catch(() => null);
    if (!snap || !snap.exists()) {
      await setDoc(ref, {
        uid: user.uid,
        displayName: (user.displayName || user.email?.split('@')[0] || 'Wagebook User').slice(0, 120),
        email: (user.email || 'user@example.com').slice(0, 200),
        role: user.email === 'sahilbiswas890@gmail.com' ? 'admin' : 'employee',
        twoFactorEnabled: false,
        sessionTimeoutMinutes: 30,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function saveSalaryRecordToCloud(user: User, record: SalaryRecord) {
  const path = `users/${user.uid}/salaryRecords/${record.id}`;
  try {
    await setDoc(doc(db, 'users', user.uid, 'salaryRecords', record.id), {
      ...record,
      ownerId: user.uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function saveExpenseToCloud(user: User, expense: ExpenseEntry) {
  const path = `users/${user.uid}/expenses/${expense.id}`;
  try {
    await setDoc(doc(db, 'users', user.uid, 'expenses', expense.id), {
      ...expense,
      ownerId: user.uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteExpenseFromCloud(user: User, expenseId: string) {
  const path = `users/${user.uid}/expenses/${expenseId}`;
  try {
    await deleteDoc(doc(db, 'users', user.uid, 'expenses', expenseId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function appendAuditLogToCloud(user: User, entry: AuditLogEntry) {
  const path = `users/${user.uid}/auditLogs/${entry.id}`;
  try {
    await setDoc(doc(db, 'users', user.uid, 'auditLogs', entry.id), {
      id: entry.id,
      ownerId: user.uid,
      action: entry.action.slice(0, 40),
      entity: entry.entity.slice(0, 60),
      summary: entry.summary.slice(0, 400),
      severity: entry.severity,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function loadCloudRecords(user: User): Promise<{
  salaryRecords: SalaryRecord[];
  expenses: ExpenseEntry[];
}> {
  const salaryPath = `users/${user.uid}/salaryRecords`;
  const expensePath = `users/${user.uid}/expenses`;
  try {
    const [salSnap, expSnap] = await Promise.all([
      getDocs(query(collection(db, salaryPath), where('ownerId', '==', user.uid), limit(50))),
      getDocs(query(collection(db, expensePath), where('ownerId', '==', user.uid), limit(50))),
    ]);
    return {
      salaryRecords: salSnap.docs.map((d) => d.data() as SalaryRecord),
      expenses: expSnap.docs.map((d) => d.data() as ExpenseEntry),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, salaryPath);
  }
}

export {
  signInWithPopup,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  sendPasswordResetEmail,
  sendEmailVerification,
  signOut,
  onAuthStateChanged,
};
export type { User };
