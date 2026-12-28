import { useEffect, useState } from 'react';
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
import { Check, Mic, Send, Trash2, X } from 'lucide-react-native';
import { formatBdtFromPaisa, type AiActionDraftDto } from '@finlo/shared';
import { AppHeader } from '../../src/components/AppHeader';
import { useAppTheme } from '../../src/hooks/useAppTheme';
import { useFontScale } from '../../src/hooks/useFontScale';
import { extractApiErrorMessage } from '../../src/lib/errorMessage';
import type { AppDispatch } from '../../src/store';
import {
  useAiChatMutation,
  useAiTranscribeMutation,
  useCancelAiDraftMutation,
  useConfirmAiDraftMutation,
  useGetAiInsightsQuery,
} from '../../src/store/aiApi';
import { showToast } from '../../src/store/toastSlice';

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

function normalizeLocalUri(uri: string): string {
  if (
    uri.startsWith('file://') ||
    uri.startsWith('content://') ||
    uri.startsWith('http://') ||
    uri.startsWith('https://') ||
    uri.startsWith('blob:')
  ) {
    return uri;
  }
  return `file://${uri}`;
}

// Read local recording as base64 using Expo's native FileSystem on mobile (avoids RN FormData & XHR file:// bugs)
async function readAudioAsBase64(rawUri: string): Promise<string> {
  const uri = normalizeLocalUri(rawUri);
  if (Platform.OS === 'web') {
    const resp = await fetch(uri);
    const buf = await resp.arrayBuffer();
    return arrayBufferToBase64(buf);
  }

  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const fsLegacy = require('expo-file-system/legacy') as {
      readAsStringAsync?: (fileUri: string, options?: { encoding?: string }) => Promise<string>;
    };
    if (fsLegacy?.readAsStringAsync) {
      const b64 = await fsLegacy.readAsStringAsync(uri, { encoding: 'base64' });
      if (b64 && b64.length > 0) {
        return b64;
      }
    }
  } catch {
    // Fall through to expo-file-system File API
  }

  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const fsNext = require('expo-file-system') as {
    File?: new (fileUri: string) => { arrayBuffer: () => Promise<ArrayBuffer> };
  };
  if (fsNext?.File) {
    const file = new fsNext.File(uri);
    const buf = await file.arrayBuffer();
    return arrayBufferToBase64(buf);
  }

  throw new Error('Unable to read recorded audio file on this device.');
}

function formatDuration(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

const QUICK_PROMPTS = [
  'Ei masher summary dao',
  'Kivabe ei mashe 2000 taka save korbo?',
  'Cash-out charge koto gelo?',
];

const WAVE_BAR_COUNT = 16;

export default function AiCoachScreen(): JSX.Element {
  const dispatch = useDispatch<AppDispatch>();
  const { colors } = useAppTheme();
  const { fs } = useFontScale();
  const { data: insightRes } = useGetAiInsightsQuery();
  const [sendChat, { isLoading: isThinking }] = useAiChatMutation();
  const [transcribe, { isLoading: isTranscribingApi }] = useAiTranscribeMutation();
  const [isUploadingVoice, setIsUploadingVoice] = useState(false);
  const [confirmDraft, { isLoading: isConfirming }] = useConfirmAiDraftMutation();
  const [cancelDraft] = useCancelAiDraftMutation();
  const isTranscribing = isTranscribingApi || isUploadingVoice;

  const [messages, setMessages] = useState<ChatBubble[]>([]);
  const [inputText, setInputText] = useState('');
  const [isRecording, setIsRecording] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const [waveTick, setWaveTick] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [draftStates, setDraftStates] = useState<Record<string, 'CONFIRMED' | 'CANCELLED'>>({});
  const audioRecorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);

  const insights = insightRes?.data;

  useEffect(() => {
    if (!isRecording) {
      setRecordSeconds(0);
      return;
    }
    const secTimer = setInterval(() => {
      setRecordSeconds((prev) => prev + 1);
    }, 1000);
    const waveTimer = setInterval(() => {
      setWaveTick((prev) => prev + 1);
    }, 130);
    return () => {
      clearInterval(secTimer);
      clearInterval(waveTimer);
    };
  }, [isRecording]);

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

  async function handleStartRecording(): Promise<void> {
    setError(null);
    try {
      const permission = await requestRecordingPermissionsAsync();
      if (!permission.granted) {
        const msg = 'Microphone permission is required for voice entry.';
        setError(msg);
        dispatch(showToast({ variant: 'error', message: msg }));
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
      const msg = 'Unable to start audio recording on this device.';
      setError(msg);
      dispatch(showToast({ variant: 'error', message: msg }));
    }
  }

  async function handleCancelRecording(): Promise<void> {
    setIsRecording(false);
    try {
      await audioRecorder.stop();
    } catch {
      // Ignore cleanup error
    }
    dispatch(showToast({ variant: 'info', message: 'Recording discarded' }));
  }

  async function handleFinishRecording(): Promise<void> {
    setIsRecording(false);
    setError(null);
    setIsUploadingVoice(true);
    try {
      await audioRecorder.stop();
      const status = audioRecorder.getStatus();
      const rawUri = audioRecorder.uri ?? status?.url;
      if (!rawUri) {
        dispatch(showToast({ variant: 'error', message: 'No audio file was captured.' }));
        return;
      }

      const uri = normalizeLocalUri(rawUri);
      const isWebm = uri.toLowerCase().endsWith('.webm');
      const mimeType = isWebm ? 'audio/webm' : 'audio/m4a';

      const base64 = await readAudioAsBase64(uri);
      if (!base64 || base64.length < 100) {
        throw new Error('Recorded audio file was empty. Speak clearly and try again.');
      }

      const res = await transcribe({ audioBase64: base64, mimeType }).unwrap();
      const transcript = res.data.transcript;

      if (transcript) {
        setInputText((prev) => (prev ? `${prev} ${transcript}` : transcript));
        dispatch(showToast({ variant: 'success', message: 'Voice transcribed' }));
      } else {
        dispatch(showToast({ variant: 'info', message: 'Could not hear speech clearly.' }));
      }
    } catch (err: unknown) {
      const msg =
        err instanceof Error && err.message
          ? err.message
          : extractApiErrorMessage(err, 'Voice transcription failed. Try again.');
      setError(msg);
      dispatch(showToast({ variant: 'error', message: msg }));
    } finally {
      setIsUploadingVoice(false);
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
        <AppHeader title="Finance Coach" subtitle="Banglish / English chat & voice" />

        <ScrollView className="flex-1 px-4 pt-3.5" keyboardShouldPersistTaps="handled">
          {insights ? (
            <View className="mb-4 rounded-2xl border border-surface-border bg-surface p-4 dark:border-slate-800 dark:bg-slate-900">
              <Text
                style={{ fontSize: fs(12) }}
                className="font-semibold uppercase tracking-wider text-ink-muted dark:text-slate-400"
              >
                {insights.yearMonth} saving insights
              </Text>
              {insights.cashoutFeesPaisa > 0 ? (
                <Text
                  style={{ fontSize: fs(15) }}
                  className="mt-2 font-semibold text-ink dark:text-slate-100"
                >
                  Cash-out & ATM charges this month: {formatBdtFromPaisa(insights.cashoutFeesPaisa)}
                </Text>
              ) : null}
              <View className="mt-2 gap-1.5">
                {insights.tips.map((tip) => (
                  <Text
                    key={tip}
                    style={{ fontSize: fs(15), lineHeight: fs(22) }}
                    className="text-ink-secondary dark:text-slate-300"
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
                  className="rounded-full border border-surface-border bg-surface px-4 py-2.5 dark:border-slate-800 dark:bg-slate-900"
                >
                  <Text
                    style={{ fontSize: fs(14) }}
                    className="font-medium text-ink dark:text-slate-100"
                  >
                    {prompt}
                  </Text>
                </Pressable>
              ))}
            </View>
          </ScrollView>

          {error ? (
            <View className="mb-3 rounded-xl border border-danger/30 bg-danger/10 p-3.5">
              <Text style={{ fontSize: fs(14) }} className="text-danger">
                {error}
              </Text>
            </View>
          ) : null}

          <View className="gap-3 pb-6">
            {messages.map((msg) => (
              <View key={msg.id} className={msg.role === 'user' ? 'items-end' : 'items-start'}>
                <View
                  className={`max-w-[88%] rounded-2xl px-4 py-3 ${
                    msg.role === 'user'
                      ? 'bg-brand'
                      : 'border border-surface-border bg-surface dark:border-slate-800 dark:bg-slate-900'
                  }`}
                >
                  <Text
                    style={{ fontSize: fs(15), lineHeight: fs(22) }}
                    className={msg.role === 'user' ? 'text-white' : 'text-ink dark:text-slate-100'}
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
                          className="rounded-2xl border border-brand/40 bg-surface p-4 dark:border-emerald-800 dark:bg-slate-900"
                        >
                          <Text
                            style={{ fontSize: fs(16) }}
                            className="font-bold text-ink dark:text-slate-50"
                          >
                            {draft.title}
                          </Text>
                          <View className="mt-2 gap-1">
                            {draft.summaryLines.map((line) => (
                              <Text
                                key={line}
                                style={{ fontSize: fs(14) }}
                                className="text-ink-secondary dark:text-slate-300"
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
                                  style={{ fontSize: fs(14) }}
                                  className="text-ink dark:text-slate-100"
                                >
                                  {row.field}: {row.before} {'->'} {row.after}
                                </Text>
                              ))}
                            </View>
                          ) : null}

                          {draft.warningMessage ? (
                            <Text
                              style={{ fontSize: fs(13) }}
                              className="mt-2 font-medium text-warning"
                            >
                              {draft.warningMessage}
                            </Text>
                          ) : null}

                          {localState === 'CONFIRMED' ? (
                            <View className="mt-3 flex-row items-center gap-1.5">
                              <Check size={16} color="#059669" />
                              <Text
                                style={{ fontSize: fs(14) }}
                                className="font-semibold text-brand"
                              >
                                Confirmed and saved
                              </Text>
                            </View>
                          ) : localState === 'CANCELLED' ? (
                            <Text
                              style={{ fontSize: fs(14) }}
                              className="mt-3 text-ink-muted dark:text-slate-400"
                            >
                              Cancelled
                            </Text>
                          ) : (
                            <View className="mt-3 flex-row gap-2">
                              <Pressable
                                onPress={() => void handleConfirmDraft(draft.id)}
                                disabled={isConfirming}
                                accessibilityRole="button"
                                className="flex-1 flex-row items-center justify-center gap-1.5 rounded-xl bg-brand py-2.5"
                              >
                                <Check size={16} color="#FFFFFF" />
                                <Text
                                  style={{ fontSize: fs(14) }}
                                  className="font-semibold text-white"
                                >
                                  Confirm & save
                                </Text>
                              </Pressable>
                              <Pressable
                                onPress={() => void handleCancelDraft(draft.id)}
                                accessibilityRole="button"
                                className="flex-row items-center justify-center gap-1 rounded-xl border border-surface-border px-3.5 py-2.5 dark:border-slate-700"
                              >
                                <X size={16} color={colors.inkSecondary} />
                                <Text
                                  style={{ fontSize: fs(14) }}
                                  className="font-semibold text-ink-secondary dark:text-slate-300"
                                >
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
                <ActivityIndicator size="small" color={colors.brand} />
                <Text
                  style={{ fontSize: fs(14) }}
                  className="text-ink-muted dark:text-slate-400"
                >
                  Analyzing your ledger...
                </Text>
              </View>
            ) : null}
          </View>
        </ScrollView>

        {isRecording ? (
          <View className="flex-row items-center gap-3 border-t border-surface-border bg-surface px-4 py-3 dark:border-slate-800 dark:bg-slate-900">
            <Pressable
              onPress={() => void handleCancelRecording()}
              accessibilityRole="button"
              accessibilityLabel="Discard recording"
              className="h-11 w-11 items-center justify-center rounded-full bg-danger/15"
            >
              <Trash2 size={19} color={colors.danger} />
            </Pressable>

            <View className="flex-1 flex-row items-center justify-between rounded-2xl border border-brand/30 bg-surface-muted px-3.5 py-2.5 dark:border-emerald-900 dark:bg-slate-800">
              <View className="flex-row items-center gap-2">
                <View
                  style={{ opacity: waveTick % 2 === 0 ? 1 : 0.35 }}
                  className="h-2.5 w-2.5 rounded-full bg-danger"
                />
                <Text
                  style={{ fontVariant: ['tabular-nums'], fontSize: fs(14) }}
                  className="font-bold text-ink dark:text-slate-50"
                >
                  {formatDuration(recordSeconds)}
                </Text>
              </View>

              <View className="flex-1 flex-row items-center justify-center gap-1 px-3">
                {Array.from({ length: WAVE_BAR_COUNT }).map((_, i) => {
                  const phase = Math.sin((waveTick + i * 1.3) * 0.75);
                  const barHeight = Math.round(8 + Math.abs(phase) * 18);
                  return (
                    <View
                      key={i}
                      style={{ height: barHeight, width: 3 }}
                      className="rounded-full bg-brand"
                    />
                  );
                })}
              </View>
            </View>

            <Pressable
              onPress={() => void handleFinishRecording()}
              accessibilityRole="button"
              accessibilityLabel="Stop and transcribe"
              className="h-11 w-11 items-center justify-center rounded-full bg-brand"
            >
              <Check size={20} color="#FFFFFF" />
            </Pressable>
          </View>
        ) : (
          <View className="flex-row items-center gap-2 border-t border-surface-border bg-surface px-3 py-3 dark:border-slate-800 dark:bg-slate-900">
            <Pressable
              onPress={() => void handleStartRecording()}
              disabled={isTranscribing}
              accessibilityRole="button"
              accessibilityLabel="Record voice"
              className="h-11 w-11 items-center justify-center rounded-full border border-surface-border bg-surface-muted dark:border-slate-700 dark:bg-slate-800"
            >
              {isTranscribing ? (
                <ActivityIndicator size="small" color={colors.brand} />
              ) : (
                <Mic size={19} color={colors.ink} />
              )}
            </Pressable>

            <TextInput
              value={inputText}
              onChangeText={setInputText}
              placeholder={isTranscribing ? 'Transcribing voice...' : 'Type or record in Banglish...'}
              placeholderTextColor="#94A3B8"
              style={{ fontSize: fs(15) }}
              className="h-11 flex-1 rounded-xl border border-surface-border bg-surface-muted px-3.5 text-ink dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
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
        )}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
