import { ScrollView, Text, View } from 'react-native';

const GUIDE_SECTIONS = [
  {
    title: '1. Multi-wallet tracking',
    body: 'Keep Cash, bKash, Bank Account, Nagad, and Rocket balances accurate separately. When you receive money from Baba or another source, tap Receive and choose the exact wallet where it arrived.',
  },
  {
    title: '2. Cash-out & automatic BD charges',
    body: 'When withdrawing cash from bKash, Nagad, Rocket, or a Bank ATM, use Cash-out instead of Expense. Finlo transfers the exact cash to your Cash wallet and automatically creates a linked charge expense with a ready description (tracking your 50,000 BDT/month bKash Priyo quota and 5-withdrawal NPSB ATM tier).',
  },
  {
    title: '3. Fast daily expense logging',
    body: 'Tap Expense, enter the amount, pick a Quick Repeat chip from previous entries or select a category and tap a preset description chip. No long typing required.',
  },
  {
    title: '4. Monthly carry-forward & 3-day grace lock',
    body: 'Remaining wallet balances automatically carry forward into the next month as your Opening Balance. During Days 1 to 3 of a new month, you can still fix mistakes in the previous month. Starting Day 4, past months lock permanently as read-only archive cards.',
  },
  {
    title: '5. Safe Finance Coach',
    body: 'Use the Coach tab to ask questions in Banglish or English, record voice notes, and review monthly saving tips. Every action suggested by the Coach requires your explicit confirmation before saving.',
  },
];

export default function HowToUseScreen(): JSX.Element {
  return (
    <ScrollView className="flex-1 bg-surface-muted px-4 pt-4 dark:bg-slate-950">
      <View className="gap-3.5 pb-10">
        {GUIDE_SECTIONS.map((sec) => (
          <View
            key={sec.title}
            className="rounded-xl border border-surface-border bg-surface p-4 dark:border-slate-800 dark:bg-slate-900"
          >
            <Text className="text-base font-bold text-ink dark:text-slate-50">{sec.title}</Text>
            <Text className="mt-1.5 text-sm leading-6 text-ink-secondary dark:text-slate-300">
              {sec.body}
            </Text>
          </View>
        ))}
      </View>
    </ScrollView>
  );
}
