import { describe, expect, it } from 'vitest';
import { expectedProfit, fundingPct, remainingCapacity, totalReturnPct } from '../components/campaigns/campaignMath.js';
import { signedAmount } from '../components/money/txMeta.js';
import { passwordIssues, USERNAME_RE } from '../utils/validation.js';
import { restockAdvice } from '../components/seller/tools/InventoryTool.jsx';
import i18n from '../i18n/index.js';
import { SITE_LANGUAGES, findLanguage, shortCode } from '../i18n/googleTranslate.js';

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

describe('i18n', () => {
  it('app text is English', () => {
    expect(i18n.language).toBe('en');
    expect(i18n.t('money.withdrawTitle')).toBe('Withdraw funds');
  });
  it('Google language list is valid', () => {
    const codes = SITE_LANGUAGES.map((l) => l.code);
    expect(codes[0]).toBe('en');
    expect(new Set(codes).size).toBe(codes.length);
    expect(findLanguage('ar').rtl).toBe(true);
    expect(findLanguage('xx').code).toBe('en');
    expect(shortCode('zh-CN')).toBe('ZH');
    expect(shortCode('iw')).toBe('HE');
  });
});
