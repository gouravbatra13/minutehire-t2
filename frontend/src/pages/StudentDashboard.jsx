import React, { useState } from 'react';
import { Mic, Activity, UserCheck, GraduationCap } from 'lucide-react';
import DashboardLayout from '../layouts/DashboardLayout';
import VoiceWorkspace from '../components/VoiceWorkspace';
import MyActivityView from '../components/MyActivityView';
import { useAuth } from '../context/AuthContext';

export default function StudentDashboard() {
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState('voice');

  const navItems = [
    { id: 'voice', label: 'AI Voice Tutor', icon: Mic },
    { id: 'activity', label: 'My Activity', icon: Activity },
    { id: 'profile', label: 'My Profile', icon: UserCheck },
  ];

  return (
    <DashboardLayout
      title={`Welcome back, ${user?.name || 'Student'}`}
      subtitle="Ask questions by voice or text and learn with your Gemini AI tutor."
      navItems={navItems}
      activeNav={activeTab}
      onNavChange={setActiveTab}
    >
      {activeTab === 'voice' && (
        <VoiceWorkspace
          roleLabel="Student"
          accentColor="indigo"
          emptyPromptHint="Click Start Conversation, allow microphone access, and ask any study question aloud—or type below."
        />
      )}

      {activeTab === 'activity' && <MyActivityView />}

      {activeTab === 'profile' && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 max-w-xl">
          <div className="flex items-center gap-4 pb-5 border-b border-slate-100">
            <div className="h-14 w-14 rounded-2xl bg-indigo-100 text-indigo-700 flex items-center justify-center">
              <GraduationCap className="h-7 w-7" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-slate-900">{user?.name}</h2>
              <p className="text-sm text-slate-500">{user?.email}</p>
            </div>
          </div>
          <dl className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
            <div>
              <dt className="text-xs font-semibold uppercase text-slate-400">Role</dt>
              <dd className="mt-1 font-semibold text-indigo-700">{user?.role}</dd>
            </div>
            <div>
              <dt className="text-xs font-semibold uppercase text-slate-400">Account Status</dt>
              <dd className="mt-1 font-semibold text-emerald-700">
                {user?.isActive ? 'Active' : 'Inactive'}
              </dd>
            </div>
            <div className="sm:col-span-2">
              <dt className="text-xs font-semibold uppercase text-slate-400">Member Since</dt>
              <dd className="mt-1 text-slate-700">
                {user?.createdAt ? new Date(user.createdAt).toLocaleString() : '—'}
              </dd>
            </div>
          </dl>
        </div>
      )}
    </DashboardLayout>
  );
}
