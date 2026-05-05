import React, { useCallback, useState } from 'react';
import { View, Text, FlatList, TouchableOpacity, StyleSheet, ActivityIndicator, Alert, RefreshControl, Linking } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { useApi } from '../lib/api';

interface MatchedDonor {
  name: string;
  phone: string;
  matched_at: string;
}

interface BloodRequest {
  id: number;
  blood_group: string;
  units: number;
  hospital_name: string;
  urgency: string;
  status: string;
  created_at: string;
  matched_donor: MatchedDonor | null;
}

const STATUS_COLOR: Record<string, string> = {
  open: '#3498db',
  matched: '#f39c12',
  fulfilled: '#27ae60',
  unfulfilled: '#e74c3c',
};

export function MyRequestsScreen() {
  const [requests, setRequests] = useState<BloodRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const { request } = useApi();

  const load = useCallback(async () => {
    try {
      const data = await request<{ requests: BloodRequest[] }>('/users/me/requests');
      setRequests(data.requests);
    } catch {
      setRequests([]);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [request]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  async function markStatus(id: number, status: 'fulfilled' | 'unfulfilled') {
    try {
      await request(`/requests/${id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      load();
    } catch (e: unknown) {
      Alert.alert('Error', e instanceof Error ? e.message : 'Could not update request');
    }
  }

  if (loading) return <ActivityIndicator style={{ flex: 1 }} size="large" color="#c0392b" />;

  return (
    <FlatList
      data={requests}
      keyExtractor={(item) => String(item.id)}
      contentContainerStyle={styles.list}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} />}
      ListEmptyComponent={<Text style={styles.empty}>No requests posted yet.</Text>}
      renderItem={({ item }) => (
        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <Text style={styles.bloodGroup}>{item.blood_group}</Text>
            <View style={[styles.badge, { backgroundColor: STATUS_COLOR[item.status] ?? '#999' }]}>
              <Text style={styles.badgeText}>{item.status.toUpperCase()}</Text>
            </View>
          </View>
          <Text style={styles.hospital}>{item.hospital_name}</Text>
          {item.status === 'matched' && item.matched_donor && (
            <View style={styles.donorBox}>
              <Text style={styles.donorLabel}>Matched donor</Text>
              <Text style={styles.donorName}>{item.matched_donor.name}</Text>
              <Text style={styles.donorPhone}>{item.matched_donor.phone}</Text>
              <View style={styles.contactRow}>
                <TouchableOpacity
                  style={[styles.contactBtn, { backgroundColor: '#27ae60' }]}
                  onPress={() => Linking.openURL(`tel:${item.matched_donor!.phone}`)}
                >
                  <Text style={styles.contactIcon}>📞</Text>
                  <Text style={styles.contactLabel}>Call</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.contactBtn, { backgroundColor: '#25D366' }]}
                  onPress={() => {
                    const digits = item.matched_donor!.phone.replace(/\D/g, '');
                    Linking.openURL(`https://wa.me/${digits}`);
                  }}
                >
                  <Text style={styles.contactIcon}>💬</Text>
                  <Text style={styles.contactLabel}>WhatsApp</Text>
                </TouchableOpacity>
              </View>
            </View>
          )}
          {item.status === 'matched' && (
            <View style={styles.actions}>
              <TouchableOpacity style={[styles.actionBtn, { backgroundColor: '#27ae60' }]} onPress={() => markStatus(item.id, 'fulfilled')}>
                <Text style={styles.actionText}>Mark Fulfilled</Text>
              </TouchableOpacity>
              <TouchableOpacity style={[styles.actionBtn, { backgroundColor: '#e74c3c' }]} onPress={() => markStatus(item.id, 'unfulfilled')}>
                <Text style={styles.actionText}>Donor No-show</Text>
              </TouchableOpacity>
            </View>
          )}
        </View>
      )}
    />
  );
}

const styles = StyleSheet.create({
  list: { padding: 16 },
  card: { backgroundColor: '#fff', borderRadius: 12, padding: 16, marginBottom: 12, elevation: 2, shadowColor: '#000', shadowOpacity: 0.08, shadowRadius: 4 },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 },
  bloodGroup: { fontSize: 22, fontWeight: '800', color: '#c0392b' },
  badge: { borderRadius: 6, paddingHorizontal: 8, paddingVertical: 3 },
  badgeText: { color: '#fff', fontSize: 11, fontWeight: '700' },
  hospital: { fontSize: 15, color: '#444' },
  actions: { flexDirection: 'row', gap: 10, marginTop: 12 },
  actionBtn: { flex: 1, padding: 10, borderRadius: 8, alignItems: 'center' },
  actionText: { color: '#fff', fontWeight: '600', fontSize: 13 },
  empty: { textAlign: 'center', color: '#999', marginTop: 64, fontSize: 16 },
  donorBox: { marginTop: 12, padding: 12, backgroundColor: '#fff5f5', borderRadius: 8 },
  donorLabel: { fontSize: 11, color: '#888', fontWeight: '700', textTransform: 'uppercase' },
  donorName: { fontSize: 16, fontWeight: '600', color: '#222', marginTop: 2 },
  donorPhone: { fontSize: 15, color: '#555', marginTop: 2 },
  contactRow: { flexDirection: 'row', gap: 10, marginTop: 10 },
  contactBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    borderRadius: 8,
  },
  contactIcon: { fontSize: 16 },
  contactLabel: { color: '#fff', fontWeight: '700', fontSize: 14 },
});
