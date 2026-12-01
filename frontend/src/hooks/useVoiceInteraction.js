import { useState, useRef, useEffect, useCallback } from 'react';

function stripMarkdownForSpeech(text) {
  return text
    .replace(/```[\s\S]*?```/g, 'code snippet omitted.')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/[#*_~>-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function useVoiceInteraction({ onFinalTranscript } = {}) {
  const SpeechRecognition =
    typeof window !== 'undefined'
      ? window.SpeechRecognition || window.webkitSpeechRecognition
      : null;

  const isSpeechRecognitionSupported = Boolean(SpeechRecognition);
  const isTtsSupported =
    typeof window !== 'undefined' && 'speechSynthesis' in window;

  const [isListening, setIsListening] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [micError, setMicError] = useState('');
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [isMuted, setIsMuted] = useState(false);

  const recognitionRef = useRef(null);
  const finalTranscriptRef = useRef('');
  const onFinalRef = useRef(onFinalTranscript);

  useEffect(() => {
    onFinalRef.current = onFinalTranscript;
  }, [onFinalTranscript]);

  const stopSpeaking = useCallback(() => {
    if (isTtsSupported) {
      window.speechSynthesis.cancel();
    }
    setIsSpeaking(false);
  }, [isTtsSupported]);

  const speak = useCallback(
    (text) => {
      if (!isTtsSupported || isMuted || !text) return;

      window.speechSynthesis.cancel();
      const cleanText = stripMarkdownForSpeech(text);
      if (!cleanText) return;

      const utterance = new SpeechSynthesisUtterance(cleanText);
      utterance.rate = 1.0;
      utterance.pitch = 1.0;
      utterance.lang = 'en-US';

      utterance.onstart = () => setIsSpeaking(true);
      utterance.onend = () => setIsSpeaking(false);
      utterance.onerror = () => setIsSpeaking(false);

      window.speechSynthesis.speak(utterance);
    },
    [isTtsSupported, isMuted],
  );

  const toggleMute = useCallback(() => {
    setIsMuted((prev) => {
      const next = !prev;
      if (next && isTtsSupported) {
        window.speechSynthesis.cancel();
        setIsSpeaking(false);
      }
      return next;
    });
  }, [isTtsSupported]);

  const startListening = useCallback(async () => {
    setMicError('');
    if (!isSpeechRecognitionSupported) {
      setMicError(
        'Voice input is not supported in this browser. Please use the text input below.',
      );
      return;
    }

    // Request microphone permission explicitly so permission denials are caught cleanly
    if (navigator.mediaDevices?.getUserMedia) {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        stream.getTracks().forEach((track) => track.stop());
      } catch (err) {
        setMicError(
          'Microphone permission denied or no microphone found. Please allow microphone access in your browser settings or type your message.',
        );
        return;
      }
    }

    // Stop any AI audio before listening
    stopSpeaking();

    try {
      const recognition = new SpeechRecognition();
      recognition.lang = 'en-US';
      recognition.interimResults = true;
      recognition.continuous = false;
      recognition.maxAlternatives = 1;

      finalTranscriptRef.current = '';
      setTranscript('');

      recognition.onstart = () => {
        setIsListening(true);
      };

      recognition.onresult = (event) => {
        let interim = '';
        let finalText = '';
        for (let i = 0; i < event.results.length; i++) {
          const result = event.results[i];
          if (result.isFinal) {
            finalText += result[0].transcript;
          } else {
            interim += result[0].transcript;
          }
        }
        if (finalText) {
          finalTranscriptRef.current = finalText.trim();
        }
        setTranscript((finalText || interim).trim());
      };

      recognition.onerror = (event) => {
        setIsListening(false);
        if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
          setMicError(
            'Microphone access was blocked. Please enable microphone permissions and try again.',
          );
        } else if (event.error === 'no-speech') {
          setMicError('No speech detected. Please try speaking again.');
        } else if (event.error !== 'aborted') {
          setMicError(`Speech recognition error: ${event.error}`);
        }
      };

      recognition.onend = () => {
        setIsListening(false);
        const finalValue = finalTranscriptRef.current.trim();
        if (finalValue && onFinalRef.current) {
          onFinalRef.current(finalValue);
          finalTranscriptRef.current = '';
          setTranscript('');
        }
      };

      recognitionRef.current = recognition;
      recognition.start();
    } catch {
      setIsListening(false);
      setMicError('Unable to start voice recognition. Please use text input.');
    }
  }, [SpeechRecognition, isSpeechRecognitionSupported, stopSpeaking]);

  const stopListening = useCallback(() => {
    if (recognitionRef.current) {
      recognitionRef.current.stop();
    }
    setIsListening(false);
  }, []);

  useEffect(() => {
    return () => {
      if (recognitionRef.current) {
        recognitionRef.current.abort();
      }
      if (isTtsSupported) {
        window.speechSynthesis.cancel();
      }
    };
  }, [isTtsSupported]);

  return {
    isSpeechRecognitionSupported,
    isTtsSupported,
    isListening,
    transcript,
    micError,
    isSpeaking,
    isMuted,
    startListening,
    stopListening,
    speak,
    stopSpeaking,
    toggleMute,
    setMicError,
  };
}
