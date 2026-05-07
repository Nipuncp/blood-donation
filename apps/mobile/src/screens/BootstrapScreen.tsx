import React, { useEffect, useState } from 'react';
import { View, Text, ActivityIndicator, TouchableOpacity, StyleSheet } from 'react-native';
import { useAuth } from '../lib/auth';

export function BootstrapScreen() {
  const { refresh, signOut, bootstrapError } = useAuth();
  const [showRetry, setShowRetry] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => setShowRetry(true), 8_000);
    return () => clearTimeout(t);
  }, []);

  return (
    <View style={styles.container}>
      <Text style={styles.brand}>BloodLink</Text>
      <ActivityIndicator size="large" color="#c0392b" style={{ marginTop: 24 }} />

      {bootstrapError && (
        <Text style={styles.error}>{bootstrapError}</Text>
      )}

      {showRetry && (
        <View style={styles.retryBlock}>
          <Text style={styles.hint}>Taking longer than expected.</Text>
          <TouchableOpacity
            style={styles.button}
            onPress={() => {
              setShowRetry(false);
              refresh().catch(() => {});
              setTimeout(() => setShowRetry(true), 8_000);
            }}
          >
            <Text style={styles.buttonText}>Retry</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.linkButton} onPress={() => signOut()}>
            <Text style={styles.linkText}>Sign out</Text>
          </TouchableOpacity>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#fff',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 32,
  },
  brand: {
    fontSize: 36,
    fontWeight: '900',
    color: '#c0392b',
  },
  error: {
    marginTop: 24,
    fontSize: 13,
    color: '#c0392b',
    textAlign: 'center',
  },
  retryBlock: { marginTop: 32, alignItems: 'center' },
  hint: { color: '#666', marginBottom: 12, textAlign: 'center' },
  button: {
    backgroundColor: '#c0392b',
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 10,
  },
  buttonText: { color: '#fff', fontWeight: '700', fontSize: 15 },
  linkButton: { marginTop: 12, padding: 8 },
  linkText: { color: '#666', fontSize: 14 },
});
