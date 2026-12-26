import { Redirect } from 'expo-router';

// On phones Google sends the reader back to sanchalana://auth-callback. The
// in-app browser hands that link to the sign-in code (state/auth.tsx); if the
// app is opened with it anyway, just show the Profile tab.
export default function AuthCallback() {
  return <Redirect href="/profile" />;
}
