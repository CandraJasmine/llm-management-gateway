import React, { useEffect, useState } from 'react';
import { PageHeader } from '../../components/navigation/PageHeader';
import { Card } from '../../components/common/Card';
import { Button } from '../../components/common/Button';
import { Badge } from '../../components/common/Badge';
import { Modal } from '../../components/common/Modal';
import { Input } from '../../components/common/Input';
import { Spinner } from '../../components/common/Spinner';
import { Alert } from '../../components/feedback/Alert';
import { Table } from '../../components/common/Table';
import { useToast } from '../../hooks/useToast';
import { llmApi } from '../../api/llm.api';
import { userApi } from '../../api/user.api';
import type { LlmModel, UserLlmAccessRule, LlmUsageLogItem, User } from '../../types';
import {
  Shield,
  Bot,
  Plus,
  RefreshCw,
  Trash2,
  Sliders,
  Activity,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Clock,
} from 'lucide-react';

export const AdminLlmManagementPage: React.FC = () => {
  const { showToast } = useToast();
  const [activeTab, setActiveTab] = useState<'access' | 'models' | 'logs'>('access');

  // Data states
  const [accessList, setAccessList] = useState<UserLlmAccessRule[]>([]);
  const [modelList, setModelList] = useState<LlmModel[]>([]);
  const [logList, setLogList] = useState<LlmUsageLogItem[]>([]);
  const [userList, setUserList] = useState<User[]>([]);

  // Loading states
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Modal: Grant/Edit Access
  const [isAccessModalOpen, setIsAccessModalOpen] = useState(false);
  const [accessForm, setAccessForm] = useState({
    user_id: 0,
    llm_model_id: 0,
    daily_request_limit: 50,
    monthly_token_limit: 100000,
    is_active: true,
  });

  // Modal: Create/Edit Model
  const [isModelModalOpen, setIsModelModalOpen] = useState(false);
  const [modelForm, setModelForm] = useState({
    id: 0,
    name: '',
    model_code: '',
    provider: 'internal_ollama',
    api_endpoint: 'http://10.20.0.87:11435/api/chat',
    description: '',
    is_active: true,
  });

  const loadData = async () => {
    setIsLoading(true);
    setError(null);
    try {
      const [accessRes, modelsRes, logsRes, usersRes] = await Promise.all([
        llmApi.getUserAccesses(),
        llmApi.getModels(),
        llmApi.getUsageLogs(),
        userApi.getUsers(),
      ]);

      if (accessRes.success && accessRes.data) setAccessList(accessRes.data);
      if (modelsRes.success && modelsRes.data) setModelList(modelsRes.data);
      if (logsRes.success && logsRes.data) {
        // Handle pagination response or raw list
        const logsData = Array.isArray(logsRes.data)
          ? logsRes.data
          : (logsRes.data as any).data || [];
        setLogList(logsData);
      }
      if (usersRes.success && usersRes.data) setUserList(usersRes.data);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Gagal memuat data administrator.';
      setError(msg);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  // Handlers for User Access
  const handleOpenAccessModal = (rule?: UserLlmAccessRule) => {
    if (rule) {
      setAccessForm({
        user_id: rule.user_id,
        llm_model_id: rule.llm_model_id,
        daily_request_limit: rule.daily_request_limit,
        monthly_token_limit: rule.monthly_token_limit,
        is_active: rule.is_active,
      });
    } else {
      setAccessForm({
        user_id: userList.length > 0 ? userList[0].id : 0,
        llm_model_id: modelList.length > 0 ? modelList[0].id : 0,
        daily_request_limit: 50,
        monthly_token_limit: 100000,
        is_active: true,
      });
    }
    setIsAccessModalOpen(true);
  };

  const handleSaveAccess = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!accessForm.user_id || !accessForm.llm_model_id) {
      showToast('Pilih pengguna dan model LLM terlebih dahulu.', 'warning');
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await llmApi.assignUserAccess(accessForm);
      if (res.success) {
        showToast('Hak akses dan limitasi pengguna berhasil disimpan!', 'success');
        setIsAccessModalOpen(false);
        loadData();
      } else {
        showToast(res.message || 'Gagal menyimpan akses.', 'error');
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Kesalahan jaringan.';
      showToast(msg, 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleResetUsage = async (accessId: number, userName: string) => {
    if (!confirm(`Reset penghitung penggunaan harian dan bulanan untuk ${userName}?`)) return;
    try {
      const res = await llmApi.resetUserUsage(accessId);
      if (res.success) {
        showToast(`Penggunaan ${userName} berhasil direset!`, 'success');
        loadData();
      }
    } catch {
      showToast('Gagal mereset penggunaan.', 'error');
    }
  };

  const handleRevokeAccess = async (accessId: number, userName: string, modelName: string) => {
    if (!confirm(`Cabut izin akses ${userName} ke model ${modelName}?`)) return;
    try {
      const res = await llmApi.revokeUserAccess(accessId);
      if (res.success) {
        showToast(`Akses ke ${modelName} untuk ${userName} berhasil dicabut.`, 'success');
        loadData();
      }
    } catch {
      showToast('Gagal mencabut akses.', 'error');
    }
  };

  // Handlers for Model Management
  const handleOpenModelModal = (model?: LlmModel) => {
    if (model) {
      setModelForm({
        id: model.id,
        name: model.name,
        model_code: model.model_code,
        provider: model.provider || 'internal_ollama',
        api_endpoint: model.api_endpoint || 'http://10.20.0.87:11435/api/chat',
        description: model.description || '',
        is_active: model.is_active,
      });
    } else {
      setModelForm({
        id: 0,
        name: '',
        model_code: '',
        provider: 'internal_ollama',
        api_endpoint: 'http://10.20.0.87:11435/api/chat',
        description: '',
        is_active: true,
      });
    }
    setIsModelModalOpen(true);
  };

  const handleSaveModel = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!modelForm.name || !modelForm.model_code) {
      showToast('Nama model dan identifier kode wajib diisi.', 'warning');
      return;
    }

    setIsSubmitting(true);
    try {
      let res;
      if (modelForm.id) {
        res = await llmApi.updateModel(modelForm.id, modelForm);
      } else {
        res = await llmApi.createModel(modelForm);
      }

      if (res.success) {
        showToast(
          modelForm.id ? 'Model AI berhasil diperbarui!' : 'Model AI baru berhasil didaftarkan!',
          'success'
        );
        setIsModelModalOpen(false);
        loadData();
      } else {
        showToast(res.message || 'Gagal menyimpan model.', 'error');
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Kesalahan jaringan.';
      showToast(msg, 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDeleteModel = async (modelId: number, name: string) => {
    if (!confirm(`Hapus model ${name}? Seluruh hak akses user ke model ini juga akan terhapus.`))
      return;
    try {
      const res = await llmApi.deleteModel(modelId);
      if (res.success) {
        showToast(`Model ${name} berhasil dihapus.`, 'success');
        loadData();
      }
    } catch {
      showToast('Gagal menghapus model.', 'error');
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="LLM Access & Quota Control"
        description="Kelola matriks hak akses pengguna ke model AI, atur limitasi harian/bulanan, dan audit log pemakaian."
        actions={
          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={loadData} disabled={isLoading}>
              <RefreshCw className={`h-4 w-4 mr-1.5 ${isLoading ? 'animate-spin' : ''}`} />
              Refresh
            </Button>
            {activeTab === 'access' && (
              <Button
                variant="primary"
                size="sm"
                onClick={() => handleOpenAccessModal()}
                disabled={userList.length === 0 || modelList.length === 0}
              >
                <Plus className="h-4 w-4 mr-1.5" />
                Beri Hak Akses & Limit
              </Button>
            )}
            {activeTab === 'models' && (
              <Button variant="primary" size="sm" onClick={() => handleOpenModelModal()}>
                <Plus className="h-4 w-4 mr-1.5" />
                Daftarkan Model Baru
              </Button>
            )}
          </div>
        }
      />

      {error && <Alert type="error">{error}</Alert>}

      {/* Tabs */}
      <div className="border-b border-slate-200">
        <nav className="flex space-x-6">
          <button
            onClick={() => setActiveTab('access')}
            className={`py-3 text-sm font-medium border-b-2 transition flex items-center gap-2 ${
              activeTab === 'access'
                ? 'border-indigo-600 text-indigo-600'
                : 'border-transparent text-slate-500 hover:text-slate-700'
            }`}
          >
            <Shield className="h-4 w-4" />
            Matriks Hak Akses & Limitasi User
            <span className="ml-1.5 rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-600 font-semibold">
              {accessList.length}
            </span>
          </button>

          <button
            onClick={() => setActiveTab('models')}
            className={`py-3 text-sm font-medium border-b-2 transition flex items-center gap-2 ${
              activeTab === 'models'
                ? 'border-indigo-600 text-indigo-600'
                : 'border-transparent text-slate-500 hover:text-slate-700'
            }`}
          >
            <Bot className="h-4 w-4" />
            Katalog Model AI
            <span className="ml-1.5 rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-600 font-semibold">
              {modelList.length}
            </span>
          </button>

          <button
            onClick={() => setActiveTab('logs')}
            className={`py-3 text-sm font-medium border-b-2 transition flex items-center gap-2 ${
              activeTab === 'logs'
                ? 'border-indigo-600 text-indigo-600'
                : 'border-transparent text-slate-500 hover:text-slate-700'
            }`}
          >
            <Activity className="h-4 w-4" />
            Audit & Monitoring Pemakaian
            <span className="ml-1.5 rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-600 font-semibold">
              {logList.length}
            </span>
          </button>
        </nav>
      </div>

      {isLoading ? (
        <div className="flex justify-center py-16">
          <Spinner size="lg" />
        </div>
      ) : (
        <>
          {/* TAB 1: USER ACCESS MATRIX */}
          {activeTab === 'access' && (
            <Card className="p-0 overflow-hidden border-slate-200">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm text-slate-600">
                  <thead className="bg-slate-50 text-xs uppercase font-semibold text-slate-500 border-b border-slate-200">
                    <tr>
                      <th className="px-6 py-4">Pengguna</th>
                      <th className="px-6 py-4">Model AI Diizinkan</th>
                      <th className="px-6 py-4">Limit Request Harian</th>
                      <th className="px-6 py-4">Kuota Token Bulanan</th>
                      <th className="px-6 py-4">Status</th>
                      <th className="px-6 py-4 text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {accessList.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="px-6 py-8 text-center text-slate-400">
                          Belum ada hak akses yang diberikan. Klik "Beri Hak Akses & Limit" di kanan atas.
                        </td>
                      </tr>
                    ) : (
                      accessList.map((access) => {
                        const reqPct = Math.min(
                          100,
                          Math.round((access.daily_requests_used / access.daily_request_limit) * 100)
                        );
                        return (
                          <tr key={access.id} className="hover:bg-slate-50/50 transition">
                            <td className="px-6 py-4">
                              <div className="font-medium text-slate-900">
                                {access.user?.name || `User ID: ${access.user_id}`}
                              </div>
                              <div className="text-xs text-slate-400">{access.user?.email}</div>
                            </td>
                            <td className="px-6 py-4">
                              <div className="font-semibold text-slate-800">
                                {access.llm_model?.name || 'Model'}
                              </div>
                              <code className="text-[11px] font-mono text-indigo-600 bg-indigo-50 px-1 py-0.5 rounded">
                                {access.llm_model?.model_code}
                              </code>
                            </td>
                            <td className="px-6 py-4">
                              <div className="text-xs font-medium text-slate-900 mb-1">
                                {access.daily_requests_used} / {access.daily_request_limit} req ({reqPct}%)
                              </div>
                              <div className="w-32 h-1.5 bg-slate-100 rounded-full overflow-hidden">
                                <div
                                  className={`h-full ${
                                    reqPct >= 100
                                      ? 'bg-rose-500'
                                      : reqPct >= 80
                                      ? 'bg-amber-500'
                                      : 'bg-indigo-600'
                                  }`}
                                  style={{ width: `${reqPct}%` }}
                                />
                              </div>
                            </td>
                            <td className="px-6 py-4">
                              <div className="text-xs font-medium text-slate-900">
                                {access.monthly_tokens_used.toLocaleString()} /{' '}
                                {access.monthly_token_limit.toLocaleString()} token
                              </div>
                            </td>
                            <td className="px-6 py-4">
                              <Badge variant={access.is_active ? 'success' : 'neutral'} size="sm">
                                {access.is_active ? 'Aktif' : 'Nonaktif'}
                              </Badge>
                            </td>
                            <td className="px-6 py-4 text-right">
                              <div className="flex items-center justify-end gap-2">
                                <Button
                                  variant="outline"
                                  size="sm"
                                  onClick={() => handleResetUsage(access.id, access.user?.name || 'User')}
                                  title="Reset kuota penggunaan harian & bulanan"
                                  className="text-xs px-2 py-1"
                                >
                                  <RefreshCw className="h-3.5 w-3.5 mr-1" />
                                  Reset
                                </Button>
                                <Button
                                  variant="outline"
                                  size="sm"
                                  onClick={() => handleOpenAccessModal(access)}
                                  className="text-xs px-2 py-1"
                                >
                                  <Sliders className="h-3.5 w-3.5 mr-1" />
                                  Edit
                                </Button>
                                <Button
                                  variant="outline"
                                  size="sm"
                                  onClick={() =>
                                    handleRevokeAccess(
                                      access.id,
                                      access.user?.name || 'User',
                                      access.llm_model?.name || 'Model'
                                    )
                                  }
                                  className="text-xs px-2 py-1 text-rose-600 hover:text-rose-700"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </Button>
                              </div>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </Card>
          )}

          {/* TAB 2: AI MODELS CATALOG */}
          {activeTab === 'models' && (
            <Card className="p-0 overflow-hidden border-slate-200">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm text-slate-600">
                  <thead className="bg-slate-50 text-xs uppercase font-semibold text-slate-500 border-b border-slate-200">
                    <tr>
                      <th className="px-6 py-4">Nama Model</th>
                      <th className="px-6 py-4">Model Identifier</th>
                      <th className="px-6 py-4">Provider & Endpoint</th>
                      <th className="px-6 py-4">Pengguna Terhubung</th>
                      <th className="px-6 py-4">Status</th>
                      <th className="px-6 py-4 text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {modelList.map((model) => (
                      <tr key={model.id} className="hover:bg-slate-50/50 transition">
                        <td className="px-6 py-4 font-semibold text-slate-900">
                          {model.name}
                          {model.description && (
                            <p className="text-xs font-normal text-slate-400 mt-0.5">
                              {model.description}
                            </p>
                          )}
                        </td>
                        <td className="px-6 py-4">
                          <code className="text-xs font-mono font-medium text-indigo-700 bg-indigo-50 px-2 py-1 rounded">
                            {model.model_code}
                          </code>
                        </td>
                        <td className="px-6 py-4">
                          <div className="text-xs font-medium text-slate-700 uppercase">
                            {model.provider}
                          </div>
                          <div className="text-xs font-mono text-slate-400 truncate max-w-xs">
                            {model.api_endpoint || 'Default Endpoint'}
                          </div>
                        </td>
                        <td className="px-6 py-4 text-xs font-medium text-slate-700">
                          {model.user_accesses_count ?? 0} Pengguna
                        </td>
                        <td className="px-6 py-4">
                          <Badge variant={model.is_active ? 'success' : 'neutral'} size="sm">
                            {model.is_active ? 'Aktif' : 'Nonaktif'}
                          </Badge>
                        </td>
                        <td className="px-6 py-4 text-right">
                          <div className="flex items-center justify-end gap-2">
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => handleOpenModelModal(model)}
                              className="text-xs px-2 py-1"
                            >
                              Edit
                            </Button>
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => handleDeleteModel(model.id, model.name)}
                              className="text-xs px-2 py-1 text-rose-600 hover:text-rose-700"
                            >
                              Hapus
                            </Button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>
          )}

          {/* TAB 3: AUDIT USAGE LOGS */}
          {activeTab === 'logs' && (
            <Card className="p-0 overflow-hidden border-slate-200">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm text-slate-600">
                  <thead className="bg-slate-50 text-xs uppercase font-semibold text-slate-500 border-b border-slate-200">
                    <tr>
                      <th className="px-6 py-4">Waktu</th>
                      <th className="px-6 py-4">Pengguna</th>
                      <th className="px-6 py-4">Model Dipanggil</th>
                      <th className="px-6 py-4">Status Gateway</th>
                      <th className="px-6 py-4">Tokens (P/C/Total)</th>
                      <th className="px-6 py-4 text-right">Latency</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {logList.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="px-6 py-8 text-center text-slate-400">
                          Belum ada aktivitas request LLM yang dicatat.
                        </td>
                      </tr>
                    ) : (
                      logList.map((log) => {
                        let statusBadge = (
                          <Badge variant="success" size="sm" className="flex items-center gap-1">
                            <CheckCircle2 className="h-3 w-3" /> Berhasil
                          </Badge>
                        );

                        if (log.status === 'rate_limited') {
                          statusBadge = (
                            <Badge variant="warning" size="sm" className="flex items-center gap-1">
                              <AlertTriangle className="h-3 w-3" /> Limit Habis
                            </Badge>
                          );
                        } else if (log.status === 'forbidden') {
                          statusBadge = (
                            <Badge variant="danger" size="sm" className="flex items-center gap-1">
                              <XCircle className="h-3 w-3" /> Akses Ditolak
                            </Badge>
                          );
                        } else if (log.status === 'failed') {
                          statusBadge = (
                            <Badge variant="danger" size="sm" className="flex items-center gap-1">
                              <XCircle className="h-3 w-3" /> Error
                            </Badge>
                          );
                        }

                        return (
                          <tr key={log.id} className="hover:bg-slate-50/50 transition">
                            <td className="px-6 py-4 text-xs font-mono text-slate-500">
                              {new Date(log.created_at).toLocaleString('id-ID')}
                            </td>
                            <td className="px-6 py-4">
                              <div className="font-medium text-slate-900">
                                {log.user?.name || `User #${log.user_id}`}
                              </div>
                              <div className="text-xs text-slate-400">{log.user?.email}</div>
                            </td>
                            <td className="px-6 py-4">
                              <code className="text-xs font-mono text-slate-800 bg-slate-100 px-1.5 py-0.5 rounded">
                                {log.model_requested || log.llm_model?.model_code}
                              </code>
                            </td>
                            <td className="px-6 py-4">{statusBadge}</td>
                            <td className="px-6 py-4 text-xs font-mono">
                              {log.prompt_tokens} / {log.completion_tokens} /{' '}
                              <strong className="text-slate-900">{log.total_tokens}</strong>
                            </td>
                            <td className="px-6 py-4 text-right text-xs font-mono text-slate-600">
                              {log.response_time_ms ? `${log.response_time_ms}ms` : '-'}
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </Card>
          )}
        </>
      )}

      {/* MODAL: ASSIGN / UPDATE ACCESS */}
      <Modal
        isOpen={isAccessModalOpen}
        onClose={() => setIsAccessModalOpen(false)}
        title="Atur Hak Akses & Limitasi LLM Pengguna"
        size="md"
      >
        <form onSubmit={handleSaveAccess} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 uppercase mb-1">
              Pilih Pengguna
            </label>
            <select
              value={accessForm.user_id}
              onChange={(e) => setAccessForm({ ...accessForm, user_id: Number(e.target.value) })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500 bg-white"
            >
              {userList.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.name} ({u.email})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 uppercase mb-1">
              Pilih Model AI
            </label>
            <select
              value={accessForm.llm_model_id}
              onChange={(e) =>
                setAccessForm({ ...accessForm, llm_model_id: Number(e.target.value) })
              }
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500 bg-white"
            >
              {modelList.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name} ({m.model_code})
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <Input
                label="Limit Request Harian"
                type="number"
                value={accessForm.daily_request_limit}
                onChange={(e) =>
                  setAccessForm({ ...accessForm, daily_request_limit: Number(e.target.value) })
                }
                min={1}
                required
              />
              <span className="text-[11px] text-slate-500">Maks. request per hari (reset tiap 00:00)</span>
            </div>

            <div>
              <Input
                label="Limit Kuota Token Bulanan"
                type="number"
                value={accessForm.monthly_token_limit}
                onChange={(e) =>
                  setAccessForm({ ...accessForm, monthly_token_limit: Number(e.target.value) })
                }
                min={100}
                required
              />
              <span className="text-[11px] text-slate-500">Maks. total token (prompt + response)</span>
            </div>
          </div>

          <div className="flex items-center gap-2 pt-2">
            <input
              type="checkbox"
              id="is_active_access"
              checked={accessForm.is_active}
              onChange={(e) => setAccessForm({ ...accessForm, is_active: e.target.checked })}
              className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
            />
            <label htmlFor="is_active_access" className="text-sm font-medium text-slate-700">
              Izinkan Akses Aktif
            </label>
          </div>

          <div className="mt-6 flex justify-end gap-3 pt-4 border-t border-slate-200">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setIsAccessModalOpen(false)}
            >
              Batal
            </Button>
            <Button type="submit" variant="primary" size="sm" disabled={isSubmitting}>
              {isSubmitting ? <Spinner size="sm" /> : 'Simpan Hak Akses'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* MODAL: REGISTER / EDIT MODEL */}
      <Modal
        isOpen={isModelModalOpen}
        onClose={() => setIsModelModalOpen(false)}
        title={modelForm.id ? 'Edit Model AI' : 'Daftarkan Model AI Baru'}
        size="md"
      >
        <form onSubmit={handleSaveModel} className="space-y-4">
          <Input
            label="Nama Tampilan Model"
            placeholder="e.g. Qwen 2.5 3B"
            value={modelForm.name}
            onChange={(e) => setModelForm({ ...modelForm, name: e.target.value })}
            required
          />

          <Input
            label="Model Code / Identifier"
            placeholder="e.g. qwen2.5:3b"
            value={modelForm.model_code}
            onChange={(e) => setModelForm({ ...modelForm, model_code: e.target.value })}
            required
          />

          <Input
            label="API Endpoint Internal"
            placeholder="http://10.20.0.87:11435/api/chat"
            value={modelForm.api_endpoint}
            onChange={(e) => setModelForm({ ...modelForm, api_endpoint: e.target.value })}
          />

          <Input
            label="Deskripsi Model"
            placeholder="e.g. Internal office local LLM model running Qwen 2.5 3B"
            value={modelForm.description}
            onChange={(e) => setModelForm({ ...modelForm, description: e.target.value })}
          />

          <div className="flex items-center gap-2 pt-2">
            <input
              type="checkbox"
              id="is_active_model"
              checked={modelForm.is_active}
              onChange={(e) => setModelForm({ ...modelForm, is_active: e.target.checked })}
              className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
            />
            <label htmlFor="is_active_model" className="text-sm font-medium text-slate-700">
              Aktifkan Model di Katalog
            </label>
          </div>

          <div className="mt-6 flex justify-end gap-3 pt-4 border-t border-slate-200">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setIsModelModalOpen(false)}
            >
              Batal
            </Button>
            <Button type="submit" variant="primary" size="sm" disabled={isSubmitting}>
              {isSubmitting ? <Spinner size="sm" /> : 'Simpan Model'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
