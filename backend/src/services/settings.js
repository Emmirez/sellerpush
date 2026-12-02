import { Setting } from '../models/system.js';

export const DEFAULTS = {
  general: {
    maxActiveInvestmentPerMember: 100000, highValueThreshold: 10000, coolingOffHours: 48, minDepositUsd: 500,
    adminLoginAlerts: { everyLogin: false, newDevices: true, unusualLocations: true, disableNonCritical: false },
    enabledWidgets: null, supportEmail: '', depositInstructions: 'Tell us how much you want to deposit and in which currency. Our finance team will share payment details in the chat. Always use the reference we give you.',
  },
  fees: {
    withdrawal: { calc: 'percent', value: 1, min: 1, mode: 'deducted' },
    transfer: { calc: 'percent', value: 0, mode: 'deducted' },
    subscription: { calc: 'flat', value: 0, mode: 'added' },
    campaign_management: { calc: 'percent', value: 0, mode: 'added' },
    other: { calc: 'flat', value: 0, mode: 'deducted' },
  },
  referral: {
    rewardType: 'fixed', rewardValue: 25, minQualifyingInvestment: 100, attributionDays: 30, expiryDays: 90, reminderDays: 7,
    caps: { lifetime: '', monthly: '', yearly: '' }, minTransfer: 10, ownQualifyingInvestment: 100, requireOwnDeposit: true, dualApproval: false,
    tiers: [{ name: 'Bronze', threshold: 5, reward: 0 }, { name: 'Silver', threshold: 20, reward: 0 }, { name: 'Gold', threshold: 50, reward: 0 }, { name: 'Platinum', threshold: 100, reward: 0 }, { name: 'Diamond', threshold: 250, reward: 0 }],
  },
  referralProgramme: { status: 'active', message: '', scheduledActivation: null, scheduledClosure: null },
  maintenance: { enabled: false, title: 'Scheduled maintenance', message: '', startsAt: null, endsAt: null, showCountdown: false, bypassIps: [], notifyUsers: false },
  securityRules: {
    failed_logins: { response: 'alert' }, unusual_withdrawal: { response: 'alert' }, suspicious_transfer: { response: 'alert' },
    duplicate_account: { response: 'alert' }, unusual_device: { response: 'alert' }, referral_fraud: { response: 'alert' },
  },
};

const cache = new Map();

export async function getSetting(key) {
  if (cache.has(key)) return cache.get(key);
  const doc = await Setting.findOne({ key }).lean();
  const value = doc ? { ...(typeof DEFAULTS[key] === 'object' && !Array.isArray(DEFAULTS[key]) ? DEFAULTS[key] : {}), ...doc.value } : DEFAULTS[key];
  cache.set(key, value);
  return value;
}

export async function setSetting(key, value) {
  await Setting.updateOne({ key }, { $set: { value } }, { upsert: true });
  cache.delete(key);
  return getSetting(key);
}

export const clearSettingsCache = () => cache.clear();
