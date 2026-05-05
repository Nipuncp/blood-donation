import React, { useState } from 'react';
import { View, Text, Switch, TouchableOpacity, StyleSheet, ActivityIndicator, Alert, ScrollView } from 'react-native';
import { useAuth } from '../lib/auth';

export function ProfileScreen() {
  const { userId, role, donor, setAvailability, signOut, refresh } = useAuth();
  const [busy, setBusy] = useState(false);

  const displayName = userId ? userId.replace(/^dev_/, '').replace(/_/g, ' ') : '';

  async function toggle(value: boolean) {
    setBusy(true);
    try {
      await setAvailability(value);
    } catch (e: unknown) {
      Alert.alert('Error', e instanceof Error ? e.message : 'Could not update availability');
    } finally {
      setBusy(false);
    }
  }

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <View style={styles.header}>
        <View style={styles.avatar}>
          <Text style={styles.avatarText}>
            {displayName.slice(0, 1).toUpperCase() || '?'}
          </Text>
        </View>
        <Text style={styles.name}>{displayName || 'You'}</Text>
        <Text style={styles.subtitle}>
          {role?.is_donor && role?.is_recipient
            ? 'Donor & Recipient'
            : role?.is_donor
            ? 'Donor'
            : role?.is_recipient
            ? 'Recipient'
            : ''}
        </Text>
      </View>

      {role?.is_donor && donor && (
        <View style={styles.section}>
          <View style={styles.row}>
            <View style={{ flex: 1 }}>
              <Text style={styles.label}>Active</Text>
              <Text style={styles.hint}>
                {donor.in_cooldown
                  ? 'In 90-day cooldown after last donation'
                  : 'Toggle off to pause donor notifications'}
              </Text>
            </View>
            {busy ? (
              <ActivityIndicator />
            ) : (
              <Switch
                value={donor.availability}
                onValueChange={toggle}
                disabled={donor.in_cooldown}
                trackColor={{ true: '#c0392b' }}
              />
            )}
          </View>

          <View style={styles.statsRow}>
            <View style={styles.stat}>
              <Text style={styles.statValue}>{donor.blood_group}</Text>
              <Text style={styles.statLabel}>Blood Group</Text>
            </View>
            <View style={styles.stat}>
              <Text style={styles.statValue}>{donor.donation_count}</Text>
              <Text style={styles.statLabel}>Donations</Text>
            </View>
          </View>
        </View>
      )}

      {role?.is_recipient && !role?.is_donor && (
        <View style={styles.section}>
          <Text style={styles.hint}>
            Want to help others too? Register as a donor and you'll see open requests near you.
          </Text>
          <TouchableOpacity
            style={styles.secondaryButton}
            onPress={async () => {
              // Flip role server-side to is_donor=true; refresh routes to needs-donor-registration.
              try {
                await fetch(
                  `${process.env.EXPO_PUBLIC_API_URL}/users/me`,
                  {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json', 'X-User-Id': userId ?? '' },
                    body: JSON.stringify({ is_donor: true, is_recipient: true }),
                  },
                );
                await refresh();
              } catch (e: unknown) {
                Alert.alert('Error', e instanceof Error ? e.message : 'Could not update');
              }
            }}
          >
            <Text style={styles.secondaryButtonText}>Become a donor</Text>
          </TouchableOpacity>
        </View>
      )}

      <TouchableOpacity style={styles.signOut} onPress={signOut}>
        <Text style={styles.signOutText}>Sign out</Text>
      </TouchableOpacity>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 24, backgroundColor: '#fff', flexGrow: 1 },
  header: { alignItems: 'center', marginVertical: 24 },
  avatar: {
    width: 88,
    height: 88,
    borderRadius: 44,
    backgroundColor: '#fff5f5',
    borderWidth: 2,
    borderColor: '#c0392b',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  avatarText: { fontSize: 36, fontWeight: '800', color: '#c0392b' },
  name: { fontSize: 22, fontWeight: '700', color: '#222' },
  subtitle: { fontSize: 14, color: '#888', marginTop: 4 },
  section: {
    backgroundColor: '#fafafa',
    borderRadius: 14,
    padding: 18,
    marginBottom: 16,
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  label: { fontSize: 16, fontWeight: '600', color: '#222' },
  hint: { fontSize: 13, color: '#666', marginTop: 4 },
  statsRow: { flexDirection: 'row', marginTop: 18, gap: 16 },
  stat: { flex: 1, alignItems: 'center', padding: 12, backgroundColor: '#fff', borderRadius: 10 },
  statValue: { fontSize: 22, fontWeight: '800', color: '#c0392b' },
  statLabel: { fontSize: 12, color: '#888', marginTop: 2 },
  secondaryButton: {
    marginTop: 12,
    borderWidth: 1.5,
    borderColor: '#c0392b',
    borderRadius: 10,
    padding: 14,
    alignItems: 'center',
  },
  secondaryButtonText: { color: '#c0392b', fontSize: 15, fontWeight: '600' },
  signOut: {
    marginTop: 32,
    padding: 14,
    alignItems: 'center',
  },
  signOutText: { color: '#c00', fontSize: 16, fontWeight: '600' },
});
