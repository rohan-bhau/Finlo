export const WALLET_TYPES = [
  'CASH',
  'BANK',
  'BKASH',
  'NAGAD',
  'ROCKET',
  'OTHER',
] as const;

export type WalletType = (typeof WALLET_TYPES)[number];

export const CHARGE_PROVIDERS = [
  'BKASH',
  'NAGAD',
  'ROCKET',
  'BANK_ATM',
] as const;

export type ChargeProvider = (typeof CHARGE_PROVIDERS)[number];

export const CHARGE_MODES = [
  'PRIYO_AGENT',
  'NORMAL_AGENT',
  'PARTNER_ATM',
  'APP',
  'USSD_ISLAMIC',
  'AGENT',
  'DBBL_ATM',
  'OWN_ATM',
  'OTHER_BANK_ATM',
] as const;

export type ChargeMode = (typeof CHARGE_MODES)[number];

export interface DefaultChargeRule {
  provider: ChargeProvider;
  mode: ChargeMode;
  label: string;
  ratePpm: number | null;
  flatPaisa: number | null;
  tier2FlatPaisa: number | null;
  monthlyQuotaPaisa: number | null;
  monthlyTier1Count: number | null;
}

export const DEFAULT_BD_CHARGE_RULES: readonly DefaultChargeRule[] = [
  {
    provider: 'BKASH',
    mode: 'PRIYO_AGENT',
    label: 'bKash Priyo Agent',
    ratePpm: 13950,
    flatPaisa: null,
    tier2FlatPaisa: null,
    monthlyQuotaPaisa: 5_000_000,
    monthlyTier1Count: null,
  },
  {
    provider: 'BKASH',
    mode: 'NORMAL_AGENT',
    label: 'bKash Normal Agent',
    ratePpm: 18500,
    flatPaisa: null,
    tier2FlatPaisa: null,
    monthlyQuotaPaisa: null,
    monthlyTier1Count: null,
  },
  {
    provider: 'BKASH',
    mode: 'PARTNER_ATM',
    label: 'bKash Partner ATM',
    ratePpm: 14900,
    flatPaisa: null,
    tier2FlatPaisa: null,
    monthlyQuotaPaisa: null,
    monthlyTier1Count: null,
  },
  {
    provider: 'NAGAD',
    mode: 'APP',
    label: 'Nagad App',
    ratePpm: 12990,
    flatPaisa: null,
    tier2FlatPaisa: null,
    monthlyQuotaPaisa: null,
    monthlyTier1Count: null,
  },
  {
    provider: 'NAGAD',
    mode: 'USSD_ISLAMIC',
    label: 'Nagad USSD / Islamic',
    ratePpm: 15000,
    flatPaisa: null,
    tier2FlatPaisa: null,
    monthlyQuotaPaisa: null,
    monthlyTier1Count: null,
  },
  {
    provider: 'ROCKET',
    mode: 'AGENT',
    label: 'Rocket Agent',
    ratePpm: 16700,
    flatPaisa: null,
    tier2FlatPaisa: null,
    monthlyQuotaPaisa: null,
    monthlyTier1Count: null,
  },
  {
    provider: 'ROCKET',
    mode: 'DBBL_ATM',
    label: 'Rocket DBBL ATM',
    ratePpm: 9000,
    flatPaisa: null,
    tier2FlatPaisa: null,
    monthlyQuotaPaisa: null,
    monthlyTier1Count: null,
  },
  {
    provider: 'BANK_ATM',
    mode: 'OWN_ATM',
    label: 'Own Bank ATM',
    ratePpm: null,
    flatPaisa: 0,
    tier2FlatPaisa: null,
    monthlyQuotaPaisa: null,
    monthlyTier1Count: null,
  },
  {
    provider: 'BANK_ATM',
    mode: 'OTHER_BANK_ATM',
    label: 'Other Bank ATM (NPSB)',
    ratePpm: null,
    flatPaisa: 1500,
    tier2FlatPaisa: 3000,
    monthlyQuotaPaisa: null,
    monthlyTier1Count: 5,
  },
] as const;

export interface DefaultCategorySeed {
  name: string;
  icon: string;
  presetDescriptions: string[];
  isSystem: boolean;
}

export const DEFAULT_EXPENSE_CATEGORIES: readonly DefaultCategorySeed[] = [
  {
    name: 'Mess & Meal',
    icon: 'utensils',
    presetDescriptions: ['Bazar', 'Mess meal deposit', 'Khala bill', 'Drinking water'],
    isSystem: false,
  },
  {
    name: 'Rent & Utility',
    icon: 'home',
    presetDescriptions: ['Basha bhara', 'Electricity bill', 'Gas bill', 'Wifi bill'],
    isSystem: false,
  },
  {
    name: 'Transport',
    icon: 'bus',
    presetDescriptions: ['Rickshaw', 'Bus fare', 'CNG', 'Pathao'],
    isSystem: false,
  },
  {
    name: 'Education',
    icon: 'graduation-cap',
    presetDescriptions: ['Tuition fee', 'Semester fee', 'Books', 'Photocopy'],
    isSystem: false,
  },
  {
    name: 'Food & Hangout',
    icon: 'coffee',
    presetDescriptions: ['Cha-nasta', 'Lunch outside', 'Dinner outside', 'Adda'],
    isSystem: false,
  },
  {
    name: 'Personal & Groceries',
    icon: 'shopping-bag',
    presetDescriptions: ['Toiletries', 'Laundry', 'Haircut', 'Groceries'],
    isSystem: false,
  },
  {
    name: 'Mobile & Internet',
    icon: 'smartphone',
    presetDescriptions: ['Mobile recharge', 'Data pack'],
    isSystem: false,
  },
  {
    name: 'Medical',
    icon: 'heart-pulse',
    presetDescriptions: ['Medicine', 'Doctor visit'],
    isSystem: false,
  },
  {
    name: 'Cash-out & Bank Charge',
    icon: 'landmark',
    presetDescriptions: ['bKash cash-out charge', 'Nagad cash-out charge', 'ATM fee'],
    isSystem: true,
  },
  {
    name: 'Misc / Other',
    icon: 'layers',
    presetDescriptions: ['Miscellaneous'],
    isSystem: false,
  },
] as const;

export const DEFAULT_INCOME_SOURCES: readonly string[] = [
  'Baba',
  'Tuition',
  'Freelance',
  'Gift',
  'Other',
] as const;

export const DEFAULT_WALLETS: readonly { name: string; type: WalletType }[] = [
  { name: 'Cash', type: 'CASH' },
  { name: 'bKash', type: 'BKASH' },
  { name: 'Bank Account', type: 'BANK' },
  { name: 'Nagad', type: 'NAGAD' },
  { name: 'Rocket', type: 'ROCKET' },
] as const;
