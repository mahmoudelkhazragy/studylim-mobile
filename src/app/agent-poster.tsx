import type React from 'react';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, FlatList, Image, StyleSheet, View } from 'react-native';
import { WebView } from 'react-native-webview';
import { Button, Chip, Empty, Loading, SearchBar, SectionTitle, T, Tap } from '@/components/ui';
import { agencyLogoUrl, useAgentHome } from '@/lib/agentPortal';
import { track } from '@/lib/analytics';
import { useScholarships, type Scholarship } from '@/lib/catalog';
import { BRAND, brandLogo } from '@/lib/contracts';
import { isAr, t } from '@/lib/i18n';
import { colors, radius } from '@/lib/theme';

type Size = 'post' | 'story';
type Lang = 'ar' | 'en';

// The poster is drawn on a canvas inside a hidden WebView: real Arabic shaping, PNG out, no native module.
const HTML = `<!DOCTYPE html><html><body style="margin:0"><canvas id="c"></canvas><script>
function img(src){return new Promise(function(r){if(!src){r(null);return;}var i=new Image();i.crossOrigin='anonymous';i.onload=function(){r(i)};i.onerror=function(){r(null)};i.src=src;});}
function wrap(x,t,maxW){var w=String(t||'').split(/\\s+/),lines=[],cur='';for(var k=0;k<w.length;k++){var n=cur?cur+' '+w[k]:w[k];if(x.measureText(n).width>maxW&&cur){lines.push(cur);cur=w[k];}else cur=n;}if(cur)lines.push(cur);return lines;}
function rr(x,X,Y,W,H,R){x.beginPath();x.moveTo(X+R,Y);x.arcTo(X+W,Y,X+W,Y+H,R);x.arcTo(X+W,Y+H,X,Y+H,R);x.arcTo(X,Y+H,X,Y,R);x.arcTo(X,Y,X+W,Y,R);x.closePath();}
window.draw=async function(p){try{
 var W=1080,H=p.size==='story'?1920:1080,c=document.getElementById('c');c.width=W;c.height=H;var x=c.getContext('2d');
 var rtl=p.lang==='ar';x.direction=rtl?'rtl':'ltr';x.textAlign='center';
 var F='"Geeza Pro","Noto Sans Arabic","Segoe UI",Tahoma,Arial,sans-serif';
 var g=x.createLinearGradient(0,0,0,H);g.addColorStop(0,'${BRAND.teal}');g.addColorStop(1,'#004650');x.fillStyle=g;x.fillRect(0,0,W,H);
 var cover=await img(p.cover);if(cover){x.globalAlpha=0.18;var s=Math.max(W/cover.width,H/cover.height);x.drawImage(cover,(W-cover.width*s)/2,(H-cover.height*s)/2,cover.width*s,cover.height*s);x.globalAlpha=1;}
 var top=p.size==='story'?150:70;
 var logo=await img(p.logo);if(!logo&&p.brand)logo=await img(p.brand);x.fillStyle='#fff';rr(x,W/2-150,top,300,200,32);x.fill();if(logo){var lh=170,lw=logo.width*lh/logo.height;if(lw>260){lh=lh*260/lw;lw=260;}x.drawImage(logo,W/2-lw/2,top+100-lh/2,lw,lh);}
 var y=top+(p.size==='story'?330:270);
 x.fillStyle='#fff';x.font='700 '+(p.size==='story'?74:62)+'px '+F;var ls=wrap(x,p.university,W-140);for(var i=0;i<ls.length&&i<2;i++){x.fillText(ls[i],W/2,y);y+=p.size==='story'?90:76;}
 x.font='500 '+(p.size==='story'?46:40)+'px '+F;x.fillStyle='rgba(255,255,255,0.9)';var ts=wrap(x,p.title,W-160);for(var j=0;j<ts.length&&j<2;j++){x.fillText(ts[j],W/2,y+8);y+=p.size==='story'?60:52;}
 y+=p.size==='story'?70:40;
 if(p.badge){x.font='800 '+(p.size==='story'?92:80)+'px '+F;var bw=Math.min(W-160,x.measureText(p.badge).width+120),bh=p.size==='story'?150:130;x.fillStyle='${BRAND.yellow}';rr(x,W/2-bw/2,y,bw,bh,bh/2);x.fill();x.fillStyle='${BRAND.ink}';x.fillText(p.badge,W/2,y+bh*0.68);y+=bh+(p.size==='story'?60:36);}
 x.font='500 '+(p.size==='story'?40:34)+'px '+F;x.fillStyle='#fff';for(var k=0;k<p.lines.length;k++){x.fillText(p.lines[k],W/2,y);y+=p.size==='story'?58:48;}
 var bh2=p.size==='story'?300:230;x.fillStyle='#fff';x.fillRect(0,H-bh2,W,bh2);
 x.fillStyle='${BRAND.teal}';x.font='700 '+(p.size==='story'?54:46)+'px '+F;x.fillText(p.agent,W/2,H-bh2+(p.size==='story'?95:75));
 x.fillStyle='${BRAND.ink}';x.font='600 '+(p.size==='story'?48:42)+'px '+F;x.direction='ltr';x.fillText(p.phone?('WhatsApp  '+p.phone):'',W/2,H-bh2+(p.size==='story'?170:135));
 x.direction=rtl?'rtl':'ltr';x.fillStyle='#667';x.font='500 '+(p.size==='story'?32:28)+'px '+F;x.fillText(p.partner,W/2,H-(p.size==='story'?60:40));
 window.ReactNativeWebView.postMessage(JSON.stringify({png:c.toDataURL('image/png')}));
}catch(e){window.ReactNativeWebView.postMessage(JSON.stringify({error:String(e)}));}};
window.ReactNativeWebView.postMessage(JSON.stringify({ready:true}));
</script></body></html>`;

const L = {
  ar: { partner: 'شريك معتمد من StudyLim', deadline: 'آخر موعد للتقديم', off: 'منحة', from: 'بدل', apply: 'كلّمنا وقدّم مجانًا' },
  en: { partner: 'Official StudyLim partner', deadline: 'Apply by', off: 'scholarship', from: 'instead of', apply: 'Message us — applying is free' },
};

export default function AgentPoster() {
  const home = useAgentHome();
  const [q, setQ] = useState('');
  const list = useScholarships(q);
  const [pick, setPick] = useState<Scholarship | null>(null);
  const [size, setSize] = useState<Size>('post');
  const [lang, setLang] = useState<Lang>(isAr ? 'ar' : 'en');
  const [png, setPng] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [ready, setReady] = useState(false);
  const web = useRef<React.ComponentRef<typeof WebView>>(null);

  useEffect(() => {
    if (!pick || !ready) return;
    let alive = true;
    (async () => {
      setBusy(true); setPng(null);
      const a = home.data?.agent;
      const s = pick;
      const tx = L[lang];
      const uni = lang === 'ar' ? s.universities?.name || '' : s.universities?.name_en || s.universities?.name || '';
      const cur = s.currency === 'USD' ? '$' : s.currency === 'EUR' ? '€' : s.currency || '';
      const badge = s.discount_percentage ? (lang === 'ar' ? `${tx.off} ${s.discount_percentage}%` : `${s.discount_percentage}% ${tx.off}`)
        : s.discounted_price ? `${Number(s.discounted_price).toLocaleString('en-US')} ${cur}` : '';
      const lines = [
        s.discounted_price && s.discount_percentage ? `${Number(s.discounted_price).toLocaleString('en-US')} ${cur}${s.original_price ? `  (${tx.from} ${Number(s.original_price).toLocaleString('en-US')} ${cur})` : ''}` : '',
        [s.degree, s.language].filter(Boolean).join(' · '),
        s.deadline ? `${tx.deadline}: ${s.deadline.slice(0, 10)}` : '',
        tx.apply,
      ].filter(Boolean);
      const payload = { size, lang, logo: (await agencyLogoUrl(a?.logo)) || await brandLogo(), brand: await brandLogo(), cover: s.universities?.cover_image_url || s.card_image_url || null, university: uni, title: lang === 'ar' ? s.title : (s as unknown as { title_en?: string }).title_en || s.title, badge, lines, agent: a?.company || a?.name || '', phone: a?.phone || '', partner: tx.partner };
      if (alive) web.current?.injectJavaScript(`window.draw(${JSON.stringify(payload)});true;`);
    })();
    return () => { alive = false; };
  }, [pick, size, lang, ready, home.data]); // eslint-disable-line react-hooks/exhaustive-deps

  const share = async () => {
    if (!png) return;
    try {
      const f = new File(Paths.cache, `studylim-poster-${Date.now()}.png`);
      await f.write(png.replace(/^data:image\/png;base64,/, ''), { encoding: 'base64' });
      track('agent_poster_shared', { size, lang }, 'agent-poster');
      await Sharing.shareAsync(f.uri, { mimeType: 'image/png', UTI: 'public.png' });
    } catch (e) { Alert.alert(t('مشاركة'), e instanceof Error ? e.message : ''); }
  };

  return (
    <View style={{ flex: 1 }}>
      <View style={{ height: 1, opacity: 0 }}>
        <WebView ref={web} source={{ html: HTML }} originWhitelist={['*']} style={{ width: 1, height: 1 }}
          onMessage={(e: { nativeEvent: { data: string } }) => {
            try {
              const d = JSON.parse(e.nativeEvent.data) as { ready?: boolean; png?: string; error?: string };
              if (d.ready) setReady(true);
              if (d.png) { setPng(d.png); setBusy(false); }
              if (d.error) { setBusy(false); Alert.alert(t('البوستر'), d.error); }
            } catch { /* ignore */ }
          }} />
      </View>
      {!pick ? (
        <>
          <View style={{ padding: 12 }}><SearchBar value={q} onChange={setQ} placeholder={t('اختار منحة أو جامعة')} /></View>
          {list.isLoading ? <Loading /> : (
            <FlatList data={list.data || []} keyExtractor={(x) => x.id} contentContainerStyle={{ padding: 12, gap: 8 }}
              ListEmptyComponent={<Empty icon="school-outline" title={t('مفيش نتايج')} />}
              renderItem={({ item }) => (
                <Tap style={s.row} onPress={() => setPick(item)}>
                  <View style={{ flex: 1 }}>
                    <T w="semibold" numberOfLines={1}>{isAr ? item.universities?.name : item.universities?.name_en || item.universities?.name}</T>
                    <T size={12.5} color={colors.muted} numberOfLines={1}>{item.title}</T>
                  </View>
                  {item.discount_percentage ? <T w="bold" color={colors.gold}>{item.discount_percentage}%</T> : null}
                </Tap>
              )} />
          )}
        </>
      ) : (
        <View style={{ flex: 1, padding: 16, gap: 12 }}>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            <Chip label={t('بوست')} active={size === 'post'} onPress={() => setSize('post')} />
            <Chip label={t('ستوري')} active={size === 'story'} onPress={() => setSize('story')} />
            <Chip label="العربية" active={lang === 'ar'} onPress={() => setLang('ar')} />
            <Chip label="English" active={lang === 'en'} onPress={() => setLang('en')} />
          </View>
          <View style={[s.preview, { aspectRatio: size === 'story' ? 9 / 16 : 1 }]}>
            {png ? <Image source={{ uri: png }} style={{ width: '100%', height: '100%' }} resizeMode="contain" /> : <ActivityIndicator color={colors.brand} />}
          </View>
          <SectionTitle>{t('البوستر من غير أسعار الوكلاء، باسمك ورقمك.')}</SectionTitle>
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <Button title={t('مشاركة')} icon="share-social-outline" style={{ flex: 2 }} disabled={!png || busy} onPress={share} />
            <Button title={t('منحة تانية')} variant="soft" style={{ flex: 1 }} onPress={() => { setPick(null); setPng(null); }} />
          </View>
        </View>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: colors.card, borderRadius: radius.lg, padding: 12, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.border },
  preview: { alignSelf: 'center', maxHeight: '60%', width: '100%', backgroundColor: colors.card, borderRadius: radius.lg, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
});
