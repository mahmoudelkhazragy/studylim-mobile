import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Asset } from 'expo-asset';
import { File } from 'expo-file-system';
import * as Print from 'expo-print';
import { supabase } from './supabase';
import { track } from './analytics';
import { t } from './i18n';

/* ───────── StudyLim brand (logo bundled in assets/brand) ───────── */

export const BRAND = { teal: '#006E7B', yellow: '#FDCA15', ink: '#0F2A33' };
let LOGO: string | null = null;
/** The StudyLim logo as a data URI, for PDFs and posters. */
export async function brandLogo(): Promise<string> {
  if (LOGO) return LOGO;
  const a = Asset.fromModule(require('../../assets/brand/studylim-logo.png'));
  await a.downloadAsync();
  LOGO = `data:image/png;base64,${await new File(a.localUri || a.uri).base64()}`;
  return LOGO;
}

/* ───────── Agency contracts ───────── */

export interface ContractTemplate { id: string; key: string; title: string; subtitle: string | null; language: string; body: string; company: Record<string, string>; valid_until: string | null }
export interface AgentContract { id: string; number: string | null; status: string; template: string | null; start: string | null; end: string | null; file: string | null; name: string | null; at: string }
export interface ContractsData { is_owner: boolean; agency: { name: string; email: string | null; address: string | null; tax: unknown; country: string | null }; templates: ContractTemplate[]; contracts: AgentContract[] }

export function useAgentContracts() {
  return useQuery({
    queryKey: ['agent-contracts'],
    queryFn: async () => {
      const { data, error } = await supabase.rpc('app_agent_contracts');
      if (error) throw error;
      return data as ContractsData;
    },
  });
}

export interface SignFields { agency_legal_name: string; agency_address: string; agency_tax: string; agency_email: string; signer_name: string; signer_title: string }

const esc = (v: unknown) => String(v ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c] as string));

/** Tiny markdown → HTML for the contract bodies (headings, bold, tables, paragraphs). */
export function mdToHtml(md: string) {
  const out: string[] = [];
  const lines = md.split('\n');
  for (let i = 0; i < lines.length; i++) {
    const l = lines[i].trim();
    if (!l) continue;
    if (l.startsWith('# ')) { out.push(`<h2>${inline(l.slice(2))}</h2>`); continue; }
    if (l.startsWith('|')) {
      const rows: string[][] = [];
      while (i < lines.length && lines[i].trim().startsWith('|')) {
        const cells = lines[i].trim().replace(/^\||\|$/g, '').split('|').map((c) => c.trim());
        if (!cells.every((c) => /^-*$/.test(c))) rows.push(cells);
        i++;
      }
      i--;
      out.push(`<table>${rows.filter((r) => r.some(Boolean)).map((r) => `<tr>${r.map((c) => `<td>${inline(c)}</td>`).join('')}</tr>`).join('')}</table>`);
      continue;
    }
    out.push(`<p>${inline(l)}</p>`);
  }
  return out.join('\n');
}
function inline(s: string) { return esc(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>'); }

export function fillTemplate(body: string, values: Record<string, string>) {
  return body.replace(/\{\{(\w+)\}\}/g, (_, k: string) => (values[k] && values[k].trim() ? values[k].trim() : '—'));
}

export async function contractHtml(tpl: ContractTemplate, f: SignFields, signature: string | null, signedAt: Date) {
  const logo = await brandLogo();
  const body = mdToHtml(fillTemplate(tpl.body, { ...tpl.company, ...f }));
  const date = signedAt.toISOString().slice(0, 10);
  const rtl = tpl.language === 'ar' || tpl.language === 'fa';
  return `<!DOCTYPE html><html dir="${rtl ? 'rtl' : 'ltr'}" lang="${esc(tpl.language)}"><head><meta charset="utf-8"><style>
    @page{margin:22mm 18mm}
    body{font-family:-apple-system,"Geeza Pro","Noto Naskh Arabic",Tahoma,Arial,sans-serif;color:${BRAND.ink};font-size:11.5pt;line-height:1.75}
    .head{display:flex;align-items:center;justify-content:space-between;border-bottom:3px solid ${BRAND.teal};padding-bottom:10px;margin-bottom:14px}
    .head img{height:70px} h1{font-size:17pt;color:${BRAND.teal};margin:0} .sub{color:#555;font-size:10.5pt}
    h2{font-size:12.5pt;color:${BRAND.teal};margin:16px 0 4px} p{margin:4px 0;text-align:justify}
    table{border-collapse:collapse;width:100%;margin:6px 0} td{border:1px solid #ccd;padding:6px 8px}
    tr:first-child td{background:#eef6f7;font-weight:600}
    .meta{font-size:10pt;color:#555;margin:6px 0 10px} .sig{display:flex;gap:24px;margin-top:26px}
    .box{flex:1;border:1px solid #ccd;border-radius:8px;padding:10px;min-height:120px} .box img{max-height:80px;max-width:100%}
    .foot{margin-top:18px;font-size:9pt;color:#777;border-top:1px solid #dde;padding-top:6px}
  </style></head><body>
    <div class="head"><div><h1>${esc(tpl.title)}</h1><div class="sub">${esc(tpl.subtitle || '')}</div></div><img src="${logo}"/></div>
    <div class="meta">تاريخ السريان: ${date} — مرجع الاتفاقية: يُحدَّد عند اعتماد StudyLim</div>
    ${body}
    <h2>التوقيعات</h2>
    <div class="sig">
      <div class="box"><b>عن StudyLim</b><br/>التوقيع: ________________<br/>الاسم والصفة: ________________<br/>التاريخ: ________________</div>
      <div class="box"><b>عن الوكالة</b><br/>${signature ? `<img src="${signature}"/><br/>` : ''}الاسم والصفة: ${esc(f.signer_name)} — ${esc(f.signer_title)}<br/>التاريخ: ${date}</div>
    </div>
    <div class="foot">وُقّعت إلكترونيًا من تطبيق StudyLim للوكلاء بتاريخ ${esc(signedAt.toISOString().replace('T', ' ').slice(0, 16))} UTC. İNGAZ DANIŞMANLIK İÇ VE DIŞ TİCARET LTD. ŞTİ. · studylim.com</div>
  </body></html>`;
}

export function useSignContract() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ agentId, tpl, fields, signature }: { agentId: string; tpl: ContractTemplate; fields: SignFields; signature: string }) => {
      const signedAt = new Date();
      const html = await contractHtml(tpl, fields, signature, signedAt);
      const { uri } = await Print.printToFileAsync({ html });
      const bytes = await new File(uri).arrayBuffer();
      const path = `${agentId}/contracts/${tpl.key}-${signedAt.getTime()}.pdf`;
      const { error: upErr } = await supabase.storage.from('agent-documents').upload(path, bytes, { contentType: 'application/pdf', upsert: false });
      if (upErr) throw upErr;
      const { data, error } = await supabase.rpc('app_agent_contract_sign', { p_template: tpl.id, p_fields: fields, p_file: path });
      if (error) {
        if (/already_signed/.test(error.message)) throw new Error(t('العقد ده متوقّع بالفعل ومستني اعتماد StudyLim.'));
        throw error;
      }
      track('agent_contract_signed', { key: tpl.key }, 'agent-contract');
      return data as { id: string; number: string };
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['agent-contracts'] }); qc.invalidateQueries({ queryKey: ['agent-home'] }); },
  });
}

export async function contractUrl(path: string) {
  const { data, error } = await supabase.storage.from('agent-documents').createSignedUrl(path, 600);
  if (error || !data?.signedUrl) throw new Error(error?.message || t('تعذر فتح الملف'));
  return data.signedUrl;
}

/* Staff side: an agency's contracts, approve or send back. */
export function useStaffAgentContracts(agentId: string) {
  return useQuery({
    queryKey: ['staff-agent-contracts', agentId],
    enabled: !!agentId,
    queryFn: async () => {
      const { data, error } = await supabase.rpc('app_agent_contracts_for_staff', { p_agent: agentId });
      if (error) throw error;
      return (data || []) as AgentContract[];
    },
  });
}
export function useReviewContract(agentId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, approve, note }: { id: string; approve: boolean; note?: string }) => {
      const { error } = await supabase.rpc('app_agent_contract_review', { p_contract: id, p_approve: approve, p_note: note || null });
      if (error) throw error;
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['staff-agent-contracts', agentId] }); qc.invalidateQueries({ queryKey: ['agent', agentId] }); },
  });
}
