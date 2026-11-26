import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { PageHeader } from '../../components/navigation/PageHeader';
import { Card } from '../../components/common/Card';
import { Badge } from '../../components/common/Badge';
import { Button } from '../../components/common/Button';
import { Spinner } from '../../components/common/Spinner';
import { Alert } from '../../components/feedback/Alert';
import { EmptyState } from '../../components/feedback/EmptyState';
import { storage } from '../../utils/storage';
import { useAuth } from '../../hooks/useAuth';
import { useToast } from '../../hooks/useToast';
import { llmApi } from '../../api/llm.api';
import type { UserLlmAccessOverview } from '../../types/llm';
import {
  Key,
  Copy,
  Check,
  Bot,
  Zap,
  Gauge,
  Terminal,
  ExternalLink,
  ShieldCheck,
} from 'lucide-react';

export const MyLlmAccessPage: React.FC = () => {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [accessList, setAccessList] = useState<UserLlmAccessOverview[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [copiedToken, setCopiedToken] = useState(false);
  const [copiedCurl, setCopiedCurl] = useState(false);

  const token = storage.getToken() || '';

  const fetchAccess = async () => {
    setIsLoading(true);
    setError(null);
    try {
      const res = await llmApi.getMyAccess();
      if (res.success && res.data) {
        setAccessList(res.data);
      } else {
        setError(res.message || 'Gagal mengambil data akses LLM.');
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Terjadi kesalahan sistem.';
      setError(msg);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchAccess();
  }, []);

  const handleCopyToken = () => {
    if (!token) return;
    navigator.clipboard.writeText(token);
    setCopiedToken(true);
    showToast('Token Bearer berhasil disalin ke clipboard!', 'success');
    setTimeout(() => setCopiedToken(false), 2000);
  };

  const sampleModel = accessList.length > 0 ? accessList[0].model_code : 'qwen2.5:3b';
  const curlExample = `curl -X POST http://127.0.0.1:8000/api/v1/llm/chat \\
  -H "Authorization: Bearer ${token || '<BEARER_TOKEN_ANDA>'}" \\
  -H "Content-Type: application/json" \\
  -d '{
    "model": "${sampleModel}",
    "messages": [
      {"role": "user", "content": "Halo, siapa kamu?"}
    ]
  }'`;

  const handleCopyCurl = () => {
    navigator.clipboard.writeText(curlExample);
    setCopiedCurl(true);
    showToast('Contoh perintah cURL disalin ke clipboard!', 'success');
    setTimeout(() => setCopiedCurl(false), 2000);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Akses & Limitasi LLM Saya"
        description="Pantau daftar model AI yang diizinkan untuk akun Anda, kuota token, dan limit request harian."
        actions={
          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={fetchAccess} disabled={isLoading}>
              Refresh Kuota
            </Button>
            <Link to="/llm/playground">
              <Button variant="primary" size="sm">
                <Bot className="h-4 w-4 mr-1.5" />
                Buka AI Playground
              </Button>
            </Link>
          </div>
        }
      />

      {error && <Alert type="error">{error}</Alert>}

      {/* User Bearer Token Card */}
      <Card className="bg-gradient-to-br from-slate-900 to-indigo-950 text-white border-slate-800 shadow-lg">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="p-1.5 rounded-lg bg-indigo-500/20 text-indigo-400">
                <Key className="h-5 w-5" />
              </span>
              <h3 className="text-base font-semibold text-white">Bearer Token Pribadi Anda</h3>
              <Badge variant="primary" size="sm">Aktif</Badge>
            </div>
            <p className="text-xs text-slate-300">
              Gunakan token ini untuk otentikasi request API gateway dari klien eksternal (cURL, Python, Next.js, dll).
            </p>
          </div>

          <div className="flex items-center gap-2">
            <div className="bg-slate-950/80 px-3 py-2 rounded-lg font-mono text-xs text-indigo-300 border border-slate-800 max-w-xs truncate select-all">
              {token ? `${token.slice(0, 16)}••••••••••••••••` : 'Tidak ada token aktif'}
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={handleCopyToken}
              className="text-white border-slate-700 hover:bg-slate-800 shrink-0"
            >
              {copiedToken ? (
                <>
                  <Check className="h-4 w-4 text-emerald-400 mr-1" />
                  Tersalin
                </>
              ) : (
                <>
                  <Copy className="h-4 w-4 mr-1" />
                  Salin Token
                </>
              )}
            </Button>
          </div>
        </div>
      </Card>

      {/* Permitted Models Grid */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-indigo-600" />
            Model AI yang Anda Miliki Izin Aksesnya
          </h2>
          <span className="text-xs text-slate-500">
            Total {accessList.length} Model Diizinkan
          </span>
        </div>

        {isLoading ? (
          <div className="flex justify-center py-12">
            <Spinner size="lg" />
          </div>
        ) : accessList.length === 0 ? (
          <EmptyState
            title="Belum Ada Akses Model AI"
            description="Akun Anda belum diberikan izin akses ke model LLM manapun. Silakan hubungi Administrator untuk meminta akses."
            icon={<Bot className="h-10 w-10 text-slate-400" />}
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {accessList.map((access) => {
              const reqPct = Math.min(
                100,
                Math.round((access.daily_requests_used / access.daily_request_limit) * 100)
              );
              const tokenPct = Math.min(
                100,
                Math.round((access.monthly_tokens_used / access.monthly_token_limit) * 100)
              );

              const isReqWarning = reqPct >= 80;
              const isReqExhausted = access.daily_requests_remaining <= 0;
              const isTokenWarning = tokenPct >= 80;
              const isTokenExhausted = access.monthly_tokens_remaining <= 0;

              return (
                <Card key={access.access_id} className="relative overflow-hidden border border-slate-200 hover:shadow-md transition">
                  <div className="flex items-start justify-between mb-3">
                    <div className="flex items-center gap-3">
                      <div className="h-10 w-10 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center font-bold">
                        <Bot className="h-6 w-6" />
                      </div>
                      <div>
                        <h3 className="font-semibold text-slate-900 text-base">{access.model_name}</h3>
                        <p className="text-xs font-mono text-slate-500 bg-slate-100 px-1.5 py-0.5 rounded inline-block mt-0.5">
                          {access.model_code}
                        </p>
                      </div>
                    </div>
                    <Badge variant={access.is_active ? 'success' : 'neutral'} size="sm">
                      {access.is_active ? 'Akses Aktif' : 'Nonaktif'}
                    </Badge>
                  </div>

                  {access.description && (
                    <p className="text-xs text-slate-600 mb-4 line-clamp-2">
                      {access.description}
                    </p>
                  )}

                  <div className="space-y-4 pt-3 border-t border-slate-100">
                    {/* Limit Request Harian */}
                    <div>
                      <div className="flex justify-between items-center text-xs mb-1">
                        <span className="font-medium text-slate-700 flex items-center gap-1">
                          <Gauge className="h-3.5 w-3.5 text-slate-500" />
                          Limit Request Harian
                        </span>
                        <span className={isReqExhausted ? 'font-bold text-rose-600' : 'text-slate-600'}>
                          {access.daily_requests_used} / {access.daily_request_limit} req ({access.daily_requests_remaining} sisa)
                        </span>
                      </div>
                      <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all ${
                            isReqExhausted
                              ? 'bg-rose-500'
                              : isReqWarning
                              ? 'bg-amber-500'
                              : 'bg-indigo-600'
                          }`}
                          style={{ width: `${reqPct}%` }}
                        />
                      </div>
                    </div>

                    {/* Kuota Token Bulanan */}
                    <div>
                      <div className="flex justify-between items-center text-xs mb-1">
                        <span className="font-medium text-slate-700 flex items-center gap-1">
                          <Zap className="h-3.5 w-3.5 text-slate-500" />
                          Kuota Token Bulanan
                        </span>
                        <span className={isTokenExhausted ? 'font-bold text-rose-600' : 'text-slate-600'}>
                          {access.monthly_tokens_used.toLocaleString()} / {access.monthly_token_limit.toLocaleString()} ({access.monthly_tokens_remaining.toLocaleString()} sisa)
                        </span>
                      </div>
                      <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all ${
                            isTokenExhausted
                              ? 'bg-rose-500'
                              : isTokenWarning
                              ? 'bg-amber-500'
                              : 'bg-emerald-500'
                          }`}
                          style={{ width: `${tokenPct}%` }}
                        />
                      </div>
                    </div>
                  </div>

                  <div className="mt-5 pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
                    <span className="text-slate-400">
                      Terakhir dipakai:{' '}
                      {access.last_used_at
                        ? new Date(access.last_used_at).toLocaleString('id-ID')
                        : 'Belum pernah'}
                    </span>
                    <Link
                      to={`/llm/playground?model=${encodeURIComponent(access.model_code)}`}
                      className="inline-flex items-center text-indigo-600 hover:text-indigo-800 font-semibold gap-1"
                    >
                      Buka Chat <ExternalLink className="h-3.5 w-3.5" />
                    </Link>
                  </div>
                </Card>
              );
            })}
          </div>
        )}
      </div>

      {/* Code Snippet for Terminal / cURL */}
      <Card className="border border-slate-200">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <div className="p-1.5 rounded-md bg-slate-100 text-slate-700">
              <Terminal className="h-4 w-4" />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-slate-900">
                Uji Coba Langsung via cURL Terminal
              </h3>
              <p className="text-xs text-slate-500">
                Format request gateway menggunakan Bearer Token akun Anda:
              </p>
            </div>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={handleCopyCurl}
            className="text-xs"
          >
            {copiedCurl ? (
              <>
                <Check className="h-3.5 w-3.5 text-emerald-500 mr-1" />
                Tersalin
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5 mr-1" />
                Salin cURL
              </>
            )}
          </Button>
        </div>

        <pre className="bg-slate-950 text-slate-200 p-4 rounded-lg font-mono text-xs overflow-x-auto border border-slate-800 leading-relaxed">
          {curlExample}
        </pre>
      </Card>
    </div>
  );
};
