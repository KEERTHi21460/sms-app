import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { apiRequest } from '../lib/api';

type Announcement = { id: number; title: string; category: string; content: string; created_at: string };

export default function AnnouncementsScreen() {
  const router = useRouter();
  const [items, setItems] = useState<Announcement[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  async function load(refresh = false) {
    if (refresh) setRefreshing(true); else setLoading(true);
    setError('');
    try { setItems(await apiRequest<Announcement[]>('/announcements')); }
    catch (err) { setError(err instanceof Error ? err.message : 'Could not load announcements'); }
    finally { setLoading(false); setRefreshing(false); }
  }
  useEffect(() => { load(); }, []);

  return <SafeAreaView style={styles.page}>
    <View style={styles.header}><Pressable onPress={() => router.back()}><Text style={styles.back}>Back</Text></Pressable><Text style={styles.headerTitle}>Announcements</Text><Pressable onPress={() => load(true)}><Text style={styles.refresh}>Refresh</Text></Pressable></View>
    {loading ? <ActivityIndicator style={styles.loader} color="#5367c9" size="large" /> : <ScrollView contentContainerStyle={styles.content} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => load(true)} />}>
      {error ? <Text style={styles.error}>{error}</Text> : items.length === 0 ? <Text style={styles.empty}>No announcements published yet.</Text> : items.map(item => <View style={styles.card} key={item.id}><View style={styles.meta}><Text style={styles.category}>{item.category}</Text><Text style={styles.date}>{item.created_at?.slice(0, 16).replace('T', ' ')}</Text></View><Text style={styles.title}>{item.title}</Text><Text style={styles.body}>{item.content}</Text></View>)}
    </ScrollView>}
  </SafeAreaView>;
}

const styles = StyleSheet.create({ page: { flex: 1, backgroundColor: '#f5f7fb' }, header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: 18, backgroundColor: '#fff', borderBottomWidth: 1, borderBottomColor: '#e2e8f0' }, back: { color: '#5367c9', fontSize: 16 }, refresh: { color: '#5367c9', fontSize: 14, fontWeight: '700' }, headerTitle: { color: '#102a5c', fontSize: 19, fontWeight: '800' }, content: { padding: 16, gap: 14 }, loader: { marginTop: 50 }, card: { padding: 18, borderRadius: 14, backgroundColor: '#fff', elevation: 3 }, meta: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 }, category: { color: '#5367c9', fontSize: 12, fontWeight: '800', textTransform: 'uppercase' }, date: { color: '#64748b', fontSize: 11 }, title: { color: '#102a5c', fontSize: 20, fontWeight: '800', marginTop: 14 }, body: { color: '#526174', fontSize: 16, lineHeight: 24, marginTop: 8 }, error: { color: '#b42318', padding: 18, textAlign: 'center' }, empty: { color: '#64748b', padding: 24, textAlign: 'center' } });