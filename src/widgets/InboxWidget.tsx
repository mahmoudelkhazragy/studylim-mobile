import { FlexWidget, TextWidget } from 'react-native-android-widget';
import type { WidgetSummary } from './summary';

const TEAL = '#006E7B';
const YELLOW = '#FDCA15';

function Stat({ n, label, uri }: { n: number; label: string; uri: string }) {
  return (
    <FlexWidget clickAction="OPEN_URI" clickActionData={{ uri }} style={{ flex: 1, height: 'match_parent', alignItems: 'center', justifyContent: 'center', backgroundColor: '#FFFFFF22', borderRadius: 14, marginHorizontal: 4 }}>
      <TextWidget text={String(n)} style={{ fontSize: 30, fontWeight: 'bold', color: n > 0 ? YELLOW : '#FFFFFF' }} />
      <TextWidget text={label} style={{ fontSize: 12, color: '#FFFFFF' }} />
    </FlexWidget>
  );
}

/** Android home-screen widget: what needs attention right now. */
export function InboxWidget({ s }: { s: WidgetSummary }) {
  const time = s.at ? new Date(s.at).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }) : '';
  return (
    <FlexWidget clickAction="OPEN_APP" style={{ height: 'match_parent', width: 'match_parent', backgroundColor: TEAL, borderRadius: 22, padding: 10, flexDirection: 'column' }}>
      <FlexWidget style={{ width: 'match_parent', flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 }}>
        <TextWidget text="StudyLim" style={{ fontSize: 14, fontWeight: 'bold', color: '#FFFFFF' }} />
        <TextWidget text={time} style={{ fontSize: 11, color: '#FFFFFFAA' }} />
      </FlexWidget>
      {s.role === 'staff' ? (
        <FlexWidget style={{ flex: 1, width: 'match_parent', flexDirection: 'row' }}>
          <Stat n={s.unread ?? 0} label="مستنية رد" uri="studylim:///?tab=unread" />
          <Stat n={s.mine ?? 0} label="محادثاتي" uri="studylim:///?tab=mine" />
          <Stat n={s.tasks ?? 0} label="متابعات النهارده" uri="studylim:///tasks" />
        </FlexWidget>
      ) : s.role === 'agent' ? (
        <FlexWidget style={{ flex: 1, width: 'match_parent', flexDirection: 'row' }}>
          <Stat n={s.active ?? 0} label="طلبات شغالة" uri="studylim:///students" />
          <Stat n={s.missing ?? 0} label="مستندات ناقصة" uri="studylim:///" />
          <Stat n={s.accepted ?? 0} label="قبول" uri="studylim:///" />
        </FlexWidget>
      ) : (
        <FlexWidget style={{ flex: 1, width: 'match_parent', alignItems: 'center', justifyContent: 'center' }}>
          <TextWidget text="سجّل دخول في التطبيق" style={{ fontSize: 14, color: '#FFFFFF' }} />
        </FlexWidget>
      )}
    </FlexWidget>
  );
}
