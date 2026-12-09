export type VoiceProvider = 'gemini' | 'openai' | 'qwen';
export const VOICE_PROVIDERS: { id: VoiceProvider; label: string }[] = [
  { id: 'gemini', label: 'Google Gemini Live' },
  { id: 'openai', label: 'OpenAI Realtime (ChatGPT)' },
  { id: 'qwen', label: '阿里云 通义千问 Qwen Omni' }
];
export function providerVoice(provider: VoiceProvider, original: string): string {
  if (provider === 'gemini') return original || 'Puck';
  if (provider === 'openai') return ['Kore','Zephyr'].includes(original) ? 'marin' : 'cedar';
  return ['Kore','Zephyr'].includes(original) ? 'Cherry' : 'Ethan';
}
