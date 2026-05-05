import React, { useMemo, useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  Alert,
  ScrollView,
  Modal,
  FlatList,
} from 'react-native';
import * as Location from 'expo-location';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useApi } from '../lib/api';
import { useAuth } from '../lib/auth';
import { BLOOD_GROUPS, BloodGroup, KERALA_HOSPITALS, KeralaHospital } from '@blood-donation/shared';
import type { RootStackParamList } from '../navigation';

type Urgency = 'critical' | 'urgent' | 'normal';

const CUSTOM_OPTION = '__custom__';

export function PostRequestScreen() {
  const [bloodGroup, setBloodGroup] = useState<BloodGroup | null>(null);
  const [units, setUnits] = useState('1');
  const [hospitalName, setHospitalName] = useState('');
  const [urgency, setUrgency] = useState<Urgency>('urgent');
  const [loading, setLoading] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [customMode, setCustomMode] = useState(false);
  const { request } = useApi();
  const { refresh } = useAuth();
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();

  const urgencies: { key: Urgency; label: string }[] = [
    { key: 'critical', label: 'Critical' },
    { key: 'urgent', label: 'Urgent' },
    { key: 'normal', label: 'Normal' },
  ];

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return KERALA_HOSPITALS;
    return KERALA_HOSPITALS.filter(
      (h) =>
        h.name.toLowerCase().includes(q) ||
        h.city.toLowerCase().includes(q) ||
        h.district.toLowerCase().includes(q),
    );
  }, [search]);

  function selectHospital(h: KeralaHospital) {
    setHospitalName(h.name);
    setCustomMode(false);
    setPickerOpen(false);
    setSearch('');
  }

  function pickCustom() {
    setCustomMode(true);
    setHospitalName('');
    setPickerOpen(false);
    setSearch('');
  }

  async function handlePost() {
    if (!bloodGroup || !hospitalName.trim()) {
      Alert.alert('Missing fields', 'Please select a blood group and hospital');
      return;
    }
    setLoading(true);
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('Location required', 'We need your location to show the hospital on the map');
        return;
      }
      const loc = await Location.getCurrentPositionAsync({});
      await request('/requests', {
        method: 'POST',
        body: JSON.stringify({
          blood_group: bloodGroup,
          units: parseInt(units, 10),
          hospital_name: hospitalName.trim(),
          latitude: loc.coords.latitude,
          longitude: loc.coords.longitude,
          urgency,
        }),
      });
      // Server auto-promotes the user to is_recipient on POST /requests.
      // Refresh role flags so the Requests tab appears for previously donor-only users.
      await refresh();
      Alert.alert('Posted!', 'Donors will be notified shortly. Check My Requests for updates.', [
        {
          text: 'OK',
          onPress: () =>
            navigation.reset({
              index: 0,
              routes: [{ name: 'Main', params: { screen: 'Requests' } as never }],
            }),
        },
      ]);
    } catch (e: unknown) {
      Alert.alert('Error', e instanceof Error ? e.message : 'Failed to post request');
    } finally {
      setLoading(false);
    }
  }

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Text style={styles.title}>Request Blood</Text>

      <Text style={styles.label}>Blood Group Needed</Text>
      <View style={styles.grid}>
        {BLOOD_GROUPS.map((bg) => (
          <TouchableOpacity
            key={bg}
            style={[styles.chip, bloodGroup === bg && styles.chipSelected]}
            onPress={() => setBloodGroup(bg)}
          >
            <Text style={[styles.chipText, bloodGroup === bg && styles.chipTextSelected]}>{bg}</Text>
          </TouchableOpacity>
        ))}
      </View>

      <Text style={styles.label}>Units Required</Text>
      <TextInput style={styles.input} value={units} onChangeText={setUnits} keyboardType="number-pad" />

      <Text style={styles.label}>Hospital</Text>
      {customMode ? (
        <View>
          <TextInput
            style={styles.input}
            value={hospitalName}
            onChangeText={setHospitalName}
            placeholder="Enter hospital name"
            autoFocus
          />
          <TouchableOpacity onPress={() => { setCustomMode(false); setHospitalName(''); }}>
            <Text style={styles.linkText}>← Pick from list instead</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <TouchableOpacity style={styles.pickerButton} onPress={() => setPickerOpen(true)}>
          <Text style={[styles.pickerText, !hospitalName && styles.pickerPlaceholder]}>
            {hospitalName || 'Select hospital…'}
          </Text>
          <Text style={styles.pickerCaret}>▾</Text>
        </TouchableOpacity>
      )}

      <Text style={styles.label}>Urgency</Text>
      <View style={styles.urgencyRow}>
        {urgencies.map((u) => (
          <TouchableOpacity
            key={u.key}
            style={[styles.urgencyChip, urgency === u.key && styles.urgencyChipSelected]}
            onPress={() => setUrgency(u.key)}
          >
            <Text style={[styles.urgencyText, urgency === u.key && styles.urgencyTextSelected]}>{u.label}</Text>
          </TouchableOpacity>
        ))}
      </View>

      <TouchableOpacity style={styles.button} onPress={handlePost} disabled={loading}>
        {loading ? <ActivityIndicator color="#fff" /> : <Text style={styles.buttonText}>Post Request</Text>}
      </TouchableOpacity>

      <Modal
        visible={pickerOpen}
        animationType="slide"
        onRequestClose={() => setPickerOpen(false)}
        presentationStyle="pageSheet"
      >
        <View style={styles.modalContainer}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>Select hospital</Text>
            <TouchableOpacity onPress={() => setPickerOpen(false)}>
              <Text style={styles.linkText}>Cancel</Text>
            </TouchableOpacity>
          </View>
          <TextInput
            style={styles.searchInput}
            value={search}
            onChangeText={setSearch}
            placeholder="Search by name, city, or district…"
            autoCorrect={false}
            autoCapitalize="none"
          />
          <FlatList
            data={[CUSTOM_OPTION, ...filtered] as (string | KeralaHospital)[]}
            keyExtractor={(item, idx) =>
              typeof item === 'string' ? item : `${item.name}-${idx}`
            }
            keyboardShouldPersistTaps="handled"
            ListEmptyComponent={<Text style={styles.empty}>No hospitals match your search.</Text>}
            renderItem={({ item }) =>
              typeof item === 'string' ? (
                <TouchableOpacity style={styles.customRow} onPress={pickCustom}>
                  <Text style={styles.customText}>＋ Other / not in list — type your own</Text>
                </TouchableOpacity>
              ) : (
                <TouchableOpacity style={styles.row} onPress={() => selectHospital(item)}>
                  <Text style={styles.rowName}>{item.name}</Text>
                  <Text style={styles.rowMeta}>{item.city} · {item.district}</Text>
                </TouchableOpacity>
              )
            }
          />
        </View>
      </Modal>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 24, backgroundColor: '#fff' },
  title: { fontSize: 24, fontWeight: '700', color: '#c0392b', marginBottom: 24 },
  label: { fontSize: 14, fontWeight: '600', color: '#333', marginTop: 16, marginBottom: 6 },
  input: { borderWidth: 1, borderColor: '#ddd', borderRadius: 8, padding: 12, fontSize: 16 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { borderWidth: 2, borderColor: '#ddd', borderRadius: 8, paddingHorizontal: 14, paddingVertical: 8 },
  chipSelected: { borderColor: '#c0392b', backgroundColor: '#fff5f5' },
  chipText: { fontSize: 16, color: '#333' },
  chipTextSelected: { color: '#c0392b', fontWeight: '700' },
  pickerButton: {
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: 8,
    padding: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  pickerText: { fontSize: 16, color: '#222', flex: 1 },
  pickerPlaceholder: { color: '#aaa' },
  pickerCaret: { fontSize: 16, color: '#888' },
  linkText: { color: '#c0392b', fontSize: 14, marginTop: 6, fontWeight: '600' },
  urgencyRow: { flexDirection: 'row', gap: 8 },
  urgencyChip: { flex: 1, borderWidth: 2, borderColor: '#ddd', borderRadius: 8, padding: 10, alignItems: 'center' },
  urgencyChipSelected: { borderColor: '#c0392b', backgroundColor: '#fff5f5' },
  urgencyText: { fontSize: 14, color: '#333' },
  urgencyTextSelected: { color: '#c0392b', fontWeight: '700' },
  button: { backgroundColor: '#c0392b', padding: 16, borderRadius: 12, alignItems: 'center', marginTop: 32 },
  buttonText: { color: '#fff', fontSize: 16, fontWeight: '600' },

  modalContainer: { flex: 1, backgroundColor: '#fff' },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#eee',
  },
  modalTitle: { fontSize: 18, fontWeight: '700', color: '#c0392b' },
  searchInput: {
    margin: 16,
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: 10,
    padding: 12,
    fontSize: 15,
  },
  row: {
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#f1f1f1',
  },
  rowName: { fontSize: 15, fontWeight: '500', color: '#222' },
  rowMeta: { fontSize: 12, color: '#888', marginTop: 2 },
  customRow: {
    paddingVertical: 14,
    paddingHorizontal: 16,
    backgroundColor: '#fff5f5',
    borderBottomWidth: 1,
    borderBottomColor: '#fae0e0',
  },
  customText: { fontSize: 15, color: '#c0392b', fontWeight: '600' },
  empty: { textAlign: 'center', color: '#999', padding: 32, fontSize: 14 },
});
