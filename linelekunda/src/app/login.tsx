import { useMutation } from '@tanstack/react-query';
import { Image } from 'expo-image';
import { StatusBar } from 'expo-status-bar';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button, Card, Field, Notice, Text } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import { sendCode } from '@/lib/phone-login';
import { toE164 } from '@/lib/validate';
import { colors } from '@/theme';

export default function Login() {
  const { top, bottom } = useSafeAreaInsets();
  const { signIn } = useAuth();
  const [phone, setPhone] = useState('');
  const [code, setCode] = useState('');
  const [sent, setSent] = useState<{ to: string; confirm: (code: string) => Promise<string> } | null>(null);
  const number = toE164(phone);

  // Gets a token when the phone read the SMS by itself, otherwise the typed code is swapped for one.
  const verify = useMutation({
    networkMode: 'always',
    mutationFn: async (token?: string) => signIn(token ?? (await sent!.confirm(code))),
  });
  const ask = useMutation({
    networkMode: 'always',
    mutationFn: async (to: string) => ({ to, confirm: await sendCode(to, (token) => verify.mutate(token)) }),
    onSuccess: (s) => {
      setCode('');
      setSent(s);
    },
  });
  const error = (verify.error ?? ask.error)?.message;

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1, backgroundColor: colors.background }}>
      <StatusBar style="dark" />
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', padding: 20, paddingTop: top + 20, paddingBottom: bottom + 20, gap: 20 }}>
        <View style={{ alignItems: 'center', gap: 8 }}>
          <Image source={require('@/assets/images/splash-icon.png')} style={{ width: 112, height: 112 }} accessibilityLabel="Linelekunda" />
          <Text v="title" style={{ fontSize: 28, lineHeight: 34 }}>
            Linelekunda
          </Text>
          <Text color={colors.muted}>Doctors, home care and ambulance</Text>
        </View>
        <Card style={{ gap: 16 }}>
          <Text v="heading">{sent ? 'Enter your code' : 'Sign in or create an account'}</Text>
          {sent ? (
            <>
              <Text color={colors.muted}>We sent a 6-digit code by SMS to {sent.to}.</Text>
              <Field
                label="6-digit code"
                icon="lock-outline"
                value={code}
                onChangeText={(v) => setCode(v.replace(/\D/g, '').slice(0, 6))}
                keyboardType="number-pad"
                autoComplete="one-time-code"
                textContentType="oneTimeCode"
                autoFocus
              />
            </>
          ) : (
            <>
              <Field
                label="Phone number"
                icon="phone-outline"
                placeholder="98765 43210"
                value={phone}
                onChangeText={setPhone}
                keyboardType="phone-pad"
                autoComplete="tel"
                textContentType="telephoneNumber"
                maxLength={20}
              />
              <Text v="small">
                We will send you a code by SMS. Google receives your number to send it and to prevent misuse. Outside
                India, start with your country code, like +971.
              </Text>
            </>
          )}
          {error ? <Notice text={error} /> : null}
          {sent ? (
            <>
              <Button title="Sign In" busy={verify.isPending} disabled={code.length !== 6} onPress={() => verify.mutate(undefined)} />
              <Button
                title="Send a new code"
                kind="secondary"
                busy={ask.isPending}
                onPress={() => {
                  verify.reset();
                  ask.mutate(sent.to);
                }}
              />
              <Button
                title="Use a different number"
                kind="secondary"
                onPress={() => {
                  verify.reset();
                  ask.reset();
                  setSent(null);
                }}
              />
            </>
          ) : (
            <Button title="Send Code" busy={ask.isPending} disabled={!number} onPress={() => number && ask.mutate(number)} />
          )}
        </Card>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
