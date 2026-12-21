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

const VOICE_LANGS = ['bn-BD', 'bn-IN'] as const;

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
      manualStopRef.current = true;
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
    (options: {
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
        onNotify('আপনার ব্রাউজারে ভয়েস সার্চ সাপোর্ট নেই। Android-এ Chrome-এর সর্বশেষ সংস্করণ ব্যবহার করুন', 'error');
        options.onErrorFallback?.();
        return;
      }

      // Start recognition directly from the tap handler. An async microphone
      // permission pre-check can consume the browser's user-activation window.
      manualStopRef.current = false;
      setIsListening(true);
      setInterimText('');

      const launchWithLang = (langIdx: number) => {
        if (manualStopRef.current) return;

        let capturedFinal = '';
        let retrying = false;
        let errorHandled = false;

        try {
          const rec = new SpeechRec();
          recognitionRef.current = rec;
          rec.lang = VOICE_LANGS[langIdx] ?? 'bn-BD';
          rec.interimResults = true;
          rec.continuous = false;
          rec.maxAlternatives = 3;

          rec.onresult = (event) => {
            let finalPart = '';
            let interimPart = '';

            for (let i = event.resultIndex; i < event.results.length; i += 1) {
              const result = event.results[i];
              const transcript = result?.[0]?.transcript?.trim() || '';
              if (!transcript) continue;

              if (result.isFinal) {
                finalPart += `${finalPart ? ' ' : ''}${transcript}`;
              } else {
                interimPart += `${interimPart ? ' ' : ''}${transcript}`;
              }
            }

            const finalText = finalPart.trim();
            const liveText = interimPart.trim();

            if (finalText) {
              capturedFinal = [capturedFinal, finalText].filter(Boolean).join(' ').trim();
              setInterimText(capturedFinal);
              options.onTranscript(capturedFinal, true);
            } else if (liveText) {
              setInterimText(liveText);
              options.onTranscript(liveText, false);
            }
          };

          rec.onerror = (event) => {
            if (manualStopRef.current) return;
            const code = event?.error || '';
            if (code === 'aborted') {
              setIsListening(false);
              setInterimText('');
              recognitionRef.current = null;
              return;
            }

            // Retry only when the browser explicitly rejects the locale.
            // Network/audio errors must end the current session cleanly.
            if (code === 'language-not-supported' && langIdx + 1 < VOICE_LANGS.length) {
              retrying = true;
              recognitionRef.current = null;
              launchWithLang(langIdx + 1);
              return;
            }

            errorHandled = true;
            // Chrome on Android can emit an error without a reliable follow-up
            // onend event. Clear the UI here so it cannot remain stuck on
            // "শুনছি..." after recognition has already failed.
            recognitionRef.current = null;
            setIsListening(false);
            setInterimText('');

            if (code === 'not-allowed' || code === 'service-not-allowed') {
              onNotify('মাইক্রোফোন বা Speech Recognition-এর অনুমতি নেই। Chrome Site Settings থেকে Microphone Allow করুন', 'error');
            } else if (code === 'no-speech') {
              onNotify('কথা শনাক্ত হয়নি। মাইক্রোফোনের কাছে স্পষ্টভাবে আবার বলুন', 'info');
            } else if (code === 'audio-capture') {
              onNotify('মাইক্রোফোন থেকে অডিও পাওয়া যাচ্ছে না', 'error');
            } else if (code === 'network') {
              onNotify('Chrome-এর ভয়েস সার্ভিসে নেটওয়ার্ক সমস্যা হয়েছে। ইন্টারনেট সংযোগ পরীক্ষা করে আবার চেষ্টা করুন', 'error');
            } else {
              onNotify('ভয়েস শনাক্ত করা যায়নি। আবার চেষ্টা করুন', 'error');
            }
          };

          rec.onend = () => {
            if (retrying || manualStopRef.current) return;
            recognitionRef.current = null;
            setIsListening(false);
            setInterimText('');
            if (capturedFinal) {
              onNotify(`খোঁজা হচ্ছে: "${capturedFinal}"`, 'success');
            } else if (!errorHandled) {
              onNotify('কোনো কথা শনাক্ত হয়নি। আবার স্পষ্টভাবে বলুন', 'info');
            }
          };

          rec.start();
          onNotify('শুনছি... এখন পণ্যের নাম বলুন', 'info');
        } catch {
          recognitionRef.current = null;
          setIsListening(false);
          setInterimText('');
          onNotify('ভয়েস সার্চ চালু করা যায়নি। আবার মাইক্রোফোন বাটনে চাপ দিন', 'error');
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
