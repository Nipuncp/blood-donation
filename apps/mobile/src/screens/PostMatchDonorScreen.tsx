import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Linking } from 'react-native';
import { useRoute, useNavigation, RouteProp } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../navigation';

type Route = RouteProp<RootStackParamList, 'PostMatchDonor'>;
type Nav = NativeStackNavigationProp<RootStackParamList, 'PostMatchDonor'>;

export function PostMatchDonorScreen() {
  const { params } = useRoute<Route>();
  const navigation = useNavigation<Nav>();

  return (
    <View style={styles.container}>
      <Text style={styles.emoji}>🩸</Text>
      <Text style={styles.title}>You're matched!</Text>
      <Text style={styles.subtitle}>Contact the recipient to coordinate donation.</Text>

      <View style={styles.infoCard}>
        <Text style={styles.infoLabel}>Hospital</Text>
        <Text style={styles.infoValue}>{params.hospitalName}</Text>
      </View>

      <View style={styles.infoCard}>
        <Text style={styles.infoLabel}>Recipient Name</Text>
        <Text style={styles.infoValue}>{params.donorName}</Text>
      </View>

      <View style={styles.infoCard}>
        <Text style={styles.infoLabel}>Phone</Text>
        <Text style={styles.infoValue}>{params.donorPhone}</Text>
      </View>

      <View style={styles.contactRow}>
        <TouchableOpacity
          style={[styles.contactBtn, { backgroundColor: '#27ae60' }]}
          onPress={() => Linking.openURL(`tel:${params.donorPhone}`)}
        >
          <Text style={styles.contactIcon}>📞</Text>
          <Text style={styles.contactLabel}>Call</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.contactBtn, { backgroundColor: '#25D366' }]}
          onPress={() => Linking.openURL(`https://wa.me/${params.donorPhone.replace(/\D/g, '')}`)}
        >
          <Text style={styles.contactIcon}>💬</Text>
          <Text style={styles.contactLabel}>WhatsApp</Text>
        </TouchableOpacity>
      </View>

      <TouchableOpacity
        style={styles.button}
        onPress={() => navigation.navigate('DonationComplete', { requestId: params.requestId })}
      >
        <Text style={styles.buttonText}>Mark Donation Complete</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 24, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center' },
  emoji: { fontSize: 64, marginBottom: 16 },
  title: { fontSize: 28, fontWeight: '800', color: '#c0392b', marginBottom: 8 },
  subtitle: { fontSize: 16, color: '#555', marginBottom: 32, textAlign: 'center' },
  infoCard: { width: '100%', backgroundColor: '#fff5f5', borderRadius: 10, padding: 14, marginBottom: 12 },
  infoLabel: { fontSize: 12, color: '#999', fontWeight: '600', textTransform: 'uppercase' },
  infoValue: { fontSize: 18, color: '#333', fontWeight: '500', marginTop: 2 },
  phone: { color: '#c0392b', textDecorationLine: 'underline' },
  contactRow: { flexDirection: 'row', gap: 10, marginTop: 16, width: '100%' },
  contactBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 12,
    borderRadius: 8,
  },
  contactIcon: { fontSize: 16 },
  contactLabel: { color: '#fff', fontWeight: '700', fontSize: 14 },
  button: { backgroundColor: '#27ae60', padding: 16, borderRadius: 12, alignItems: 'center', marginTop: 24, width: '100%' },
  buttonText: { color: '#fff', fontSize: 16, fontWeight: '600' },
});
