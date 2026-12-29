// Mock pages for app.paxora.io. The real page was never seen from the outside, so the reader is tried
// against several shapes a checkout dashboard could have. Every name, email and number is made up
// (UK 07700 900xxx and example.com are reserved for fiction).
const shell = (title, body) => `<!doctype html><html><head><meta charset="utf-8"><title>${title}</title></head><body>
<header><span>ACX Ebikes</span><nav><a href="/dashboard">Overview</a> <a href="/dashboard/abandoned-checkouts">Abandoned checkouts</a> <a href="/dashboard/orders">Orders</a> <a href="/logout">Sign out</a></nav>
<a href="tel:+442079460000">Support</a><button onclick="window.clicked=(window.clicked||0)+1">Disable abandoned cart emails</button></header>
<main>${body}</main></body></html>`;

/** People who bought: a page with names and numbers that is not the list and must never be read. */
export const orders = shell('Orders', '<h1>Orders</h1><table><tbody><tr><td>Bought Already</td><td>bought@example.com</td><td>07700 900520</td><td>2 hours ago</td></tr></tbody></table>');
/** A dashboard whose menu has no list at all. */
export const noMenu = '<!doctype html><html><head><meta charset="utf-8"><title>Dashboard</title></head><body><header><span>ACX Ebikes</span></header><main><table><tbody><tr><td>Bought Already</td><td>bought@example.com</td><td>07700 900520</td></tr></tbody></table></main></body></html>';

export const login = `<!doctype html><html><head><meta charset="utf-8"><title>Sign in</title></head><body><form><input type="email" name="email"><input type="password" name="password"><button>Sign in</button></form></body></html>`;

export const overview = shell('Dashboard', '<h1>Overview</h1><p>Revenue today</p>');

/** Shape 1: a plain table with every field in a cell. */
export const table = shell('Abandoned checkouts', `<h1>Abandoned checkouts</h1><table><thead><tr><th>Ref</th><th>Customer</th><th>Email</th><th>Phone</th><th>Country</th><th>Cart</th><th>Total</th><th>Started</th><th>Status</th><th></th></tr></thead><tbody>
<tr><td>7712345678</td><td>Tomasz Kowal</td><td>tomasz@example.com</td><td>+48 600 100 200</td><td>Poland</td><td>ACX 3000W Bundle 27.5 inch</td><td>PLN 6,499.00</td><td>2 hours ago</td><td>Abandoned</td><td><a href="https://acxebikes.com/checkouts/recover/tok_tomasz_0001">Recovery link</a></td></tr>
<tr><td>7712345678</td><td>Priya Shah</td><td>priya@example.com</td><td>07700 900511</td><td>United Kingdom</td><td>ACX 72V Battery</td><td>£899.00</td><td>5 hours ago</td><td>Abandoned</td><td><a href="https://acxebikes.com/checkouts/recover/tok_priya_00002">Recovery link</a></td></tr>
<tr><td>7712345678</td><td>Lena Fischer</td><td>lena@example.com</td><td>+49 1512 3456789</td><td>Germany</td><td>ACX 2000W Kit</td><td>€1.249,00</td><td>3 hours ago</td><td>Recovered</td><td></td></tr>
<tr><td>7712345678</td><td>Other Shopper</td><td>other@example.com</td><td>07700 900512</td><td>United Kingdom</td><td>Linen shirt</td><td>£40.00</td><td>1 hour ago</td><td>Abandoned</td><td><a href="https://other-shop.example/checkouts/recover/tok_other_000003">Recovery link</a></td></tr>
</tbody></table>`);

/** Shape 2: cards with no number on the list. The number is on each person's own page. */
export const cards = shell('Abandoned checkouts', `<h1>Abandoned checkouts</h1><div class="grid">
<a class="card" href="/dashboard/abandoned-checkouts/co_aaaa1111"><div><span>Marco Bianchi</span><span>marco@example.com</span></div><div><span>ACX 5000W Bundle</span><span>€2,199.00</span></div><time datetime="${new Date(Date.now() - 4 * 3600_000).toISOString()}">4h</time></a>
<a class="card" href="/dashboard/abandoned-checkouts/co_bbbb2222"><div><span>Aoife Byrne</span><span>aoife@example.com</span></div><div><span>ACX 60V Battery</span><span>€749.00</span></div><time datetime="${new Date(Date.now() - 6 * 3600_000).toISOString()}">6h</time></a>
</div>`);
/** The same list with one person on it: every parent of their card holds "one person", up to the whole page. */
export const oneCard = shell('Abandoned checkouts', `<h1>Abandoned checkouts</h1><div class="stats"><span>Recovered</span><span>12</span></div><div class="grid">
<div class="card"><div><span>Marco Bianchi</span><span>marco@example.com</span><span>+39 333 111 2223</span></div><div><span>ACX 5000W Bundle</span><span>€2,199.00</span></div><img src="https://cdn.shopify.com/s/files/1/0000/0001/thumb.png" alt=""><time datetime="${new Date(Date.now() - 3 * 3600_000).toISOString()}">3 hours ago</time><button>Send reminder</button></div>
</div>`);
export const cardDetail = {
  co_aaaa1111: shell('Checkout', '<h1>Marco Bianchi</h1><p>marco@example.com</p><p><a href="tel:+393331112223">+39 333 111 2223</a></p><p>Italy</p>'),
  co_bbbb2222: shell('Checkout', '<h1>Aoife Byrne</h1><p>aoife@example.com</p><p>Phone</p><p>+353 85 123 4567</p>'),
};

/** Shape 3: almost nothing on screen yet, the people are in the data Next.js wrote into the page. */
const flightRows = [
  { id: 'co_cccc3333', status: 'abandoned', createdAt: new Date(Date.now() - 2 * 3600_000).toISOString(), totalAmount: 1599, currency: 'GBP', recoveryUrl: 'https://acxebikes.com/checkouts/recover/tok_jordan_0004',
    customer: { firstName: 'Jordan', lastName: 'Blake', email: 'jordan@example.com', phone: '+447700900513' }, shippingAddress: { countryCode: 'GB' }, lineItems: [{ title: 'ACX 3000W Bundle', quantity: 1 }] },
  { id: 'co_dddd4444', status: 'recovered', createdAt: new Date(Date.now() - 9 * 3600_000).toISOString(), totalAmount: 499, currency: 'GBP',
    customer: { firstName: 'Casey', lastName: 'Moor', email: 'casey@example.com', phone: '+447700900514' }, lineItems: [{ title: 'ACX Charger', quantity: 2 }] },
];
export const flight = `<!doctype html><html><head><meta charset="utf-8"><title>Abandoned checkouts</title></head><body><header><span>ACX Ebikes</span></header><main><h1>Abandoned checkouts</h1><div id="list">Loading</div></main>
<script>(self.__next_f=self.__next_f||[]).push([0])</script>
<script>self.__next_f.push(${JSON.stringify([1, `5:["$","div",null,{"children":["$","$L6",null,{"store":{"name":"ACX Ebikes"},"checkouts":${JSON.stringify(flightRows)}}]}]\n`])})</script></body></html>`;

/** Shape 4: names only, each row a link to the person's page (and a sign out link that must never be opened). */
export const namesOnly = shell('Abandoned checkouts', `<h1>Abandoned checkouts</h1><table><tbody>
<tr><td><a href="/dashboard/abandoned-checkouts/co_eeee5555">Robin Vale</a></td><td>ACX 2000W Bundle</td><td>Abandoned</td><td><a href="/dashboard/abandoned-checkouts/co_eeee5555/resend">Resend email</a></td></tr></tbody></table>`);
export const namesDetail = shell('Checkout', '<h1>Robin Vale</h1><p>robin@example.com</p><p>+44 7700 900515</p>');

/** Shape 5: another shop's list on the same Paxora account. */
export const otherShop = `<!doctype html><html><head><meta charset="utf-8"><title>Abandoned checkouts</title></head><body><header><span>Lake House Linen</span></header><main><table><tbody>
<tr><td>Wrong Person</td><td>wrong@example.com</td><td>07700 900516</td><td>Abandoned</td></tr></tbody></table></main></body></html>`;

/** Shape 6: rows the reader cannot make sense of (no email, no number, no link). */
export const unreadable = shell('Abandoned checkouts', '<h1>Abandoned checkouts</h1><table><tbody><tr><td>Visitor 1</td><td>Bundle</td></tr><tr><td>Visitor 2</td><td>Battery</td></tr></tbody></table>');
