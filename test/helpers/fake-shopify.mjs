// A fake Shopify Admin API (and a push service) for the API tests. The Worker is pointed at it in test
// mode only (POST /api/test/shopify-base), never in production. With it the real Shopify client runs
// end to end (src/shopify/client.ts and discounts.ts), with every database read production makes.
//
//   POST /admin/api/<version>/graphql.json   the collections query and discountCodeBasicCreate
//                                            (a code in `taken` gets Shopify's TAKEN user error)
//                                            and the order searches (`orders`, `failOrders`)
//   POST /admin/oauth/access_token           a client credentials token
//   POST /push                               a push service: 201
// Every request is recorded in `requests` ({ path, op }).
import { createServer } from 'node:http';

const json = (res, status, body) => {
  res.writeHead(status, { 'content-type': 'application/json' });
  res.end(JSON.stringify(body));
};

export async function startFakeShopify() {
  const state = { requests: [], taken: new Set(), orders: [], failOrders: false, denyOrders: false };
  const server = createServer((req, res) => {
    let raw = '';
    req.on('data', (c) => { raw += c; });
    req.on('end', () => {
      const path = (req.url || '').split('?')[0];
      if (path === '/push') { state.requests.push({ path, op: 'push' }); res.writeHead(201); res.end(); return; }
      if (path === '/admin/oauth/access_token') { state.requests.push({ path, op: 'token' }); json(res, 200, { access_token: 'shpat_fake_cc', expires_in: 86_399 }); return; }
      if (!/^\/admin\/api\/[^/]+\/graphql\.json$/.test(path)) { json(res, 404, { errors: 'Not Found' }); return; }
      let body = {};
      try { body = JSON.parse(raw || '{}'); } catch { /* empty */ }
      const query = String(body.query || '');
      if (/AcxShop\b/.test(query)) { state.requests.push({ path, op: 'shop' }); json(res, 200, { data: { shop: { name: 'Fake Shop' } } }); return; }
      if (/AcxDiscountCollections/.test(query)) {
        state.requests.push({ path, op: 'collections' });
        json(res, 200, { data: {
          bundles: { nodes: [{ id: 'gid://shopify/Collection/2', title: 'Bundles' }] },
          batteries: { nodes: [{ id: 'gid://shopify/Collection/3', title: 'Batteries' }] },
        } });
        return;
      }
      if (/AcxDiscountCreate/.test(query)) {
        const code = String(body.variables?.basicCodeDiscount?.code || '');
        state.requests.push({ path, op: 'create', code });
        if (state.taken.has(code.toUpperCase())) {
          json(res, 200, { data: { discountCodeBasicCreate: { codeDiscountNode: null, userErrors: [{ field: ['basicCodeDiscount', 'code'], code: 'TAKEN', message: 'Code must be unique.' }] } } });
          return;
        }
        json(res, 200, { data: { discountCodeBasicCreate: { codeDiscountNode: { id: `gid://shopify/DiscountCodeNode/${code}`, codeDiscount: { status: 'ACTIVE', title: code } }, userErrors: [] } } });
        return;
      }
      // The order searches (new orders, shipped orders, one order by number). `failOrders` makes Shopify answer 500.
      if (/\borders\(first:/.test(query)) {
        const q = String(body.variables?.q || '');
        state.requests.push({ path, op: 'orders', q });
        if (state.failOrders) { json(res, 500, { errors: 'Internal Server Error' }); return; }
        // What Shopify answers when the app has read_orders but no protected customer data access (new apps since 10 December 2026).
        if (state.denyOrders) { json(res, 200, { errors: [{ message: 'This app is not approved to access the Order object. See https://shopify.dev/docs/apps/launch/protected-customer-data for more details.', extensions: { code: 'ACCESS_DENIED' }, path: ['orders'] }] }); return; }
        const name = /name:#?(\d+)/.exec(q)?.[1];
        const from = Date.parse(/created_at:>='([^']+)'/.exec(q)?.[1] ?? '') || 0;
        const nodes = state.orders.filter((o) => (name ? o.name.replace(/\D/g, '') === name : true) && Date.parse(o.createdAt) >= from && (/fulfillment_status:shipped/.test(q) ? o.fulfillments.length > 0 : true));
        json(res, 200, { data: { orders: { nodes } } });
        return;
      }
      state.requests.push({ path, op: 'other' });
      json(res, 200, { data: {} });
    });
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const url = `http://127.0.0.1:${server.address().port}`;
  return { url, state, stop: () => new Promise((r) => server.close(() => r())) };
}
