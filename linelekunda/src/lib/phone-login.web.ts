// The browser version is only a preview of the design. Signing in needs the phone app.
export async function sendCode(_phone: string, _onAutomatic: (idToken: string) => void): Promise<(code: string) => Promise<string>> {
  throw new Error('Sign-in works only in the phone app.');
}
export async function endFirebaseSession() {}
