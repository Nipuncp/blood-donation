import React from 'react';
import { View, Text, ActivityIndicator, StyleSheet } from 'react-native';

export function BootstrapScreen() {
  return (
    <View style={styles.container}>
      <Text style={styles.brand}>BloodLink</Text>
      <ActivityIndicator size="large" color="#c0392b" style={{ marginTop: 24 }} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#fff',
    justifyContent: 'center',
    alignItems: 'center',
  },
  brand: {
    fontSize: 36,
    fontWeight: '900',
    color: '#c0392b',
  },
});
