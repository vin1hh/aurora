// Worker do Aurora: só trata /api/news (busca o RSS do Google Notícias pelo
// servidor, sem depender de proxies públicos). O resto é servido como arquivo estático.
export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === '/api/news' && request.method === 'GET') return news(url);
    return env.ASSETS.fetch(request);
  },
};

async function news(url) {
  const p = url.searchParams;
  const q = (p.get('q') || '').slice(0, 300);
  if (!q) return new Response('q obrigatório', { status: 400 });
  const u = new URL('https://news.google.com/rss/search');
  u.searchParams.set('q', q);
  for (const k of ['hl', 'gl', 'ceid']) {
    const v = (p.get(k) || '').slice(0, 20);
    if (v) u.searchParams.set(k, v);
  }
  let r;
  try {
    r = await fetch(u, {
      headers: { 'user-agent': 'Mozilla/5.0 (Aurora)' },
      cf: { cacheTtl: 600, cacheEverything: true },
    });
  } catch {
    return new Response('feed indisponível', { status: 502 });
  }
  return new Response(r.body, {
    status: r.status,
    headers: {
      'content-type': 'application/xml; charset=utf-8',
      'cache-control': 'public, max-age=300',
    },
  });
}
