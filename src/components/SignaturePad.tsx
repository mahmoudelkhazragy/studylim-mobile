import type React from 'react';
import { forwardRef, useImperativeHandle, useRef } from 'react';
import { View } from 'react-native';
import { WebView } from 'react-native-webview';
import { colors } from '@/lib/theme';

export interface SignaturePadRef { clear: () => void; read: () => Promise<string | null> }

const HTML = `<!DOCTYPE html><html><head><meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no">
<style>html,body{margin:0;height:100%;background:#fff;overflow:hidden;touch-action:none}canvas{width:100%;height:100%;display:block}</style></head>
<body><canvas id="c"></canvas><script>
const c=document.getElementById('c'),x=c.getContext('2d');let drawing=false,dirty=false,last=null;
function fit(){const r=window.devicePixelRatio||1;c.width=c.clientWidth*r;c.height=c.clientHeight*r;x.scale(r,r);x.lineWidth=2.4;x.lineCap='round';x.lineJoin='round';x.strokeStyle='#0b2545';}
fit();
function p(e){const t=e.touches?e.touches[0]:e;const b=c.getBoundingClientRect();return{x:t.clientX-b.left,y:t.clientY-b.top};}
function down(e){e.preventDefault();drawing=true;last=p(e);}
function move(e){if(!drawing)return;e.preventDefault();const q=p(e);x.beginPath();x.moveTo(last.x,last.y);x.lineTo(q.x,q.y);x.stroke();last=q;dirty=true;}
function up(){drawing=false;}
c.addEventListener('touchstart',down,{passive:false});c.addEventListener('touchmove',move,{passive:false});c.addEventListener('touchend',up);
c.addEventListener('mousedown',down);c.addEventListener('mousemove',move);window.addEventListener('mouseup',up);
window.clearPad=function(){x.clearRect(0,0,c.width,c.height);dirty=false;};
window.readPad=function(){window.ReactNativeWebView.postMessage(JSON.stringify({sig:dirty?c.toDataURL('image/png'):null}));};
</script></body></html>`;

/** Finger signature on a small canvas (a WebView, so it works over an OTA update). */
export const SignaturePad = forwardRef<SignaturePadRef, { height?: number }>(function SignaturePad({ height = 170 }, ref) {
  const web = useRef<React.ComponentRef<typeof WebView>>(null);
  const pending = useRef<((v: string | null) => void) | null>(null);
  useImperativeHandle(ref, () => ({
    clear: () => web.current?.injectJavaScript('window.clearPad();true;'),
    read: () => new Promise((resolve) => { pending.current = resolve; web.current?.injectJavaScript('window.readPad();true;'); setTimeout(() => { if (pending.current === resolve) { pending.current = null; resolve(null); } }, 3000); }),
  }));
  return (
    <View style={{ height, borderRadius: 12, borderWidth: 1, borderColor: colors.border, overflow: 'hidden', backgroundColor: '#fff' }}>
      <WebView
        ref={web}
        source={{ html: HTML }}
        originWhitelist={['*']}
        scrollEnabled={false}
        bounces={false}
        onMessage={(e: { nativeEvent: { data: string } }) => { try { const d = JSON.parse(e.nativeEvent.data) as { sig: string | null }; pending.current?.(d.sig); pending.current = null; } catch { /* ignore */ } }}
        style={{ backgroundColor: '#fff' }}
      />
    </View>
  );
});
