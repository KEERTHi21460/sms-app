import { useRouter } from 'expo-router';
import type { ReactNode } from 'react';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, RefreshControl, SafeAreaView, ScrollView, StyleSheet, Text, View } from 'react-native';
import { apiRequest } from '../lib/api';

type Row = Record<string, unknown>;
const modules = [
  { key: 'users', title: 'User management', endpoint: '/admin/users', fields: ['username', 'full_name', 'email', 'role'] },
  { key: 'students', title: 'Students', endpoint: '/students', fields: ['roll_number', 'full_name', 'department', 'section'] },
  { key: 'faculty', title: 'Faculty', endpoint: '/faculty', fields: ['faculty_id', 'full_name', 'department', 'email'] },
  { key: 'departments', title: 'Departments', endpoint: '/departments', fields: ['dept_code', 'dept_name'] },
  { key: 'attendance', title: 'Attendance reports', endpoint: '/attendance/report', fields: ['date', 'total', 'present', 'absent'] },
] as const;

export default function ModulesScreen() {
  const router = useRouter();
  const [data, setData] = useState<Record<string, Row[]>>({});
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  async function load(refresh = false) {
    if (refresh) setRefreshing(true); else setLoading(true);
    setError('');
    try {
      const results = await Promise.all(modules.map(async item => [item.key, await apiRequest<unknown>(item.endpoint)] as const));
      const next: Record<string, Row[]> = {};
      results.forEach(([key, value]) => { next[key] = Array.isArray(value) ? value as Row[] : (Array.isArray((value as { rows?: unknown[] })?.rows) ? (value as { rows: Row[] }).rows : []); });
      setData(next);
    } catch (err) { setError(err instanceof Error ? err.message : 'Could not load application modules'); }
    finally { setLoading(false); setRefreshing(false); }
  }
  useEffect(() => { load(); }, []);

  return <SafeAreaView style={styles.page}><View style={styles.header}><Pressable onPress={() => router.back()}><Text style={styles.back}>Back</Text></Pressable><Text style={styles.headerTitle}>All modules</Text><Pressable onPress={() => load(true)}><Text style={styles.refresh}>Refresh</Text></Pressable></View>
    {loading ? <ActivityIndicator style={styles.loader} size="large" color="#5367c9" /> : <ScrollView contentContainerStyle={styles.content} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => load(true)} />}>
      {error ? <Text style={styles.error}>{error}</Text> : null}
      <ModuleSection title="Dashboard" onPress={() => router.replace('/dashboard')}><Text style={styles.summary}>Your role dashboard and daily summary are available here.</Text></ModuleSection>
      {modules.map(item => <ModuleSection key={item.key} title={`${item.title} (${data[item.key]?.length || 0})`} onPress={() => item.key === 'attendance' ? router.push('/attendance') : undefined}>
        {(data[item.key] || []).slice(0, 8).map((row, index) => <View style={styles.row} key={`${item.key}-${index}`}>{item.fields.map(field => row[field] !== undefined && <Text style={styles.cell} key={field}>{String(row[field] ?? '')}</Text>)}</View>)}
        {!data[item.key]?.length && <Text style={styles.empty}>No records available.</Text>}
      </ModuleSection>)}
      <ModuleSection title="Communication"><View style={styles.links}><Pressable onPress={() => router.push('/announcements')}><Text style={styles.link}>Announcements</Text></Pressable><Pressable onPress={() => router.push('/messages')}><Text style={styles.link}>Messages</Text></Pressable></View></ModuleSection>
      <ModuleSection title="Profile"><Pressable onPress={() => router.push('/profile')}><Text style={styles.link}>Open my profile</Text></Pressable></ModuleSection>
    </ScrollView>}
  </SafeAreaView>;
}

function ModuleSection({ title, children, onPress }: { title: string; children: React.ReactNode; onPress?: () => void }) { return <View style={styles.section}><View style={styles.sectionHeader}><Text style={styles.sectionTitle}>{title}</Text>{onPress && <Pressable onPress={onPress}><Text style={styles.link}>Open</Text></Pressable>}</View>{children}</View>; }

const styles = StyleSheet.create({ page: { flex: 1, backgroundColor: '#f5f7fb' }, header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: 18, backgroundColor: '#fff', borderBottomWidth: 1, borderBottomColor: '#e2e8f0' }, back: { color: '#5367c9', fontSize: 16 }, refresh: { color: '#5367c9', fontWeight: '700' }, headerTitle: { color: '#102a5c', fontSize: 19, fontWeight: '800' }, loader: { marginTop: 50 }, content: { padding: 16, gap: 14 }, section: { backgroundColor: '#fff', borderRadius: 14, padding: 16, elevation: 2 }, sectionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }, sectionTitle: { color: '#102a5c', fontSize: 19, fontWeight: '800' }, row: { paddingVertical: 10, borderTopWidth: 1, borderTopColor: '#eef2f7' }, cell: { color: '#526174', lineHeight: 21 }, summary: { color: '#64748b', lineHeight: 22 }, link: { color: '#5367c9', fontWeight: '700', paddingVertical: 4 }, links: { flexDirection: 'row', justifyContent: 'space-between' }, empty: { color: '#64748b', paddingVertical: 6 }, error: { color: '#b42318', paddingVertical: 8 } });