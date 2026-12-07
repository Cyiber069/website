import { describe, expect, it, vi } from 'vitest';
vi.mock('../../src/kb', () => ({}));
import { creatorMisfit } from '../../src/tiktok/outreach';

describe('who outreach may message', () => {
  it('takes a person with an ebike', () => {
    expect(creatorMisfit({ handle: 'jake.rides', nickname: 'Jake', caption: 'my 2000w ebike conversion #ebike', bio: 'riding bikes in Leeds' })).toBe('');
    expect(creatorMisfit({ handle: 'sam', caption: 'new video', bio: 'E-bike builds and trails' })).toBe('');
  });
  it('never a Surron, scooter or dirt bike, never a company, and only with a sign of an ebike', () => {
    expect(creatorMisfit({ handle: 'a', caption: 'sur ron light bee wheelies #ebike' })).toMatch(/Surron/);
    expect(creatorMisfit({ handle: 'surronlad', caption: 'ebike' })).toMatch(/Surron/);
    expect(creatorMisfit({ handle: 'b', caption: 'escooter top speed' })).toMatch(/scooter/);
    expect(creatorMisfit({ handle: 'c', caption: 'ebike ride', bio: 'Talaria Sting owner' })).toMatch(/Surron/);
    expect(creatorMisfit({ handle: 'voltbikes.shop', caption: 'ebike' })).toMatch(/shop/);
    expect(creatorMisfit({ handle: 'd', caption: 'ebike', bio: 'Official ebike dealer. DM to order' })).toMatch(/shop/);
    expect(creatorMisfit({ handle: 'e', nickname: 'Tom', caption: 'sunday ride #fyp' })).toMatch(/No sign/);
  });
});
