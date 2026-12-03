import { useCallback, useEffect, useRef, useState } from 'react';

interface SpeechRecognitionAlternative {
  transcript: string;
}

interface SpeechRecognitionResultItem {
  isFinal: boolean;
  length: number;
  [index: number]: SpeechRecognitionAlternative;
}

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: ArrayLike<SpeechRecognitionResultItem>;
}

interface SpeechRecognitionErrorEventLike {
  error?: string;
}

interface SpeechRecognitionInstance {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  maxAlternatives: number;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionInstance;

const VOICE_LANGS = ['bn-BD', 'bn-IN', 'en-US'] as const;

export function useVoiceSearch(
  onNotify: (text: string, tone?: 'info' | 'success' | 'error') => void
) {
  const [isListening, setIsListening] = useState(false);
  const [interimText, setInterimText] = useState('');
  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const manualStopRef = useRef(false);

  const stopListening = useCallback(() => {
    manualStopRef.current = true;
    const active = recognitionRef.current;
    recognitionRef.current = null;
    if (active) {
      try {
        active.stop();
      } catch {
        try {
          active.abort();
        } catch {
          // Ignore
        }
      }
    }
    setIsListening(false);
    setInterimText('');
  }, []);

  useEffect(() => {
    return () => {
      if (recognitionRef.current) {
        try {
          recognitionRef.current.abort();
        } catch {
          // Ignore
        }
      }
    };
  }, []);

  const startVoiceSearch = useCallback(
    async (options: {
      onTranscript: (text: string, isFinal: boolean) => void;
      onErrorFallback?: () => void;
    }) => {
      if (isListening) {
        stopListening();
        return;
      }

      const win = window as unknown as {
        SpeechRecognition?: SpeechRecognitionCtor;
        webkitSpeechRecognition?: SpeechRecognitionCtor;
      };
      const SpeechRec = win.SpeechRecognition || win.webkitSpeechRecognition;

      if (!SpeechRec) {
        onNotify('আপনার ব্রাউজারে সরাসরি ভয়েস সার্চ সাপোর্ট নেই — Chrome বা Safari ব্যবহার করুন', 'info');
        options.onErrorFallback?.();
        return;
      }

      // Trigger browser microphone permission prompt reliably inside iframes/webviews
      if (navigator.mediaDevices?.getUserMedia) {
        try {
          const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
          for (const track of stream.getTracks()) track.stop();
          await new Promise((r) => window.setTimeout(r, 60));
        } catch (err) {
          const name = err instanceof DOMException ? err.name : '';
          if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
            onNotify('মাইক্রোফোনের অনুমতি দেওয়া হয়নি — ব্রাউজার থেকে মাইক্রোফোন Allow করুন', 'error');
            return;
          }
          if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
            onNotify('আপনার ডিভাইসে কোনো মাইক্রোফোন পাওয়া যায়নি', 'error');
            return;
          }
          // For other transient errors, still attempt SpeechRecognition directly
        }
      }

      manualStopRef.current = false;

      const launchWithLang = (langIdx: number) => {
        if (manualStopRef.current) return;

        let capturedFinal = '';
        let retrying = false;

        try {
          const rec = new SpeechRec();
          recognitionRef.current = rec;
          rec.lang = VOICE_LANGS[langIdx] ?? 'bn-BD';
          rec.interimResults = true;
          rec.continuous = false;
          rec.maxAlternatives = 2;

          rec.onresult = (event) => {
            let finalPart = '';
            let interimPart = '';
            for (let i = 0; i < event.results.length; i += 1) {
              const res = event.results[i];
              const text = res?.[0]?.transcript?.trim() || '';
              if (!text) continue;
              if (res.isFinal) finalPart += `${finalPart ? ' ' : ''}${text}`;
              else interimPart += `${interimPart ? ' ' : ''}${text}`;
            }
            const combined = [finalPart, interimPart].filter(Boolean).join(' ').trim();
            if (combined) {
              setInterimText(combined);
              if (finalPart) {
                capturedFinal = finalPart;
                options.onTranscript(finalPart, true);
              } else {
                options.onTranscript(combined, false);
              }
            }
          };

          rec.onerror = (event) => {
            if (manualStopRef.current) return;
            const code = event?.error || '';
            if (code === 'aborted') return;

            if (
              (code === 'language-not-supported' || (code === 'network' && langIdx === 0)) &&
              langIdx + 1 < VOICE_LANGS.length
            ) {
              retrying = true;
              recognitionRef.current = null;
              launchWithLang(langIdx + 1);
              return;
            }

            if (code === 'not-allowed' || code === 'service-not-allowed') {
              onNotify('মাইক্রোফোনের অনুমতি দেওয়া হয়নি — ব্রাউজার সেটিংস থেকে Allow করুন', 'error');
            } else if (code === 'no-speech') {
              onNotify('কোনো কথা শোনা যায়নি — আবার স্পষ্টভাবে বলুন', 'info');
            } else if (code === 'audio-capture') {
              onNotify('মাইক্রোফোন চালু করা যায়নি', 'error');
            } else if (code === 'network') {
              onNotify('ভয়েস সার্চের জন্য স্থিতিশীল ইন্টারনেট প্রয়োজন', 'error');
            } else {
              onNotify('ভয়েস সার্চ চালু করা যায়নি, আবার চেষ্টা করুন', 'error');
            }
          };

          rec.onend = () => {
            if (retrying) return;
            recognitionRef.current = null;
            setIsListening(false);
            setInterimText('');
            if (capturedFinal) {
              onNotify(`খোঁজা হচ্ছে: "${capturedFinal}"`, 'success');
            }
          };

          setIsListening(true);
          setInterimText('');
          rec.start();
          if (langIdx === 0) {
            onNotify('শুনছি... এখন পণ্যের নাম বলুন', 'info');
          }
        } catch {
          recognitionRef.current = null;
          setIsListening(false);
          setInterimText('');
          onNotify('ভয়েস সার্চ চালু করা যায়নি', 'error');
        }
      };

      launchWithLang(0);
    },
    [isListening, onNotify, stopListening]
  );

  return {
    isListening,
    interimText,
    startVoiceSearch,
    stopListening,
  };
}
