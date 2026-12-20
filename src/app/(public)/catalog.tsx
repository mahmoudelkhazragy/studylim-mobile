import { useLocalSearchParams } from 'expo-router';
import { Catalog, type Seg } from '@/components/Catalog';

export default function PublicCatalog() {
  const p = useLocalSearchParams<{ seg?: string; topicKind?: string; topicId?: string; topicLabel?: string; q?: string }>();
  const topic = p.topicId && (p.topicKind === 'field' || p.topicKind === 'faculty') ? { kind: p.topicKind, id: p.topicId, label: p.topicLabel || '' } as const : null;
  const seg = (['programs', 'universities', 'scholarships'] as Seg[]).includes(p.seg as Seg) ? (p.seg as Seg) : undefined;
  // Remount when opened from a different shortcut on the home page.
  return <Catalog key={`${seg}-${topic?.id}-${p.q || ''}`} staff={false} initialSeg={seg} initialTopic={topic} initialSearch={p.q} />;
}
