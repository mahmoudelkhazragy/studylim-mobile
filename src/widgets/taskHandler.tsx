import type { WidgetTaskHandlerProps } from 'react-native-android-widget';
import { InboxWidget } from './InboxWidget';
import { loadSummary } from './summary';

export async function widgetTaskHandler(props: WidgetTaskHandlerProps) {
  if (props.widgetAction === 'WIDGET_DELETED') return;
  // Draw the cached numbers at once, then refresh from the server.
  props.renderWidget(<InboxWidget s={await loadSummary(false)} />);
  props.renderWidget(<InboxWidget s={await loadSummary(true)} />);
}
