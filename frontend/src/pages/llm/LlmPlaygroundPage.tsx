import React, { useEffect, useState, useRef } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import { PageHeader } from '../../components/navigation/PageHeader';
import { Card } from '../../components/common/Card';
import { Button } from '../../components/common/Button';
import { Badge } from '../../components/common/Badge';
import { Alert } from '../../components/feedback/Alert';
import { Spinner } from '../../components/common/Spinner';
import { llmApi } from '../../api/llm.api';
import type { UserLlmAccessOverview, ChatMessage, ChatUsageStats } from '../../types/llm';
import {
  Bot,
  User as UserIcon,
  Send,
  Trash2,
  Zap,
  Gauge,
  Clock,
  ArrowLeft,
  AlertCircle,
  Sparkles,
} from 'lucide-react';

export const LlmPlaygroundPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const initialModel = searchParams.get('model');

  const [models, setModels] = useState<UserLlmAccessOverview[]>([]);
  const [selectedModel, setSelectedModel] = useState<string>('');
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      role: 'assistant',
      content: 'Halo! Saya asisten AI. Silakan ajukan pertanyaan atau berikan instruksi kepada saya.',
    },
  ]);
  const [inputPrompt, setInputPrompt] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isLoadingModels, setIsLoadingModels] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [lastUsage, setLastUsage] = useState<ChatUsageStats | null>(null);

  const messagesEndRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages, isLoading]);

  // Fetch permitted models
  useEffect(() => {
    const loadPermittedModels = async () => {
      setIsLoadingModels(true);
      try {
        const res = await llmApi.getMyAccess();
        if (res.success && res.data && res.data.length > 0) {
          setModels(res.data);
          // Set initial model from query param or first permitted model
          if (initialModel && res.data.some((m) => m.model_code === initialModel)) {
            setSelectedModel(initialModel);
          } else {
            setSelectedModel(res.data[0].model_code);
          }
        }
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : 'Gagal memuat model.';
        setError(msg);
      } finally {
        setIsLoadingModels(false);
      }
    };

    loadPermittedModels();
  }, [initialModel]);

  const currentModelAccess = models.find((m) => m.model_code === selectedModel);

  const handleSendMessage = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!inputPrompt.trim() || isLoading || !selectedModel) return;

    const userMsg: ChatMessage = { role: 'user', content: inputPrompt.trim() };
    const updatedMessages = [...messages, userMsg];

    setMessages(updatedMessages);
    setInputPrompt('');
    setIsLoading(true);
    setError(null);

    // Prepare messages without initial welcome if desired, or all
    const payloadMessages = updatedMessages.filter((m) => m.role !== 'system');

    try {
      const res = await llmApi.chat(selectedModel, payloadMessages);

      if (res.success && res.data) {
        setMessages((prev) => [
          ...prev,
          { role: 'assistant', content: res.data!.message.content },
        ]);
        setLastUsage(res.data.usage);

        // Update local model quota counters
        setModels((prev) =>
          prev.map((m) => {
            if (m.model_code === selectedModel) {
              return {
                ...m,
                daily_requests_used: res.data!.usage.daily_requests_used,
                daily_requests_remaining: res.data!.usage.daily_requests_remaining,
                monthly_tokens_used: res.data!.usage.monthly_tokens_used,
                monthly_tokens_remaining: res.data!.usage.monthly_tokens_remaining,
              };
            }
            return m;
          })
        );
      } else {
        setError(res.message || 'Gagal menerima respon dari model AI.');
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Terjadi kesalahan gateway.';
      setError(msg);
    } finally {
      setIsLoading(false);
    }
  };

  const handleClearChat = () => {
    setMessages([
      {
        role: 'assistant',
        content: 'Percakapan direset. Silakan tanyakan hal baru!',
      },
    ]);
    setError(null);
  };

  return (
    <div className="space-y-4 max-w-5xl mx-auto">
      <PageHeader
        title="AI Chat Playground"
        description="Uji coba langsung model AI menggunakan hak akses dan kuota akun Anda."
        actions={
          <div className="flex gap-2">
            <Link to="/llm/my-access">
              <Button variant="outline" size="sm">
                <ArrowLeft className="h-4 w-4 mr-1.5" />
                Kembali ke Kuota
              </Button>
            </Link>
            <Button
              variant="outline"
              size="sm"
              onClick={handleClearChat}
              disabled={messages.length <= 1}
            >
              <Trash2 className="h-4 w-4 mr-1.5 text-slate-500" />
              Reset Chat
            </Button>
          </div>
        }
      />

      {error && (
        <Alert type="error" className="flex items-start gap-2">
          <AlertCircle className="h-5 w-5 shrink-0 mt-0.5 text-rose-600" />
          <div>{error}</div>
        </Alert>
      )}

      {/* Model & Quota Header Bar */}
      <Card className="p-4 border-slate-200">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          {/* Model Selector */}
          <div className="flex items-center gap-3">
            <div className="h-9 w-9 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center">
              <Sparkles className="h-5 w-5" />
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider block">
                Model AI Aktif
              </label>
              {isLoadingModels ? (
                <div className="flex items-center gap-2 mt-1">
                  <Spinner size="sm" />
                  <span className="text-xs text-slate-500">Memuat model yang diizinkan...</span>
                </div>
              ) : models.length === 0 ? (
                <span className="text-xs text-rose-600 font-semibold">
                  Tidak ada model yang diizinkan untuk akun Anda
                </span>
              ) : (
                <select
                  value={selectedModel}
                  onChange={(e) => setSelectedModel(e.target.value)}
                  className="mt-0.5 block w-full rounded-md border-slate-300 py-1 pl-2 pr-8 text-sm font-medium text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500 bg-white"
                >
                  {models.map((m) => (
                    <option key={m.model_code} value={m.model_code}>
                      {m.model_name} ({m.model_code})
                    </option>
                  ))}
                </select>
              )}
            </div>
          </div>

          {/* Current Quota Stats Pills */}
          {currentModelAccess && (
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <div className="px-3 py-1.5 rounded-lg bg-slate-50 border border-slate-200 flex items-center gap-1.5 text-slate-700">
                <Gauge className="h-4 w-4 text-indigo-600" />
                <span>
                  Sisa Request Hari Ini:{' '}
                  <strong className="text-slate-900 font-semibold">
                    {currentModelAccess.daily_requests_remaining}
                  </strong>{' '}
                  / {currentModelAccess.daily_request_limit}
                </span>
              </div>

              <div className="px-3 py-1.5 rounded-lg bg-slate-50 border border-slate-200 flex items-center gap-1.5 text-slate-700">
                <Zap className="h-4 w-4 text-amber-500" />
                <span>
                  Sisa Token Bulan Ini:{' '}
                  <strong className="text-slate-900 font-semibold">
                    {currentModelAccess.monthly_tokens_remaining.toLocaleString()}
                  </strong>
                </span>
              </div>

              {lastUsage && (
                <div className="px-3 py-1.5 rounded-lg bg-emerald-50 border border-emerald-200 flex items-center gap-1.5 text-emerald-800">
                  <Clock className="h-4 w-4 text-emerald-600" />
                  <span>
                    {lastUsage.response_time_ms}ms ({lastUsage.total_tokens} token)
                  </span>
                </div>
              )}
            </div>
          )}
        </div>
      </Card>

      {/* Chat Messages Area */}
      <Card className="flex flex-col h-[520px] p-0 border-slate-200 overflow-hidden">
        {/* Messages List */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-slate-50/50">
          {messages.map((msg, index) => {
            const isUser = msg.role === 'user';
            return (
              <div
                key={index}
                className={`flex gap-3 max-w-3xl ${
                  isUser ? 'ml-auto flex-row-reverse' : 'mr-auto'
                }`}
              >
                <div
                  className={`h-8 w-8 rounded-full flex items-center justify-center shrink-0 ${
                    isUser
                      ? 'bg-indigo-600 text-white'
                      : 'bg-slate-200 text-slate-700'
                  }`}
                >
                  {isUser ? <UserIcon className="h-4 w-4" /> : <Bot className="h-4 w-4" />}
                </div>

                <div
                  className={`rounded-2xl px-4 py-3 text-sm shadow-xs ${
                    isUser
                      ? 'bg-indigo-600 text-white rounded-tr-none'
                      : 'bg-white text-slate-900 border border-slate-200 rounded-tl-none leading-relaxed'
                  }`}
                >
                  <p className="whitespace-pre-wrap">{msg.content}</p>
                </div>
              </div>
            );
          })}

          {isLoading && (
            <div className="flex gap-3 max-w-2xl mr-auto">
              <div className="h-8 w-8 rounded-full bg-slate-200 text-slate-700 flex items-center justify-center shrink-0">
                <Bot className="h-4 w-4" />
              </div>
              <div className="bg-white border border-slate-200 rounded-2xl rounded-tl-none px-4 py-3 flex items-center gap-2 text-slate-500 text-sm shadow-xs">
                <Spinner size="sm" />
                <span>AI sedang berpikir & menyusun jawaban...</span>
              </div>
            </div>
          )}
          <div ref={messagesEndRef} />
        </div>

        {/* Input Bar */}
        <form
          onSubmit={handleSendMessage}
          className="p-3 bg-white border-t border-slate-200 flex items-center gap-2"
        >
          <input
            type="text"
            value={inputPrompt}
            onChange={(e) => setInputPrompt(e.target.value)}
            placeholder={
              models.length === 0
                ? 'Anda belum memiliki akses ke model LLM manapun...'
                : 'Ketik pesan atau pertanyaan untuk AI (Tekan Enter)...'
            }
            disabled={isLoading || models.length === 0}
            className="flex-1 rounded-lg border border-slate-300 px-4 py-2.5 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 disabled:bg-slate-100 disabled:text-slate-400"
          />

          <Button
            type="submit"
            variant="primary"
            disabled={isLoading || !inputPrompt.trim() || models.length === 0}
            className="px-5 py-2.5 h-auto shrink-0"
          >
            {isLoading ? (
              <Spinner size="sm" className="text-white" />
            ) : (
              <>
                <Send className="h-4 w-4 mr-1.5" />
                Kirim
              </>
            )}
          </Button>
        </form>
      </Card>
    </div>
  );
};
