// Conversa de 15 minutos (página /contrato). Usa as mesmas variáveis da função do Kit:
// BREVO_API_KEY, BREVO_SENDER_EMAIL (obrigatórias)
// BREVO_LIST_CONTRATO_ID número da lista "Contrato 15 min" no Brevo (opcional; é ela que dispara a sequência de e-mails)
// AGENDA_URL link da agenda online (opcional; sem ele, a pessoa marca pelo WhatsApp)
// Sem a chave ou sem o remetente, a função devolve avisado=false e a página cai no Formspree.
// 27/12/2026: campos da ficha nova (11 perguntas) e o mesmo filtro da página.
const json = (code, body) => ({ statusCode: code, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
const esc = (t) => String(t == null ? '' : t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const cut = (t, n) => String(t == null ? '' : t).trim().slice(0, n);
const WHATS = 'https://wa.me/5511947909315?text=' + encodeURIComponent('CONTRATO: preenchi a ficha do site e quero marcar a conversa de 15 minutos.');

exports.handler = async (event) => {
  if (event.httpMethod !== 'POST') return json(405, { ok: false });
  const key = process.env.BREVO_API_KEY, sender = process.env.BREVO_SENDER_EMAIL;
  if (!key || !sender) return json(200, { ok: false, avisado: false, motivo: 'brevo nao configurado' });
  let d;
  try { d = JSON.parse(event.body || '{}'); } catch (e) { return json(400, { ok: false }); }
  // Anti-spam silencioso: campo escondido preenchido = robô. Responde como se tivesse dado certo e não envia nada.
  if (d && d._gotcha) return json(200, { ok: true, enviado: false, avisado: true, qualificado: false });
  const email = cut(d.email, 120).toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return json(400, { ok: false });
  const r = {
    nome: cut(d.nome, 80), empresa: cut(d.empresa, 120), whatsapp: cut(d.whatsapp, 20),
    cargo: cut(d.cargo, 40), compras: cut(d.compras, 40), unidades: cut(d.unidades, 20),
    pesam: cut(d.pesam, 200), faixa: cut(d.faixa, 40), renova: cut(d.renova, 20),
    investimento: cut(d.investimento, 40), canal: cut(d.canal || 'direto', 80),
  };
  // Mesmo filtro da página: com gerente de Compras, até R$ 20 mil por mês ou "Não agora" vai para a triagem.
  const qualificado = r.compras !== 'Tem gerente de Compras' && r.faixa !== 'Até R$ 20 mil' && r.investimento !== 'Não agora';
  const primeiro = r.nome.split(' ')[0] || '';
  const agenda = process.env.AGENDA_URL || WHATS;
  const h = { 'api-key': key, 'Content-Type': 'application/json', Accept: 'application/json' };

  const contato = { email, updateEnabled: true, attributes: { FIRSTNAME: primeiro } };
  // Só quem passou na qualificação entra na lista que dispara a sequência. Triagem recebe retorno humano.
  if (qualificado && process.env.BREVO_LIST_CONTRATO_ID) contato.listIds = [Number(process.env.BREVO_LIST_CONTRATO_ID)];
  try { await fetch('https://api.brevo.com/v3/contacts', { method: 'POST', headers: h, body: JSON.stringify(contato) }); } catch (e) {}

  const botao = (href, txt) => `<p><a href="${href}" style="display:inline-block;background:#C9A84C;color:#091D39;padding:12px 22px;text-decoration:none;font-weight:bold">${txt}</a></p>`;
  const corpo = qualificado
    ? `<p>${esc(primeiro)}, tudo bem?</p>
<p>Recebi suas respostas. Pelo que você me contou, a conversa faz sentido.</p>
<p>Se ainda não marcou, é por aqui:</p>${botao(agenda, 'Marcar os 15 minutos no WhatsApp')}
<p>Traga 1 contrato que pesa no caixa, ou só o nome do fornecedor que mais te preocupa. Em 15 minutos a gente abre esse contrato e você vê onde o dinheiro está escapando.</p>
<p>Reginaldo D'Elboux Lourenço<br>19 anos em Compras · Reginaldo Negocia</p>`
    : `<p>${esc(primeiro)}, tudo bem?</p>
<p>Recebi suas respostas. Eu leio pessoalmente. Se fizer sentido, te chamo no WhatsApp para marcar os 15 minutos.</p>
<p>Enquanto isso, o Kit de Decisão é gratuito:</p>${botao('https://reginaldonegocia.com.br/kit.html', 'Abrir o Kit de Decisão')}
<p>Reginaldo D'Elboux Lourenço<br>19 anos em Compras · Reginaldo Negocia</p>`;
  let enviado = false, avisado = false;
  try {
    const x = await fetch('https://api.brevo.com/v3/smtp/email', { method: 'POST', headers: h, body: JSON.stringify({
      sender: { email: sender, name: 'Reginaldo Negocia' },
      replyTo: { email: process.env.BREVO_REPLY_TO || 'reginaldonegocia@gmail.com', name: 'Reginaldo Negocia' },
      to: [{ email, name: r.nome || undefined }],
      subject: qualificado ? 'Sua conversa de 15 minutos: escolha o horário' : 'Recebi suas respostas',
      htmlContent: `<div style="font-family:Arial,sans-serif;font-size:15px;line-height:1.6;color:#1a1a1a;max-width:560px">${corpo}</div>`,
    }) });
    enviado = x.ok;
  } catch (e) {}

  const linhas = [['Nome', r.nome], ['Empresa e cidade', r.empresa], ['WhatsApp', r.whatsapp], ['E-mail', email], ['Cargo', r.cargo],
    ['Quem cuida das compras', r.compras], ['Unidades', r.unidades], ['Contratos que mais pesam', r.pesam || 'não marcou'],
    ['Soma mensal', r.faixa], ['Renova ou pede reajuste em 90 dias', r.renova], ['Investimento agora', r.investimento],
    ['Origem da visita', r.canal]].map(([k, v]) => `${k}: <b>${esc(v)}</b>`).join('<br>');
  const zap = r.whatsapp.replace(/\D/g, '');
  try {
    const y = await fetch('https://api.brevo.com/v3/smtp/email', { method: 'POST', headers: h, body: JSON.stringify({
      sender: { email: sender, name: 'Site Reginaldo Negocia' },
      replyTo: { email },
      to: [{ email: process.env.BREVO_NOTIFY_TO || 'reginaldonegocia@gmail.com' }],
      subject: `[Contrato 15 min] ${qualificado ? 'QUALIFICADO' : 'TRIAGEM'} · ${r.empresa || r.nome}`,
      htmlContent: `<div style="font-family:Arial,sans-serif;font-size:14px;line-height:1.7">
<p><strong>${qualificado ? 'Qualificado: recebeu o link para marcar.' : 'Triagem: recebeu o Kit de Decisão; você chama no WhatsApp só se fizer sentido.'}</strong></p>
<p>${linhas}</p>
${zap ? `<p><a href="https://wa.me/${zap.length <= 11 ? '55' + zap : zap}">Abrir conversa no WhatsApp</a></p>` : ''}
<p>E-mail de confirmação enviado para a pessoa: ${enviado ? 'sim' : 'não'}</p></div>`,
    }) });
    avisado = y.ok;
  } catch (e) {}
  return json(200, { ok: enviado || avisado, enviado, avisado, qualificado });
};
