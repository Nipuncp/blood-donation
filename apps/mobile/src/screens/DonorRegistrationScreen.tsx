import React, { useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet, ActivityIndicator, Alert, Switch, ScrollView } from 'react-native';
import * as Location from 'expo-location';
import { useApi } from '../lib/api';
import { useAuth } from '../lib/auth';
import { BLOOD_GROUPS, BloodGroup } from '@blood-donation/shared';

export function DonorRegistrationScreen() {
  const [bloodGroup, setBloodGroup] = useState<BloodGroup | null>(null);
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [available, setAvailable] = useState(true);
  const [loading, setLoading] = useState(false);
  const { request } = useApi();
  const { refresh } = useAuth();

  async function handleRegister() {
    if (!bloodGroup || !fullName || !phone) {
      Alert.alert('Missing fields', 'Please fill in all fields and select a blood group');
      return;
    }
    setLoading(true);
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('Location required', 'Location permission is needed to find nearby requests');
        return;
      }
      const loc = await Location.getCurrentPositionAsync({});
      await request('/donors', {
        method: 'POST',
        body: JSON.stringify({
          blood_group: bloodGroup,
          full_name: fullName,
          phone,
          latitude: loc.coords.latitude,
          longitude: loc.coords.longitude,
          availability: available,
        }),
      });
      await refresh();
    } catch (e: unknown) {
      Alert.alert('Error', e instanceof Error ? e.message : 'Registration failed');
    } finally {
      setLoading(false);
    }
  }

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Text style={styles.title}>Donor Registration</Text>

      <Text style={styles.label}>Full Name</Text>
      <TextInput style={styles.input} value={fullName} onChangeText={setFullName} placeholder="Your name" />

      <Text style={styles.label}>Phone Number</Text>
      <TextInput style={styles.input} value={phone} onChangeText={setPhone} placeholder="+91..." keyboardType="phone-pad" />

      <Text style={styles.label}>Blood Group</Text>
      <View style={styles.grid}>
        {BLOOD_GROUPS.map((bg) => (
          <TouchableOpacity
            key={bg}
            style={[styles.bloodGroupChip, bloodGroup === bg && styles.bloodGroupSelected]}
            onPress={() => setBloodGroup(bg)}
          >
            <Text style={[styles.bloodGroupText, bloodGroup === bg && styles.bloodGroupTextSelected]}>{bg}</Text>
          </TouchableOpacity>
        ))}
      </View>

      <View style={styles.row}>
        <Text style={styles.label}>Available to donate</Text>
        <Switch value={available} onValueChange={setAvailable} trackColor={{ true: '#c0392b' }} />
      </View>

      <TouchableOpacity style={styles.button} onPress={handleRegister} disabled={loading}>
        {loading ? <ActivityIndicator color="#fff" /> : <Text style={styles.buttonText}>Register</Text>}
      </TouchableOpacity>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 24, backgroundColor: '#fff' },
  title: { fontSize: 24, fontWeight: '700', color: '#c0392b', marginBottom: 24 },
  label: { fontSize: 14, fontWeight: '600', color: '#333', marginBottom: 6, marginTop: 16 },
  input: { borderWidth: 1, borderColor: '#ddd', borderRadius: 8, padding: 12, fontSize: 16 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 8 },
  bloodGroupChip: { borderWidth: 2, borderColor: '#ddd', borderRadius: 8, paddingHorizontal: 14, paddingVertical: 8 },
  bloodGroupSelected: { borderColor: '#c0392b', backgroundColor: '#fff5f5' },
  bloodGroupText: { fontSize: 16, color: '#333' },
  bloodGroupTextSelected: { color: '#c0392b', fontWeight: '700' },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 16 },
  button: { backgroundColor: '#c0392b', padding: 16, borderRadius: 12, alignItems: 'center', marginTop: 32 },
  buttonText: { color: '#fff', fontSize: 16, fontWeight: '600' },
});
