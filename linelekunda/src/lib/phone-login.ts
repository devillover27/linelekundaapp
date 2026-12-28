import Constants, { ExecutionEnvironment } from 'expo-constants';

const messages: Record<string, string> = {
  'auth/invalid-verification-code': 'That code is wrong. Please check the SMS and try again.',
  'auth/session-expired': 'That code has expired. Please send a new code.',
  'auth/code-expired': 'That code has expired. Please send a new code.',
  'auth/invalid-phone-number': 'Enter a valid phone number.',
  'auth/too-many-requests': 'Too many tries. Please wait a while and try again.',
  'auth/quota-exceeded': 'We cannot send more codes right now. Please try again later.',
  'auth/network-request-failed': 'No internet connection. Please check your network and try again.',
  'auth/user-disabled': 'This account has been turned off. Please contact Linelekunda.',
};
function friendly(e: unknown): Error {
  console.warn('Firebase sign-in failed', e);
  return new Error(messages[(e as { code?: string })?.code ?? ''] ?? 'Something went wrong. Please try again.');
}

// Loaded only when needed, because Expo Go does not contain Firebase and would crash on opening.
async function load() {
  if (Constants.executionEnvironment === ExecutionEnvironment.StoreClient)
    throw new Error('Sign-in does not work in Expo Go. Please use the Linelekunda development build.');
  const firebase = await import('@react-native-firebase/auth');
  return { ...firebase, auth: firebase.getAuth() };
}

let stopWatching = () => {};

/**
 * Sends the SMS and returns a function that swaps the typed code for a Firebase ID token.
 * Some Android phones read the SMS themselves; then `onAutomatic` gets the token and no code is needed.
 */
export async function sendCode(phone: string, onAutomatic: (idToken: string) => void) {
  const { auth, signOut, onAuthStateChanged, signInWithPhoneNumber } = await load();
  stopWatching();
  try {
    if (auth.currentUser) await signOut(auth);
    let typing = false;
    stopWatching = onAuthStateChanged(auth, (user) => {
      if (user && !typing) user.getIdToken().then(onAutomatic, friendly);
    });
    const confirmation = await signInWithPhoneNumber(auth, phone);
    return async (code: string): Promise<string> => {
      typing = true;
      try {
        // Already signed in when the phone read the SMS itself, or when only our own server failed last time.
        const user = auth.currentUser ?? (await confirmation.confirm(code))?.user;
        if (!user) throw new Error('Firebase returned no user');
        return await user.getIdToken();
      } catch (e) {
        throw friendly(e);
      } finally {
        typing = false;
      }
    };
  } catch (e) {
    stopWatching();
    throw friendly(e);
  }
}

/** Our server keeps the session, so the Firebase one is not needed after signing in. */
export async function endFirebaseSession() {
  stopWatching();
  const { auth, signOut } = await load();
  if (auth.currentUser) await signOut(auth);
}
