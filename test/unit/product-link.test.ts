import { describe, expect, it } from 'vitest';
import { DEFAULT_SETTINGS } from '../../src/lib/settings';
import { SUGGESTED_TEMPLATE } from '../../src/recovery';
import { productLink, renderMessage } from '../../src/recovery/template';
import type { CheckoutRow } from '../../src/types';

const pages = [
  { title: 'Test Kit 1000W', url: 'https://shop.example.com/products/test-kit-1000w' },
  { title: 'Test Kit 1000W Pro (live prices)', url: 'https://shop.example.com/products/test-kit-1000w-pro' },
  { title: 'Twin Battery', url: 'https://shop.example.com/products/twin-a' },
  { title: 'Twin Battery', url: 'https://shop.example.com/products/twin-b' },
];
const row = (title: string) => ({ items: JSON.stringify([{ title, quantity: 1 }]), first_name: 'sam', recovery_url: null, total: null, currency: 'GBP' }) as unknown as CheckoutRow;
const opts = { include_link: false, opt_out_line: true, pages };

describe('the product link in a checkout reminder', () => {
  it('finds the page by the basket title, the longest fit wins, and two equal fits give no link', () => {
    expect(productLink(row('Test Kit 1000W'), pages)).toBe(pages[0]!.url);
    expect(productLink(row('test kit 1000w pro - 48V / Black'), pages)).toBe(pages[1]!.url);
    expect(productLink(row('Twin Battery'), pages)).toBe('');
    expect(productLink(row('Something else'), pages)).toBe('');
  });

  it('reaches the customer whole in one message, and its sentence goes when there is no page', () => {
    const withLink = renderMessage(SUGGESTED_TEMPLATE, row('Test Kit 1000W'), DEFAULT_SETTINGS, opts).parts;
    expect(withLink).toHaveLength(1);
    expect(withLink[0]).toContain('another look: https://shop.example.com/products/test-kit-1000w Was something holding you back?');
    const without = renderMessage(SUGGESTED_TEMPLATE, row('Something else'), DEFAULT_SETTINGS, opts).parts.join('\n');
    expect(without).toContain("didn't finish the order. Was something holding you back? Happy to answer anything");
    expect(without).not.toMatch(/link|https|\{|\n/);
  });
});
