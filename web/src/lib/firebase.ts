import { FirebaseError, getApps, initializeApp } from "firebase/app";
import { getAuth, inMemoryPersistence, sendEmailVerification, sendPasswordResetEmail, setPersistence, signInWithEmailAndPassword, signOut } from "firebase/auth";

const messages: Record<string, string> = {
  "auth/invalid-credential": "Wrong email or password.",
  "auth/invalid-email": "Enter a valid email address.",
  "auth/user-disabled": "This account has been turned off.",
  "auth/too-many-requests": "Too many tries. Please wait a while and try again.",
  "auth/network-request-failed": "Cannot reach Firebase. Check your internet connection.",
};

async function withAuth<T>(run: (auth: ReturnType<typeof getAuth>) => Promise<T>): Promise<T> {
  const apiKey = process.env.NEXT_PUBLIC_FIREBASE_API_KEY;
  const projectId = process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID || "linelekunda-app";
  if (!apiKey) throw new Error("Firebase is not set up. Add NEXT_PUBLIC_FIREBASE_API_KEY to web/.env.local.");
  try {
    const app = getApps()[0] ?? initializeApp({ apiKey, projectId, authDomain: `${projectId}.firebaseapp.com` });
    const auth = getAuth(app);
    // Our server keeps the session, so nothing from Firebase is saved in the browser.
    await setPersistence(auth, inMemoryPersistence);
    return await run(auth);
  } catch (e) {
    if (e instanceof FirebaseError) throw new Error(messages[e.code] ?? "Could not sign in. Please try again.");
    throw e;
  }
}

/** Returns a Firebase ID token. An email that is not verified yet gets a verification link instead. */
export const passwordLogin = (email: string, password: string) =>
  withAuth(async (auth) => {
    const { user } = await signInWithEmailAndPassword(auth, email, password);
    try {
      if (user.emailVerified) return await user.getIdToken();
      await sendEmailVerification(user);
      throw new Error(`We sent a link to ${email}. Open it to verify your email, then sign in again.`);
    } finally {
      await signOut(auth);
    }
  });

export const resetPassword = (email: string) => withAuth((auth) => sendPasswordResetEmail(auth, email));
