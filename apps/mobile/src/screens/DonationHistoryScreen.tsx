import React, { useCallback, useState } from 'react';
import { View, Text, FlatList, StyleSheet, ActivityIndicator } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { useApi } from '../lib/api';

interface Donation {
  blood_group: string;
  donated_at: string;
  request_id: number | null;
}

export function DonationHistoryScreen() {
  const [donations, setDonations] = useState<Donation[]>([]);
  const [loading, setLoading] = useState(true);
  const { request } = useApi();

  useFocusEffect(
    useCallback(() => {
      setLoading(true);
      request<Donation[]>('/donors/me/donations')
        .then(setDonations)
        .catch(() => setDonations([]))
        .finally(() => setLoading(false));
    }, [request]),
  );

  if (loading) return <ActivityIndicator style={{ flex: 1 }} size="large" color="#c0392b" />;

  return (
    <FlatList
      data={donations}
      keyExtractor={(_, i) => String(i)}
      contentContainerStyle={styles.list}
      ListEmptyComponent={<Text style={styles.empty}>No donations yet.</Text>}
      renderItem={({ item }) => (
        <View style={styles.card}>
          <Text style={styles.bloodGroup}>{item.blood_group}</Text>
          <Text style={styles.date}>{new Date(item.donated_at).toLocaleDateString()}</Text>
        </View>
      )}
    />
  );
}

const styles = StyleSheet.create({
  list: { padding: 16 },
  card: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', backgroundColor: '#fff5f5', borderRadius: 10, padding: 14, marginBottom: 10 },
  bloodGroup: { fontSize: 20, fontWeight: '700', color: '#c0392b' },
  date: { fontSize: 14, color: '#666' },
  empty: { textAlign: 'center', color: '#999', marginTop: 64, fontSize: 16 },
});
