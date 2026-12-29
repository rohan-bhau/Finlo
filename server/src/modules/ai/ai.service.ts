import {
  ERROR_CODES,
  aiProposedActionSchema,
  aiStructuredModelOutputSchema,
  calculateCashoutCharge,
  formatBdtFromPaisa,
  type AiActionDraftDto,
  type AiChatRequest,
  type AiChatResponseDto,
  type AiDiffRow,
  type AiInsightDto,
  type AiProposedAction,
} from '@finlo/shared';
import { env } from '../../config/env.js';
import { prisma } from '../../config/prisma.js';
import { AppError } from '../../lib/errors.js';
import { listCategories, listIncomeSources } from '../categories/categories.service.js';
import { getMonthlyChargeUsage, listChargeRules } from '../charges/charges.service.js';
import { assertLedgerWritable, getPreviousYearMonth } from '../months/month.helper.js';
import { getCurrentDashboard, getMonthDetail } from '../months/months.service.js';
import {
  createExpenseTransaction,
  createIncomeTransaction,
  createTransferTransaction,
  deleteTransaction,
  listTransactions,
  updateTransaction,
} from '../transactions/transactions.service.js';
import { listWallets } from '../wallets/wallets.service.js';
import { createHawlat, listHawlats, settleHawlat } from '../hawlats/hawlats.service.js';
import { callFreeLlmRouter, type LlmMessage } from './llm.router.js';

const DRAFT_TTL_MS = 5 * 60 * 1000;

interface StoredDraftSummary {
  title: string;
  summaryLines: string[];
  diffRows: AiDiffRow[];
  warningMessage: string | null;
}

function buildSystemPrompt(contextJson: string): string {
  return [
    'You are the Finlo Personal Finance Coach — a smart, friendly, human-like finance buddy for a user in Bangladesh (currency: BDT; 1 BDT = 100 paisa).',
    'CONVERSATION STYLE:',
    '- Reply naturally like a thoughtful human friend in the EXACT language the user uses (if they write Banglish, reply in natural Banglish; if English, reply in English).',
    '- Answer the user’s specific question directly. NEVER repeat a canned monthly summary unless they actually asked for a summary.',
    '- Format replies cleanly so they are easy to scan: use short paragraphs, **bold** for key BDT amounts or highlights, and concise "- " bullet points when listing multiple items.',
    '- For complex multi-step requests involving multiple wallets (Bank, bKash, Nagad, Rocket, Cash) and transfers/cash-outs, you may return up to 8 ordered items in "proposedActions" (put income and transfers before expenses).',
    '- When proposing an action in "proposedActions", tell the user to tap "Confirm & save" below (do not say it is already saved).',
    '- If ADDITIONAL_CONTEXT has creator info and the user asks who made/built Finlo, follow this natural style: "Finlo was created by <name>, who is a <role and location from ADDITIONAL_CONTEXT>. If you are interested, you can check out his [GitHub](url) and [Portfolio](url)..." (include LinkedIn if present; share phone ONLY if explicitly asked).',
    '- Vary your phrasing naturally based on the conversation history; keep replies concise, warm, and genuinely helpful.',
    '- Never guess or fabricate numbers. Every BDT amount, wallet balance, or transaction detail you mention MUST come accurately from USER_CONTEXT.',
    'STRICT SECURITY RULES:',
    '1. You can ONLY reference walletId, categoryId, incomeSourceId, and targetTransactionId values present in USER_CONTEXT.',
    '2. Never invent IDs. If the user asks to edit or delete a transaction and multiple similar entries exist, do NOT propose an action; list the matching dates/amounts and ask which one they mean.',
    '3. You cannot mutate data directly. Any expense, income, transfer/cash-out, edit, or delete must be placed inside "proposedActions" so the user can review and confirm it.',
    '4. Always convert BDT amounts into integer paisa (e.g., 500 BDT = 50000).',
    '5. BALANCE GUARD: Never allow a wallet to go negative. Before proposing CREATE_EXPENSE, CREATE_TRANSFER, or CREATE_HAWLAT (LENT), check the wallet balance in USER_CONTEXT (accounting for any earlier CREATE_INCOME / CREATE_HAWLAT BORROWED / CREATE_TRANSFER in the same proposedActions). If balance is insufficient, do NOT propose the expense — tell the user how much is available, suggest another wallet with enough funds, or ask if they want to record a Hawlat (borrowed) or Receive first.',
    '6. Respond ONLY with a valid JSON object matching: {"reply": string, "proposedActions": [...]}.',
    'Allowed proposedActions shapes:',
    '- {"actionType":"CREATE_EXPENSE","amountPaisa":int,"walletId":string,"categoryId":string,"description":string}',
    '- {"actionType":"CREATE_INCOME","amountPaisa":int,"walletId":string,"incomeSourceId":string|null,"description":string}',
    '- {"actionType":"CREATE_TRANSFER","amountPaisa":int,"walletId":string,"toWalletId":string,"description":string,"chargeProvider":"BKASH"|"NAGAD"|"ROCKET"|"BANK_ATM"|null,"chargeMode":"PRIYO_AGENT"|"NORMAL_AGENT"|"PARTNER_ATM"|"APP"|"USSD_ISLAMIC"|"AGENT"|"DBBL_ATM"|"OWN_ATM"|"OTHER_BANK_ATM"|null}',
    '- {"actionType":"EDIT_TX","targetTransactionId":string,"amountPaisa"?:int,"description"?:string}',
    '- {"actionType":"DELETE_TX","targetTransactionId":string}',
    '- {"actionType":"CREATE_HAWLAT","direction":"BORROWED"|"LENT","personName":string,"amountPaisa":int,"walletId":string,"note"?:string}',
    '- {"actionType":"SETTLE_HAWLAT","hawlatId":string,"amountPaisa":int,"walletId":string}',
    ...(env.AI_CUSTOM_CONTEXT ? ['', `ADDITIONAL_CONTEXT: ${env.AI_CUSTOM_CONTEXT}`] : []),
    '',
    `USER_CONTEXT: ${contextJson}`,
  ].join('\n');
}

async function createValidatedDraft(
  userId: string,
  action: AiProposedAction
): Promise<AiActionDraftDto | null> {
  const expiresAt = new Date(Date.now() + DRAFT_TTL_MS);

  if (action.actionType === 'CREATE_EXPENSE') {
    const [wallet, category] = await Promise.all([
      prisma.wallet.findFirst({ where: { id: action.walletId, userId, isArchived: false } }),
      prisma.category.findFirst({
        where: { id: action.categoryId, userId, type: 'EXPENSE', isArchived: false },
      }),
    ]);
    if (!wallet || !category) return null;

    const summary: StoredDraftSummary = {
      title: 'Add Expense',
      summaryLines: [
        `Amount: ${formatBdtFromPaisa(action.amountPaisa)}`,
        `Wallet: ${wallet.name}`,
        `Category: ${category.name}`,
        `Description: ${action.description}`,
      ],
      diffRows: [],
      warningMessage: null,
    };

    const draft = await prisma.aiActionDraft.create({
      data: {
        userId,
        actionType: 'CREATE_EXPENSE',
        payloadJson: action,
        diffSummaryJson: summary as unknown as object,
        status: 'PENDING',
        expiresAt,
      },
    });

    return {
      id: draft.id,
      actionType: draft.actionType,
      status: draft.status,
      expiresAt: draft.expiresAt.toISOString(),
      ...summary,
    };
  }

  if (action.actionType === 'CREATE_INCOME') {
    const wallet = await prisma.wallet.findFirst({
      where: { id: action.walletId, userId, isArchived: false },
    });
    if (!wallet) return null;

    const source = action.incomeSourceId
      ? await prisma.incomeSource.findFirst({
        where: { id: action.incomeSourceId, userId, isArchived: false },
      })
      : null;

    const summary: StoredDraftSummary = {
      title: 'Record Money Received',
      summaryLines: [
        `Amount: +${formatBdtFromPaisa(action.amountPaisa)}`,
        `To Wallet: ${wallet.name}`,
        ...(source ? [`Source: ${source.name}`] : []),
        `Note: ${action.description}`,
      ],
      diffRows: [],
      warningMessage: null,
    };

    const draft = await prisma.aiActionDraft.create({
      data: {
        userId,
        actionType: 'CREATE_INCOME',
        payloadJson: { ...action, incomeSourceId: source?.id ?? null },
        diffSummaryJson: summary as unknown as object,
        status: 'PENDING',
        expiresAt,
      },
    });

    return {
      id: draft.id,
      actionType: draft.actionType,
      status: draft.status,
      expiresAt: draft.expiresAt.toISOString(),
      ...summary,
    };
  }

  if (action.actionType === 'CREATE_TRANSFER') {
    if (action.walletId === action.toWalletId) return null;
    const [fromWallet, toWallet] = await Promise.all([
      prisma.wallet.findFirst({ where: { id: action.walletId, userId, isArchived: false } }),
      prisma.wallet.findFirst({ where: { id: action.toWalletId, userId, isArchived: false } }),
    ]);
    if (!fromWallet || !toWallet) return null;

    const summaryLines = [
      `Transfer: ${formatBdtFromPaisa(action.amountPaisa)}`,
      `Route: ${fromWallet.name} -> ${toWallet.name}`,
    ];
    let warningMessage: string | null = null;

    if (action.chargeProvider && action.chargeMode) {
      const [rules, usage] = await Promise.all([
        listChargeRules(userId),
        getMonthlyChargeUsage(userId),
      ]);
      const rule = rules.find(
        (r) => r.provider === action.chargeProvider && r.mode === action.chargeMode
      );
      const normalBkash = rules.find(
        (r) => r.provider === 'BKASH' && r.mode === 'NORMAL_AGENT'
      );
      if (rule) {
        const calc = calculateCashoutCharge({
          amountPaisa: action.amountPaisa,
          rule,
          fallbackNormalRatePpm: normalBkash?.ratePpm ?? 18500,
          usedMonthlyQuotaPaisa: usage.bkashPriyoUsedPaisa,
          usedMonthlyTier1Count: usage.npsbOtherAtmUsedCount,
          overrideChargePaisa: action.overrideChargePaisa ?? null,
        });
        summaryLines.push(`Auto Charge Expense: ${formatBdtFromPaisa(calc.chargePaisa)}`);
        summaryLines.push(
          `Total Deducted from ${fromWallet.name}: ${formatBdtFromPaisa(calc.totalDeductedPaisa)}`
        );
        summaryLines.push(`Auto Description: ${calc.autoDescription}`);
        warningMessage = calc.warningMessage;
      }
    }

    const summary: StoredDraftSummary = {
      title: 'Confirm Cash-Out / Transfer',
      summaryLines,
      diffRows: [],
      warningMessage,
    };

    const draft = await prisma.aiActionDraft.create({
      data: {
        userId,
        actionType: 'CREATE_TRANSFER',
        payloadJson: action,
        diffSummaryJson: summary as unknown as object,
        status: 'PENDING',
        expiresAt,
      },
    });

    return {
      id: draft.id,
      actionType: draft.actionType,
      status: draft.status,
      expiresAt: draft.expiresAt.toISOString(),
      ...summary,
    };
  }

  if (action.actionType === 'EDIT_TX' || action.actionType === 'DELETE_TX') {
    const existing = await prisma.transaction.findFirst({
      where: { id: action.targetTransactionId, userId },
      include: { monthLedger: true, wallet: { select: { name: true } } },
    });
    if (!existing) return null;

    try {
      assertLedgerWritable(existing.monthLedger);
    } catch {
      return null;
    }

    const diffRows: AiDiffRow[] = [];
    if (action.actionType === 'EDIT_TX') {
      if (action.amountPaisa !== undefined && action.amountPaisa !== Number(existing.amountPaisa)) {
        diffRows.push({
          field: 'Amount',
          before: formatBdtFromPaisa(Number(existing.amountPaisa)),
          after: formatBdtFromPaisa(action.amountPaisa),
        });
      }
      if (action.description !== undefined && action.description !== existing.description) {
        diffRows.push({
          field: 'Description',
          before: existing.description,
          after: action.description,
        });
      }
      if (diffRows.length === 0) return null;
    } else {
      diffRows.push({
        field: 'Delete entry',
        before: `${existing.description} (${formatBdtFromPaisa(Number(existing.amountPaisa))})`,
        after: 'Removed',
      });
    }

    const summary: StoredDraftSummary = {
      title: action.actionType === 'EDIT_TX' ? 'Confirm Edit' : 'Confirm Delete',
      summaryLines: [
        `Date: ${existing.occurredAt.toISOString().slice(0, 10)}`,
        `Wallet: ${existing.wallet.name}`,
      ],
      diffRows,
      warningMessage:
        action.actionType === 'DELETE_TX' && existing.type === 'TRANSFER'
          ? 'Deleting this transfer will also remove its linked auto-charge expense.'
          : null,
    };

    const draft = await prisma.aiActionDraft.create({
      data: {
        userId,
        actionType: action.actionType,
        targetTransactionId: existing.id,
        payloadJson: action,
        diffSummaryJson: summary as unknown as object,
        status: 'PENDING',
        expiresAt,
      },
    });

    return {
      id: draft.id,
      actionType: draft.actionType,
      status: draft.status,
      expiresAt: draft.expiresAt.toISOString(),
      ...summary,
    };
  }

  if (action.actionType === 'CREATE_HAWLAT') {
    const wallet = await prisma.wallet.findFirst({
      where: { id: action.walletId, userId, isArchived: false },
    });
    if (!wallet) return null;

    const isBorrowed = action.direction === 'BORROWED';
    const summary: StoredDraftSummary = {
      title: isBorrowed ? 'Record Hawlat (Borrowed)' : 'Record Hawlat (Lent)',
      summaryLines: [
        `Person: ${action.personName}`,
        `Amount: ${isBorrowed ? '+' : '-'}${formatBdtFromPaisa(action.amountPaisa)}`,
        `Wallet: ${wallet.name}`,
        ...(action.note ? [`Note: ${action.note}`] : []),
      ],
      diffRows: [],
      warningMessage: isBorrowed
        ? 'Adds to wallet balance without counting as personal income.'
        : 'Deducts from wallet and tracks as owed to you.',
    };

    const draft = await prisma.aiActionDraft.create({
      data: {
        userId,
        actionType: 'CREATE_HAWLAT',
        payloadJson: action,
        diffSummaryJson: summary as unknown as object,
        status: 'PENDING',
        expiresAt,
      },
    });

    return {
      id: draft.id,
      actionType: draft.actionType,
      status: draft.status,
      expiresAt: draft.expiresAt.toISOString(),
      ...summary,
    };
  }

  if (action.actionType === 'SETTLE_HAWLAT') {
    const [hawlat, wallet] = await Promise.all([
      prisma.hawlat.findFirst({ where: { id: action.hawlatId, userId } }),
      prisma.wallet.findFirst({ where: { id: action.walletId, userId, isArchived: false } }),
    ]);
    if (!hawlat || !wallet || hawlat.status === 'SETTLED') return null;

    const isRepaying = hawlat.direction === 'BORROWED';
    const summary: StoredDraftSummary = {
      title: isRepaying ? 'Repay Hawlat' : 'Receive Hawlat Back',
      summaryLines: [
        `Person: ${hawlat.personName}`,
        `Amount: ${formatBdtFromPaisa(action.amountPaisa)}`,
        `Wallet: ${wallet.name}`,
      ],
      diffRows: [],
      warningMessage: null,
    };

    const draft = await prisma.aiActionDraft.create({
      data: {
        userId,
        actionType: 'SETTLE_HAWLAT',
        payloadJson: action,
        diffSummaryJson: summary as unknown as object,
        status: 'PENDING',
        expiresAt,
      },
    });

    return {
      id: draft.id,
      actionType: draft.actionType,
      status: draft.status,
      expiresAt: draft.expiresAt.toISOString(),
      ...summary,
    };
  }

  return null;
}

function buildLocalFallbackReply(
  userMessage: string,
  ctx: {
    month: string;
    availablePaisa: number;
    receivedPaisa: number;
    spentPaisa: number;
    safeDailySpendPaisa: number;
    remainingDaysInMonth: number;
    bkashPriyoUsedPaisa: number;
    bkashPriyoQuotaPaisa: number;
    wallets: Array<{ id: string; name: string; type: string; balancePaisa: number }>;
    categories: Array<{ id: string; name: string }>;
    incomeSources: Array<{ id: string; name: string }>;
  }
): { reply: string; proposedActions: AiProposedAction[] } {
  const lower = userMessage.toLowerCase();

  // Detect quick numeric expense/income entry like "lunch 150 cash" or "baba 5000 bkash"
  const amountMatch = userMessage.match(/\b(\d+(?:\.\d{1,2})?)\b/);
  const matchedWallet =
    ctx.wallets.find((w) => lower.includes(w.name.toLowerCase())) ??
    ctx.wallets.find((w) => w.type === 'CASH') ??
    ctx.wallets[0];

  const isIncomeIntent = /\b(received|paisi|pelam|baba|allowance|salary|tuition|income)\b/i.test(
    lower
  );
  const isExpenseIntent =
    /\b(khoroch|spent|expense|lunch|dinner|breakfast|meal|rent|bhara|rickshaw|bus|tea|cha|grocery|bazar|bill|bought|kinlam|dilam)\b/i.test(
      lower
    );

  if (amountMatch && matchedWallet && (isIncomeIntent || isExpenseIntent)) {
    const amountPaisa = Math.round(Number(amountMatch[1]) * 100);
    if (amountPaisa > 0) {
      if (isIncomeIntent && !isExpenseIntent) {
        const matchedSource =
          ctx.incomeSources.find((s) => lower.includes(s.name.toLowerCase())) ??
          ctx.incomeSources[0] ??
          null;
        return {
          reply: `${formatBdtFromPaisa(amountPaisa)} ${matchedWallet.name} e receive record korar draft ready korsi. Niche Confirm & save tap koro.`,
          proposedActions: [
            {
              actionType: 'CREATE_INCOME',
              amountPaisa,
              walletId: matchedWallet.id,
              incomeSourceId: matchedSource?.id ?? null,
              description: userMessage.trim().slice(0, 120),
            },
          ],
        };
      }

      const matchedCategory =
        ctx.categories.find((c) => lower.includes(c.name.toLowerCase())) ??
        ctx.categories.find((c) => /meal|food/i.test(c.name) && /lunch|dinner|meal|tea|cha|breakfast/i.test(lower)) ??
        ctx.categories.find((c) => /transport/i.test(c.name) && /rickshaw|bus|uber|cng/i.test(lower)) ??
        ctx.categories[0];

      if (matchedCategory) {
        return {
          reply: `${formatBdtFromPaisa(amountPaisa)} (${matchedCategory.name}) ${matchedWallet.name} theke expense draft ready korsi. Niche Confirm & save tap koro.`,
          proposedActions: [
            {
              actionType: 'CREATE_EXPENSE',
              amountPaisa,
              walletId: matchedWallet.id,
              categoryId: matchedCategory.id,
              description: userMessage.trim().slice(0, 120),
            },
          ],
        };
      }
    }
  }

  if (/\b(charge|cashout|cash-out|priyo|atm|fee)\b/i.test(lower)) {
    const remainingPriyo = Math.max(0, ctx.bkashPriyoQuotaPaisa - ctx.bkashPriyoUsedPaisa);
    return {
      reply: [
        `${ctx.month} e tomar bKash Priyo quota use hoise ${formatBdtFromPaisa(ctx.bkashPriyoUsedPaisa)} / ${formatBdtFromPaisa(ctx.bkashPriyoQuotaPaisa)}.`,
        `Baki Priyo quota ache ${formatBdtFromPaisa(remainingPriyo)} (13.95 BDT/1k rate).`,
        `Cash-out korar time e Normal Agent (18.50/1k) er bodole Priyo Agent ba Nagad App (12.99/1k) use korle charge kom katbe.`,
      ].join(' '),
      proposedActions: [],
    };
  }

  if (/\b(save|komaite|komabo|budget|tip|plan)\b/i.test(lower)) {
    const targetMatch = userMessage.match(/\b(\d{3,6})\b/);
    const targetBdt = targetMatch ? Number(targetMatch[1]) : 2000;
    const perDaySave = Math.ceil(targetBdt / Math.max(1, ctx.remainingDaysInMonth));
    const adjustedDaily = Math.max(0, Math.floor(ctx.safeDailySpendPaisa / 100) - perDaySave);
    return {
      reply: [
        `${ctx.month} e aro ${ctx.remainingDaysInMonth} din baki ache.`,
        `Tomar current available balance ${formatBdtFromPaisa(ctx.availablePaisa)} (safe daily spend ${formatBdtFromPaisa(ctx.safeDailySpendPaisa)}/day).`,
        `${targetBdt} BDT save korte chaile daily spending ~${perDaySave} BDT komiye ${adjustedDaily} BDT/day er moddhe rakho, ar bKash Priyo Agent use kore cash-out charge bachao.`,
      ].join(' '),
      proposedActions: [],
    };
  }

  const walletSummary = ctx.wallets
    .map((w) => `${w.name}: ${formatBdtFromPaisa(w.balancePaisa)}`)
    .join(', ');

  return {
    reply: [
      `${ctx.month} summary: Available ${formatBdtFromPaisa(ctx.availablePaisa)} | Received ${formatBdtFromPaisa(ctx.receivedPaisa)} | Spent ${formatBdtFromPaisa(ctx.spentPaisa)}.`,
      `Safe daily spend: ${formatBdtFromPaisa(ctx.safeDailySpendPaisa)}/day (${ctx.remainingDaysInMonth} days left).`,
      `Wallets: ${walletSummary}.`,
      `Chaile direct likhte paro jemon "lunch 150 cash" ba "kivabe 2000 taka save korbo".`,
    ].join('\n'),
    proposedActions: [],
  };
}

export async function processAiChat(
  userId: string,
  input: AiChatRequest
): Promise<AiChatResponseDto> {
  const [dashboard, wallets, categories, sources, recent, usage, hawlatSummary] = await Promise.all([
    getCurrentDashboard(userId),
    listWallets(userId, false),
    listCategories(userId, false),
    listIncomeSources(userId),
    listTransactions(userId, { limit: 12 }),
    getMonthlyChargeUsage(userId),
    listHawlats(userId),
  ]);

  const contextPayload = {
    month: dashboard.yearMonth,
    availablePaisa: dashboard.totalAvailablePaisa,
    receivedPaisa: dashboard.totalReceivedPaisa,
    spentPaisa: dashboard.totalSpentPaisa,
    safeDailySpendPaisa: dashboard.safeDailySpendPaisa,
    remainingDaysInMonth: dashboard.remainingDaysInMonth,
    bkashPriyoUsedPaisa: usage.bkashPriyoUsedPaisa,
    bkashPriyoQuotaPaisa: usage.bkashPriyoQuotaPaisa,
    hawlats: {
      totalOwedByMePaisa: hawlatSummary.totalOwedByMePaisa,
      totalOwedToMePaisa: hawlatSummary.totalOwedToMePaisa,
      openItems: hawlatSummary.items
        .filter((h) => h.status !== 'SETTLED')
        .slice(0, 15)
        .map((h) => ({
          id: h.id,
          direction: h.direction,
          personName: h.personName,
          remainingPaisa: h.remainingPaisa,
          walletName: h.walletName,
        })),
    },
    wallets: wallets.map((w) => ({
      id: w.id,
      name: w.name,
      type: w.type,
      balancePaisa: w.balancePaisa,
    })),
    categories: categories
      .filter((c) => !c.isSystem)
      .map((c) => ({ id: c.id, name: c.name })),
    incomeSources: sources.map((s) => ({ id: s.id, name: s.name })),
    recentTransactions: recent.items.map((t) => ({
      id: t.id,
      date: t.occurredAt.slice(0, 10),
      type: t.type,
      amountPaisa: t.amountPaisa,
      wallet: t.walletName,
      description: t.description,
    })),
  };

  const messages: LlmMessage[] = [
    { role: 'system', content: buildSystemPrompt(JSON.stringify(contextPayload)) },
    ...input.history.map((m) => ({ role: m.role, content: m.content })),
    { role: 'user', content: input.message },
  ];

  let content: string;
  let providerUsed: string;

  try {
    const llmResult = await callFreeLlmRouter(messages);
    content = llmResult.content;
    providerUsed = llmResult.providerUsed;
  } catch {
    // Fallback to deterministic local ledger coach if no external AI key is configured or rate-limited
    const local = buildLocalFallbackReply(input.message, contextPayload);
    const localDrafts: AiActionDraftDto[] = [];
    for (const proposed of local.proposedActions) {
      const created = await createValidatedDraft(userId, proposed);
      if (created) {
        localDrafts.push(created);
      }
    }
    return {
      reply: local.reply,
      providerUsed: 'finlo-local',
      drafts: localDrafts,
    };
  }

  let parsedJson: unknown = null;
  try {
    parsedJson = JSON.parse(content);
  } catch {
    const startIdx = content.indexOf('{');
    const endIdx = content.lastIndexOf('}');
    if (startIdx !== -1 && endIdx > startIdx) {
      try {
        parsedJson = JSON.parse(content.slice(startIdx, endIdx + 1));
      } catch {
        parsedJson = null;
      }
    }
  }

  if (!parsedJson || typeof parsedJson !== 'object') {
    return {
      reply: content.slice(0, 1800),
      providerUsed,
      drafts: [],
    };
  }

  const validated = aiStructuredModelOutputSchema.safeParse(parsedJson);
  let replyText = '';
  const validActions: AiProposedAction[] = [];

  if (validated.success) {
    replyText = validated.data.reply;
    validActions.push(...validated.data.proposedActions);
  } else {
    const rawObj = parsedJson as { reply?: unknown; proposedActions?: unknown };
    replyText =
      typeof rawObj.reply === 'string' && rawObj.reply.trim().length > 0
        ? rawObj.reply.trim()
        : content.slice(0, 1800);

    if (Array.isArray(rawObj.proposedActions)) {
      for (const item of rawObj.proposedActions.slice(0, 8)) {
        const parsedAction = aiProposedActionSchema.safeParse(item);
        if (parsedAction.success) {
          validActions.push(parsedAction.data);
        }
      }
    }
  }

  const simulatedBalances = new Map<string, number>(
    wallets.map((w) => [w.id, w.balancePaisa])
  );
  const walletNameMap = new Map<string, string>(wallets.map((w) => [w.id, w.name]));
  const blockedNotes: string[] = [];
  const drafts: AiActionDraftDto[] = [];

  for (const proposed of validActions) {
    if (proposed.actionType === 'CREATE_INCOME') {
      simulatedBalances.set(
        proposed.walletId,
        (simulatedBalances.get(proposed.walletId) ?? 0) + proposed.amountPaisa
      );
    } else if (proposed.actionType === 'CREATE_HAWLAT') {
      const bal = simulatedBalances.get(proposed.walletId) ?? 0;
      if (proposed.direction === 'LENT' && bal < proposed.amountPaisa) {
        const wName = walletNameMap.get(proposed.walletId) ?? 'wallet';
        blockedNotes.push(
          `${wName}-e ${formatBdtFromPaisa(bal)} ache, tai ${formatBdtFromPaisa(proposed.amountPaisa)} dhar dite parba na.`
        );
        continue;
      }
      simulatedBalances.set(
        proposed.walletId,
        bal + (proposed.direction === 'BORROWED' ? proposed.amountPaisa : -proposed.amountPaisa)
      );
    } else if (proposed.actionType === 'CREATE_EXPENSE') {
      const bal = simulatedBalances.get(proposed.walletId) ?? 0;
      if (bal < proposed.amountPaisa) {
        const wName = walletNameMap.get(proposed.walletId) ?? 'wallet';
        const altWallet = wallets.find(
          (w) => w.id !== proposed.walletId && (simulatedBalances.get(w.id) ?? 0) >= proposed.amountPaisa
        );
        const hint = altWallet
          ? `Chaile ${altWallet.name} (${formatBdtFromPaisa(simulatedBalances.get(altWallet.id) ?? 0)}) use korte paro, othoba age Hawlat/Receive add koro.`
          : `Age oi wallet-e taka Receive ba Hawlat (dhar) add kore tarpor expense koro.`;
        blockedNotes.push(
          `${wName}-e matro ${formatBdtFromPaisa(bal)} ache, tai ${formatBdtFromPaisa(proposed.amountPaisa)} expense add kora jabe na. ${hint}`
        );
        continue;
      }
      simulatedBalances.set(proposed.walletId, bal - proposed.amountPaisa);
    } else if (proposed.actionType === 'CREATE_TRANSFER') {
      const bal = simulatedBalances.get(proposed.walletId) ?? 0;
      if (bal < proposed.amountPaisa) {
        const wName = walletNameMap.get(proposed.walletId) ?? 'wallet';
        blockedNotes.push(
          `${wName}-e ${formatBdtFromPaisa(bal)} ache, tai ${formatBdtFromPaisa(proposed.amountPaisa)} transfer kora jabe na.`
        );
        continue;
      }
      simulatedBalances.set(proposed.walletId, bal - proposed.amountPaisa);
      simulatedBalances.set(
        proposed.toWalletId,
        (simulatedBalances.get(proposed.toWalletId) ?? 0) + proposed.amountPaisa
      );
    }

    const created = await createValidatedDraft(userId, proposed);
    if (created) {
      drafts.push(created);
    }
  }

  if (blockedNotes.length > 0 && drafts.length === 0) {
    replyText = blockedNotes.join('\n');
  } else if (blockedNotes.length > 0) {
    replyText = `${replyText}\n\n${blockedNotes.join('\n')}`;
  }

  return {
    reply: replyText,
    providerUsed,
    drafts,
  };
}

export async function confirmAiDraft(
  userId: string,
  draftId: string
): Promise<{ draftId: string; status: 'CONFIRMED'; result: unknown }> {
  const draft = await prisma.aiActionDraft.findFirst({
    where: { id: draftId, userId },
  });

  if (!draft) {
    throw new AppError(404, ERROR_CODES.NOT_FOUND, 'Action draft not found');
  }

  if (draft.status !== 'PENDING') {
    throw new AppError(409, ERROR_CODES.CONFLICT, `Action draft is already ${draft.status}`);
  }

  if (draft.expiresAt <= new Date()) {
    await prisma.aiActionDraft.update({
      where: { id: draft.id },
      data: { status: 'EXPIRED' },
    });
    throw new AppError(400, ERROR_CODES.OTP_EXPIRED, 'Action draft expired. Ask again to create a new one.');
  }

  const parsedAction = aiProposedActionSchema.safeParse(draft.payloadJson);
  if (!parsedAction.success) {
    throw new AppError(400, ERROR_CODES.VALIDATION_ERROR, 'Invalid draft payload');
  }

  const action = parsedAction.data;
  let result: unknown;

  if (action.actionType === 'CREATE_EXPENSE') {
    result = await createExpenseTransaction(userId, {
      amountPaisa: action.amountPaisa,
      walletId: action.walletId,
      categoryId: action.categoryId,
      description: action.description,
      createdVia: 'MANUAL',
    });
    if (typeof result === 'object' && result !== null && 'id' in result) {
      await prisma.transaction.update({
        where: { id: (result as { id: string }).id },
        data: { createdVia: 'AI_CONFIRMED' },
      });
    }
  } else if (action.actionType === 'CREATE_INCOME') {
    result = await createIncomeTransaction(userId, {
      amountPaisa: action.amountPaisa,
      walletId: action.walletId,
      incomeSourceId: action.incomeSourceId ?? null,
      description: action.description,
    });
  } else if (action.actionType === 'CREATE_TRANSFER') {
    result = await createTransferTransaction(userId, {
      amountPaisa: action.amountPaisa,
      walletId: action.walletId,
      toWalletId: action.toWalletId,
      description: action.description,
      chargeProvider: action.chargeProvider ?? null,
      chargeMode: action.chargeMode ?? null,
      overrideChargePaisa: action.overrideChargePaisa ?? null,
    });
  } else if (action.actionType === 'EDIT_TX') {
    result = await updateTransaction(userId, action.targetTransactionId, {
      amountPaisa: action.amountPaisa,
      description: action.description,
    });
  } else if (action.actionType === 'DELETE_TX') {
    result = await deleteTransaction(userId, action.targetTransactionId);
  } else if (action.actionType === 'CREATE_HAWLAT') {
    result = await createHawlat(userId, {
      direction: action.direction,
      personName: action.personName,
      amountPaisa: action.amountPaisa,
      walletId: action.walletId,
      note: action.note ?? '',
    });
  } else if (action.actionType === 'SETTLE_HAWLAT') {
    result = await settleHawlat(userId, action.hawlatId, {
      amountPaisa: action.amountPaisa,
      walletId: action.walletId,
    });
  }

  await prisma.aiActionDraft.update({
    where: { id: draft.id },
    data: { status: 'CONFIRMED' },
  });

  return { draftId: draft.id, status: 'CONFIRMED', result };
}

export async function cancelAiDraft(
  userId: string,
  draftId: string
): Promise<{ draftId: string; status: 'CANCELLED' }> {
  const draft = await prisma.aiActionDraft.findFirst({
    where: { id: draftId, userId },
  });
  if (!draft) {
    throw new AppError(404, ERROR_CODES.NOT_FOUND, 'Action draft not found');
  }
  await prisma.aiActionDraft.update({
    where: { id: draft.id },
    data: { status: 'CANCELLED' },
  });
  return { draftId: draft.id, status: 'CANCELLED' };
}

export async function getMonthlySavingInsights(userId: string): Promise<AiInsightDto> {
  const dashboard = await getCurrentDashboard(userId);
  const currentDetail = await getMonthDetail(userId, dashboard.yearMonth);
  const prevYm = getPreviousYearMonth(dashboard.yearMonth);
  const prevDetail = await getMonthDetail(userId, prevYm).catch(() => null);

  const ledger = await prisma.monthLedger.findUnique({
    where: { userId_yearMonth: { userId, yearMonth: dashboard.yearMonth } },
    select: { id: true },
  });

  let cashoutFeesPaisa = 0;
  let normalBkashAmountPaisa = 0;

  if (ledger) {
    const [feeAgg, normalBkashAgg] = await Promise.all([
      prisma.transaction.aggregate({
        where: { userId, monthLedgerId: ledger.id, createdVia: 'AUTO_CHARGE' },
        _sum: { amountPaisa: true },
      }),
      prisma.transaction.aggregate({
        where: {
          userId,
          monthLedgerId: ledger.id,
          type: 'TRANSFER',
          chargeProvider: 'BKASH',
          chargeMode: 'NORMAL_AGENT',
        },
        _sum: { amountPaisa: true },
      }),
    ]);

    cashoutFeesPaisa = Number(feeAgg._sum.amountPaisa ?? 0n);
    normalBkashAmountPaisa = Number(normalBkashAgg._sum.amountPaisa ?? 0n);
  }

  // Savings if Normal Agent (1.85%) had used Priyo Agent (1.395%) -> 0.455% = 4,550 ppm
  const avoidableBkashFeePaisa = Math.round((normalBkashAmountPaisa * 4550) / 1_000_000);

  const tips: string[] = [];
  if (avoidableBkashFeePaisa > 0) {
    tips.push(
      `Using a bKash Priyo Agent instead of Normal Agent this month would have saved ${formatBdtFromPaisa(avoidableBkashFeePaisa)} in cash-out charges.`
    );
  }

  const topCat = currentDetail.categoryBreakdown[0];
  if (topCat) {
    tips.push(
      `Highest spend category is ${topCat.categoryName} (${formatBdtFromPaisa(topCat.totalPaisa)}, ${topCat.percentage}% of monthly spend). Trimming 15% here saves ${formatBdtFromPaisa(Math.round(topCat.totalPaisa * 0.15))}.`
    );
  }

  tips.push(
    `To finish ${dashboard.yearMonth} without running out, keep daily spending under ${formatBdtFromPaisa(dashboard.safeDailySpendPaisa)}/day for the remaining ${dashboard.remainingDaysInMonth} days.`
  );

  return {
    yearMonth: dashboard.yearMonth,
    totalSpentPaisa: dashboard.totalSpentPaisa,
    previousMonthSpentPaisa: prevDetail?.card.totalSpentPaisa ?? 0,
    cashoutFeesPaisa,
    avoidableBkashFeePaisa,
    tips,
  };
}
