import React, { useState } from 'react';
import { Mic, Activity, UserCheck, BookOpen } from 'lucide-react';
import DashboardLayout from '../layouts/DashboardLayout';
import VoiceWorkspace from '../components/VoiceWorkspace';
import MyActivityView from '../components/MyActivityView';
import { useAuth } from '../context/AuthContext';

export default function TeacherDashboard() {
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState('voice');

  const navItems = [
    { id: 'voice', label: 'AI Teaching Assistant', icon: Mic },
    { id: 'activity', label: 'My Activity', icon: Activity },
    { id: 'profile', label: 'My Profile', icon: UserCheck },
  ];

  return (
    <DashboardLayout
      title={`Welcome, ${user?.name || 'Teacher'}`}
      subtitle="Prepare lessons, design quizzes, and plan classroom activities with voice AI."
      navItems={navItems}
      activeNav={activeTab}
      onNavChange={setActiveTab}
    >
      {activeTab === 'voice' && (
        <VoiceWorkspace
          roleLabel="Teacher"
          accentColor="emerald"
          emptyPromptHint="Click Start Conversation to brainstorm lesson plans, generate quiz questions, or explain complex topics."
        />
      )}

      {activeTab === 'activity' && <MyActivityView />}

      {activeTab === 'profile' && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 max-w-xl">
          <div className="flex items-center gap-4 pb-5 border-b border-slate-100">
            <div className="h-14 w-14 rounded-2xl bg-emerald-100 text-emerald-700 flex items-center justify-center">
              <BookOpen className="h-7 w-7" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-slate-900">{user?.name}</h2>
              <p className="text-sm text-slate-500">{user?.email}</p>
            </div>
          </div>
          <dl className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
            <div>
              <dt className="text-xs font-semibold uppercase text-slate-400">Role</dt>
              <dd className="mt-1 font-semibold text-emerald-700">{user?.role}</dd>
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
