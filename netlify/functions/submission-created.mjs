// Runs automatically on every verified Netlify Forms submission (event-triggered function).
// Sends the attendee a confirmation email for the workshop-registration form.
//
// Needs two environment variables in Netlify (drdataevents):
//   RESEND_API_KEY      API key from resend.com
//   CONFIRM_FROM_EMAIL  Sender on a domain verified in Resend, e.g. "Dr. Data <workshops@drdatadecisionintelligence.com>"
// Optional:
//   CONFIRM_REPLY_TO    Reply-to address (defaults to zubiam@drdatadecisionintelligence.com)
//
// Without RESEND_API_KEY the function logs a reason and does nothing, so signups are never blocked.

const SITE = 'https://drdatadecisionintelligence.com';
const BOOK = 'https://a.co/d/07O7GYFj';

function esc(s) {
  return String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function firstName(name) {
  const n = String(name || '').trim().split(/\s+/)[0] || '';
  return /^[A-Za-z'\-]{1,30}$/.test(n) ? n : 'there';
}

function buildEmail(data) {
  const name = firstName(data.name);
  const workshop = data.workshop || 'an Own Your AI 2027 workshop';
  const subject = `You're registered: ${workshop}`;
  const text = [
    `Hi ${name},`,
    '',
    `Your seat is reserved for ${workshop}.`,
    '',
    'What happens next:',
    '- We email you the date, time and location, or the Zoom link, before the workshop.',
    '- Bring a laptop. The workshop uses sample data, so nothing from your business is needed.',
    '- You leave with the AI you built and your own AI Blueprint.',
    '',
    `While you wait, see what managed decision intelligence is: ${SITE}/managed-decision-intelligence/`,
    `Read the book, Own Your AI. Don't Rent It.: ${BOOK}`,
    '',
    'Questions? Reply to this email.',
    '',
    'Dr. Zubia Mughal',
    'Dr. Data Decision Intelligence',
    SITE,
  ].join('\n');

  const html = `<!doctype html><html><body style="margin:0;background:#FEFAF5;font-family:Inter,Arial,sans-serif;color:#1A1A1A">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#FEFAF5;padding:24px 0"><tr><td align="center">
<table role="presentation" width="560" cellpadding="0" cellspacing="0" style="background:#ffffff;border-radius:12px;padding:32px;max-width:560px">
<tr><td>
<img src="${SITE}/mascot-hero.png" width="56" height="56" alt="Dr. Data" style="display:block;margin-bottom:16px">
<p style="margin:0 0 8px;font-size:13px;font-weight:700;letter-spacing:1px;color:#3BBFBF">OWN YOUR AI 2027</p>
<h1 style="margin:0 0 16px;font-size:24px;color:#2D4459">Your seat is reserved.</h1>
<p style="margin:0 0 16px;font-size:16px;line-height:1.5">Hi ${esc(name)},</p>
<p style="margin:0 0 16px;font-size:16px;line-height:1.5">You are registered for <strong>${esc(workshop)}</strong>.</p>
<p style="margin:0 0 8px;font-size:16px;font-weight:700;color:#2D4459">What happens next</p>
<ul style="margin:0 0 20px;padding-left:20px;font-size:15px;line-height:1.6">
<li>We email you the date, time and location, or the Zoom link, before the workshop.</li>
<li>Bring a laptop. The workshop uses sample data, so nothing from your business is needed.</li>
<li>You leave with the AI you built and your own AI Blueprint.</li>
</ul>
<p style="margin:0 0 24px">
<a href="${SITE}/managed-decision-intelligence/" style="display:inline-block;background:#2D4459;color:#ffffff;text-decoration:none;font-weight:700;padding:12px 20px;border-radius:8px;margin:0 8px 8px 0">What is managed decision intelligence?</a>
<a href="${BOOK}" style="display:inline-block;border:1px solid #2D4459;color:#2D4459;text-decoration:none;font-weight:700;padding:11px 20px;border-radius:8px;margin:0 0 8px">Read the book</a>
</p>
<p style="margin:0 0 4px;font-size:15px">Questions? Reply to this email.</p>
<p style="margin:16px 0 0;font-size:15px;line-height:1.5">Dr. Zubia Mughal<br>Dr. Data Decision Intelligence<br><a href="${SITE}" style="color:#3BBFBF">drdatadecisionintelligence.com</a></p>
</td></tr></table>
<p style="font-size:12px;color:#7A8F95;margin:16px 0 0">You received this because you reserved a seat at drdataevents.netlify.app/workshops.</p>
</td></tr></table></body></html>`;

  return { subject, text, html };
}

export { buildEmail, firstName };

export default async (req) => {
  let payload;
  try {
    const body = await req.json();
    payload = body && body.payload;
  } catch (err) {
    console.log('confirm_skip reason=bad_body', err instanceof Error ? err.message : String(err));
    return new Response('ok');
  }
  if (!payload || payload.form_name !== 'workshop-registration') {
    return new Response('ok');
  }
  const data = payload.data || {};
  const to = String(data.email || '').trim();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to)) {
    console.log('confirm_skip reason=no_valid_email');
    return new Response('ok');
  }
  const key = process.env.RESEND_API_KEY;
  const from = process.env.CONFIRM_FROM_EMAIL;
  if (!key || !from) {
    console.log('confirm_skip reason=missing_env', JSON.stringify({ hasKey: Boolean(key), hasFrom: Boolean(from) }));
    return new Response('ok');
  }
  const { subject, text, html } = buildEmail(data);
  try {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        from,
        to: [to],
        reply_to: process.env.CONFIRM_REPLY_TO || 'zubiam@drdatadecisionintelligence.com',
        subject,
        text,
        html,
      }),
    });
    if (!res.ok) {
      console.log('confirm_failed status=' + res.status, (await res.text()).slice(0, 300));
    } else {
      console.log('confirm_sent');
    }
  } catch (err) {
    console.log('confirm_failed reason=fetch', err instanceof Error ? err.message : String(err));
  }
  return new Response('ok');
};
