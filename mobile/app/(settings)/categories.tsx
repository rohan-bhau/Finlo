import { useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { FormInput } from '../../src/components/FormInput';
import { PrimaryButton } from '../../src/components/PrimaryButton';
import { useGetCategoriesQuery, useGetIncomeSourcesQuery } from '../../src/store/ledgerApi';
import {
  useCreateCategoryMutation,
  useCreateIncomeSourceMutation,
} from '../../src/store/phase3Api';

export default function ManageCategoriesScreen(): JSX.Element {
  const { data: catRes } = useGetCategoriesQuery();
  const { data: srcRes } = useGetIncomeSourcesQuery();
  const [createCategory, { isLoading: isAddingCat }] = useCreateCategoryMutation();
  const [createSource, { isLoading: isAddingSrc }] = useCreateIncomeSourceMutation();

  const [catName, setCatName] = useState('');
  const [presetsCsv, setPresetsCsv] = useState('');
  const [sourceName, setSourceName] = useState('');
  const [error, setError] = useState<string | null>(null);

  const categories = catRes?.data.categories ?? [];
  const sources = srcRes?.data.sources ?? [];

  async function handleAddCategory(): Promise<void> {
    setError(null);
    if (!catName.trim()) {
      setError('Enter a category name');
      return;
    }
    const presets = presetsCsv
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    try {
      await createCategory({
        name: catName.trim(),
        icon: 'tag',
        presetDescriptions: presets,
      }).unwrap();
      setCatName('');
      setPresetsCsv('');
    } catch {
      setError('Could not add category (name may already exist).');
    }
  }

  async function handleAddSource(): Promise<void> {
    setError(null);
    if (!sourceName.trim()) return;
    try {
      await createSource({ name: sourceName.trim() }).unwrap();
      setSourceName('');
    } catch {
      setError('Could not add income source.');
    }
  }

  return (
    <ScrollView className="flex-1 bg-surface-muted px-4 pt-4 dark:bg-slate-950">
      {error ? (
        <View className="mb-3 rounded-xl border border-danger/30 bg-danger/10 p-3.5">
          <Text className="text-sm text-danger">{error}</Text>
        </View>
      ) : null}

      <Text className="mb-2.5 text-xs font-semibold uppercase tracking-wider text-ink-muted dark:text-slate-400">
        Expense categories ({categories.length})
      </Text>
      <View className="gap-2.5">
        {categories.map((c) => (
          <View
            key={c.id}
            className="rounded-2xl border border-surface-border bg-surface px-4 py-3.5 dark:border-slate-800 dark:bg-slate-900"
          >
            <Text className="text-base font-semibold text-ink dark:text-slate-100">
              {c.name} {c.isSystem ? '(System)' : ''}
            </Text>
            {c.presetDescriptions.length > 0 ? (
              <Text className="mt-1 text-sm text-ink-muted dark:text-slate-400">
                Presets: {c.presetDescriptions.join(', ')}
              </Text>
            ) : null}
          </View>
        ))}
      </View>

      <View className="mt-5 rounded-2xl border border-surface-border bg-surface p-4 dark:border-slate-800 dark:bg-slate-900">
        <Text className="mb-3 text-base font-bold text-ink dark:text-slate-50">
          Add expense category
        </Text>
        <FormInput label="Name" value={catName} onChangeText={setCatName} placeholder="e.g. Gym" />
        <FormInput
          label="Quick description chips (comma separated)"
          value={presetsCsv}
          onChangeText={setPresetsCsv}
          placeholder="Monthly fee, Protein"
        />
        <PrimaryButton
          label="Add category"
          isLoading={isAddingCat}
          onPress={() => void handleAddCategory()}
        />
      </View>

      <Text className="mb-2.5 mt-6 text-xs font-semibold uppercase tracking-wider text-ink-muted dark:text-slate-400">
        Income sources ({sources.length})
      </Text>
      <View className="flex-row flex-wrap gap-2">
        {sources.map((s) => (
          <View
            key={s.id}
            className="rounded-full border border-surface-border bg-surface px-4 py-2 dark:border-slate-700 dark:bg-slate-900"
          >
            <Text className="text-sm font-semibold text-ink dark:text-slate-100">{s.name}</Text>
          </View>
        ))}
      </View>

      <View className="my-5 rounded-2xl border border-surface-border bg-surface p-4 dark:border-slate-800 dark:bg-slate-900">
        <FormInput
          label="Add income source"
          value={sourceName}
          onChangeText={setSourceName}
          placeholder="e.g. Part-time job"
        />
        <PrimaryButton
          label="Add source"
          variant="outline"
          isLoading={isAddingSrc}
          onPress={() => void handleAddSource()}
        />
      </View>
    </ScrollView>
  );
}
