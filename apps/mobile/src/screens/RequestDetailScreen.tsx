import React, { useEffect, useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, ActivityIndicator, Alert } from 'react-native';
import { useRoute, useNavigation, RouteProp } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useApi } from '../lib/api';
import type { RootStackParamList } from '../navigation';

type Route = RouteProp<RootStackParamList, 'RequestDetail'>;
type Nav = NativeStackNavigationProp<RootStackParamList, 'RequestDetail'>;

interface RequestDetail {
  id: number;
  blood_group: string;
  units: number;
  hospital_name: string;
  urgency: string;
  status: string;
  created_at: string;
}

export function RequestDetailScreen() {
  const { params } = useRoute<Route>();
  const navigation = useNavigation<Nav>();
  const { request } = useApi();
  const [detail, setDetail] = useState<RequestDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [accepting, setAccepting] = useState(false);

  useEffect(() => {
    request<RequestDetail>(`/requests/${params.requestId}`).then(setDetail).finally(() => setLoading(false));
  }, [params.requestId]);

  async function handleAccept() {
    Alert.alert(
      'Confirm Donation',
      'By confirming, your name and phone number will be shared with the recipient. Are you sure?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Yes, I can donate',
          style: 'destructive',
          onPress: async () => {
            setAccepting(true);
            try {
              const result = await request<{
                matched: boolean;
                donor: { name: string; phone: string };
                request: { hospital_name: string };
              }>(`/requests/${params.requestId}/accept`, { method: 'POST' });

              navigation.replace('PostMatchDonor', {
                requestId: params.requestId,
                donorName: result.donor.name,
                donorPhone: result.donor.phone,
                hospitalName: result.request.hospital_name,
              });
            } catch (e: unknown) {
              Alert.alert('Error', e instanceof Error ? e.message : 'Could not accept request');
            } finally {
              setAccepting(false);
            }
          },
        },
      ],
    );
  }

  if (loading || !detail) return <ActivityIndicator style={{ flex: 1 }} size="large" color="#c0392b" />;

  return (
    <View style={styles.container}>
      <Text style={styles.bloodGroup}>{detail.blood_group}</Text>
      <Text style={styles.hospital}>{detail.hospital_name}</Text>
      <Text style={styles.meta}>{detail.units} unit{detail.units !== 1 ? 's' : ''} · {detail.urgency}</Text>
      <Text style={styles.status}>Status: {detail.status}</Text>

      {detail.status === 'open' && (
        <TouchableOpacity style={styles.button} onPress={handleAccept} disabled={accepting}>
          {accepting
            ? <ActivityIndicator color="#fff" />
            : <Text style={styles.buttonText}>I can donate</Text>}
        </TouchableOpacity>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 24, backgroundColor: '#fff' },
  bloodGroup: { fontSize: 48, fontWeight: '900', color: '#c0392b', textAlign: 'center', marginBottom: 8 },
  hospital: { fontSize: 20, fontWeight: '600', color: '#333', textAlign: 'center' },
  meta: { fontSize: 16, color: '#666', textAlign: 'center', marginTop: 8 },
  status: { fontSize: 14, color: '#999', textAlign: 'center', marginTop: 4 },
  button: { backgroundColor: '#c0392b', padding: 18, borderRadius: 14, alignItems: 'center', marginTop: 48 },
  buttonText: { color: '#fff', fontSize: 18, fontWeight: '700' },
});
