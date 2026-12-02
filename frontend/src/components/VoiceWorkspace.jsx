import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  Mic,
  MicOff,
  Volume2,
  VolumeX,
  Send,
  Plus,
  MessageSquare,
  Loader2,
  AlertTriangle,
  Bot,
  User as UserIcon,
  Clock,
  Square,
  Sparkles,
} from 'lucide-react';
import api from '../services/api';
import { useToast } from '../context/ToastContext';
import { useVoiceInteraction } from '../hooks/useVoiceInteraction';

export default function VoiceWorkspace({
  roleLabel,
  accentColor = 'indigo',
  emptyPromptHint,
}) {
  const { addToast } = useToast();
  const [conversations, setConversations] = useState([]);
  const [loadingConversations, setLoadingConversations] = useState(true);
  const [activeConversationId, setActiveConversationId] = useState(null);
  const [messages, setMessages] = useState([]);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [inputText, setInputText] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [aiError, setAiError] = useState('');

  const messagesEndRef = useRef(null);
  const isSendingRef = useRef(false);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages, isSending]);

  const fetchConversations = useCallback(async () => {
    try {
      const { data } = await api.get('/conversations');
      setConversations(data);
      return data;
    } catch {
      addToast('Failed to load conversation history', 'error');
      return [];
    } finally {
      setLoadingConversations(false);
    }
  }, [addToast]);

  const loadConversationMessages = useCallback(
    async (convId) => {
      if (!convId) return;
      setLoadingMessages(true);
      setAiError('');
      try {
        const { data } = await api.get(`/conversations/${convId}`);
        setMessages(data.messages || []);
        setActiveConversationId(convId);
      } catch {
        addToast('Failed to load conversation messages', 'error');
      } finally {
        setLoadingMessages(false);
      }
    },
    [addToast],
  );

  useEffect(() => {
    fetchConversations();
  }, [fetchConversations]);

  const sendMessageToAi = useCallback(
    async (rawText) => {
      const text = rawText.trim();
      if (!text || isSendingRef.current) return;

      isSendingRef.current = true;
      setIsSending(true);
      setAiError('');

      const optimisticId = `temp-${Date.now()}`;
      setMessages((prev) => [
        ...prev,
        {
          id: optimisticId,
          sender: 'USER',
          content: text,
          createdAt: new Date().toISOString(),
        },
      ]);
      setInputText('');

      try {
        let convId = activeConversationId;
        if (!convId) {
          const { data: created } = await api.post('/conversations', {});
          convId = created.id;
          setActiveConversationId(convId);
        }

        const { data } = await api.post(`/conversations/${convId}/messages`, {
          content: text,
        });

        setMessages((prev) => {
          const filtered = prev.filter((m) => m.id !== optimisticId);
          return [...filtered, data.userMessage, data.aiMessage];
        });

        fetchConversations();
        return data.aiMessage?.content || '';
      } catch (err) {
        setMessages((prev) => prev.filter((m) => m.id !== optimisticId));
        const errMsg =
          err.response?.data?.message ||
          'AI service is temporarily unavailable. Please try again.';
        setAiError(Array.isArray(errMsg) ? errMsg.join(', ') : errMsg);
        addToast('Failed to get AI response', 'error');
        return null;
      } finally {
        isSendingRef.current = false;
        setIsSending(false);
      }
    },
    [activeConversationId, addToast, fetchConversations],
  );

  const voice = useVoiceInteraction({
    onFinalTranscript: async (spokenText) => {
      const aiReply = await sendMessageToAi(spokenText);
      if (aiReply) {
        voice.speak(aiReply);
      }
    },
  });

  const handleManualSubmit = async (e) => {
    e.preventDefault();
    const aiReply = await sendMessageToAi(inputText);
    if (aiReply) {
      voice.speak(aiReply);
    }
  };

  const handleNewConversation = async () => {
    voice.stopListening();
    voice.stopSpeaking();
    setAiError('');
    try {
      const { data } = await api.post('/conversations', {});
      setActiveConversationId(data.id);
      setMessages([]);
      await fetchConversations();
      addToast('Started a new conversation', 'success');
    } catch {
      addToast('Could not create a new conversation', 'error');
    }
  };

  const handleStartVoiceConversation = async () => {
    if (!activeConversationId) {
      try {
        const { data } = await api.post('/conversations', {});
        setActiveConversationId(data.id);
        setMessages([]);
        fetchConversations();
      } catch {
        addToast('Could not start conversation', 'error');
        return;
      }
    }
    voice.startListening();
  };

  const accentClasses =
    accentColor === 'emerald'
      ? {
          btn: 'bg-emerald-600 hover:bg-emerald-700 text-white',
          badge: 'bg-emerald-50 text-emerald-700 border-emerald-200',
          userBubble: 'bg-emerald-600 text-white',
        }
      : {
          btn: 'bg-indigo-600 hover:bg-indigo-700 text-white',
          badge: 'bg-indigo-50 text-indigo-700 border-indigo-200',
          userBubble: 'bg-indigo-600 text-white',
        };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 h-[calc(100vh-11rem)] min-h-[560px]">
      {/* Conversation History Sidebar */}
      <div className="lg:col-span-4 xl:col-span-3 bg-white rounded-2xl border border-slate-200 shadow-sm flex flex-col overflow-hidden">
        <div className="p-4 border-b border-slate-100 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <MessageSquare className="h-4 w-4 text-slate-500" />
            <h2 className="font-semibold text-sm text-slate-800">
              Conversations
            </h2>
          </div>
          <button
            onClick={handleNewConversation}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${accentClasses.btn}`}
          >
            <Plus className="h-3.5 w-3.5" />
            New Chat
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-2.5 space-y-1.5">
          {loadingConversations ? (
            <div className="flex items-center justify-center py-10 text-slate-400">
              <Loader2 className="h-5 w-5 animate-spin" />
            </div>
          ) : conversations.length === 0 ? (
            <div className="text-center py-10 px-4">
              <p className="text-xs text-slate-500">
                No conversations yet. Click <strong>New Chat</strong> or{' '}
                <strong>Start Voice</strong> to begin!
              </p>
            </div>
          ) : (
            conversations.map((conv) => {
              const isSelected = conv.id === activeConversationId;
              return (
                <button
                  key={conv.id}
                  onClick={() => loadConversationMessages(conv.id)}
                  className={`w-full text-left p-3 rounded-xl border transition-all ${
                    isSelected
                      ? 'bg-slate-900 text-white border-slate-900 shadow-sm'
                      : 'bg-white hover:bg-slate-50 text-slate-800 border-slate-100'
                  }`}
                >
                  <p className="text-sm font-medium truncate">{conv.title}</p>
                  <div
                    className={`mt-1 flex items-center gap-1 text-[11px] ${
                      isSelected ? 'text-slate-300' : 'text-slate-400'
                    }`}
                  >
                    <Clock className="h-3 w-3" />
                    <span>
                      {new Date(conv.updatedAt || conv.createdAt).toLocaleString()}
                    </span>
                  </div>
                </button>
              );
            })
          )}
        </div>
      </div>

      {/* Main AI Voice Chat Area */}
      <div className="lg:col-span-8 xl:col-span-9 bg-white rounded-2xl border border-slate-200 shadow-sm flex flex-col overflow-hidden">
        {/* Voice Toolbar Header */}
        <div className="px-5 py-3.5 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3 bg-slate-50/70">
          <div className="flex items-center gap-2.5">
            <span
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold border ${accentClasses.badge}`}
            >
              <Sparkles className="h-3.5 w-3.5" />
              {roleLabel} AI Assistant
            </span>
            {voice.isSpeaking && (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-amber-50 text-amber-700 border border-amber-200">
                <Volume2 className="h-3.5 w-3.5 animate-pulse" />
                Speaking...
              </span>
            )}
          </div>

          <div className="flex items-center gap-2">
            {voice.isSpeaking && (
              <button
                onClick={voice.stopSpeaking}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-amber-100 text-amber-800 hover:bg-amber-200 transition-colors"
              >
                <Square className="h-3 w-3 fill-current" />
                Stop Audio
              </button>
            )}
            <button
              onClick={voice.toggleMute}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
                voice.isMuted
                  ? 'bg-rose-50 text-rose-700 border-rose-200'
                  : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
              }`}
              title={voice.isMuted ? 'Unmute AI voice' : 'Mute AI voice'}
            >
              {voice.isMuted ? (
                <>
                  <VolumeX className="h-3.5 w-3.5" />
                  Muted
                </>
              ) : (
                <>
                  <Volume2 className="h-3.5 w-3.5" />
                  Voice On
                </>
              )}
            </button>
          </div>
        </div>

        {/* Messages Feed */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {loadingMessages ? (
            <div className="h-full flex items-center justify-center text-slate-400">
              <Loader2 className="h-6 w-6 animate-spin" />
            </div>
          ) : messages.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center max-w-md mx-auto py-8">
              <div className="h-14 w-14 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center mb-4">
                <Mic className="h-7 w-7" />
              </div>
              <h3 className="text-base font-semibold text-slate-900">
                Start a Voice or Text Conversation
              </h3>
              <p className="text-sm text-slate-500 mt-1.5">
                {emptyPromptHint}
              </p>
              <button
                onClick={handleStartVoiceConversation}
                disabled={isSending}
                className={`mt-5 inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold shadow-sm transition-colors ${accentClasses.btn}`}
              >
                <Mic className="h-4 w-4" />
                Start Conversation
              </button>
            </div>
          ) : (
            messages.map((msg) => {
              const isUser = msg.sender === 'USER';
              return (
                <div
                  key={msg.id}
                  className={`flex gap-3 ${isUser ? 'justify-end' : 'justify-start'}`}
                >
                  {!isUser && (
                    <div className="h-8 w-8 rounded-full bg-slate-900 text-white flex items-center justify-center shrink-0 mt-1">
                      <Bot className="h-4 w-4" />
                    </div>
                  )}
                  <div
                    className={`max-w-[80%] rounded-2xl px-4 py-3 text-sm leading-relaxed shadow-sm ${
                      isUser
                        ? accentClasses.userBubble
                        : 'bg-slate-100 text-slate-800 border border-slate-200/70'
                    }`}
                  >
                    <p className="whitespace-pre-wrap">{msg.content}</p>
                    <div
                      className={`mt-1.5 flex items-center justify-between gap-3 text-[11px] ${
                        isUser ? 'text-white/75' : 'text-slate-400'
                      }`}
                    >
                      <span>
                        {new Date(msg.createdAt).toLocaleTimeString([], {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                      {!isUser && voice.isTtsSupported && (
                        <button
                          onClick={() => voice.speak(msg.content)}
                          className="inline-flex items-center gap-1 hover:text-slate-700 font-medium"
                          title="Read aloud"
                        >
                          <Volume2 className="h-3 w-3" />
                          Listen
                        </button>
                      )}
                    </div>
                  </div>
                  {isUser && (
                    <div className="h-8 w-8 rounded-full bg-slate-200 text-slate-700 flex items-center justify-center shrink-0 mt-1">
                      <UserIcon className="h-4 w-4" />
                    </div>
                  )}
                </div>
              );
            })
          )}

          {isSending && (
            <div className="flex gap-3 justify-start">
              <div className="h-8 w-8 rounded-full bg-slate-900 text-white flex items-center justify-center shrink-0">
                <Bot className="h-4 w-4" />
              </div>
              <div className="bg-slate-100 border border-slate-200/70 rounded-2xl px-4 py-3 text-sm text-slate-600 flex items-center gap-2">
                <Loader2 className="h-4 w-4 animate-spin text-indigo-600" />
                <span>Generating AI response...</span>
              </div>
            </div>
          )}

          <div ref={messagesEndRef} />
        </div>

        {/* Status / Errors / Live Transcript */}
        <div className="px-4 space-y-2">
          {voice.micError && (
            <div className="flex items-start gap-2.5 bg-amber-50 border border-amber-200 text-amber-900 rounded-xl px-3.5 py-2.5 text-xs">
              <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5 text-amber-600" />
              <span className="flex-1">{voice.micError}</span>
              <button
                onClick={() => voice.setMicError('')}
                className="font-semibold underline"
              >
                Dismiss
              </button>
            </div>
          )}

          {aiError && (
            <div className="flex items-start gap-2.5 bg-rose-50 border border-rose-200 text-rose-900 rounded-xl px-3.5 py-2.5 text-xs">
              <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5 text-rose-600" />
              <span className="flex-1">{aiError}</span>
            </div>
          )}

          {(voice.isListening || voice.transcript) && (
            <div className="flex items-center gap-3 bg-indigo-50 border border-indigo-200 text-indigo-900 rounded-xl px-4 py-2.5 text-sm">
              <span className="h-2.5 w-2.5 rounded-full bg-rose-500 animate-ping shrink-0" />
              <div className="flex-1 min-w-0">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-indigo-600">
                  Live Speech-to-Text
                </p>
                <p className="truncate font-medium">
                  {voice.transcript || 'Listening... speak clearly into your microphone'}
                </p>
              </div>
            </div>
          )}
        </div>

        {/* Input & Voice Controls Bar */}
        <form
          onSubmit={handleManualSubmit}
          className="p-4 border-t border-slate-100 bg-white flex items-center gap-2.5"
        >
          <button
            type="button"
            onClick={
              voice.isListening
                ? voice.stopListening
                : handleStartVoiceConversation
            }
            disabled={isSending}
            className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold transition-all shrink-0 ${
              voice.isListening
                ? 'bg-rose-600 hover:bg-rose-700 text-white shadow-md shadow-rose-600/20'
                : 'bg-slate-900 hover:bg-slate-800 text-white'
            } disabled:opacity-50`}
          >
            {voice.isListening ? (
              <>
                <MicOff className="h-4 w-4" />
                <span className="hidden sm:inline">Stop Listening</span>
              </>
            ) : (
              <>
                <Mic className="h-4 w-4" />
                <span className="hidden sm:inline">Speak</span>
              </>
            )}
          </button>

          <input
            type="text"
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
            placeholder={
              voice.isSpeechRecognitionSupported
                ? 'Or type your message here...'
                : 'Type your message (voice not supported in this browser)...'
            }
            disabled={isSending}
            className="flex-1 rounded-xl border border-slate-200 px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent disabled:bg-slate-50"
          />

          <button
            type="submit"
            disabled={isSending || !inputText.trim()}
            className={`inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold transition-colors shrink-0 disabled:opacity-50 ${accentClasses.btn}`}
          >
            {isSending ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Send className="h-4 w-4" />
            )}
            <span className="hidden sm:inline">Send</span>
          </button>
        </form>
      </div>
    </div>
  );
}
