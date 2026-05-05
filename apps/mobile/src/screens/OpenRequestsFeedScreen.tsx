import React, { useCallback, useState } from 'react';
import { View, Text, FlatList, TouchableOpacity, StyleSheet, ActivityIndicator, RefreshControl } from 'react-native';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useApi } from '../lib/api';
import { useAuth } from '../lib/auth';
import type { RootStackParamList } from '../navigation';

type Nav = NativeStackNavigationProp<RootStackParamList, 'OpenRequestsFeed'>;

interface BloodRequest {
  id: number;
  blood_group: string;
  units: number;
  hospital_name: string;
  urgency: 'critical' | 'urgent' | 'normal';
  created_at: string;
  distance_km: number | null;
}

interface Stats {
  total_donations: number;
  total_donors: number;
  requests_fulfilled: number;
}

const URGENCY_COLOR: Record<string, string> = {
  critical: '#e74c3c',
  urgent: '#e67e22',
  normal: '#27ae60',
};

export function OpenRequestsFeedScreen() {
  const [requests, setRequests] = useState<BloodRequest[]>([]);
  const [stats, setStats] = useState<Stats | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const { request } = useApi();
  const navigation = useNavigation<Nav>();
  const { donor } = useAuth();

  const load = useCallback(async () => {
    try {
      const [data, s] = await Promise.all([
        request<BloodRequest[]>('/requests/open').catch(() => []),
        request<Stats>('/stats').catch(() => null),
      ]);
      setRequests(data);
      setStats(s);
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

  if (loading) return <ActivityIndicator style={{ flex: 1 }} size="large" color="#c0392b" />;

  return (
    <View style={{ flex: 1, backgroundColor: '#fafafa' }}>
      <FlatList
        data={requests}
        keyExtractor={(item) => String(item.id)}
        contentContainerStyle={styles.list}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} />}
        ListHeaderComponent={
          stats ? (
            <View style={styles.statsBanner}>
              <View style={styles.statBox}>
                <Text style={styles.statValue}>{stats.total_donations}</Text>
                <Text style={styles.statLabel}>Total donations</Text>
              </View>
              <View style={styles.statDivider} />
              <View style={styles.statBox}>
                <Text style={styles.statValue}>{donor?.donation_count ?? 0}</Text>
                <Text style={styles.statLabel}>Your donations</Text>
              </View>
              <View style={styles.statDivider} />
              <View style={styles.statBox}>
                <Text style={styles.statValue}>{stats.requests_fulfilled}</Text>
                <Text style={styles.statLabel}>Lives helped</Text>
              </View>
            </View>
          ) : null
        }
        ListEmptyComponent={<Text style={styles.empty}>No open requests matching your blood group right now.</Text>}
        renderItem={({ item }) => (
          <TouchableOpacity style={styles.card} onPress={() => navigation.navigate('RequestDetail', { requestId: item.id })}>
            <View style={styles.cardHeader}>
              <Text style={styles.bloodGroup}>{item.blood_group}</Text>
              <View style={[styles.urgencyBadge, { backgroundColor: URGENCY_COLOR[item.urgency] }]}>
                <Text style={styles.urgencyText}>{item.urgency.toUpperCase()}</Text>
              </View>
            </View>
            <Text style={styles.hospital}>{item.hospital_name}</Text>
            <Text style={styles.units}>
              {item.units} unit{item.units !== 1 ? 's' : ''} needed
              {item.distance_km != null && ` · ${item.distance_km} km away`}
            </Text>
          </TouchableOpacity>
        )}
      />
      <TouchableOpacity style={styles.fab} onPress={() => navigation.navigate('PostRequest')}>
        <Text style={styles.fabText}>+</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  list: { padding: 16 },
  card: { backgroundColor: '#fff', borderRadius: 12, padding: 16, marginBottom: 12, elevation: 2, shadowColor: '#000', shadowOpacity: 0.08, shadowRadius: 4 },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  bloodGroup: { fontSize: 24, fontWeight: '800', color: '#c0392b' },
  urgencyBadge: { borderRadius: 6, paddingHorizontal: 10, paddingVertical: 4 },
  urgencyText: { color: '#fff', fontSize: 12, fontWeight: '700' },
  hospital: { fontSize: 16, color: '#333', fontWeight: '500' },
  units: { fontSize: 14, color: '#666', marginTop: 4 },
  empty: { textAlign: 'center', color: '#999', marginTop: 64, fontSize: 16 },

  statsBanner: {
    flexDirection: 'row',
    backgroundColor: '#fff5f5',
    borderRadius: 14,
    padding: 16,
    marginBottom: 16,
    alignItems: 'center',
  },
  statBox: { flex: 1, alignItems: 'center' },
  statDivider: { width: 1, alignSelf: 'stretch', backgroundColor: '#fae0e0' },
  statValue: { fontSize: 22, fontWeight: '800', color: '#c0392b' },
  statLabel: { fontSize: 11, color: '#888', marginTop: 4, textAlign: 'center' },

  fab: {
    position: 'absolute',
    bottom: 24,
    right: 24,
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: '#c0392b',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.25,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 3 },
    elevation: 6,
  },
  fabText: { color: '#fff', fontSize: 32, fontWeight: '300', marginTop: -2 },
});
