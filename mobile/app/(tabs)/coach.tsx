import { useRef, useState } from 'react';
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
import { Audio } from 'expo-av';
import { Check, Mic, Send, Square, X } from 'lucide-react-native';
import { formatBdtFromPaisa, type AiActionDraftDto } from '@finlo/shared';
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

const QUICK_PROMPTS = [
  'Ei masher summary dao',
  'Kivabe ei mashe 2000 taka save korbo?',
  'Cash-out charge koto gelo?',
];

export default function AiCoachScreen(): JSX.Element {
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
  const recordingRef = useRef<Audio.Recording | null>(null);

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
    } catch {
      setError('Coach is unavailable right now. Check server AI provider keys or network.');
    }
  }

  async function handleToggleRecording(): Promise<void> {
    setError(null);

    if (isRecording && recordingRef.current) {
      setIsRecording(false);
      try {
        await recordingRef.current.stopAndUnloadAsync();
        const uri = recordingRef.current.getURI();
        recordingRef.current = null;
        if (!uri) return;

        const fileResp = await fetch(uri);
        const blob = await fileResp.blob();
        const base64 = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onloadend = () => {
            const raw = String(reader.result ?? '');
            const commaIdx = raw.indexOf(',');
            resolve(commaIdx >= 0 ? raw.slice(commaIdx + 1) : raw);
          };
          reader.onerror = () => reject(new Error('Failed to read recording'));
          reader.readAsDataURL(blob);
        });

        const res = await transcribe({ audioBase64: base64, mimeType: 'audio/m4a' }).unwrap();
        if (res.data.transcript) {
          setInputText((prev) => (prev ? `${prev} ${res.data.transcript}` : res.data.transcript));
        }
      } catch {
        setError('Could not transcribe voice clip. Ensure GROQ_API_KEY is configured.');
      }
      return;
    }

    try {
      const permission = await Audio.requestPermissionsAsync();
      if (!permission.granted) {
        setError('Microphone permission is required for voice entry.');
        return;
      }
      await Audio.setAudioModeAsync({
        allowsRecordingIOS: true,
        playsInSilentModeIOS: true,
      });
      const { recording } = await Audio.Recording.createAsync(
        Audio.RecordingOptionsPresets.HIGH_QUALITY
      );
      recordingRef.current = recording;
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
    } catch {
      setError('Could not confirm action (it may have expired or target month is locked).');
    }
  }

  async function handleCancelDraft(draftId: string): Promise<void> {
    try {
      await cancelDraft(draftId).unwrap();
    } finally {
      setDraftStates((prev) => ({ ...prev, [draftId]: 'CANCELLED' }));
    }
  }

  return (
    <SafeAreaView className="flex-1 bg-surface-muted">
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        className="flex-1"
      >
        <View className="border-b border-surface-border bg-surface px-4 py-3.5">
          <Text className="text-xl font-bold text-ink">Finance Coach</Text>
          <Text className="text-xs text-ink-secondary">
            Chat or speak in Banglish/English. All changes require your confirmation.
          </Text>
        </View>

        <ScrollView className="flex-1 px-4 pt-3" keyboardShouldPersistTaps="handled">
          {insights ? (
            <View className="mb-4 rounded-xl border border-surface-border bg-surface p-4">
              <Text className="text-xs font-semibold uppercase text-ink-muted">
                {insights.yearMonth} saving insights
              </Text>
              {insights.cashoutFeesPaisa > 0 ? (
                <Text className="mt-1.5 text-xs font-medium text-ink">
                  Cash-out & ATM charges this month: {formatBdtFromPaisa(insights.cashoutFeesPaisa)}
                </Text>
              ) : null}
              <View className="mt-2 gap-1.5">
                {insights.tips.map((tip) => (
                  <Text key={tip} className="text-xs leading-5 text-ink-secondary">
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
                  className="rounded-full border border-surface-border bg-surface px-3.5 py-2"
                >
                  <Text className="text-xs font-medium text-ink">{prompt}</Text>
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
                      : 'border border-surface-border bg-surface'
                  }`}
                >
                  <Text
                    className={`text-sm leading-5 ${
                      msg.role === 'user' ? 'text-white' : 'text-ink'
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
                          className="rounded-xl border border-brand/40 bg-surface p-4"
                        >
                          <Text className="text-sm font-bold text-ink">{draft.title}</Text>
                          <View className="mt-2 gap-1">
                            {draft.summaryLines.map((line) => (
                              <Text key={line} className="text-xs text-ink-secondary">
                                {line}
                              </Text>
                            ))}
                          </View>

                          {draft.diffRows.length > 0 ? (
                            <View className="mt-2.5 rounded-lg bg-surface-muted p-2.5 gap-1">
                              {draft.diffRows.map((row) => (
                                <Text key={row.field} className="text-xs text-ink">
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

        <View className="flex-row items-center gap-2 border-t border-surface-border bg-surface px-3 py-2.5">
          <Pressable
            onPress={() => void handleToggleRecording()}
            disabled={isTranscribing}
            accessibilityRole="button"
            accessibilityLabel={isRecording ? 'Stop recording' : 'Record voice'}
            className={`h-11 w-11 items-center justify-center rounded-full ${
              isRecording ? 'bg-danger' : 'bg-surface-muted border border-surface-border'
            }`}
          >
            {isTranscribing ? (
              <ActivityIndicator size="small" color="#059669" />
            ) : isRecording ? (
              <Square size={18} color="#FFFFFF" />
            ) : (
              <Mic size={19} color="#0F172A" />
            )}
          </Pressable>

          <TextInput
            value={inputText}
            onChangeText={setInputText}
            placeholder="Type or record in Banglish..."
            placeholderTextColor="#94A3B8"
            className="h-11 flex-1 rounded-lg border border-surface-border bg-surface-muted px-3 text-sm text-ink"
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
