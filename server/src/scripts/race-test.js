/**
 * Concurrency proof for the bidding engine.
 * Usage (server must be running, seed data present):  npm run race-test --prefix server
 * Fires 20 bids at the same instant (2 collectors × 10 identical amounts) and checks the
 * auction's data is still perfectly consistent afterwards.
 */
const API = (process.env.API_URL || 'http://localhost:5000/api').replace(/\/$/, '');
const PASSWORD = 'Password@123';
const BIDDERS = ['rohan@artbid.test', 'aisha@artbid.test'];
const BIDS_PER_BIDDER = 10;

async function request(path, { cookie, headers, ...init } = {}) {
  const res = await fetch(`${API}${path}`, {
    ...init,
    headers: { 'Content-Type': 'application/json', ...(cookie && { Cookie: cookie }), ...headers },
  });
  const body = await res.json().catch(() => ({}));
  return { status: res.status, body, res };
}

async function login(email) {
  const { status, body, res } = await request('/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email, password: PASSWORD }),
  });
  if (status !== 200) throw new Error(`Login failed for ${email}: ${body?.error?.message ?? status}`);
  const cookies = res.headers.getSetCookie?.() ?? [res.headers.get('set-cookie')];
  const token = cookies.find((c) => c?.startsWith('artbid_token='));
  return { name: body.data.user.name, cookie: token.split(';')[0] };
}

async function pickAuction() {
  const { body } = await request('/auctions?status=live&limit=48');
  const candidates = (body.data ?? []).filter((a) => new Date(a.endTime) - Date.now() > 2 * 60_000);
  if (!candidates.length) {
    throw new Error('No live auction with 2+ minutes left. Run "npm run seed --prefix server" and try again.');
  }
  return candidates.sort((a, b) => new Date(b.endTime) - new Date(a.endTime))[0];
}

async function main() {
  console.log(`\nArtBid race test → ${API}\n`);

  const bidders = await Promise.all(BIDDERS.map(login));
  const target = await pickAuction();
  const { body: beforeBody } = await request(`/auctions/${target.id}`);
  const before = beforeBody.data;

  console.log(`Auction:   "${before.artwork.title}"`);
  console.log(`Before:    current ₹${before.currentPrice} · next minimum ₹${before.nextMinBid} · ${before.bidCount} bids\n`);

  const amounts = Array.from({ length: BIDS_PER_BIDDER }, (_, k) => before.nextMinBid + k * before.minIncrement);
  const jobs = bidders.flatMap((bidder) =>
    amounts.map((amount) =>
      request(`/auctions/${target.id}/bids`, {
        method: 'POST',
        cookie: bidder.cookie,
        body: JSON.stringify({ amount }),
      }).then((r) => ({ status: r.status, amount, bidder: bidder.name, message: r.body?.error?.message }))
    )
  );

  console.log(`Firing ${jobs.length} bids simultaneously (both collectors, identical amounts)…`);
  const results = await Promise.all(jobs);

  const tally = results.reduce((acc, r) => ({ ...acc, [r.status]: (acc[r.status] ?? 0) + 1 }), {});
  console.log('Responses by HTTP status:', tally, '\n');
  if (tally[429]) console.log('⚠ Some bids hit the rate limit (30/min). Wait a minute between runs.\n');

  const { body: afterBody } = await request(`/auctions/${target.id}`);
  const after = afterBody.data;
  const { body: bidsBody } = await request(`/auctions/${target.id}/bids?limit=100`);
  const bids = [...bidsBody.data].sort((a, b) => a.amount - b.amount);
  const top = bids.at(-1);
  const accepted = results.filter((r) => r.status === 201).length;

  const checks = [
    ['Every bid amount is unique', new Set(bids.map((b) => b.amount)).size === bids.length],
    ['Stored bid count matches auction.bidCount', after.bidCount === bidsBody.meta.total],
    ['New bids saved = accepted (201) responses', after.bidCount - before.bidCount === accepted],
    ['Current price equals the highest bid', after.currentPrice === top.amount],
    ['Highest bidder owns the highest bid', after.highestBidder?.id === top.bidder.id],
    [
      'Each bid beats the previous one by ≥ min increment',
      bids.every((b, i) => i === 0 || b.amount - bids[i - 1].amount >= after.minIncrement),
    ],
    ['Nobody outbid themselves', bids.every((b, i) => i === 0 || b.bidder.id !== bids[i - 1].bidder.id)],
  ];

  console.log(`After:     current ₹${after.currentPrice} · ${after.bidCount} bids · leader ${after.highestBidder?.name}\n`);
  for (const [label, passed] of checks) console.log(`${passed ? '✔' : '✖'} ${label}`);

  const failed = checks.filter(([, passed]) => !passed).length;
  console.log(failed ? `\n✖ ${failed} check(s) failed` : '\n✔ All consistency checks passed');
  process.exitCode = failed ? 1 : 0;
}

main().catch((err) => {
  console.error(`✖ ${err.message}`);
  process.exitCode = 1;
});
