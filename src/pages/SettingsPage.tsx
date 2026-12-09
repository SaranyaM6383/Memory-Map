import {
  Check,
  Database,
  Download,
  Info,
  ShieldCheck,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { api } from '../lib/api';

export function SettingsPage() {
  const { user, capabilities, isDemoSession, setUser, logout } = useAuth();
  const navigate = useNavigate();

  const [fullName, setFullName] = useState(user?.fullName || '');
  const [preferredLanguage, setPreferredLanguage] = useState<'en' | 'ta' | 'tanglish'>(
    user?.preferredLanguage || 'en'
  );
  const [privacyAiAnalysis, setPrivacyAiAnalysis] = useState(user?.privacyAiAnalysis ?? true);
  const [privacyAutoConnect, setPrivacyAutoConnect] = useState(user?.privacyAutoConnect ?? true);
  const [privacyReminders, setPrivacyReminders] = useState(user?.privacyReminders ?? true);

  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);

  const handleSavePreferences = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setStatusMsg(null);
    try {
      const res = await api.updatePreferences({
        fullName,
        preferredLanguage,
        privacyAiAnalysis,
        privacyAutoConnect,
        privacyReminders,
      });
      setUser(res.user);
      setStatusMsg('Settings and privacy preferences saved.');
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : 'Failed to save preferences.');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteAll = async () => {
    setSaving(true);
    try {
      await api.deleteAccount();
      logout();
      navigate('/');
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : 'Deletion failed.');
      setSaving(false);
    }
  };

  return (
    <div className="space-y-7">
      <div>
        <h1 className="font-display text-2xl font-bold text-white sm:text-3xl">
          Settings & Privacy Controls
        </h1>
        <p className="mt-1 text-sm text-slate-300/85">
          Control how AI processes your memories, inspect integration status, export or delete your vault.
        </p>
      </div>

      {statusMsg && (
        <div className="rounded-xl border border-[#38BDF8]/35 bg-[#38BDF8]/10 px-4 py-3 text-xs text-sky-200">
          {statusMsg}
        </div>
      )}

      {/* Integration Status Transparency Card */}
      <div className="glass-panel rounded-2xl p-6">
        <div className="mb-4 flex items-center gap-2">
          <Database className="h-4 w-4 text-[#38BDF8]" />
          <h2 className="font-display text-lg font-semibold text-white">
            System Integration Status
          </h2>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {[
            {
              label: 'Runtime Mode',
              value: capabilities?.mode === 'production' ? 'Production' : 'Demo Mode',
              ok: capabilities?.mode === 'production',
            },
            {
              label: 'Supabase DB & Auth',
              value: capabilities?.supabaseConfigured ? 'Connected' : 'Not Configured (Local)',
              ok: Boolean(capabilities?.supabaseConfigured),
            },
            {
              label: 'Google Gemini AI',
              value: capabilities?.geminiConfigured ? 'Connected' : 'Not Configured (Local Extractor)',
              ok: Boolean(capabilities?.geminiConfigured),
            },
            {
              label: 'pgvector Semantic Search',
              value: capabilities?.pgvectorEnabled ? 'Enabled' : 'Local Cosine Fallback',
              ok: Boolean(capabilities?.pgvectorEnabled),
            },
          ].map((item) => (
            <div
              key={item.label}
              className="rounded-xl border border-white/10 bg-[#080B18]/75 p-4"
            >
              <p className="text-[11px] text-slate-400">{item.label}</p>
              <p
                className={`mt-1 text-sm font-semibold ${
                  item.ok ? 'text-emerald-300' : 'text-amber-300'
                }`}
              >
                {item.value}
              </p>
            </div>
          ))}
        </div>

        {capabilities?.mode === 'demo' && (
          <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-amber-400/25 bg-amber-500/10 p-3.5 text-xs text-amber-200">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
            <span>
              To enable cloud Supabase PostgreSQL + pgvector + private Storage and Google Gemini AI,
              copy <code>.env.example</code> to <code>.env</code>, run{' '}
              <code>supabase/migrations/001_initial_schema.sql</code>, and set your server-side API
              keys. See <code>docs/SETUP.md</code>.
            </span>
          </div>
        )}
      </div>

      {/* Preferences & Privacy Toggles */}
      <form onSubmit={handleSavePreferences} className="glass-panel space-y-5 rounded-2xl p-6">
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-4 w-4 text-emerald-300" />
          <h2 className="font-display text-lg font-semibold text-white">
            Profile & Privacy Preferences
          </h2>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-xs text-slate-400">Display Name</label>
            <input
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="w-full rounded-xl border border-white/15 bg-[#080B18]/80 px-3.5 py-2.5 text-sm text-white outline-none focus:border-[#8B5CF6]"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs text-slate-400">
              Preferred Search & Assistant Language
            </label>
            <select
              value={preferredLanguage}
              onChange={(e) =>
                setPreferredLanguage(e.target.value as 'en' | 'ta' | 'tanglish')
              }
              className="w-full rounded-xl border border-white/15 bg-[#080B18]/80 px-3.5 py-2.5 text-sm text-white outline-none focus:border-[#8B5CF6]"
            >
              <option value="en">English</option>
              <option value="ta">Tamil (தமிழ்)</option>
              <option value="tanglish">Tanglish (Tamil + English)</option>
            </select>
          </div>
        </div>

        <div className="space-y-3 border-t border-white/10 pt-4">
          {[
            {
              label: 'AI Metadata & Summary Extraction',
              desc: 'Analyze uploaded files and extract text/tags for your confirmation before saving.',
              checked: privacyAiAnalysis,
              onChange: setPrivacyAiAnalysis,
            },
            {
              label: 'Automatic Memory Galaxy Connections',
              desc: 'Discover meaningful edges between shared people, topics, locations, and projects.',
              checked: privacyAutoConnect,
              onChange: setPrivacyAutoConnect,
            },
            {
              label: 'Smart Date & Milestone Reminders',
              desc: 'Allow scheduling reminders on important dates extracted from your memories.',
              checked: privacyReminders,
              onChange: setPrivacyReminders,
            },
          ].map((toggle) => (
            <label
              key={toggle.label}
              className="flex cursor-pointer items-center justify-between gap-4 rounded-xl border border-white/10 bg-[#080B18]/65 p-4"
            >
              <div>
                <p className="text-sm font-medium text-white">{toggle.label}</p>
                <p className="text-xs text-slate-400">{toggle.desc}</p>
              </div>
              <input
                type="checkbox"
                checked={toggle.checked}
                onChange={(e) => toggle.onChange(e.target.checked)}
                className="h-4 w-4 accent-[#8B5CF6]"
              />
            </label>
          ))}
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#8B5CF6] to-[#38BDF8] px-5 py-2.5 text-sm font-semibold text-white"
          >
            <Check className="h-4 w-4" />
            {saving ? 'Saving...' : 'Save Preferences'}
          </button>
        </div>
      </form>

      {/* Export & Deletion */}
      <div className="glass-panel rounded-2xl p-6">
        <div className="mb-4 flex items-center gap-2">
          <Sparkles className="h-4 w-4 text-[#C4B5FD]" />
          <h2 className="font-display text-lg font-semibold text-white">Data Portability & Control</h2>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-sm font-medium text-white">Export Your Entire Memory Vault</p>
            <p className="text-xs text-slate-400">
              Download all memories, connections, and reminders in portable JSON format.
            </p>
          </div>
          <a
            href={api.exportUrl()}
            download="memorymap-export.json"
            className="inline-flex items-center gap-2 rounded-xl border border-[#38BDF8]/40 bg-[#38BDF8]/15 px-4 py-2.5 text-xs font-semibold text-sky-200 transition hover:bg-[#38BDF8]/25"
          >
            <Download className="h-4 w-4" />
            Export JSON
          </a>
        </div>

        <div className="mt-6 border-t border-white/10 pt-5">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="text-sm font-medium text-rose-300">
                {isDemoSession ? 'Reset Demo Workspace Data' : 'Permanently Delete Account & Data'}
              </p>
              <p className="text-xs text-slate-400">
                {isDemoSession
                  ? 'Clears any memories you added in Demo Mode and restores default sample memories.'
                  : 'Deletes all memories, uploaded files, embeddings, chat history, and your profile.'}
              </p>
            </div>
            {!confirmReset ? (
              <button
                type="button"
                onClick={() => setConfirmReset(true)}
                className="inline-flex items-center gap-2 rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-2.5 text-xs font-semibold text-rose-200 hover:bg-rose-500/20"
              >
                <Trash2 className="h-4 w-4" />
                {isDemoSession ? 'Reset Demo Data' : 'Delete My Data'}
              </button>
            ) : (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setConfirmReset(false)}
                  className="rounded-xl border border-white/15 px-3 py-2 text-xs text-slate-300"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={handleDeleteAll}
                  className="rounded-xl bg-rose-600 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-500"
                >
                  Confirm Permanent Action
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
