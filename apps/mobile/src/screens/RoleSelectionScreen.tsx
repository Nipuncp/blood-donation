import React, { useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, ActivityIndicator, Alert } from 'react-native';
import { useApi } from '../lib/api';
import { useAuth, type RoleFlags } from '../lib/auth';

export function RoleSelectionScreen() {
  const [role, setRole] = useState<'donor' | 'recipient' | 'both' | null>(null);
  const [loading, setLoading] = useState(false);
  const { request } = useApi();
  const { setRoleAfterPost } = useAuth();

  const roles: { key: 'donor' | 'recipient' | 'both'; label: string; description: string }[] = [
    { key: 'donor', label: 'I am a Donor', description: 'Help save lives by donating blood' },
    { key: 'recipient', label: 'I need Blood', description: 'Post requests and find donors' },
    { key: 'both', label: 'Both', description: 'Donate and post requests' },
  ];

  async function handleContinue() {
    if (!role) return;
    setLoading(true);
    try {
      const updated = await request<RoleFlags>('/users/me', {
        method: 'POST',
        body: JSON.stringify({
          is_donor: role === 'donor' || role === 'both',
          is_recipient: role === 'recipient' || role === 'both',
        }),
      });
      await setRoleAfterPost(updated);
    } catch (e: unknown) {
      Alert.alert('Error', e instanceof Error ? e.message : 'Something went wrong');
    } finally {
      setLoading(false);
    }
  }

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Welcome to BloodLink</Text>
      <Text style={styles.subtitle}>How would you like to participate?</Text>

      {roles.map((r) => (
        <TouchableOpacity
          key={r.key}
          style={[styles.roleCard, role === r.key && styles.roleCardSelected]}
          onPress={() => setRole(r.key)}
        >
          <Text style={styles.roleLabel}>{r.label}</Text>
          <Text style={styles.roleDesc}>{r.description}</Text>
        </TouchableOpacity>
      ))}

      <TouchableOpacity
        style={[styles.button, !role && styles.buttonDisabled]}
        onPress={handleContinue}
        disabled={!role || loading}
      >
        {loading ? <ActivityIndicator color="#fff" /> : <Text style={styles.buttonText}>Continue</Text>}
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 24, justifyContent: 'center', backgroundColor: '#fff' },
  title: { fontSize: 28, fontWeight: '700', color: '#c0392b', marginBottom: 8, textAlign: 'center' },
  subtitle: { fontSize: 16, color: '#555', marginBottom: 32, textAlign: 'center' },
  roleCard: { borderWidth: 2, borderColor: '#ddd', borderRadius: 12, padding: 16, marginBottom: 12 },
  roleCardSelected: { borderColor: '#c0392b', backgroundColor: '#fff5f5' },
  roleLabel: { fontSize: 18, fontWeight: '600', color: '#333' },
  roleDesc: { fontSize: 14, color: '#666', marginTop: 4 },
  button: { backgroundColor: '#c0392b', padding: 16, borderRadius: 12, alignItems: 'center', marginTop: 16 },
  buttonDisabled: { opacity: 0.5 },
  buttonText: { color: '#fff', fontSize: 16, fontWeight: '600' },
});
