import { describe, expect, it } from 'vitest';
import { expectedProfit, fundingPct, remainingCapacity, totalReturnPct } from '../components/campaigns/campaignMath.js';
import { signedAmount } from '../components/money/txMeta.js';
import { passwordIssues, USERNAME_RE } from '../utils/validation.js';
import { restockAdvice } from '../components/seller/tools/InventoryTool.jsx';
import i18n, { applyDocumentLanguage, isRtl } from '../i18n/index.js';

describe('campaign maths (display estimate)', () => {
  it('flat return uses simple percentage', () => {
    expect(expectedProfit(1000, { returnPct: 12, returnType: 'flat', durationDays: 30 })).toBeCloseTo(120);
  });
  it('daily return is simple interest by default', () => {
    expect(expectedProfit(1000, { returnPct: 1, returnType: 'daily', durationDays: 3 })).toBeCloseTo(30);
  });
  it('compounds only when configured', () => {
    expect(expectedProfit(1000, { returnPct: 1, returnType: 'daily', durationDays: 3, compounding: true })).toBeCloseTo(30.301, 2);
    expect(totalReturnPct({ returnPct: 2, returnType: 'daily', durationDays: 5 })).toBe(10);
  });
  it('funding progress and remaining capacity respect max funding', () => {
    const c = { fundingTarget: 50000, maxFunding: 75000, raised: 60000 };
    expect(fundingPct(c)).toBe(100);
    expect(remainingCapacity(c)).toBe(15000);
  });
});

describe('transaction signs', () => {
  it('outflows are negative, inflows positive', () => {
    expect(signedAmount({ kind: 'withdrawal', amountUsd: 50 })).toBe(-50);
    expect(signedAmount({ kind: 'deposit', amountUsd: 50 })).toBe(50);
    expect(signedAmount({ kind: 'adjustment', amountUsd: 20, direction: 'debit' })).toBe(-20);
  });
});

describe('validation', () => {
  it('usernames are 4-16 letters/numbers', () => {
    expect(USERNAME_RE.test('abc')).toBe(false);
    expect(USERNAME_RE.test('Seller2026')).toBe(true);
    expect(USERNAME_RE.test('seller_push')).toBe(false);
    expect(USERNAME_RE.test('a'.repeat(17))).toBe(false);
  });
  it('password policy', () => {
    expect(passwordIssues('Short1')).toContain('length');
    expect(passwordIssues('LongEnoughPass1')).toEqual([]);
  });
});

describe('inventory restock advice', () => {
  it('recommends reorder when cover is below lead time + safety stock', () => {
    const a = restockAdvice({ stock: 50, dailySales: 10, leadTimeDays: 7, safetyDays: 7 });
    expect(a.tone).toBe('text-loss');
    expect(a.qty).toBeGreaterThan(0);
  });
  it('healthy stock needs no reorder', () => {
    expect(restockAdvice({ stock: 1000, dailySales: 5, leadTimeDays: 7 }).qty).toBe(0);
  });
});

describe('i18n', () => {
  it('defaults to English', () => { expect(i18n.language).toBe('en'); });
  it('Arabic switches the document to RTL', () => {
    applyDocumentLanguage('ar');
    expect(document.documentElement.dir).toBe('rtl');
    expect(isRtl('ar')).toBe(true);
    applyDocumentLanguage('en');
    expect(document.documentElement.dir).toBe('ltr');
  });
  it('translates screens in the chosen language', async () => {
    await i18n.changeLanguage('de');
    expect(i18n.t('nav.home')).toBe('Start');
    expect(i18n.t('money.withdrawTitle')).toBe('Guthaben auszahlen');
    await i18n.changeLanguage('fr');
    expect(i18n.t('content.hero.primaryCta')).toBe('Commencer à investir');
    await i18n.changeLanguage('en');
    expect(i18n.t('money.withdrawTitle')).toBe('Withdraw funds');
  });
  it('every language has every English key with the same {{placeholders}}', () => {
    const flat = (o, p = '') => Object.entries(o).flatMap(([k, v]) => (v && typeof v === 'object' ? flat(v, `${p}${k}.`) : [[`${p}${k}`, v]]));
    const ph = (s) => [...String(s).matchAll(/\{\{(\w+)\}\}/g)].map((m) => m[1]).sort().join(',');
    const en = Object.fromEntries(flat(i18n.getResourceBundle('en', 'translation')));
    ['fr', 'de', 'es', 'pt', 'ar', 'nl', 'sv', 'no', 'da', 'fi', 'pl', 'cs', 'hu', 'ro', 'el', 'bg'].forEach((l) => {
      const tr = Object.fromEntries(flat(i18n.getResourceBundle(l, 'translation')));
      const missing = Object.keys(en).filter((k) => tr[k] === undefined);
      expect(missing, `${l} missing keys`).toEqual([]);
      const wrong = Object.keys(en).filter((k) => ph(en[k]) !== ph(tr[k]));
      expect(wrong, `${l} placeholder mismatch`).toEqual([]);
    });
  });
   it('all 17 languages are registered', () => {
    ['en', 'fr', 'de', 'es', 'pt', 'ar', 'nl', 'sv', 'no', 'da', 'fi', 'pl', 'cs', 'hu', 'ro', 'el', 'bg'].forEach( (l) => expect(i18n.hasResourceBundle(l, 'translation')).toBe(true));
  });
});
