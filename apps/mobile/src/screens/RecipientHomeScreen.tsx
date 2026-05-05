import React, { useCallback, useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, ScrollView, ActivityIndicator } from 'react-native';
import { useFocusEffect, useNavigation, CommonActions } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useApi } from '../lib/api';
import type { RootStackParamList } from '../navigation';

interface MyRequest {
  id: number;
  blood_group: string;
  units: number;
  hospital_name: string;
  urgency: 'critical' | 'urgent' | 'normal';
  status: 'open' | 'matched' | 'fulfilled' | 'unfulfilled';
  created_at: string;
}

interface Stats {
  total_donations: number;
  total_donors: number;
  requests_fulfilled: number;
}

const STATUS_COLORS: Record<MyRequest['status'], string> = {
  open: '#c0392b',
  matched: '#2980b9',
  fulfilled: '#27ae60',
  unfulfilled: '#888',
};

export function RecipientHomeScreen() {
  const { request } = useApi();
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const [items, setItems] = useState<MyRequest[]>([]);
  const [stats, setStats] = useState<Stats | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    try {
      const [res, s] = await Promise.all([
        request<{ requests: MyRequest[] }>('/users/me/requests').catch(() => ({ requests: [] })),
        request<Stats>('/stats').catch(() => null),
      ]);
      setItems(res.requests);
      setStats(s);
    } finally {
      setLoading(false);
    }
  }, [request]);

  useFocusEffect(
    useCallback(() => {
      setLoading(true);
      load();
    }, [load]),
  );

  const recent = items.slice(0, 3);

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <View style={styles.hero}>
        <Text style={styles.heroEmoji}>🩸</Text>
        <Text style={styles.heroTitle}>Need blood?</Text>
        <Text style={styles.heroSubtitle}>Post a request and we'll alert nearby donors instantly.</Text>
        <TouchableOpacity
          style={styles.cta}
          onPress={() => navigation.navigate('PostRequest')}
        >
          <Text style={styles.ctaText}>+ Post a request</Text>
        </TouchableOpacity>
      </View>

      {stats && (
        <View style={styles.statsBanner}>
          <View style={styles.statBox}>
            <Text style={styles.statValue}>{stats.total_donations}</Text>
            <Text style={styles.statLabel}>Donations</Text>
          </View>
          <View style={styles.statDivider} />
          <View style={styles.statBox}>
            <Text style={styles.statValue}>{stats.total_donors}</Text>
            <Text style={styles.statLabel}>Donors</Text>
          </View>
          <View style={styles.statDivider} />
          <View style={styles.statBox}>
            <Text style={styles.statValue}>{stats.requests_fulfilled}</Text>
            <Text style={styles.statLabel}>Lives helped</Text>
          </View>
        </View>
      )}

      <Text style={styles.sectionTitle}>Recent requests</Text>
      {loading ? (
        <ActivityIndicator style={{ marginTop: 24 }} />
      ) : recent.length === 0 ? (
        <Text style={styles.empty}>No requests yet — your posts will show here.</Text>
      ) : (
        recent.map((r) => (
          <TouchableOpacity
            key={r.id}
            style={styles.card}
            onPress={() => navigation.dispatch(CommonActions.navigate({ name: 'Requests' }))}
          >
            <View style={styles.cardHeader}>
              <Text style={styles.bg}>{r.blood_group}</Text>
              <View style={[styles.pill, { backgroundColor: STATUS_COLORS[r.status] + '22' }]}>
                <Text style={[styles.pillText, { color: STATUS_COLORS[r.status] }]}>{r.status}</Text>
              </View>
            </View>
            <Text style={styles.hospital}>{r.hospital_name}</Text>
            <Text style={styles.meta}>
              {r.units} unit{r.units > 1 ? 's' : ''} · {r.urgency}
            </Text>
          </TouchableOpacity>
        ))
      )}

      {items.length > 3 && (
        <TouchableOpacity
          onPress={() => navigation.dispatch(CommonActions.navigate({ name: 'Requests' }))}
        >
          <Text style={styles.viewAll}>View all my requests →</Text>
        </TouchableOpacity>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 20, backgroundColor: '#fff', flexGrow: 1 },
  hero: {
    backgroundColor: '#fff5f5',
    borderRadius: 18,
    padding: 24,
    alignItems: 'center',
    marginBottom: 28,
  },
  heroEmoji: { fontSize: 48, marginBottom: 8 },
  heroTitle: { fontSize: 26, fontWeight: '800', color: '#c0392b', marginBottom: 6 },
  heroSubtitle: { fontSize: 14, color: '#666', textAlign: 'center', marginBottom: 18 },
  cta: { backgroundColor: '#c0392b', paddingHorizontal: 28, paddingVertical: 14, borderRadius: 30 },
  ctaText: { color: '#fff', fontSize: 16, fontWeight: '700' },
  sectionTitle: { fontSize: 14, fontWeight: '700', color: '#888', marginBottom: 12, textTransform: 'uppercase' },
  empty: { color: '#888', fontStyle: 'italic', textAlign: 'center', marginTop: 12 },
  card: {
    backgroundColor: '#fafafa',
    borderRadius: 12,
    padding: 16,
    marginBottom: 10,
  },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 },
  bg: { fontSize: 22, fontWeight: '800', color: '#c0392b' },
  pill: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12 },
  pillText: { fontSize: 12, fontWeight: '700', textTransform: 'uppercase' },
  hospital: { fontSize: 16, fontWeight: '600', color: '#222' },
  meta: { fontSize: 13, color: '#666', marginTop: 2 },
  viewAll: { color: '#c0392b', fontWeight: '600', textAlign: 'center', marginTop: 8 },
  statsBanner: {
    flexDirection: 'row',
    backgroundColor: '#fafafa',
    borderRadius: 14,
    padding: 16,
    marginBottom: 20,
    alignItems: 'center',
  },
  statBox: { flex: 1, alignItems: 'center' },
  statDivider: { width: 1, alignSelf: 'stretch', backgroundColor: '#eee' },
  statValue: { fontSize: 22, fontWeight: '800', color: '#c0392b' },
  statLabel: { fontSize: 11, color: '#888', marginTop: 4, textAlign: 'center' },
});
