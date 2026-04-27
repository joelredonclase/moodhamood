export type Mood = 'horrible' | 'mal' | 'normal' | 'bien' | 'increible';
export type Energy = 'baja' | 'media' | 'alta' | '';

export interface MoodEntry {
  date: string; // YYYY-MM-DD
  emoji: Mood;
  note: string;
  energia: Energy;
  palabra: string;
}

const STORAGE_KEY = 'moodhamood_entries';

// -- Firebase Init --
import { initializeApp, getApps, getApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider, signInWithPopup, signOut, User } from 'firebase/auth';
import { getFirestore, doc, setDoc, getDoc, collection, getDocs } from 'firebase/firestore';

const firebaseConfig = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID
};

export const hasFirebaseConfig = !!process.env.NEXT_PUBLIC_FIREBASE_API_KEY;
export const app = getApps().length ? getApp() : (hasFirebaseConfig ? initializeApp(firebaseConfig) : null);
export const auth = app ? getAuth(app) : null;
export const db = app ? getFirestore(app) : null;

// -- Auth Helpers --
export async function loginWithGoogle() {
  if (!auth) throw new Error('Firebase no está configurado. Añade las variables de entorno.');
  const provider = new GoogleAuthProvider();
  return signInWithPopup(auth, provider);
}

export async function logout() {
  if (!auth) return;
  return signOut(auth);
}

// -- Data Sync --

export async function syncLocalToCloud(userId: string) {
  if (!db || typeof window === 'undefined') return;
  try {
    const localDataStr = localStorage.getItem(STORAGE_KEY);
    if (!localDataStr) return;
    const entries: Record<string, MoodEntry> = JSON.parse(localDataStr);
    
    // Upload local to cloud
    for (const [date, entry] of Object.entries(entries)) {
      const docRef = doc(db, 'usuarios', userId, 'moods', date);
      await setDoc(docRef, { ...entry, timestamp: new Date().toISOString() }, { merge: true });
    }
  } catch (error) {
    console.error("Error sincronizando a la nube:", error);
  }
}

export async function getEntries(user: User | null): Promise<Record<string, MoodEntry>> {
  if (typeof window === 'undefined') return {};
  
  if (user && db) {
    // Cloud fetch
    try {
      const moodsRef = collection(db, 'usuarios', user.uid, 'moods');
      const snapshot = await getDocs(moodsRef);
      const cloudEntries: Record<string, MoodEntry> = {};
      snapshot.forEach(docSnap => {
        cloudEntries[docSnap.id] = docSnap.data() as MoodEntry;
      });
      return cloudEntries;
    } catch (e) {
      console.error('Error fetching from Firestore, falling back to local', e);
    }
  }
  
  // Local fetch
  try {
    const data = localStorage.getItem(STORAGE_KEY);
    return data ? JSON.parse(data) : {};
  } catch (e) {
    console.error('Error reading from localStorage', e);
    return {};
  }
}

export async function saveEntry(entry: MoodEntry, user: User | null): Promise<void> {
  if (typeof window === 'undefined') return;
  
  // 1. Save local always, for fast access and fallback
  try {
    const localData = localStorage.getItem(STORAGE_KEY);
    const entries = localData ? JSON.parse(localData) : {};
    entries[entry.date] = entry;
    localStorage.setItem(STORAGE_KEY, JSON.stringify(entries));
  } catch (e) {
    console.error('Error saving to localStorage', e);
  }

  // 2. Save to cloud if logged in
  if (user && db) {
    try {
      const docRef = doc(db, 'usuarios', user.uid, 'moods', entry.date);
      await setDoc(docRef, { ...entry, timestamp: new Date().toISOString() }, { merge: true });
    } catch (e) {
      console.error('Error saving to Firestore', e);
      throw e; // Important to re-throw so UI can handle error
    }
  }
}
