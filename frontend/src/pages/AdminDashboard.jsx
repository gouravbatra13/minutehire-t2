import React, { useState, useEffect, useCallback } from 'react';
import {
  Users,
  GraduationCap,
  BookOpen,
  MessageSquare,
  Activity,
  Search,
  Filter,
  Loader2,
  CheckCircle2,
  XCircle,
  Eye,
  X,
  Bot,
  User as UserIcon,
  RefreshCw,
} from 'lucide-react';
import DashboardLayout from '../layouts/DashboardLayout';
import api from '../services/api';
import { useToast } from '../context/ToastContext';

export default function AdminDashboard() {
  const { addToast } = useToast();
  const [activeTab, setActiveTab] = useState('overview');

  // Summary stats
  const [summary, setSummary] = useState({
    totalUsers: 0,
    totalStudents: 0,
    totalTeachers: 0,
    totalConversations: 0,
    totalInteractions: 0,
  });
  const [loadingSummary, setLoadingSummary] = useState(true);

  // Activity logs
  const [logs, setLogs] = useState([]);
  const [logsMeta, setLogsMeta] = useState({ page: 1, totalPages: 1, total: 0 });
  const [loadingLogs, setLoadingLogs] = useState(true);
  const [roleFilter, setRoleFilter] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

  // Registered users
  const [usersList, setUsersList] = useState([]);
  const [loadingUsers, setLoadingUsers] = useState(false);

  // Conversation detail modal
  const [selectedConversation, setSelectedConversation] = useState(null);
  const [loadingConvModal, setLoadingConvModal] = useState(false);

  const fetchSummary = useCallback(async () => {
    setLoadingSummary(true);
    try {
      const { data } = await api.get('/activity-logs/summary');
      setSummary(data);
    } catch {
      addToast('Failed to load dashboard summary', 'error');
    } finally {
      setLoadingSummary(false);
    }
  }, [addToast]);

  const fetchLogs = useCallback(
    async (page = 1) => {
      setLoadingLogs(true);
      try {
        const params = { page, limit: 10 };
        if (roleFilter) params.role = roleFilter;
        if (searchTerm.trim()) params.search = searchTerm.trim();
        if (startDate) params.startDate = startDate;
        if (endDate) params.endDate = endDate;

        const { data } = await api.get('/activity-logs', { params });
        setLogs(data.items || []);
        setLogsMeta(data.meta || { page: 1, totalPages: 1, total: 0 });
      } catch {
        addToast('Failed to load activity logs', 'error');
      } finally {
        setLoadingLogs(false);
      }
    },
    [roleFilter, searchTerm, startDate, endDate, addToast],
  );

  const fetchUsers = useCallback(async () => {
    setLoadingUsers(true);
    try {
      const { data } = await api.get('/users');
      setUsersList(data || []);
    } catch {
      addToast('Failed to load registered users', 'error');
    } finally {
      setLoadingUsers(false);
    }
  }, [addToast]);

  useEffect(() => {
    fetchSummary();
    fetchLogs(1);
  }, [fetchSummary, fetchLogs]);

  useEffect(() => {
    if (activeTab === 'users') {
      fetchUsers();
    }
  }, [activeTab, fetchUsers]);

  const openConversationModal = async (conversationId) => {
    if (!conversationId) return;
    setLoadingConvModal(true);
    setSelectedConversation({ id: conversationId, messages: [] });
    try {
      const { data } = await api.get(`/conversations/${conversationId}`);
      setSelectedConversation(data);
    } catch {
      addToast('Failed to load conversation details', 'error');
      setSelectedConversation(null);
    } finally {
      setLoadingConvModal(false);
    }
  };

  const resetFilters = () => {
    setRoleFilter('');
    setSearchTerm('');
    setStartDate('');
    setEndDate('');
  };

  const navItems = [
    { id: 'overview', label: 'Activity & Analytics', icon: Activity },
    { id: 'users', label: 'Registered Users', icon: Users },
  ];

  const statCards = [
    {
      label: 'Total Users',
      value: summary.totalUsers,
      icon: Users,
      color: 'bg-slate-900 text-white',
    },
    {
      label: 'Total Students',
      value: summary.totalStudents,
      icon: GraduationCap,
      color: 'bg-indigo-50 text-indigo-700',
    },
    {
      label: 'Total Teachers',
      value: summary.totalTeachers,
      icon: BookOpen,
      color: 'bg-emerald-50 text-emerald-700',
    },
    {
      label: 'Total Conversations',
      value: summary.totalConversations,
      icon: MessageSquare,
      color: 'bg-amber-50 text-amber-700',
    },
    {
      label: 'Total AI Interactions',
      value: summary.totalInteractions,
      icon: Activity,
      color: 'bg-purple-50 text-purple-700',
    },
  ];

  return (
    <DashboardLayout
      title="Admin Control Center"
      subtitle="Monitor users, AI voice interactions, and platform activity logs."
      navItems={navItems}
      activeNav={activeTab}
      onNavChange={setActiveTab}
    >
      {/* Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 mb-6">
        {statCards.map((card) => {
          const Icon = card.icon;
          return (
            <div
              key={card.label}
              className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm flex items-center justify-between"
            >
              <div>
                <p className="text-xs font-medium text-slate-500">{card.label}</p>
                <p className="text-2xl font-bold text-slate-900 mt-1">
                  {loadingSummary ? '—' : card.value}
                </p>
              </div>
              <div
                className={`h-11 w-11 rounded-xl flex items-center justify-center ${card.color}`}
              >
                <Icon className="h-5 w-5" />
              </div>
            </div>
          );
        })}
      </div>

      {activeTab === 'overview' && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          {/* Filters Toolbar */}
          <div className="p-5 border-b border-slate-100 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Filter className="h-4 w-4 text-slate-500" />
                <h2 className="text-base font-semibold text-slate-900">
                  Activity Logs
                </h2>
                <span className="text-xs text-slate-400">
                  ({logsMeta.total} total)
                </span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={resetFilters}
                  className="px-3 py-1.5 rounded-lg text-xs font-medium text-slate-600 hover:bg-slate-100"
                >
                  Reset Filters
                </button>
                <button
                  onClick={() => {
                    fetchSummary();
                    fetchLogs(logsMeta.page);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border border-slate-200 text-slate-700 hover:bg-slate-50"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  Refresh
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <div className="relative">
                <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Search user name or email..."
                  className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <select
                value={roleFilter}
                onChange={(e) => setRoleFilter(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
              >
                <option value="">All Roles</option>
                <option value="STUDENT">Student</option>
                <option value="TEACHER">Teacher</option>
                <option value="ADMIN">Admin</option>
              </select>

              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                aria-label="Start Date"
              />

              <input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                aria-label="End Date"
              />
            </div>
          </div>

          {/* Activity Logs Table */}
          {loadingLogs ? (
            <div className="py-16 flex items-center justify-center text-slate-400">
              <Loader2 className="h-6 w-6 animate-spin" />
            </div>
          ) : logs.length === 0 ? (
            <div className="py-16 text-center px-4 text-sm text-slate-500">
              No activity logs match the current filters.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    <th className="px-4 py-3">User</th>
                    <th className="px-4 py-3">Role</th>
                    <th className="px-4 py-3">Conversation</th>
                    <th className="px-4 py-3">User Request</th>
                    <th className="px-4 py-3">AI Response</th>
                    <th className="px-4 py-3">Provider / Latency</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Timestamp</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {logs.map((log) => (
                    <tr key={log.id} className="hover:bg-slate-50/70 align-top">
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <p className="font-semibold text-slate-900">
                          {log.userName}
                        </p>
                        <p className="text-xs text-slate-500">{log.userEmail}</p>
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <span
                          className={`inline-flex px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                            log.role === 'TEACHER'
                              ? 'bg-emerald-50 text-emerald-700'
                              : log.role === 'ADMIN'
                                ? 'bg-purple-50 text-purple-700'
                                : 'bg-indigo-50 text-indigo-700'
                          }`}
                        >
                          {log.role}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        {log.conversationId ? (
                          <button
                            onClick={() => openConversationModal(log.conversationId)}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium bg-slate-100 hover:bg-slate-200 text-slate-700 transition-colors"
                            title={log.conversationId}
                          >
                            <Eye className="h-3.5 w-3.5" />
                            {log.conversationId.slice(0, 8)}...
                          </button>
                        ) : (
                          <span className="text-xs text-slate-400">—</span>
                        )}
                      </td>
                      <td className="px-4 py-3.5 max-w-xs">
                        <p className="text-slate-800 line-clamp-2">
                          {log.userRequest}
                        </p>
                      </td>
                      <td className="px-4 py-3.5 max-w-sm">
                        <p className="text-slate-600 line-clamp-2">
                          {log.aiResponse || log.errorMessage || '—'}
                        </p>
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap text-xs text-slate-600">
                        {log.provider ? (
                          <div>
                            <span className="font-semibold uppercase text-slate-800">
                              {log.provider}
                            </span>
                            <p className="text-[11px] text-slate-400">
                              {log.model || '—'}
                              {log.latencyMs != null ? ` • ${log.latencyMs}ms` : ''}
                            </p>
                          </div>
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        {log.status === 'SUCCESS' ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                            <CheckCircle2 className="h-3 w-3" />
                            SUCCESS
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-rose-50 text-rose-700 border border-rose-200">
                            <XCircle className="h-3 w-3" />
                            FAILED
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap text-xs text-slate-500">
                        {new Date(log.createdAt).toLocaleString()}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {logsMeta.totalPages > 1 && (
            <div className="px-5 py-3.5 border-t border-slate-100 flex items-center justify-between text-xs text-slate-600">
              <span>
                Page {logsMeta.page} of {logsMeta.totalPages}
              </span>
              <div className="flex gap-2">
                <button
                  disabled={logsMeta.page <= 1}
                  onClick={() => fetchLogs(logsMeta.page - 1)}
                  className="px-3 py-1.5 rounded-lg border border-slate-200 disabled:opacity-40 hover:bg-slate-50"
                >
                  Previous
                </button>
                <button
                  disabled={logsMeta.page >= logsMeta.totalPages}
                  onClick={() => fetchLogs(logsMeta.page + 1)}
                  className="px-3 py-1.5 rounded-lg border border-slate-200 disabled:opacity-40 hover:bg-slate-50"
                >
                  Next
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {activeTab === 'users' && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
            <h2 className="text-base font-semibold text-slate-900">
              Registered Users ({usersList.length})
            </h2>
            <button
              onClick={fetchUsers}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border border-slate-200 text-slate-700 hover:bg-slate-50"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Refresh
            </button>
          </div>
          {loadingUsers ? (
            <div className="py-16 flex items-center justify-center text-slate-400">
              <Loader2 className="h-6 w-6 animate-spin" />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    <th className="px-5 py-3">Name</th>
                    <th className="px-5 py-3">Email</th>
                    <th className="px-5 py-3">Role</th>
                    <th className="px-5 py-3">Status</th>
                    <th className="px-5 py-3">Created At</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {usersList.map((u) => (
                    <tr key={u.id} className="hover:bg-slate-50/70">
                      <td className="px-5 py-3.5 font-semibold text-slate-900">
                        {u.name}
                      </td>
                      <td className="px-5 py-3.5 text-slate-600">{u.email}</td>
                      <td className="px-5 py-3.5">
                        <span
                          className={`inline-flex px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                            u.role === 'TEACHER'
                              ? 'bg-emerald-50 text-emerald-700'
                              : u.role === 'ADMIN'
                                ? 'bg-purple-50 text-purple-700'
                                : 'bg-indigo-50 text-indigo-700'
                          }`}
                        >
                          {u.role}
                        </span>
                      </td>
                      <td className="px-5 py-3.5">
                        <span
                          className={`inline-flex px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                            u.isActive
                              ? 'bg-emerald-50 text-emerald-700'
                              : 'bg-slate-100 text-slate-600'
                          }`}
                        >
                          {u.isActive ? 'Active' : 'Inactive'}
                        </span>
                      </td>
                      <td className="px-5 py-3.5 text-xs text-slate-500">
                        {new Date(u.createdAt).toLocaleString()}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Conversation Details Modal */}
      {selectedConversation && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-2xl w-full max-h-[85vh] flex flex-col overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
              <div>
                <h3 className="font-bold text-slate-900">
                  {selectedConversation.title || 'Conversation Details'}
                </h3>
                <p className="text-xs text-slate-500">
                  {selectedConversation.user
                    ? `${selectedConversation.user.name} (${selectedConversation.user.email}) • ${selectedConversation.role}`
                    : `ID: ${selectedConversation.id}`}
                </p>
              </div>
              <button
                onClick={() => setSelectedConversation(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-4">
              {loadingConvModal ? (
                <div className="py-12 flex items-center justify-center text-slate-400">
                  <Loader2 className="h-6 w-6 animate-spin" />
                </div>
              ) : (selectedConversation.messages || []).length === 0 ? (
                <p className="text-sm text-slate-500 text-center py-8">
                  No messages found in this conversation.
                </p>
              ) : (
                selectedConversation.messages.map((msg) => {
                  const isUser = msg.sender === 'USER';
                  return (
                    <div
                      key={msg.id}
                      className={`flex gap-3 ${isUser ? 'justify-end' : 'justify-start'}`}
                    >
                      {!isUser && (
                        <div className="h-7 w-7 rounded-full bg-slate-900 text-white flex items-center justify-center shrink-0 mt-1">
                          <Bot className="h-3.5 w-3.5" />
                        </div>
                      )}
                      <div
                        className={`max-w-[82%] rounded-2xl px-4 py-2.5 text-sm ${
                          isUser
                            ? 'bg-indigo-600 text-white'
                            : 'bg-slate-100 text-slate-800'
                        }`}
                      >
                        <p className="whitespace-pre-wrap">{msg.content}</p>
                        <p
                          className={`text-[10px] mt-1 ${
                            isUser ? 'text-white/70' : 'text-slate-400'
                          }`}
                        >
                          {new Date(msg.createdAt).toLocaleString()}
                        </p>
                      </div>
                      {isUser && (
                        <div className="h-7 w-7 rounded-full bg-slate-200 text-slate-700 flex items-center justify-center shrink-0 mt-1">
                          <UserIcon className="h-3.5 w-3.5" />
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}
    </DashboardLayout>
  );
}
