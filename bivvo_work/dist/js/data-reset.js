/* Limpeza separada de Capital e finanças, sempre sobre o payload canônico. */
import {emptyState, loanRecord} from './store.js';
import {RECORD_ARRAYS} from './sync-merge.js';
const clone = value => JSON.parse(JSON.stringify(value));
const CAPITAL_ARRAYS = ['loans','loanPayments','loanCycles'];
export function capitalTransaction(row) {
  return loanRecord(row) || String(row.transactionRole || '').startsWith('capital_');
}
function resetEnvironment(input, scope, at) {
  const data = clone(input || {});
  let out;
  if (scope === 'capital') {
    out = {...data, transactions:(data.transactions || []).filter(t => !capitalTransaction(t, data))};
    for (const key of CAPITAL_ARRAYS) out[key] = [];
  } else {
    const profile = {...data.profile,checkins:[],seenAchievements:[]};
    for (const key of ['incomeDay','hoursPerMonth','companyRevenueTarget']) delete profile[key];
    out = emptyState(profile);
    out.transactions = (data.transactions || []).filter(t => capitalTransaction(t, data));
    for (const key of CAPITAL_ARRAYS) out[key] = data[key] || [];
  }
  // Uma limpeza invalida a reversão de lotes que tocavam a área apagada.
  out.importBatches = (data.importBatches || []).filter(batch => (batch.changes || []).every(change => {
    if (change.key === 'loans' || change.key === 'loanPayments' || change.key === 'loanCycles') return scope === 'finance';
    if (change.key === 'transactions') return scope === 'finance' ? capitalTransaction(change.after || {}) : !capitalTransaction(change.after || {});
    return scope === 'capital';
  }));
  if (out.profile?.notebookRules) out.profile.notebookRules = Object.fromEntries(Object.entries(out.profile.notebookRules).filter(([,rule]) => scope === 'finance' ? /^loan_/.test(rule.nature || '') : !/^loan_/.test(rule.nature || '')));
  out.deletedRecords = {...data.deletedRecords};
  for (const key of RECORD_ARRAYS) {
    const remaining = new Set((out[key] || []).map(x => x.id));
    for (const row of data[key] || []) if (row.id && !remaining.has(row.id)) out.deletedRecords[row.id] = at;
  }
  return out;
}
export function buildScopedReset(input, scope, at = new Date().toISOString()) {
  if (!['capital','finance'].includes(scope)) throw new Error('Escolha Capital ou finanças.');
  const source = clone(input);
  const out = resetEnvironment(source, scope, at);
  out.financialProfiles = {...source.financialProfiles};
  for (const [key,value] of Object.entries(source.financialProfiles || {})) {
    out.financialProfiles[key] = resetEnvironment(value, scope, at);
    delete out.financialProfiles[key].profile;
  }
  // Outros aparelhos adotam a versão limpa, sem devolver registros antigos.
  out.resetAt = at;
  delete out.rev;
  delete out.updated_at;
  return out;
}
