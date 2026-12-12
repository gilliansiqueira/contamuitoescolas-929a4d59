// Srta Lolli: puxa pedidos da Olist/Tiny (API V3) para lolli_sales, de hora em hora e pelo botão "Sincronizar agora".
// Usa a autorização da Olist já cadastrada em erp_connections (mesmo fluxo do olist-sync), sem ligar o envio.
// Cada rodada que grava algo cria um lolli_import_batches (source_kind 'olist_sync') — rastreio e exclusão em cascata.
import { createClient } from 'npm:@supabase/supabase-js@2';
import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors';
import { z } from 'npm:zod@3.23.8';
import { pedidoToRows, pedidosParaLer, situacaoLabel } from './map.ts';

const API = 'https://api.tiny.com.br/public-api/v3';
const AUTH = 'https://accounts.tiny.com.br/realms/tiny/protocol/openid-connect';
const URL_ = Deno.env.get('SUPABASE_URL')!;
const admin = createClient(URL_, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
const BUDGET_MS = 110_000;
const MAX_LEITURAS = 200;
const SOURCE_FILE = 'Olist API (sincronização automática)';

// deno-lint-ignore no-explicit-any
async function accessToken(conn: any): Promise<string> {
  const { data, error } = await admin.rpc('erp_get_secrets', { _conn: conn.id });
  if (error) throw error;
  const s = (data ?? [])[0] ?? {};
  if (!s.client_id || !s.client_secret || !s.refresh_token) throw new Error('Autorize a Olist da Srta Lolli (Fluxo Bancário › Olist).');
  const r = await fetch(`${AUTH}/token`, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ grant_type: 'refresh_token', client_id: s.client_id, client_secret: s.client_secret, refresh_token: s.refresh_token }) });
  const t = await r.text();
  if (!r.ok) {
    await admin.from('erp_connections').update({ authorized: false, last_error: `Autorização expirada (${r.status})` }).eq('id', conn.id);
    throw new Error('A autorização da Olist expirou: autorize de novo em Fluxo Bancário › Olist.');
  }
  const tok = JSON.parse(t);
  await admin.rpc('erp_set_secret', { _conn: conn.id, _field: 'refresh_token', _value: tok.refresh_token });
  return tok.access_token;
}

async function olist(token: string, path: string) {
  let r!: Response;
  for (let i = 0; i < 5; i++) {
    r = await fetch(`${API}${path}`, { headers: { Authorization: `Bearer ${token}`, Accept: 'application/json' } });
    if (r.status !== 429 || i === 4) break;
    await r.text(); await new Promise(res => setTimeout(res, 3000 * (i + 1)));
  }
  const t = await r.text();
  if (!r.ok) throw new Error(`Olist respondeu ${r.status} em ${path.split('?')[0]}: ${t.slice(0, 200)}`);
  await new Promise(res => setTimeout(res, 250));
  return t ? JSON.parse(t) : null;
}

const ymd = (d: Date) => d.toISOString().slice(0, 10);

// deno-lint-ignore no-explicit-any
async function pageAll<T>(fn: (from: number) => Promise<{ data: T[] | null; error: any }>): Promise<T[]> {
  const out: T[] = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await fn(from);
    if (error) throw error;
    out.push(...(data ?? []));
    if (!data || data.length < 1000) return out;
  }
}

async function syncSchool(schoolId: string, origem: string) {
  const started = Date.now();
  await admin.from('lolli_sync_runs').update({ status: 'erro', finished_at: new Date().toISOString(), erro: 'Rodada interrompida.' })
    .eq('school_id', schoolId).eq('status', 'processando').lt('started_at', new Date(Date.now() - 10 * 60_000).toISOString());
  const { data: busy } = await admin.from('lolli_sync_runs').select('id').eq('school_id', schoolId).eq('status', 'processando').limit(1);
  if (busy?.length) return { erro: 'Já existe uma sincronização em andamento.' };
  const { data: run } = await admin.from('lolli_sync_runs').insert({ school_id: schoolId, origem }).select('id').single();
  let novos = 0, atualizados = 0, restantes = 0, batchId: string | null = null;
  try {
    const { data: conn } = await admin.from('erp_connections').select('*').eq('school_id', schoolId).maybeSingle();
    if (!conn?.authorized) throw new Error('A Olist da Srta Lolli ainda não está autorizada (Fluxo Bancário › Olist).');
    const token = await accessToken(conn);

    // Janela: do 1º dia do mês anterior até hoje (como no projeto de origem).
    const hoje = new Date(Date.now() - 3 * 3600_000);
    const ini = new Date(Date.UTC(hoje.getUTCFullYear(), hoje.getUTCMonth() - 1, 1));
    const listados = new Map<string, string>();
    for (const situacao of [null, '2']) {
      for (let offset = 0; offset < 30_000; offset += 100) {
        const q = new URLSearchParams({ dataInicial: ymd(ini), dataFinal: ymd(hoje), limit: '100', offset: String(offset) });
        if (situacao) q.set('situacao', situacao);
        const res = await olist(token, `/pedidos?${q}`);
        const itens = res?.itens ?? [];
        for (const p of itens) if (p?.id != null) listados.set(String(p.id), situacaoLabel(p.situacao));
        if (itens.length < 100 || offset + 100 >= (res?.paginacao?.total ?? 0)) break;
      }
    }
    const gravadosRows = await pageAll<{ olist_pedido_id: string; status: string | null }>(from => admin.from('lolli_sales').select('olist_pedido_id,status')
      .eq('school_id', schoolId).gte('data_venda', ymd(ini)).not('olist_pedido_id', 'is', null).order('id').range(from, from + 999));
    const gravados = new Map(gravadosRows.map(r => [r.olist_pedido_id, r.status ?? '']));
    const ign = await pageAll<{ olist_pedido_id: string | null }>(from => admin.from('lolli_olist_ignored_pedidos').select('olist_pedido_id').eq('school_id', schoolId).order('id').range(from, from + 999));
    const { novos: ids1, mudaram } = pedidosParaLer(listados, gravados, new Set(ign.map(r => String(r.olist_pedido_id))));
    const fila = [...ids1, ...mudaram];

    const prods = await pageAll<{ sku: string | null; preco_lista: number | null }>(from => admin.from('lolli_products').select('sku,preco_lista').eq('school_id', schoolId).order('id').range(from, from + 999));
    const preco = new Map(prods.filter(p => p.sku).map(p => [p.sku as string, Number(p.preco_lista) || 0]));
    const ensureBatch = async () => {
      if (batchId) return batchId;
      const { data, error } = await admin.from('lolli_import_batches').insert({ school_id: schoolId, source_kind: 'olist_sync', source_file: SOURCE_FILE, source_company: { origem: 'Olist API V3' }, manifest: {} }).select('id').single();
      if (error) throw error;
      batchId = data.id; return batchId;
    };
    let linhas = 0, prodNovos = 0, lidos = 0;
    for (const id of fila) {
      if (Date.now() - started > BUDGET_MS || lidos >= MAX_LEITURAS) break;
      lidos++;
      const det = await olist(token, `/pedidos/${encodeURIComponent(id)}`);
      const { rows } = pedidoToRows(det, sku => preco.get(sku) || undefined);
      const existia = gravados.has(id);
      if (!rows.length && !existia) continue;
      const b = await ensureBatch();
      const now = new Date().toISOString();
      const { error: delErr } = await admin.from('lolli_sales').delete().eq('school_id', schoolId).eq('olist_pedido_id', id);
      if (delErr) throw delErr;
      if (rows.length) {
        const { error } = await admin.from('lolli_sales').insert(rows.map(r => ({ ...r, school_id: schoolId, origem_upload_id: b, source_kind: 'olist_sync', source_file: SOURCE_FILE, imported_at: now })));
        if (error) throw error;
        linhas += rows.length;
        const faltam = [...new Set(rows.map(r => r.sku).filter((s): s is string => !!s && !preco.has(s)))];
        if (faltam.length) {
          await admin.from('lolli_products').insert(faltam.map(sku => ({ school_id: schoolId, sku, nome: rows.find(r => r.sku === sku)?.produto ?? sku, origem_upload_id: b, source_kind: 'olist_sync', source_file: SOURCE_FILE, imported_at: now })));
          faltam.forEach(s => preco.set(s, 0)); prodNovos += faltam.length;
        }
      }
      if (existia) atualizados++; else novos++;
    }
    restantes = fila.length - lidos;
    if (batchId) await admin.from('lolli_import_batches').update({ manifest: { sales: { rows: linhas }, products: { rows: prodNovos } }, last_sync: new Date().toISOString() }).eq('id', batchId);
    await admin.from('lolli_sync_runs').update({ status: restantes > 0 ? 'parcial' : 'ok', finished_at: new Date().toISOString(), pedidos_novos: novos, pedidos_atualizados: atualizados, restantes, batch_id: batchId }).eq('id', run!.id);
    return { pedidos_novos: novos, pedidos_atualizados: atualizados, restantes };
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    await admin.from('lolli_sync_runs').update({ status: 'erro', finished_at: new Date().toISOString(), erro: msg, pedidos_novos: novos, pedidos_atualizados: atualizados, batch_id: batchId }).eq('id', run!.id);
    return { erro: msg, pedidos_novos: novos, pedidos_atualizados: atualizados };
  }
}

const Body = z.discriminatedUnion('action', [
  z.object({ action: z.literal('cron') }),
  z.object({ action: z.literal('sync'), school_id: z.string().uuid() }),
]);

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  try {
    const parsed = Body.safeParse(await req.json());
    if (!parsed.success) return json({ error: parsed.error.flatten().fieldErrors }, 400);
    const b = parsed.data;
    if (b.action === 'cron') {
      const { data: ok } = await admin.rpc('bank_api_check_cron', { _token: req.headers.get('x-cron-token') ?? '' });
      if (!ok) return json({ error: 'unauthorized' }, 401);
      const { data: lolli } = await admin.from('lolli_import_batches').select('school_id').eq('source_kind', 'lolli_export');
      const out: unknown[] = [];
      for (const sid of new Set((lolli ?? []).map(r => r.school_id))) {
        const { data: conn } = await admin.from('erp_connections').select('authorized').eq('school_id', sid).maybeSingle();
        if (conn?.authorized) out.push({ school: sid, ...(await syncSchool(sid, 'cron')) });
      }
      return json({ ok: true, out });
    }
    const auth = req.headers.get('Authorization') ?? '';
    if (!auth.startsWith('Bearer ')) return json({ error: 'unauthorized' }, 401);
    const userClient = createClient(URL_, Deno.env.get('SUPABASE_ANON_KEY')!, { global: { headers: { Authorization: auth } } });
    const { data: u } = await userClient.auth.getUser(auth.slice(7));
    if (!u?.user) return json({ error: 'unauthorized' }, 401);
    const [{ data: isAdmin }, { data: sees }] = await Promise.all([userClient.rpc('is_admin'), userClient.rpc('admin_manages_school', { _school_id: b.school_id })]);
    if (!isAdmin || !sees) return json({ error: 'Sem acesso a esta empresa' }, 403);
    const { data: isLolli } = await admin.from('lolli_import_batches').select('id').eq('school_id', b.school_id).eq('source_kind', 'lolli_export').limit(1);
    if (!isLolli?.length) return json({ error: 'Disponível só para a Srta Lolli.' }, 400);
    return json({ ok: true, ...(await syncSchool(b.school_id, 'manual')) });
  } catch (e) {
    return json({ error: e instanceof Error ? e.message : String(e) }, 500);
  }
});
