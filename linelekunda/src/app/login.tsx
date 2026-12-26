import { useMutation } from '@tanstack/react-query';
import { Image } from 'expo-image';
import { StatusBar } from 'expo-status-bar';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { api } from '@/api/client';
import { Button, Card, Field, Notice, Text } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import { colors } from '@/theme';

export default function Login() {
  const { top, bottom } = useSafeAreaInsets();
  const { signIn } = useAuth();
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [sentTo, setSentTo] = useState<string | null>(null);

  const ask = useMutation({
    networkMode: 'always',
    mutationFn: async () => {
      const address = email.trim().toLowerCase();
      await api.requestOtp(address);
      return address;
    },
    onSuccess: (address) => {
      setCode('');
      setSentTo(address);
    },
  });
  const verify = useMutation({ networkMode: 'always', mutationFn: () => signIn(sentTo!, code) });
  const error = (verify.error ?? ask.error)?.message;
  const emailOk = /^\S+@\S+\.\S+$/.test(email.trim());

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
          <Text v="heading">{sentTo ? 'Enter your code' : 'Sign in or create an account'}</Text>
          {sentTo ? (
            <>
              <Text color={colors.muted}>We sent a 6-digit code to {sentTo}. It works for 5 minutes.</Text>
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
            <Field
              label="Email address"
              icon="email-outline"
              placeholder="you@example.com"
              value={email}
              onChangeText={setEmail}
              keyboardType="email-address"
              autoCapitalize="none"
              autoComplete="email"
              autoCorrect={false}
            />
          )}
          {error ? <Notice text={error} /> : null}
          {sentTo ? (
            <>
              <Button title="Sign In" busy={verify.isPending} disabled={code.length !== 6} onPress={() => verify.mutate()} />
              <Button
                title="Send a new code"
                kind="secondary"
                busy={ask.isPending}
                onPress={() => {
                  verify.reset();
                  ask.mutate();
                }}
              />
              <Button
                title="Use a different email"
                kind="secondary"
                onPress={() => {
                  verify.reset();
                  ask.reset();
                  setSentTo(null);
                }}
              />
            </>
          ) : (
            <Button title="Send Code" busy={ask.isPending} disabled={!emailOk} onPress={() => ask.mutate()} />
          )}
        </Card>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
