import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { useSignIn, useSignUp } from '@clerk/clerk-expo';

type Stage = 'email' | 'code';
type Mode = 'sign-in' | 'sign-up';

export function SignInScreen() {
  const { signIn, setActive: setSignInActive, isLoaded: signInLoaded } = useSignIn();
  const { signUp, setActive: setSignUpActive, isLoaded: signUpLoaded } = useSignUp();

  const [stage, setStage] = useState<Stage>('email');
  const [mode, setMode] = useState<Mode>('sign-in');
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [loading, setLoading] = useState(false);

  const ready = signInLoaded && signUpLoaded;

  async function startEmailCode() {
    if (!ready) return;
    setLoading(true);
    try {
      // Try sign-in first.
      try {
        const attempt = await signIn!.create({ identifier: email.trim() });
        const factor = attempt.supportedFirstFactors?.find((f) => f.strategy === 'email_code');
        if (!factor || factor.strategy !== 'email_code') {
          throw new Error('Email code not enabled for this account');
        }
        await signIn!.prepareFirstFactor({
          strategy: 'email_code',
          emailAddressId: factor.emailAddressId,
        });
        setMode('sign-in');
        setStage('code');
        return;
      } catch (signInErr: unknown) {
        // If user not found, fall through to sign-up.
        const msg = signInErr instanceof Error ? signInErr.message : String(signInErr);
        const looksMissing = /not\s*found|couldn't find|no.*account/i.test(msg);
        if (!looksMissing) throw signInErr;
      }

      await signUp!.create({ emailAddress: email.trim() });
      await signUp!.prepareEmailAddressVerification({ strategy: 'email_code' });
      setMode('sign-up');
      setStage('code');
    } catch (e: unknown) {
      Alert.alert('Sign-in failed', e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(false);
    }
  }

  async function verifyCode() {
    if (!ready) return;
    setLoading(true);
    try {
      if (mode === 'sign-in') {
        const result = await signIn!.attemptFirstFactor({ strategy: 'email_code', code: code.trim() });
        if (result.status === 'complete') {
          await setSignInActive!({ session: result.createdSessionId });
        } else {
          throw new Error(`Unexpected sign-in status: ${result.status}`);
        }
      } else {
        const result = await signUp!.attemptEmailAddressVerification({ code: code.trim() });
        if (result.status === 'complete') {
          await setSignUpActive!({ session: result.createdSessionId });
        } else {
          throw new Error(
            `Unexpected sign-up status: ${result.status}. ` +
              `missing=${JSON.stringify(result.missingFields)} ` +
              `unverified=${JSON.stringify(result.unverifiedFields)}`,
          );
        }
      }
    } catch (e: unknown) {
      Alert.alert('Verification failed', e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(false);
    }
  }

  return (
    <KeyboardAvoidingView
      style={{ flex: 1 }}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <View style={styles.container}>
        <Text style={styles.title}>BloodLink</Text>
        <Text style={styles.subtitle}>Connect donors with recipients</Text>

        {stage === 'email' ? (
          <>
            <Text style={styles.label}>Email Address</Text>
            <TextInput
              style={styles.input}
              value={email}
              onChangeText={setEmail}
              placeholder="you@example.com"
              keyboardType="email-address"
              autoCapitalize="none"
              autoComplete="email"
              editable={!loading}
            />
            <TouchableOpacity
              style={[styles.button, (!email || loading || !ready) && styles.buttonDisabled]}
              onPress={startEmailCode}
              disabled={loading || !email || !ready}
            >
              {loading ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <Text style={styles.buttonText}>Send Code</Text>
              )}
            </TouchableOpacity>
          </>
        ) : (
          <>
            <Text style={styles.hint}>We sent a 6-digit code to {email}</Text>
            <Text style={styles.label}>Verification Code</Text>
            <TextInput
              style={styles.input}
              value={code}
              onChangeText={setCode}
              placeholder="123456"
              keyboardType="number-pad"
              autoCapitalize="none"
              editable={!loading}
            />
            <TouchableOpacity
              style={[styles.button, (!code || loading) && styles.buttonDisabled]}
              onPress={verifyCode}
              disabled={loading || !code}
            >
              {loading ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <Text style={styles.buttonText}>Verify</Text>
              )}
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.linkButton}
              onPress={() => {
                setStage('email');
                setCode('');
              }}
              disabled={loading}
            >
              <Text style={styles.linkText}>Use a different email</Text>
            </TouchableOpacity>
          </>
        )}
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 32, justifyContent: 'center', backgroundColor: '#fff' },
  title: { fontSize: 36, fontWeight: '900', color: '#c0392b', textAlign: 'center', marginBottom: 4 },
  subtitle: { fontSize: 16, color: '#888', textAlign: 'center', marginBottom: 32 },
  label: { fontSize: 14, fontWeight: '600', color: '#333', marginBottom: 8 },
  hint: { fontSize: 13, color: '#666', textAlign: 'center', marginBottom: 16 },
  input: { borderWidth: 1.5, borderColor: '#ddd', borderRadius: 10, padding: 14, fontSize: 18, marginBottom: 16 },
  button: { backgroundColor: '#c0392b', padding: 16, borderRadius: 12, alignItems: 'center' },
  buttonDisabled: { opacity: 0.5 },
  buttonText: { color: '#fff', fontSize: 16, fontWeight: '700' },
  linkButton: { padding: 12, alignItems: 'center', marginTop: 8 },
  linkText: { color: '#c0392b', fontSize: 14, fontWeight: '600' },
});
