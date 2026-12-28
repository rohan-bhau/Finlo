import { useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useDispatch } from 'react-redux';
import {
  RecordingPresets,
  requestRecordingPermissionsAsync,
  setAudioModeAsync,
  useAudioRecorder,
} from 'expo-audio';
import { Check, Mic, Send, Square, X } from 'lucide-react-native';
import { formatBdtFromPaisa, type AiActionDraftDto } from '@finlo/shared';
import { AppHeader } from '../../src/components/AppHeader';
import { useAppTheme } from '../../src/hooks/useAppTheme';
import { extractApiErrorMessage } from '../../src/lib/errorMessage';
import type { AppDispatch } from '../../src/store';
import { showToast } from '../../src/store/toastSlice';
import {
  useAiChatMutation,
  useAiTranscribeMutation,
  useCancelAiDraftMutation,
  useConfirmAiDraftMutation,
  useGetAiInsightsQuery,
} from '../../src/store/aiApi';

interface ChatBubble {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  drafts?: AiActionDraftDto[];
}

const BASE64_CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  const parts: string[] = [];
  for (let i = 0; i < bytes.length; i += 3) {
    const a = bytes[i]!;
    const b = i + 1 < bytes.length ? bytes[i + 1]! : 0;
    const c = i + 2 < bytes.length ? bytes[i + 2]! : 0;
    const triple = (a << 16) | (b << 8) | c;
    parts.push(
      BASE64_CHARS[(triple >> 18) & 63]! +
        BASE64_CHARS[(triple >> 12) & 63]! +
        (i + 1 < bytes.length ? BASE64_CHARS[(triple >> 6) & 63]! : '=') +
        (i + 2 < bytes.length ? BASE64_CHARS[triple & 63]! : '=')
    );
  }
  return parts.join('');
}

const QUICK_PROMPTS = [
  'Ei masher summary dao',
  'Kivabe ei mashe 2000 taka save korbo?',
  'Cash-out charge koto gelo?',
];

export default function AiCoachScreen(): JSX.Element {
  const dispatch = useDispatch<AppDispatch>();
  const { colors } = useAppTheme();
  const { data: insightRes } = useGetAiInsightsQuery();
  const [sendChat, { isLoading: isThinking }] = useAiChatMutation();
  const [transcribe, { isLoading: isTranscribing }] = useAiTranscribeMutation();
  const [confirmDraft, { isLoading: isConfirming }] = useConfirmAiDraftMutation();
  const [cancelDraft] = useCancelAiDraftMutation();

  const [messages, setMessages] = useState<ChatBubble[]>([]);
  const [inputText, setInputText] = useState('');
  const [isRecording, setIsRecording] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [draftStates, setDraftStates] = useState<Record<string, 'CONFIRMED' | 'CANCELLED'>>({});
  const audioRecorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);

  const insights = insightRes?.data;

  async function handleSend(overrideText?: string): Promise<void> {
    const text = (overrideText ?? inputText).trim();
    if (!text || isThinking) return;

    setError(null);
    setInputText('');

    const userBubble: ChatBubble = {
      id: `u-${Date.now()}`,
      role: 'user',
      content: text,
    };

    const history = messages.slice(-6).map((m) => ({ role: m.role, content: m.content }));
    setMessages((prev) => [...prev, userBubble]);

    try {
      const res = await sendChat({ message: text, history }).unwrap();
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          content: res.data.reply,
          drafts: res.data.drafts,
        },
      ]);
    } catch (err: unknown) {
      const msg = extractApiErrorMessage(err, 'Unable to reach Coach right now. Try again.');
      setError(msg);
      dispatch(showToast({ variant: 'error', message: msg }));
    }
  }

  async function handleToggleRecording(): Promise<void> {
    setError(null);

    if (isRecording) {
      setIsRecording(false);
      try {
        await audioRecorder.stop();
        const uri = audioRecorder.uri;
        if (!uri) {
          dispatch(showToast({ variant: 'error', message: 'No audio was recorded.' }));
          return;
        }

        const fileResp = await fetch(uri);
        const arrayBuf = await fileResp.arrayBuffer();
        if (arrayBuf.byteLength === 0) {
          dispatch(showToast({ variant: 'error', message: 'Recording was empty. Hold a bit longer.' }));
          return;
        }

        const base64 = arrayBufferToBase64(arrayBuf);
        const res = await transcribe({ audioBase64: base64, mimeType: 'audio/m4a' }).unwrap();
        if (res.data.transcript) {
          setInputText((prev) => (prev ? `${prev} ${res.data.transcript}` : res.data.transcript));
          dispatch(showToast({ variant: 'success', message: 'Voice transcribed' }));
        } else {
          dispatch(showToast({ variant: 'info', message: 'Could not hear speech clearly.' }));
        }
      } catch (err: unknown) {
        const msg = extractApiErrorMessage(
          err,
          'Could not transcribe voice clip. Ensure GROQ_API_KEY is set in server/.env.'
        );
        setError(msg);
        dispatch(showToast({ variant: 'error', message: msg }));
      }
      return;
    }

    try {
      const permission = await requestRecordingPermissionsAsync();
      if (!permission.granted) {
        setError('Microphone permission is required for voice entry.');
        return;
      }
      await setAudioModeAsync({
        allowsRecording: true,
        playsInSilentMode: true,
      });
      await audioRecorder.prepareToRecordAsync();
      audioRecorder.record();
      setIsRecording(true);
    } catch {
      setError('Unable to start audio recording.');
    }
  }

  async function handleConfirmDraft(draftId: string): Promise<void> {
    setError(null);
    try {
      await confirmDraft(draftId).unwrap();
      setDraftStates((prev) => ({ ...prev, [draftId]: 'CONFIRMED' }));
      dispatch(showToast({ variant: 'success', message: 'Saved to your ledger' }));
    } catch (err: unknown) {
      const msg = extractApiErrorMessage(
        err,
        'Could not confirm action (it may have expired or target month is locked).'
      );
      setError(msg);
      dispatch(showToast({ variant: 'error', message: msg }));
    }
  }

  async function handleCancelDraft(draftId: string): Promise<void> {
    try {
      await cancelDraft(draftId).unwrap();
    } finally {
      setDraftStates((prev) => ({ ...prev, [draftId]: 'CANCELLED' }));
      dispatch(showToast({ variant: 'info', message: 'Draft cancelled' }));
    }
  }

  return (
    <SafeAreaView edges={['top']} className="flex-1 bg-surface-muted dark:bg-slate-950">
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        className="flex-1"
      >
        <AppHeader
          title="Finance Coach"
          subtitle="Banglish / English chat & voice"
        />

        <ScrollView className="flex-1 px-4 pt-3.5" keyboardShouldPersistTaps="handled">
          {insights ? (
            <View className="mb-4 rounded-2xl border border-surface-border bg-surface p-4 dark:border-slate-800 dark:bg-slate-900">
              <Text className="text-xs font-semibold uppercase tracking-wider text-ink-muted dark:text-slate-400">
                {insights.yearMonth} saving insights
              </Text>
              {insights.cashoutFeesPaisa > 0 ? (
                <Text className="mt-2 text-sm font-semibold text-ink dark:text-slate-100">
                  Cash-out & ATM charges this month: {formatBdtFromPaisa(insights.cashoutFeesPaisa)}
                </Text>
              ) : null}
              <View className="mt-2 gap-1.5">
                {insights.tips.map((tip) => (
                  <Text
                    key={tip}
                    className="text-sm leading-5 text-ink-secondary dark:text-slate-300"
                  >
                    - {tip}
                  </Text>
                ))}
              </View>
            </View>
          ) : null}

          <ScrollView horizontal showsHorizontalScrollIndicator={false} className="mb-4">
            <View className="flex-row gap-2">
              {QUICK_PROMPTS.map((prompt) => (
                <Pressable
                  key={prompt}
                  onPress={() => void handleSend(prompt)}
                  accessibilityRole="button"
                  className="rounded-full border border-surface-border bg-surface px-4 py-2 dark:border-slate-800 dark:bg-slate-900"
                >
                  <Text className="text-sm font-medium text-ink dark:text-slate-100">{prompt}</Text>
                </Pressable>
              ))}
            </View>
          </ScrollView>

          {error ? (
            <View className="mb-3 rounded-lg border border-danger/30 bg-danger/10 p-3">
              <Text className="text-xs text-danger">{error}</Text>
            </View>
          ) : null}

          <View className="gap-3 pb-6">
            {messages.map((msg) => (
              <View
                key={msg.id}
                className={msg.role === 'user' ? 'items-end' : 'items-start'}
              >
                <View
                  className={`max-w-[88%] rounded-xl px-4 py-3 ${
                    msg.role === 'user'
                      ? 'bg-brand'
                      : 'border border-surface-border bg-surface dark:border-slate-800 dark:bg-slate-900'
                  }`}
                >
                  <Text
                    className={`text-sm leading-5 ${
                      msg.role === 'user' ? 'text-white' : 'text-ink dark:text-slate-100'
                    }`}
                  >
                    {msg.content}
                  </Text>
                </View>

                {msg.drafts && msg.drafts.length > 0 ? (
                  <View className="mt-2 w-full gap-2">
                    {msg.drafts.map((draft) => {
                      const localState = draftStates[draft.id];
                      return (
                        <View
                          key={draft.id}
                          className="rounded-xl border border-brand/40 bg-surface p-4 dark:border-emerald-800 dark:bg-slate-900"
                        >
                          <Text className="text-sm font-bold text-ink dark:text-slate-50">
                            {draft.title}
                          </Text>
                          <View className="mt-2 gap-1">
                            {draft.summaryLines.map((line) => (
                              <Text
                                key={line}
                                className="text-xs text-ink-secondary dark:text-slate-300"
                              >
                                {line}
                              </Text>
                            ))}
                          </View>

                          {draft.diffRows.length > 0 ? (
                            <View className="mt-2.5 gap-1 rounded-lg bg-surface-muted p-2.5 dark:bg-slate-800">
                              {draft.diffRows.map((row) => (
                                <Text
                                  key={row.field}
                                  className="text-xs text-ink dark:text-slate-100"
                                >
                                  {row.field}: {row.before} {'->'} {row.after}
                                </Text>
                              ))}
                            </View>
                          ) : null}

                          {draft.warningMessage ? (
                            <Text className="mt-2 text-xs font-medium text-warning">
                              {draft.warningMessage}
                            </Text>
                          ) : null}

                          {localState === 'CONFIRMED' ? (
                            <View className="mt-3 flex-row items-center gap-1.5">
                              <Check size={15} color="#059669" />
                              <Text className="text-xs font-semibold text-brand">
                                Confirmed and saved
                              </Text>
                            </View>
                          ) : localState === 'CANCELLED' ? (
                            <Text className="mt-3 text-xs text-ink-muted">Cancelled</Text>
                          ) : (
                            <View className="mt-3 flex-row gap-2">
                              <Pressable
                                onPress={() => void handleConfirmDraft(draft.id)}
                                disabled={isConfirming}
                                accessibilityRole="button"
                                className="flex-1 flex-row items-center justify-center gap-1.5 rounded-lg bg-brand py-2.5"
                              >
                                <Check size={15} color="#FFFFFF" />
                                <Text className="text-xs font-semibold text-white">
                                  Confirm & save
                                </Text>
                              </Pressable>
                              <Pressable
                                onPress={() => void handleCancelDraft(draft.id)}
                                accessibilityRole="button"
                                className="flex-row items-center justify-center gap-1 rounded-lg border border-surface-border px-3.5 py-2.5"
                              >
                                <X size={15} color="#475569" />
                                <Text className="text-xs font-semibold text-ink-secondary">
                                  Cancel
                                </Text>
                              </Pressable>
                            </View>
                          )}
                        </View>
                      );
                    })}
                  </View>
                ) : null}
              </View>
            ))}

            {isThinking ? (
              <View className="flex-row items-center gap-2 py-2">
                <ActivityIndicator size="small" color="#059669" />
                <Text className="text-xs text-ink-muted">Analyzing your ledger...</Text>
              </View>
            ) : null}
          </View>
        </ScrollView>

        <View className="flex-row items-center gap-2 border-t border-surface-border bg-surface px-3 py-3 dark:border-slate-800 dark:bg-slate-900">
          <Pressable
            onPress={() => void handleToggleRecording()}
            disabled={isTranscribing}
            accessibilityRole="button"
            accessibilityLabel={isRecording ? 'Stop recording' : 'Record voice'}
            className={`h-11 w-11 items-center justify-center rounded-full ${
              isRecording
                ? 'bg-danger'
                : 'border border-surface-border bg-surface-muted dark:border-slate-700 dark:bg-slate-800'
            }`}
          >
            {isTranscribing ? (
              <ActivityIndicator size="small" color={colors.brand} />
            ) : isRecording ? (
              <Square size={18} color="#FFFFFF" />
            ) : (
              <Mic size={19} color={colors.ink} />
            )}
          </Pressable>

          <TextInput
            value={inputText}
            onChangeText={setInputText}
            placeholder="Type or record in Banglish..."
            placeholderTextColor="#94A3B8"
            className="h-11 flex-1 rounded-xl border border-surface-border bg-surface-muted px-3.5 text-base text-ink dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
          />

          <Pressable
            onPress={() => void handleSend()}
            disabled={!inputText.trim() || isThinking}
            accessibilityRole="button"
            accessibilityLabel="Send message"
            className={`h-11 w-11 items-center justify-center rounded-full ${
              inputText.trim() && !isThinking ? 'bg-brand' : 'bg-brand/40'
            }`}
          >
            <Send size={18} color="#FFFFFF" />
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
