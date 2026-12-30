import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { File } from 'expo-file-system';
import { useAuth } from './auth';
import type { PickedFile } from './pickFile';
import type { CaseStage, PaperStatus, ServiceStatus } from './shared/afterSales';
import { supabase } from './supabase';

/* Students after payment: the registration station of the website, on the phone. Every change goes through the same database
 * functions, which check the right and keep the log. */

export interface AgencyPaper { label_ar: string; label_en: string | null; label_tr: string | null; required: boolean; status: PaperStatus; reason: string | null }
export interface AgencyService { code: string; name_ar: string; status: ServiceStatus; due_date: string | null; appointment_at: string | null; appointment_place: string | null; note: string | null; papers: AgencyPaper[] }
export interface AfterSalesData { stage: CaseStage; services: AgencyService[] }

export interface StationRow {
  id: string; application_id: string; application_number: string | null; student_name: string | null; student_phone: string | null; agency: string | null; university: string | null; program: string | null;
  stage: CaseStage; days_in_stage: number; responsible: string | null; target_date: string | null; services: number; services_done: number; papers_missing: number; late: boolean; total: number;
}
export interface StationItem { id: string; status: PaperStatus; reason: string | null; document_id: string | null; requirement: { label_ar: string; is_required: boolean; sort_order: number; doc_type: string | null } }
export interface StationService { id: string; status: ServiceStatus; assigned_to: string | null; due_date: string | null; appointment_at: string | null; appointment_place: string | null; student_note: string | null; service: { name_ar: string; sort_order: number; review_status: string }; items: StationItem[] }
export interface StationOrder { id: string; price: number; currency: string; paid: number; status: string; package: { name_ar: string } | null }
export interface StationCase {
  id: string; application_id: string; stage: CaseStage; responsible_id: string | null; target_date: string | null; arrival_date: string | null; last_contact_at: string | null;
  application: { id: string; agent_id: string | null; application_number: string | null; student: { id: string; name: string; phone: string | null } | null; university: { name: string } | null; program: { name: string } | null } | null;
  services: StationService[]; orders: StationOrder[];
}
export interface StationEvent { id: string; kind: string; from_value: string | null; to_value: string | null; note: string | null; actor_id: string | null; created_at: string }

const rpc = async <T,>(fn: string, args?: Record<string, unknown>): Promise<T> => { const { data, error } = await supabase.rpc(fn, args); if (error) throw error; return data as T; };

/** Whether this person works in the station at all: decides if the menu shows it. */
export function useStationRight() {
  const { userId } = useAuth();
  return useQuery({ queryKey: ['station-right', userId], enabled: !!userId, staleTime: 30 * 60_000, queryFn: () => rpc<boolean>('after_sales_can', { p_action: 'view' }) });
}
export const useStationNumbers = () => useQuery({ queryKey: ['station', 'numbers'], queryFn: () => rpc<Record<string, number>>('after_sales_numbers') });
export function useStationRows(f: { stage: CaseStage | null; search: string; mine: boolean; late: boolean }) {
  return useQuery({ queryKey: ['station', 'rows', f], queryFn: () => rpc<StationRow[]>('after_sales_board', { p_stage: f.stage, p_search: f.search.trim() || null, p_mine: f.mine, p_late: f.late, p_limit: 200, p_offset: 0 }) });
}
export function useStationCase(id: string) {
  return useQuery({
    queryKey: ['station', 'case', id], enabled: !!id,
    queryFn: async (): Promise<StationCase | null> => {
      const { data, error } = await supabase.from('after_sales_cases').select(`id,application_id,stage,responsible_id,target_date,arrival_date,last_contact_at, application:agent_applications(id,agent_id,application_number,student:agent_students(id,name,phone),university:universities(name),program:majors(name)),
        services:after_sales_case_services(id,status,assigned_to,due_date,appointment_at,appointment_place,student_note, service:after_sales_services(name_ar,sort_order,review_status), items:after_sales_items(id,status,reason,document_id,requirement:after_sales_requirements(label_ar,is_required,sort_order,doc_type))),
        orders:after_sales_orders(id,price,currency,paid,status,package:after_sales_packages(name_ar))`).eq('id', id).maybeSingle();
      if (error) throw error;
      const c = data as unknown as StationCase | null;
      c?.services.sort((a, b) => a.service.sort_order - b.service.sort_order);
      c?.services.forEach((s) => s.items.sort((a, b) => a.requirement.sort_order - b.requirement.sort_order));
      return c;
    },
  });
}
export function useStationEvents(id: string) {
  return useQuery({ queryKey: ['station', 'events', id], enabled: !!id, queryFn: async () => { const { data, error } = await supabase.from('after_sales_events').select('id,kind,from_value,to_value,note,actor_id,created_at').eq('case_id', id).order('created_at', { ascending: false }).limit(60); if (error) throw error; return data as StationEvent[]; } });
}
/** Everyone on the team (not only those who own leads): the registration employees are here too. */
export function useAllStaff() {
  return useQuery({
    queryKey: ['all-staff'], staleTime: 30 * 60_000,
    queryFn: async () => {
      const ids = [...new Set((await rpc<{ user_id: string }[] | null>('role_holders', { _roles: null }) || []).map((x) => x.user_id))];
      if (!ids.length) return [];
      const { data, error } = await supabase.from('user_profiles').select('user_id, full_name').in('user_id', ids); if (error) throw error;
      return (data as { user_id: string; full_name: string | null }[]).map((p) => ({ id: p.user_id, name: p.full_name || '—' })).sort((a, b) => a.name.localeCompare(b.name, 'ar'));
    },
  });
}
export function useStationDo() {
  const qc = useQueryClient();
  return useMutation({ mutationFn: ([fn, args]: [string, Record<string, unknown>]) => rpc(fn, args), onSuccess: () => { qc.invalidateQueries({ queryKey: ['station'] }); } });
}
/** The number a person types is the application's number; the file opens (or the one already open is returned). */
export function useOpenCase() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (v: { number?: string; applicationId?: string }) => {
      let id = v.applicationId;
      if (!id) { const { data, error } = await supabase.from('agent_applications').select('id').eq('application_number', (v.number || '').trim().toUpperCase()).maybeSingle(); if (error) throw error; id = (data as { id: string } | null)?.id; }
      if (!id) throw new Error('مفيش طلب بالرقم ده.');
      return rpc<string>('after_sales_open', { p_application: id });
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['station'] }); },
  });
}
/** Saves the picture or PDF among the student's own papers, then ties it to the paper the service asks for. */
export function useUploadStationPaper(c: StationCase | null | undefined) {
  const qc = useQueryClient(); const { userId } = useAuth();
  return useMutation({
    mutationFn: async ({ item, file }: { item: StationItem; file: PickedFile }) => {
      const student = c?.application?.student?.id; if (!student || !c?.application) throw new Error('الملف مش مكتمل');
      const bytes = await new File(file.uri).arrayBuffer();
      if (!bytes.byteLength) throw new Error('الملف فاضي'); if (bytes.byteLength > 15 * 1024 * 1024) throw new Error('الملف أكبر من 15 ميجا');
      const path = `application/${c.application.id}/${Date.now()}_${file.name.replace(/[^\w.-]+/g, '_').slice(-80)}`;
      const up = await supabase.storage.from('deal-documents').upload(path, bytes, { contentType: file.mimeType || 'application/pdf', upsert: false }); if (up.error) throw up.error;
      const { data, error } = await supabase.from('student_documents').insert({ student_id: student, agent_id: c.application.agent_id, doc_type: item.requirement.doc_type || 'other', file_name: file.name, file_url: supabase.storage.from('deal-documents').getPublicUrl(path).data.publicUrl, file_size: bytes.byteLength, mime_type: file.mimeType || 'application/pdf', status: 'pending', uploaded_by: userId, scope: 'student', is_current: true }).select('id').single();
      if (error) { await supabase.storage.from('deal-documents').remove([path]); throw error; }
      await rpc('after_sales_item', { p_id: item.id, p_status: 'received', p_document: (data as { id: string }).id });
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['station'] }); },
  });
}
/** What the agency reads about its own student after acceptance. */
export function useAgencyAfterSales(applicationId: string) {
  return useQuery({ queryKey: ['agency-after-sales', applicationId], enabled: !!applicationId, retry: 1, queryFn: () => rpc<AfterSalesData | null>('agency_after_sales', { p_application: applicationId }) });
}

/* ───────── The manager's day ───────── */
export interface DaySide { leads: number; applications: number; accepted: number; paid: number; registered: number; replies: number; money: Record<string, number> }
export interface DayBoard { days: number; now: DaySide; before: DaySide; waiting: Record<string, number>; staff: { name: string; waiting: number; overdue: number; replies: number; tasks_done: number; leads: number; steps: number }[]; agencies: { id: string; name: string; applications: number; paid: number }[] }
/** Only the general manager reads the day board; the menu asks first. */
export function useIsManager() { const { userId } = useAuth(); return useQuery({ queryKey: ['is-manager', userId], enabled: !!userId, staleTime: 30 * 60_000, queryFn: () => rpc<boolean>('is_admin') }); }
export const useDayBoard = (days: number) => useQuery({ queryKey: ['day-board', days], refetchInterval: 120_000, queryFn: () => rpc<DayBoard>('day_board', { p_days: days }) });

/* ───────── Dates (Istanbul, no daylight saving) ───────── */
export const istToday = (now = Date.now()) => new Date(now + 3 * 3600_000).toISOString().slice(0, 10);
export const istStamp = (day: string, time: string) => `${day}T${time}:00+03:00`;
/** The weeks of a month as YYYY-MM-DD, Saturday first; '' where another month's day would stand. */
export function monthDays(month: string): string[] {
  const [y, m] = month.split('-').map(Number);
  const lead = (new Date(Date.UTC(y, m - 1, 1)).getUTCDay() + 1) % 7, count = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return [...Array<string>(lead).fill(''), ...Array.from({ length: count }, (_, i) => `${month}-${String(i + 1).padStart(2, '0')}`)];
}
export const shiftMonth = (month: string, by: number) => { const [y, m] = month.split('-').map(Number); return new Date(Date.UTC(y, m - 1 + by, 1)).toISOString().slice(0, 7); };
