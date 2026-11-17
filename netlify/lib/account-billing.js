const { rest } = require('./supabase-admin.js');
const { mp } = require('./billing.js');

// Consulta todas as assinaturas, inclusive pausadas e pendentes. O estado local
// pode estar atrasado: só a confirmação do provedor autoriza excluir a conta.
async function cancelAccountSubscriptions(userId) {
  const subscriptions = [];
  let after = '';
  for (;;) {
    const rows = await rest(`billing_subscriptions?user_id=eq.${encodeURIComponent(userId)}&select=id,mp_subscription_id&order=id.asc&limit=100${after ? '&id=gt.' + encodeURIComponent(after) : ''}`);
    if (!Array.isArray(rows)) throw new Error('Histórico de assinaturas indisponível');
    subscriptions.push(...rows);
    if (rows.length < 100) break;
    after = rows[rows.length - 1].id;
    if (!after) throw new Error('Histórico de assinaturas inválido');
  }
  for (const row of subscriptions) {
    if (!row.mp_subscription_id) throw new Error('Assinatura sem identificador do provedor');
    const path = '/preapproval/' + encodeURIComponent(row.mp_subscription_id);
    let subscription = await mp(path);
    if (subscription?.status !== 'cancelled') {
      subscription = await mp(path, { method: 'PUT', body: { status: 'cancelled' } });
    }
    if (subscription?.status !== 'cancelled') throw new Error('Cancelamento não confirmado');
    await rest(`billing_subscriptions?id=eq.${encodeURIComponent(row.id)}`, {
      method: 'PATCH', body: { status: 'cancelled' }, prefer: 'return=minimal'
    });
  }
}

module.exports = { cancelAccountSubscriptions };
