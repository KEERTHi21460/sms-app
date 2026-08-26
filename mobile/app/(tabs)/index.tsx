import Constants from 'expo-constants';
import { useState } from 'react';
import { ActivityIndicator, SafeAreaView, StyleSheet, Text, View } from 'react-native';
import { WebView } from 'react-native-webview';

const host = Constants.expoConfig?.hostUri?.split(':')[0] || '127.0.0.1';
const webUrl = process.env.EXPO_PUBLIC_WEB_URL || 'https://sms-app-keerthi21460.onrender.com';

export default function WebApplication() {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <SafeAreaView style={styles.errorPage}>
        <Text style={styles.title}>Cannot load Student Management System</Text>
        <Text style={styles.help}>Check your internet connection and reload the application.</Text>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.page}>
      <WebView
        style={styles.webView}
        source={{ uri: webUrl }}
        onError={() => setFailed(true)}
        startInLoadingState
        renderLoading={() => <View style={styles.loading}><ActivityIndicator size="large" color="#5367c9" /><Text style={styles.help}>Loading application...</Text></View>}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: '#fff' },
  webView: { flex: 1 },
  loading: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  errorPage: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 28, backgroundColor: '#f5f7fb' },
  title: { color: '#102a5c', textAlign: 'center', fontSize: 20, fontWeight: '800' },
  help: { color: '#64748b', textAlign: 'center', marginTop: 12, lineHeight: 22 },
});