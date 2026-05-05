import React, { useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, ActivityIndicator, Alert } from 'react-native';
import { useRoute, useNavigation, RouteProp } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useApi } from '../lib/api';
import type { RootStackParamList } from '../navigation';

type Route = RouteProp<RootStackParamList, 'DonationComplete'>;
type Nav = NativeStackNavigationProp<RootStackParamList, 'DonationComplete'>;

export function DonationCompleteScreen() {
  const { params } = useRoute<Route>();
  const navigation = useNavigation<Nav>();
  const { request } = useApi();
  const [loading, setLoading] = useState(false);

  async function handleComplete() {
    setLoading(true);
    try {
      await request(`/requests/${params.requestId}/complete`, { method: 'POST' });
      Alert.alert(
        'Thank you!',
        'Your donation has been recorded. You are now in a 90-day rest period.',
        [
          {
            text: 'OK',
            onPress: () =>
              navigation.reset({
                index: 0,
                routes: [{ name: 'Main', params: { screen: 'Donations' } as never }],
              }),
          },
        ],
      );
    } catch (e: unknown) {
      Alert.alert('Error', e instanceof Error ? e.message : 'Could not record donation');
    } finally {
      setLoading(false);
    }
  }

  return (
    <View style={styles.container}>
      <Text style={styles.emoji}>✅</Text>
      <Text style={styles.title}>Did you donate?</Text>
      <Text style={styles.subtitle}>Marking this will record your donation and start your 90-day rest period. You won't receive donation notifications during this time.</Text>

      <TouchableOpacity style={styles.button} onPress={handleComplete} disabled={loading}>
        {loading ? <ActivityIndicator color="#fff" /> : <Text style={styles.buttonText}>Yes, I donated</Text>}
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 24, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center' },
  emoji: { fontSize: 64, marginBottom: 16 },
  title: { fontSize: 26, fontWeight: '700', color: '#333', marginBottom: 12, textAlign: 'center' },
  subtitle: { fontSize: 15, color: '#666', textAlign: 'center', lineHeight: 22, marginBottom: 40 },
  button: { backgroundColor: '#27ae60', padding: 16, borderRadius: 12, alignItems: 'center', width: '100%' },
  buttonText: { color: '#fff', fontSize: 16, fontWeight: '600' },
});
