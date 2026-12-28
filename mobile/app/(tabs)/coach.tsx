import { useEffect, useRef, useState, type ComponentRef } from 'react';
import {
  ActivityIndicator,
  Keyboard,
  KeyboardAvoidingView,
  Linking,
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
import { Check, ChevronDown, ChevronUp, Mic, Send, Sparkles, Trash2, X } from 'lucide-react-native';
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
  timestamp: string;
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

function formatNowTime(): string {
  return new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

interface InlineSegment {
  text: string;
  url?: string;
  bold?: boolean;
}

function parseInlineSegments(line: string): InlineSegment[] {
  const tokenRegex =
    /\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)|\*\*([^*]+)\*\*|(https?:\/\/[^\s),]+)/g;
  const segments: InlineSegment[] = [];
  let lastIndex = 0;
  let match: RegExpExecArray | null = tokenRegex.exec(line);

  while (match !== null) {
    if (match.index > lastIndex) {
      segments.push({ text: line.slice(lastIndex, match.index) });
    }
    if (match[1] && match[2]) {
      segments.push({ text: match[1], url: match[2] });
    } else if (match[3]) {
      segments.push({ text: match[3], bold: true });
    } else if (match[4]) {
      segments.push({ text: match[4], url: match[4] });
    }
    lastIndex = tokenRegex.lastIndex;
    match = tokenRegex.exec(line);
  }

  if (lastIndex < line.length) {
    segments.push({ text: line.slice(lastIndex) });
  }

  return segments;
}

function RichChatText({
  content,
  isUser,
  fontSize,
  lineHeight,
}: {
  content: string;
  isUser: boolean;
  fontSize: number;
  lineHeight: number;
}): JSX.Element {
  const lines = content.split(/\r?\n/);

  return (
    <View className="gap-1.5">
      {lines.map((rawLine, lineIdx) => {
        const trimmed = rawLine.trim();
        if (!trimmed) {
          return <View key={lineIdx} className="h-1" />;
        }

        const isBullet = /^[-•*]\s+/.test(trimmed);
        const cleanLine = isBullet ? trimmed.replace(/^[-•*]\s+/, '') : rawLine;
        const segments = parseInlineSegments(cleanLine);

        const renderedText = (
          <Text
            style={{ fontSize, lineHeight }}
            className={isUser ? 'text-white' : 'text-ink dark:text-slate-100'}
          >
            {segments.map((seg, idx) =>
              seg.url ? (
                <Text
                  key={`${seg.url}-${idx}`}
                  onPress={() => void Linking.openURL(seg.url!)}
                  className={
                    isUser
                      ? 'font-semibold text-white underline'
                      : 'font-semibold text-brand underline dark:text-emerald-400'
                  }
                >
                  {seg.text}
                </Text>
              ) : seg.bold ? (
                <Text key={idx} className="font-bold">
                  {seg.text}
                </Text>
              ) : (
                <Text key={idx}>{seg.text}</Text>
              )
            )}
          </Text>
        );

        if (isBullet) {
          return (
            <View key={lineIdx} className="flex-row items-start gap-2 pl-0.5">
              <View
                style={{ marginTop: Math.round(lineHeight / 2) - 3 }}
                className={`h-1.5 w-1.5 rounded-full ${isUser ? 'bg-white/80' : 'bg-brand'}`}
              />
              <View className="flex-1">{renderedText}</View>
            </View>
          );
        }

        return <View key={lineIdx}>{renderedText}</View>;
      })}
    </View>
  );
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
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);

  const { data: insightRes } = useGetAiInsightsQuery();
  const [sendChat, { isLoading: isThinking }] = useAiChatMutation();
  const [transcribe, { isLoading: isTranscribingApi }] = useAiTranscribeMutation();
  const [isUploadingVoice, setIsUploadingVoice] = useState(false);
  const [confirmDraft] = useConfirmAiDraftMutation();
  const [cancelDraft] = useCancelAiDraftMutation();
  const isTranscribing = isTranscribingApi || isUploadingVoice;

  const [messages, setMessages] = useState<ChatBubble[]>([]);
  const [inputText, setInputText] = useState('');
  const [isRecording, setIsRecording] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const [waveTick, setWaveTick] = useState(0);
  const [showInsights, setShowInsights] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [confirmingIds, setConfirmingIds] = useState<Record<string, boolean>>({});
  const [draftStates, setDraftStates] = useState<Record<string, 'CONFIRMED' | 'CANCELLED'>>({});
  const audioRecorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);

  const insights = insightRes?.data;

  useEffect(() => {
    const showSub = Keyboard.addListener('keyboardDidShow', () => {
      setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 80);
    });
    return () => showSub.remove();
  }, []);

  useEffect(() => {
    if (messages.length > 0) {
      setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 60);
    }
  }, [messages.length, isThinking]);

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
    setShowInsights(false);

    const userBubble: ChatBubble = {
      id: `u-${Date.now()}`,
      role: 'user',
      content: text,
      timestamp: formatNowTime(),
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
          timestamp: formatNowTime(),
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
    if (confirmingIds[draftId] || draftStates[draftId]) {
      return;
    }
    Keyboard.dismiss();
    setError(null);
    setConfirmingIds((prev) => ({ ...prev, [draftId]: true }));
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
    } finally {
      setConfirmingIds((prev) => {
        const next = { ...prev };
        delete next[draftId];
        return next;
      });
    }
  }

  async function handleConfirmAllDrafts(drafts: AiActionDraftDto[]): Promise<void> {
    Keyboard.dismiss();
    const pending = drafts.filter((d) => !draftStates[d.id] && !confirmingIds[d.id]);
    if (pending.length === 0) return;

    let savedCount = 0;
    for (const draft of pending) {
      setConfirmingIds((prev) => ({ ...prev, [draft.id]: true }));
      try {
        await confirmDraft(draft.id).unwrap();
        setDraftStates((prev) => ({ ...prev, [draft.id]: 'CONFIRMED' }));
        savedCount += 1;
      } catch (err: unknown) {
        const msg = extractApiErrorMessage(err, `Failed on "${draft.title}".`);
        setError(msg);
        dispatch(showToast({ variant: 'error', message: msg }));
        break;
      } finally {
        setConfirmingIds((prev) => {
          const next = { ...prev };
          delete next[draft.id];
          return next;
        });
      }
    }

    if (savedCount > 0) {
      dispatch(
        showToast({
          variant: 'success',
          message: `Saved ${savedCount} ${savedCount === 1 ? 'entry' : 'entries'} to your ledger`,
        })
      );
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
      <AppHeader title="Finance Coach" subtitle="Banglish / English chat & voice" />

      <KeyboardAvoidingView
        behavior="padding"
        keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 0}
        className="flex-1"
      >
        <ScrollView
          ref={scrollRef}
          className="flex-1 px-4 pt-3"
          contentContainerStyle={{ paddingBottom: 18, flexGrow: 1 }}
          keyboardShouldPersistTaps="handled"
        >
          {insights ? (
            <View className="mb-3 rounded-2xl border border-surface-border bg-surface dark:border-slate-800 dark:bg-slate-900">
              <Pressable
                onPress={() => setShowInsights((prev) => !prev)}
                accessibilityRole="button"
                className="flex-row items-center justify-between px-4 py-3"
              >
                <View className="flex-row items-center gap-2">
                  <Sparkles size={16} color={colors.brand} />
                  <Text
                    style={{ fontSize: fs(13) }}
                    className="font-semibold text-ink dark:text-slate-100"
                  >
                    {insights.yearMonth} saving insights
                  </Text>
                </View>
                {showInsights ? (
                  <ChevronUp size={18} color={colors.inkMuted} />
                ) : (
                  <ChevronDown size={18} color={colors.inkMuted} />
                )}
              </Pressable>

              {showInsights ? (
                <View className="border-t border-surface-border px-4 pb-3.5 pt-2.5 dark:border-slate-800">
                  {insights.cashoutFeesPaisa > 0 ? (
                    <Text
                      style={{ fontSize: fs(14) }}
                      className="mb-1.5 font-semibold text-ink dark:text-slate-100"
                    >
                      Cash-out & ATM fees: {formatBdtFromPaisa(insights.cashoutFeesPaisa)}
                    </Text>
                  ) : null}
                  <View className="gap-1.5">
                    {insights.tips.map((tip) => (
                      <Text
                        key={tip}
                        style={{ fontSize: fs(14), lineHeight: fs(21) }}
                        className="text-ink-secondary dark:text-slate-300"
                      >
                        - {tip}
                      </Text>
                    ))}
                  </View>
                </View>
              ) : null}
            </View>
          ) : null}

          {messages.length === 0 ? (
            <View className="mb-4 mt-2">
              <Text
                style={{ fontSize: fs(13) }}
                className="mb-2.5 font-medium text-ink-muted dark:text-slate-400"
              >
                Try asking:
              </Text>
              <View className="flex-row flex-wrap gap-2">
                {QUICK_PROMPTS.map((prompt) => (
                  <Pressable
                    key={prompt}
                    onPress={() => void handleSend(prompt)}
                    accessibilityRole="button"
                    className="rounded-2xl border border-surface-border bg-surface px-3.5 py-2.5 active:bg-surface-muted dark:border-slate-800 dark:bg-slate-900"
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
            </View>
          ) : null}

          {error ? (
            <View className="mb-3 rounded-xl border border-danger/30 bg-danger/10 p-3">
              <Text style={{ fontSize: fs(14) }} className="text-danger">
                {error}
              </Text>
            </View>
          ) : null}

          <View className="gap-4">
            {messages.map((msg) => (
              <View key={msg.id} className={msg.role === 'user' ? 'items-end' : 'items-start'}>
                {msg.role === 'assistant' ? (
                  <View className="mb-1.5 flex-row items-center gap-1.5 pl-0.5">
                    <View className="h-5 w-5 items-center justify-center rounded-full bg-brand-tint dark:bg-emerald-950">
                      <Sparkles size={11} color={colors.brand} />
                    </View>
                    <Text className="text-xs font-semibold text-ink-secondary dark:text-slate-400">
                      Finlo Coach
                    </Text>
                  </View>
                ) : null}
                <View
                  className={`max-w-[88%] px-4 py-3.5 ${
                    msg.role === 'user'
                      ? 'rounded-2xl rounded-br-sm bg-brand'
                      : 'rounded-2xl rounded-tl-sm border border-surface-border bg-surface dark:border-slate-800 dark:bg-slate-900'
                  }`}
                >
                  <RichChatText
                    content={msg.content}
                    isUser={msg.role === 'user'}
                    fontSize={fs(15)}
                    lineHeight={fs(23)}
                  />
                </View>
                <Text className="mt-1 px-1 text-[11px] text-ink-muted dark:text-slate-500">
                  {msg.timestamp}
                </Text>

                {msg.drafts && msg.drafts.length > 0 ? (
                  <View className="mt-2 w-full gap-2">
                    {msg.drafts.length > 1 &&
                    msg.drafts.some((d) => !draftStates[d.id]) ? (
                      <Pressable
                        onPress={() => void handleConfirmAllDrafts(msg.drafts!)}
                        disabled={Object.keys(confirmingIds).length > 0}
                        accessibilityRole="button"
                        className="flex-row items-center justify-center gap-2 rounded-xl bg-brand py-3 active:opacity-85"
                      >
                        {Object.keys(confirmingIds).length > 0 ? (
                          <ActivityIndicator size="small" color="#FFFFFF" />
                        ) : (
                          <Check size={16} color="#FFFFFF" />
                        )}
                        <Text
                          style={{ fontSize: fs(14) }}
                          className="font-bold text-white"
                        >
                          {Object.keys(confirmingIds).length > 0
                            ? 'Saving all...'
                            : `Confirm all (${msg.drafts.filter((d) => !draftStates[d.id]).length})`}
                        </Text>
                      </Pressable>
                    ) : null}

                    {msg.drafts.map((draft) => {
                      const localState = draftStates[draft.id];
                      const isThisConfirming = Boolean(confirmingIds[draft.id]);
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
                                disabled={isThisConfirming}
                                accessibilityRole="button"
                                className="flex-1 flex-row items-center justify-center gap-1.5 rounded-xl bg-brand py-3 active:opacity-85"
                              >
                                {isThisConfirming ? (
                                  <ActivityIndicator size="small" color="#FFFFFF" />
                                ) : (
                                  <Check size={16} color="#FFFFFF" />
                                )}
                                <Text
                                  style={{ fontSize: fs(14) }}
                                  className="font-semibold text-white"
                                >
                                  {isThisConfirming ? 'Saving...' : 'Confirm & save'}
                                </Text>
                              </Pressable>
                              <Pressable
                                onPress={() => void handleCancelDraft(draft.id)}
                                disabled={isThisConfirming}
                                accessibilityRole="button"
                                className="flex-row items-center justify-center gap-1 rounded-xl border border-surface-border px-3.5 py-3 dark:border-slate-700"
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
              <View className="items-start">
                <View className="flex-row items-center gap-2 rounded-2xl rounded-bl-sm border border-surface-border bg-surface px-4 py-3 dark:border-slate-800 dark:bg-slate-900">
                  <ActivityIndicator size="small" color={colors.brand} />
                  <Text
                    style={{ fontSize: fs(14) }}
                    className="text-ink-muted dark:text-slate-400"
                  >
                    Thinking...
                  </Text>
                </View>
              </View>
            ) : null}
          </View>
        </ScrollView>

        {isRecording ? (
          <View className="flex-row items-center gap-2.5 border-t border-surface-border bg-surface px-3.5 py-2.5 dark:border-slate-800 dark:bg-slate-900">
            <Pressable
              onPress={() => void handleCancelRecording()}
              accessibilityRole="button"
              accessibilityLabel="Discard recording"
              className="h-11 w-11 items-center justify-center rounded-full bg-danger/15"
            >
              <Trash2 size={19} color={colors.danger} />
            </Pressable>

            <View className="flex-1 flex-row items-center justify-between rounded-full border border-brand/30 bg-surface-muted px-4 py-2.5 dark:border-emerald-900 dark:bg-slate-800">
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
          <View className="flex-row items-end gap-2 border-t border-surface-border bg-surface px-3 py-2.5 dark:border-slate-800 dark:bg-slate-900">
            <Pressable
              onPress={() => void handleStartRecording()}
              disabled={isTranscribing}
              accessibilityRole="button"
              accessibilityLabel="Record voice"
              className="mb-0.5 h-11 w-11 items-center justify-center rounded-full bg-surface-muted dark:bg-slate-800"
            >
              {isTranscribing ? (
                <ActivityIndicator size="small" color={colors.brand} />
              ) : (
                <Mic size={20} color={colors.brand} />
              )}
            </Pressable>

            <View className="max-h-28 min-h-[44px] flex-1 justify-center rounded-3xl border border-surface-border bg-surface-muted px-4 py-2 dark:border-slate-700 dark:bg-slate-800">
              <TextInput
                value={inputText}
                onChangeText={setInputText}
                placeholder={isTranscribing ? 'Transcribing voice...' : 'Message Finlo Coach...'}
                placeholderTextColor="#94A3B8"
                multiline
                style={{ fontSize: fs(15), maxHeight: 90 }}
                className="text-ink dark:text-slate-100"
              />
            </View>

            <Pressable
              onPress={() => void handleSend()}
              disabled={!inputText.trim() || isThinking}
              accessibilityRole="button"
              accessibilityLabel="Send message"
              className={`mb-0.5 h-11 w-11 items-center justify-center rounded-full ${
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
