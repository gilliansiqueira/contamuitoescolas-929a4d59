import { createClient } from 'npm:@supabase/supabase-js@2';
import { applyStartCut } from './start.ts';
import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors';
import { z } from 'npm:zod@3.23.8';
import { checkStatementIdentity, resolveHolder, strongFileIdentity, canLearnIdentity } from '../_shared/bankIdentity.ts';
import { readIdentity, checkFileReading } from './header.ts';
import { bankReadingIssue } from '../_shared/bankReadingGuard.ts';
import { ambiguousAliasWarning, type SchoolAliasMatch } from '../_shared/schoolAliases.ts';

import { coverageWarnings, reviewWarnings } from '../_shared/importReview.ts';

const response = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
const schema = z.object({ schoolId: z.string().uuid(), accountId: z.string().uuid(), action: z.enum(['validate', 'confirm']), learnIdentity: z.boolean().optional(), warningsAcknowledged: z.boolean().optional(), reviewWarnings: z.array(z.string().max(2000)).max(100).optional(), hash: z.string().regex(/^[a-f0-9]{64}$/), metadata: z.record(z.unknown()).optional(), rows: z.array(z.record(z.unknown())).max(20000).optional(), links: z.array(z.object({ id: z.string().uuid(), bankRef: z.string().max(255), replace: z.boolean().optional(), expectedBankRef: z.string().max(255).optional() })).max(20000).optional() });

Deno.serve(async req => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  let uploaded: string | undefined;
  const admin = createClient(Deno.env.get('SUPABASE_URL') ?? '', Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '');
  try {
    const authorization = req.headers.get('Authorization') ?? '';
    const caller = createClient(Deno.env.get('SUPABASE_URL') ?? '', Deno.env.get('SUPABASE_ANON_KEY') ?? '', { global: { headers: { Authorization: authorization } } });
    const { data: user, error: authError } = await caller.auth.getUser();
    if (authError || !user.user) return response({ error: 'Sessão inválida. Entre novamente.' }, 401);
    const form = await req.formData();
    const parsed = schema.safeParse(JSON.parse(String(form.get('payload') ?? 'null')));
    const file = form.get('file');
    if (!parsed.success || !(file instanceof File) || file.size > 20 * 1024 * 1024) return response({ error: 'Arquivo ou solicitação inválidos (limite 20 MB).' }, 400);
    const input = parsed.data;
    // Company/account link and permissions stay mandatory (RLS + restricted companies).
    const { data: allowed, error: permError } = await caller.rpc('bank_import_allowed', { _school: input.schoolId, _account: input.accountId });
    if (permError || !allowed) return response({ error: 'Sem autorização para importar nesta empresa/conta.' }, 403);
    const { data: account, error: accountError } = await caller.from('bank_accounts').select('*').eq('id', input.accountId).eq('school_id', input.schoolId).single();
    if (accountError || !account) return response({ error: 'A conta escolhida não pertence à empresa selecionada.' }, 403);
    let entityCnpj: string | null | undefined;
    if (account.holder_entity_id) {
      const { data: entity } = await caller.from('company_entities').select('cnpj').eq('id', account.holder_entity_id).eq('school_id', input.schoolId).maybeSingle();
      entityCnpj = entity?.cnpj ?? null;
    }
    const bytes = new Uint8Array(await file.arrayBuffer());
    const digest = [...new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))].map(x => x.toString(16).padStart(2, '0')).join('');
    if (digest !== input.hash) return response({ error: 'Arquivo mudou após a conferência. Selecione novamente.' }, 409);
    const ext = file.name.split('.').pop()?.toLowerCase() ?? '';
    if (!['ofx', 'csv', 'txt', 'xlsx', 'xls', 'pdf'].includes(ext)) return response({ error: 'Formato não suportado.' }, 400);
    try { await checkFileReading(ext, bytes); }
    catch (error) { return response({ error: error instanceof Error ? error.message : 'Não foi possível conferir a leitura do arquivo.' }, 422); }
    const readingIssue = bankReadingIssue([], input.rows ?? []);
    if (readingIssue) return response({ error: readingIssue }, 422);
    // Liberação pontual por empresa (school_features.extrato_sem_trava): não compara a conta do arquivo; importa só com aviso.
    const { data: noGuard } = await admin.from('school_features').select('enabled').eq('school_id', input.schoolId).eq('feature_key', 'extrato_sem_trava').eq('enabled', true).maybeSingle();
    const identity = noGuard ? undefined : await readIdentity(ext, bytes);
    const { data: shared } = await admin.rpc('bank_account_identity_shared', { _account: input.accountId });
    const strong = strongFileIdentity(identity);
    const check = checkStatementIdentity(identity, resolveHolder(account, entityCnpj), input.schoolId, { sharedRegistration: shared === true, warningOnly: true });
    let suggestAccountId: string | undefined;
    if (strong) {
      const { data: owners } = await admin.rpc('bank_identity_owner', { _school: input.schoolId, _account: input.accountId, _bank: strong.bankCode, _branch: strong.branch, _number: strong.account });
      const o = (owners as { account_id: string; account_name: string; school_name: string; same_school: boolean }[] | null)?.[0];
      if (o) {
        check.verified = false;
        check.warnings.push(`Este arquivo parece ser da conta "${o.account_name}" de ${o.school_name}, não de "${account.nome}". Confira antes de continuar.`);
        if (o.same_school) suggestAccountId = o.account_id;
      }
    }
    if (identity?.holderName) {
      const { data: aliasRows, error: aliasError } = await caller.rpc('school_alias_check', { _school: input.schoolId, _names: [identity.holderName] });
      if (!aliasError) {
        const matches = (aliasRows ?? []) as SchoolAliasMatch[];
        for (const m of matches.filter(m => m.status === 'other')) {
          check.verified = false;
          check.warnings.push(`Este extrato não parece pertencer à empresa selecionada. Pelo nome "${m.alias}", parece ser de ${m.other_school ?? 'outra empresa'}. Confira antes de continuar.`);
        }
        const ambiguous = ambiguousAliasWarning(matches);
        if (ambiguous) check.warnings.push(ambiguous);
      }
    }
    const previous: { from: string | null; to: string | null }[] = [];
    for (let offset = 0; ; ) {
      const { data: periods, error } = await caller.from('bank_statement_imports').select('id,periodo_inicio,periodo_fim').eq('account_id', input.accountId).eq('school_id', input.schoolId).order('id').range(offset, offset + 999);
      if (error) { check.warnings.push('Não foi possível consultar a cobertura dos extratos anteriores. Confira os períodos enviados.'); break; }
      if (!periods?.length) break;
      previous.push(...periods.map(p => ({ from: p.periodo_inicio, to: p.periodo_fim })));
      offset += periods.length;
    }
    check.warnings = reviewWarnings(check.warnings, coverageWarnings(previous, { from: input.metadata?.periodo_inicio as string, to: input.metadata?.periodo_fim as string }));
    // Cadastro sem número de conta: o próprio arquivo completa, depois da confirmação de quem envia.
    const learn = strong && !suggestAccountId && !check.warnings.some(w => /parece ser de/.test(w)) && canLearnIdentity(check, account.identity_verified) ? strong : null;
    const lockIdentity = async () => {
      if (!strong || Object.values(check.fields).includes('mismatch') || suggestAccountId || !check.verified && !learn || account.identity_verified || !(check.verified || (learn && input.learnIdentity))) return;
      try { await admin.rpc('bank_learn_account_identity', { _user: user.user.id, _account: input.accountId, _bank: strong.bankCode, _branch: strong.branch, _number: strong.account }); } catch { /* aprender a conta nunca desfaz a importação */ }
    };
    if (!identity && ext === 'pdf') check.warnings = [...check.warnings.filter(w => !w.startsWith('Não deu para confirmar')), 'O servidor não conseguiu ler banco, agência e conta deste PDF (imagem, senha ou layout). A importação segue normalmente; confira se escolheu a conta certa.'];
    const identityStatus = check.verified && !check.warnings.length && !input.reviewWarnings?.length ? 'verified' : 'inconclusive';
    const { data: cutOn } = await admin.from('school_features').select('enabled').eq('school_id', input.schoolId).eq('feature_key', 'extrato_corte_inicio').eq('enabled', true).maybeSingle();
    const { data: src } = cutOn ? await admin.from('school_data_sources').select('start_month, import_cut_month').eq('school_id', input.schoolId).maybeSingle() : { data: null };
    const cutMonth: string | null = (src as { import_cut_month?: string | null } | null)?.import_cut_month || src?.start_month || null;
    const { kept: keptRows, ignored } = applyStartCut(input.rows ?? [], cutMonth, !!cutOn);
    if (ignored) check.warnings = [...check.warnings, `${ignored} lançamento(s) anteriores ao início do acompanhamento (${cutMonth!.slice(5, 7)}/${cutMonth!.slice(0, 4)}) foram ignorados.`];
    if (input.action === 'validate') return response({ ok: true, identityStatus, warnings: check.warnings, ignoredBeforeStart: ignored, learn, suggestAccountId });
    if (check.warnings.length && (!input.warningsAcknowledged || check.warnings.some(w => !input.reviewWarnings?.includes(w)))) return response({ ok: true, needsReview: true, warnings: check.warnings, suggestAccountId });
    const uploadAlerts = { warnings: reviewWarnings(check.warnings, input.reviewWarnings), acknowledged_by: user.user.id, acknowledged_at: new Date().toISOString(), file_hash: digest, account_id: input.accountId };
    const formato = ext === 'txt' ? 'csv' : ext === 'xls' ? 'xlsx' : ext;
    const path = `${input.schoolId}/${input.accountId}/${digest}-${crypto.randomUUID()}.${ext}`;
    const { error: uploadError } = await admin.storage.from('bank-statements').upload(path, bytes, { contentType: file.type || 'application/octet-stream' });
    if (uploadError) return response({ error: 'Não foi possível guardar o arquivo. Nada foi importado.' }, 503);
    uploaded = path;
    // Cobrança do BB: o extrato do próprio dia traz o valor sem a tarifa; o seguinte traz o valor cheio + tarifa.
    // Depois de gravar, o banco de dados troca a linha provisória pela definitiva (regra e cópia de segurança ficam lá).
    // Falha aqui não desfaz a importação: as duas linhas ficam como antes, para a equipe decidir.
    const replaceProvisional = async (importId: string): Promise<number> => {
      try {
        const raw = (input.metadata as Record<string, unknown> | undefined)?.cobrancas_arquivo;
        const charges = z.array(z.object({ data: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), valor: z.number().finite() })).max(2000).safeParse(raw);
        if (!charges.success) return 0;
        const { data: n, error: e } = await admin.rpc('bank_replace_provisional_charges', { _account: input.accountId, _import: importId, _file_charges: charges.data });
        return e ? 0 : Number(n ?? 0);
      } catch { return 0; }
    };
    // Lançamentos agendados não estendem o período: o saldo informado vale, no máximo, para o dia do envio.
    const todaySp = new Date(Date.now() - 3 * 3600_000).toISOString().slice(0, 10);
    const fimInformado = (input.metadata as Record<string, unknown> | undefined)?.periodo_fim;
    const periodoFimCap = typeof fimInformado === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(fimInformado) && fimInformado > todaySp ? { periodo_fim: todaySp } : {};
    // Agendado que o banco trocou pelo valor definitivo (ex.: parcela de capital de giro do Bradesco): mesma ideia, regra no banco de dados.
    const replaceScheduled = async (importId: string): Promise<number> => {
      try {
        const raw = (input.metadata as Record<string, unknown> | undefined)?.linhas_arquivo;
        const rows = z.array(z.object({ data: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), tipo: z.enum(['entrada', 'saida']), valor: z.number().finite() })).max(5000).safeParse(raw);
        if (!rows.success || formato !== 'ofx') return 0;
        const { data: n, error: e } = await admin.rpc('bank_replace_superseded_scheduled', { _account: input.accountId, _import: importId, _file_rows: rows.data });
        return e ? 0 : Number(n ?? 0);
      } catch { return 0; }
    };
    const { data, error } = await admin.rpc('commit_verified_bank_import', { _user: user.user.id, _school: input.schoolId, _account: input.accountId, _identity: identity ?? {}, _meta: { ...input.metadata, upload_alerts: uploadAlerts, ...periodoFimCap, formato, file_name: file.name, file_path: path, file_hash: digest }, _rows: keptRows, _links: input.links ?? [] });
    if (error) {
      // A lost RPC response is not evidence of rollback: read back the exact hash/destination.
      const { data: committed, error: readError } = await admin.from('bank_statement_imports').select('id,file_path').eq('school_id', input.schoolId).eq('account_id', input.accountId).eq('file_hash', digest).maybeSingle();
      if (committed?.file_path === path) { uploaded = undefined; await lockIdentity(); return response({ ok: true, id: committed.id, identityStatus, warnings: check.warnings, replacedCharges: await replaceProvisional(committed.id), replacedScheduled: await replaceScheduled(committed.id) }); }
      if (readError) { uploaded = undefined; return response({ error: 'Resultado incerto. Confira o histórico antes de tentar novamente.' }, 503); }
      const deterministic = /^22|^23|^42|^P0001$/.test(error.code ?? '');
      if (!deterministic && !committed) { uploaded = undefined; return response({ error: 'Resultado incerto. Confira o histórico antes de tentar novamente.' }, 503); }
      const { error: cleanupError } = await admin.storage.from('bank-statements').remove([path]); uploaded = undefined;
      return response({ error: cleanupError ? 'Lote recusado; arquivo temporário aguarda limpeza. Nenhum movimento confirmado.' : 'Importação recusada. Confira destino, período e arquivo. Nenhum lote foi confirmado.' }, 409);
    }
    uploaded = undefined;
    await lockIdentity();
    return response({ ok: true, id: data, identityStatus, warnings: check.warnings, ignoredBeforeStart: ignored, replacedCharges: await replaceProvisional(data), replacedScheduled: await replaceScheduled(data) });
  } catch {
    if (uploaded) return response({ error: 'Resultado incerto. Confira o histórico antes de tentar novamente.' }, 503);
    return response({ error: 'Não foi possível concluir a importação agora. Tente novamente.' }, 500);
  }
});
