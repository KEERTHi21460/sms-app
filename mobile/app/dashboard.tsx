import { useRouter } from 'expo-router';
import { Pressable, SafeAreaView, StyleSheet, Text, View } from 'react-native';

export default function DashboardScreen() {
  const router = useRouter();
  return (
    <SafeAreaView style={styles.page}>
      <View style={styles.content}>
        <Text style={styles.eyebrow}>STUDENT MANAGEMENT SYSTEM</Text>
        <Text style={styles.title}>Dashboard</Text>
        <Text style={styles.notice}>Everything you need in one place.</Text>

        <View style={styles.grid}>
          <Pressable style={styles.tile} onPress={() => router.push('/modules')}>
            <Text style={styles.tileTitle}>All modules</Text>
            <Text style={styles.tileText}>Students, faculty, attendance and more</Text>
          </Pressable>
          <Pressable style={styles.tile} onPress={() => router.push('/announcements')}>
            <Text style={styles.tileTitle}>Announcements</Text>
            <Text style={styles.tileText}>View campus updates</Text>
          </Pressable>
          <Pressable style={styles.tile} onPress={() => router.push('/messages')}>
            <Text style={styles.tileTitle}>Messages</Text>
            <Text style={styles.tileText}>Open your conversations</Text>
          </Pressable>
        </View>

        <Pressable style={styles.logout} onPress={() => router.replace('/')}>
          <Text style={styles.logoutText}>Sign out</Text>
        </Pressable>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: '#f5f7fb' },
  content: { flex: 1, padding: 24, paddingTop: 60 },
  eyebrow: { color: '#5367c9', fontSize: 12, fontWeight: '700', letterSpacing: 1 },
  title: { color: '#102a5c', fontSize: 36, fontWeight: '800', marginTop: 8 },
  notice: { color: '#526174', fontSize: 16, marginTop: 12 },
  grid: { flexDirection: 'row', gap: 12, marginTop: 32 },
  tile: { flex: 1, minHeight: 120, padding: 16, borderRadius: 14, backgroundColor: '#fff', elevation: 3 },
  tileTitle: { color: '#102a5c', fontSize: 17, fontWeight: '700' },
  tileText: { color: '#64748b', marginTop: 8, lineHeight: 20 },
  logout: { marginTop: 32, padding: 16, borderRadius: 10, backgroundColor: '#5367c9', alignItems: 'center' },
  logoutText: { color: '#fff', fontSize: 16, fontWeight: '700' },
});