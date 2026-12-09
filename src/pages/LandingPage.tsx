import { motion } from 'framer-motion';
import {
  ArrowRight,
  BrainCircuit,
  Camera,
  Clock,
  Compass,
  FileText,
  Lock,
  MessageSquareText,
  Mic,
  Orbit,
  Search,
  ShieldCheck,
  Sparkles,
  Upload,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { GalaxyBackground } from '../components/GalaxyBackground';
import { useAuth } from '../context/AuthContext';
import { MEMORY_CATEGORIES } from '../lib/categories';
import { MemoryCategory } from '../types/memory';

interface SampleDemoMemory {
  id: string;
  title: string;
  category: MemoryCategory;
  date: string;
  location: string;
  summary: string;
  keywords: string[];
  matchReason: string;
  connectedTo: string;
}

const SAMPLE_DEMO_MEMORIES: SampleDemoMemory[] = [
  {
    id: 'demo-1',
    title: "Amma's 50th Birthday Celebration in Pondicherry",
    category: 'photo',
    date: 'Dec 2, 2025',
    location: 'Pondicherry, India',
    summary:
      'Sunset family dinner along Promenade Beach with jasmine cake and candid portraits in White Town.',
    keywords: ['birthday', 'photos', 'last year', '2025', 'amma', 'பிறந்தநாள்', 'piranthanaal', 'pondicherry', 'family'],
    matchReason: 'Matched "birthday" + "photos" + occurred last year (Dec 2025).',
    connectedTo: 'Midnight Journal — Why Personal Memories Need Context',
  },
  {
    id: 'demo-2',
    title: 'Core Java Streams, Concurrency & JVM Internals Notes',
    category: 'document',
    date: 'Jun 14, 2024',
    location: 'Chennai',
    summary:
      'Study guide covering ExecutorService, CompletableFuture, Stream collectors, and G1GC memory regions.',
    keywords: ['java', 'notes', 'old', 'concurrency', 'jvm', 'padippu', 'படிப்பு', 'study'],
    matchReason: 'Matched "Java" + "notes" in document title and extracted PDF text.',
    connectedTo: 'Senior Frontend & AI Engineer Job Application Packet',
  },
  {
    id: 'demo-3',
    title: "Kodaikanal Pine Forest & Coaker's Walk Misty Morning",
    category: 'photo',
    date: 'Dec 2, 2024',
    location: 'Kodaikanal, Tamil Nadu',
    summary:
      'Weekend hill-station getaway with friends Karthik and Priya — Pine Forest, Pillar Rocks, and lake mist.',
    keywords: ['place', 'visited', 'kodaikanal', 'trip', 'travel', 'payanam', 'பயணம்', 'oor'],
    matchReason: 'Matched travel & location query ("Kodaikanal, Tamil Nadu").',
    connectedTo: "Amma's 50th Birthday Celebration (shared Dec 2 milestone)",
  },
  {
    id: 'demo-4',
    title: 'College Project Voice Memo — Smart Irrigation IoT Architecture',
    category: 'voice_note',
    date: 'Feb 10, 2025',
    location: 'CEG Campus Lab',
    summary:
      '3-minute voice recording detailing ESP32 soil moisture sensors, MQTT topics, and Dr. Kavitha’s feedback.',
    keywords: ['voice', 'recording', 'college', 'project', 'iot', 'kural', 'குரல்', 'kalloori'],
    matchReason: 'Matched voice recording transcript mentioning final-year college project.',
    connectedTo: 'Smart Irrigation IoT — Final Capstone Project Repository',
  },
  {
    id: 'demo-5',
    title: 'Senior Frontend & AI Engineer Job Application Packet',
    category: 'document',
    date: 'Oct 12, 2026',
    location: 'Bengaluru / Remote',
    summary:
      'Tailored 2026 resume, portfolio metrics, and cover letter targeting full-stack AI engineering teams.',
    keywords: ['job', 'applications', 'resume', 'documents', 'career', 'velai', 'வேலை', 'interview'],
    matchReason: 'Matched "documents" + "job applications" in extracted resume text.',
    connectedTo: 'Dr. Kavitha Raman — Research & Career Mentor Profile',
  },
];

const SAMPLE_QUESTIONS = [
  'Show the birthday photos from last year.',
  'Find my old Java notes.',
  'What was the name of the place I visited?',
  'Find the voice recording about my college project.',
  'Show documents related to my job applications.',
  'பிறந்தநாள் photos',
];

export function LandingPage() {
  const navigate = useNavigate();
  const { user, enterDemo, capabilities } = useAuth();
  const [demoQuery, setDemoQuery] = useState('Show the birthday photos from last year.');
  const [enteringDemo, setEnteringDemo] = useState(false);

  const demoMatches = useMemo(() => {
    const q = demoQuery.toLowerCase().trim();
    if (!q) return SAMPLE_DEMO_MEMORIES.slice(0, 3);
    const tokens = q.split(/\s+/).filter((t) => t.length >= 2);
    const scored = SAMPLE_DEMO_MEMORIES.map((item) => {
      let score = 0;
      const hay = `${item.title} ${item.summary} ${item.location} ${item.keywords.join(' ')}`.toLowerCase();
      for (const tok of tokens) {
        if (hay.includes(tok)) score += 1;
      }
      if (q.includes('last year') && item.date.includes('2025')) score += 2;
      return { item, score };
    })
      .filter((s) => s.score > 0)
      .sort((a, b) => b.score - a.score);

    return scored.map((s) => s.item);
  }, [demoQuery]);

  const handleLaunchDemo = async (targetPath = '/app') => {
    setEnteringDemo(true);
    try {
      if (!user) {
        await enterDemo();
      }
      navigate(targetPath);
    } finally {
      setEnteringDemo(false);
    }
  };

  return (
    <div className="relative min-h-screen overflow-hidden bg-[#080B18] text-white">
      {/* Ambient Radial Lighting */}
      <div
        className="pointer-events-none fixed inset-0 bg-galaxy-radial"
        aria-hidden="true"
      />
      <GalaxyBackground density={52} className="fixed opacity-65" />

      {/* Top Navigation */}
      <header className="relative z-20 mx-auto flex max-w-7xl items-center justify-between px-6 py-5">
        <Link to="/" className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#8B5CF6]/40 bg-gradient-to-br from-[#8B5CF6]/30 to-[#38BDF8]/20 shadow-violet-glow">
            <Orbit className="h-5 w-5 text-[#C4B5FD]" />
          </div>
          <div>
            <span className="font-display text-lg font-bold tracking-tight text-white">
              MEMORYMAP <span className="text-[#38BDF8]">AI</span>
            </span>
            <p className="hidden text-[11px] text-slate-400 sm:block">
              Your Memories Are More Than Files. They Are Your Story.
            </p>
          </div>
        </Link>

        <nav className="hidden items-center gap-7 text-sm text-slate-300 md:flex">
          <a href="#demo" className="transition hover:text-white">
            Live Demo
          </a>
          <a href="#features" className="transition hover:text-white">
            Features
          </a>
          <a href="#how-it-works" className="transition hover:text-white">
            How It Works
          </a>
          <a href="#privacy" className="transition hover:text-white">
            Privacy
          </a>
        </nav>

        <div className="flex items-center gap-3">
          {user ? (
            <button
              type="button"
              onClick={() => navigate('/app')}
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#8B5CF6] to-[#38BDF8] px-4 py-2 text-sm font-medium text-white shadow-violet-glow transition hover:opacity-95"
            >
              Open Universe
              <ArrowRight className="h-4 w-4" />
            </button>
          ) : (
            <>
              <Link
                to="/auth"
                className="rounded-xl border border-white/15 bg-white/5 px-4 py-2 text-sm font-medium text-slate-200 transition hover:bg-white/10"
              >
                Sign In
              </Link>
              <button
                type="button"
                disabled={enteringDemo}
                onClick={() => handleLaunchDemo('/app')}
                className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#8B5CF6] to-[#38BDF8] px-4 py-2 text-sm font-medium text-white shadow-violet-glow transition hover:opacity-95 disabled:opacity-60"
              >
                {enteringDemo ? 'Launching...' : 'Get Started'}
                <ArrowRight className="h-4 w-4" />
              </button>
            </>
          )}
        </div>
      </header>

      {/* Hero Section */}
      <main className="relative z-10">
        <section className="mx-auto max-w-7xl px-6 pb-20 pt-10 md:pt-16">
          <div className="grid items-center gap-12 lg:grid-cols-12">
            <motion.div
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.55 }}
              className="lg:col-span-7"
            >
              <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-[#8B5CF6]/35 bg-[#8B5CF6]/10 px-3.5 py-1.5 text-xs font-medium text-[#C4B5FD]">
                <Sparkles className="h-3.5 w-3.5 text-[#38BDF8]" />
                <span>
                  Personal AI Memory Universe •{' '}
                  {capabilities?.mode === 'production' ? 'Supabase + Gemini Connected' : 'Interactive Demo Ready'}
                </span>
              </div>

              <h1 className="font-display text-4xl font-bold leading-[1.08] tracking-tight text-white sm:text-6xl">
                Your Entire Life.
                <br />
                <span className="text-gradient-cosmic">One Intelligent Search.</span>
              </h1>

              <p className="mt-6 max-w-2xl text-base leading-relaxed text-slate-300 sm:text-lg">
                Every photo, thought, voice note and important moment — connected, remembered and
                ready to rediscover.
              </p>

              {/* Interactive Hero Search Bar */}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const el = document.getElementById('demo');
                  el?.scrollIntoView({ behavior: 'smooth' });
                }}
                className="glass-panel mt-8 flex flex-col gap-2 rounded-2xl p-2 sm:flex-row sm:items-center"
              >
                <div className="flex flex-1 items-center gap-3 px-3 py-1.5">
                  <Search className="h-5 w-5 shrink-0 text-[#38BDF8]" />
                  <input
                    value={demoQuery}
                    onChange={(e) => setDemoQuery(e.target.value)}
                    placeholder="Ask anything: 'Show the birthday photos from last year'..."
                    className="w-full bg-transparent text-sm text-white placeholder-slate-400 outline-none"
                  />
                </div>
                <button
                  type="submit"
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#8B5CF6] to-[#38BDF8] px-5 py-3 text-sm font-medium text-white shadow-violet-glow transition hover:opacity-95"
                >
                  Search Sample Vault
                  <ArrowRight className="h-4 w-4" />
                </button>
              </form>

              {/* Primary Hero CTAs */}
              <div className="mt-6 flex flex-wrap items-center gap-3.5">
                <button
                  type="button"
                  onClick={() => handleLaunchDemo('/app/capture')}
                  className="inline-flex items-center gap-2 rounded-xl border border-[#38BDF8]/40 bg-[#38BDF8]/15 px-5 py-3 text-sm font-medium text-sky-200 transition hover:bg-[#38BDF8]/25"
                >
                  <Upload className="h-4 w-4" />
                  Upload Memory
                </button>
                <button
                  type="button"
                  onClick={() => handleLaunchDemo('/app')}
                  className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/5 px-5 py-3 text-sm font-medium text-white transition hover:bg-white/10"
                >
                  Get Started Free
                </button>
                <Link
                  to="/auth"
                  className="text-sm font-medium text-[#C4B5FD] underline-offset-4 hover:underline"
                >
                  Create private account →
                </Link>
              </div>
            </motion.div>

            {/* Hero Constellation Preview Card */}
            <motion.div
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.65, delay: 0.1 }}
              className="lg:col-span-5"
            >
              <div className="gradient-border-card glass-panel relative overflow-hidden p-6">
                <div className="mb-4 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Orbit className="h-4 w-4 text-[#38BDF8]" />
                    <span className="font-display text-sm font-semibold text-white">
                      Memory Constellation Preview
                    </span>
                  </div>
                  <span className="rounded-full border border-amber-400/35 bg-amber-500/10 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-amber-300">
                    Sample Graph
                  </span>
                </div>

                {/* SVG Constellation Visualization */}
                <div className="relative h-72 rounded-xl border border-white/10 bg-[#080B18]/85 p-4">
                  <svg viewBox="0 0 360 240" className="h-full w-full">
                    <defs>
                      <linearGradient id="edgeGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                        <stop offset="0%" stopColor="#8B5CF6" stopOpacity="0.8" />
                        <stop offset="100%" stopColor="#38BDF8" stopOpacity="0.8" />
                      </linearGradient>
                    </defs>
                    {/* Connections */}
                    <line x1="180" y1="115" x2="72" y2="55" stroke="url(#edgeGrad)" strokeWidth="1.6" strokeDasharray="4 3" />
                    <line x1="180" y1="115" x2="288" y2="58" stroke="url(#edgeGrad)" strokeWidth="1.6" />
                    <line x1="180" y1="115" x2="88" y2="188" stroke="url(#edgeGrad)" strokeWidth="1.6" />
                    <line x1="180" y1="115" x2="276" y2="184" stroke="url(#edgeGrad)" strokeWidth="1.6" strokeDasharray="4 3" />
                    <line x1="72" y1="55" x2="88" y2="188" stroke="rgba(196,181,253,0.28)" strokeWidth="1.2" />

                    {/* Nodes */}
                    <g transform="translate(180,115)">
                      <circle r="24" fill="rgba(52,211,153,0.18)" stroke="#34D399" strokeWidth="2" />
                      <text y="4" textAnchor="middle" fill="#fff" fontSize="9" fontWeight="600">
                        Capstone IoT
                      </text>
                    </g>
                    <g transform="translate(72,55)">
                      <circle r="19" fill="rgba(167,139,250,0.2)" stroke="#A78BFA" strokeWidth="1.8" />
                      <text y="3" textAnchor="middle" fill="#E9D5FF" fontSize="8.5">
                        Voice Pitch
                      </text>
                    </g>
                    <g transform="translate(288,58)">
                      <circle r="19" fill="rgba(251,113,133,0.2)" stroke="#FB7185" strokeWidth="1.8" />
                      <text y="3" textAnchor="middle" fill="#FECDD3" fontSize="8.5">
                        Dr. Kavitha
                      </text>
                    </g>
                    <g transform="translate(88,188)">
                      <circle r="19" fill="rgba(96,165,250,0.2)" stroke="#60A5FA" strokeWidth="1.8" />
                      <text y="3" textAnchor="middle" fill="#BFDBFE" fontSize="8.5">
                        Java Notes
                      </text>
                    </g>
                    <g transform="translate(276,184)">
                      <circle r="20" fill="rgba(56,189,248,0.2)" stroke="#38BDF8" strokeWidth="1.8" />
                      <text y="3" textAnchor="middle" fill="#BAE6FD" fontSize="8.5">
                        Job Resume
                      </text>
                    </g>
                  </svg>
                </div>

                <div className="mt-4 flex items-center justify-between text-xs text-slate-300">
                  <span>Every node explains why it connects</span>
                  <button
                    type="button"
                    onClick={() => handleLaunchDemo('/app/galaxy')}
                    className="font-medium text-[#38BDF8] hover:underline"
                  >
                    Explore full Galaxy →
                  </button>
                </div>
              </div>
            </motion.div>
          </div>
        </section>

        {/* Interactive Sample Demo Section */}
        <section id="demo" className="mx-auto max-w-7xl px-6 py-16">
          <div className="glass-panel rounded-3xl p-6 sm:p-10">
            <div className="flex flex-col justify-between gap-4 border-b border-white/10 pb-6 md:flex-row md:items-end">
              <div>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/35 bg-amber-500/10 px-3 py-1 text-xs font-medium text-amber-300">
                  Interactive Sample Demo (Sample Data Only)
                </span>
                <h2 className="font-display mt-3 text-2xl font-bold text-white sm:text-3xl">
                  Ask Natural Questions Across Files, Voice & Photos
                </h2>
                <p className="mt-2 max-w-2xl text-sm text-slate-300">
                  Try a question in English, Tamil, or Tanglish below to see how MemoryMap AI retrieves
                  exact memories and explains why each result matches.
                </p>
              </div>
              <button
                type="button"
                onClick={() => handleLaunchDemo('/app')}
                className="shrink-0 rounded-xl bg-white/10 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-white/15"
              >
                Open Full Interactive Workspace →
              </button>
            </div>

            {/* Sample Query Chips */}
            <div className="mt-5 flex flex-wrap gap-2">
              {SAMPLE_QUESTIONS.map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => setDemoQuery(q)}
                  className={`rounded-full border px-3.5 py-1.5 text-xs transition ${
                    demoQuery === q
                      ? 'border-[#8B5CF6] bg-[#8B5CF6]/25 text-white'
                      : 'border-white/10 bg-white/5 text-slate-300 hover:border-white/25 hover:text-white'
                  }`}
                >
                  {q}
                </button>
              ))}
            </div>

            {/* Live Demo Input */}
            <div className="mt-4 flex items-center gap-3 rounded-2xl border border-white/15 bg-[#080B18]/80 px-4 py-3">
              <Search className="h-4 w-4 text-[#8B5CF6]" />
              <input
                value={demoQuery}
                onChange={(e) => setDemoQuery(e.target.value)}
                placeholder="Type any question about the sample memories..."
                className="w-full bg-transparent text-sm text-white placeholder-slate-400 outline-none"
              />
            </div>

            {/* Sample Results */}
            <div className="mt-6 grid gap-4 md:grid-cols-2">
              {demoMatches.length === 0 ? (
                <div className="col-span-full rounded-2xl border border-white/10 bg-[#080B18]/60 p-8 text-center">
                  <p className="text-sm font-medium text-white">
                    No matching sample memory found for "{demoQuery}".
                  </p>
                  <p className="mt-1 text-xs text-slate-400">
                    MemoryMap AI never invents memories — try clicking one of the sample prompts above.
                  </p>
                </div>
              ) : (
                demoMatches.map((m) => {
                  const cat = MEMORY_CATEGORIES[m.category];
                  const Icon = cat.icon;
                  return (
                    <div
                      key={m.id}
                      className="rounded-2xl border border-white/10 bg-[#080B18]/75 p-5 transition hover:border-[#8B5CF6]/45"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={`inline-flex items-center gap-1.5 rounded-full border ${cat.bgClass} ${cat.textClass} ${cat.borderClass} px-2.5 py-0.5 text-xs font-medium`}
                        >
                          <Icon className="h-3 w-3" />
                          {cat.singular}
                        </span>
                        <span className="text-xs text-slate-400">
                          {m.date} • {m.location}
                        </span>
                      </div>
                      <h3 className="font-display mt-3 text-base font-semibold text-white">
                        {m.title}
                      </h3>
                      <p className="mt-1.5 text-xs leading-relaxed text-slate-300">{m.summary}</p>
                      <div className="mt-3 rounded-xl border border-[#38BDF8]/25 bg-[#38BDF8]/10 px-3 py-2 text-[11px] text-sky-200">
                        <strong>Why it matched:</strong> {m.matchReason}
                      </div>
                      <p className="mt-2.5 text-[11px] text-[#C4B5FD]">
                        Connected to: {m.connectedTo}
                      </p>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </section>

        {/* Feature Showcase */}
        <section id="features" className="mx-auto max-w-7xl px-6 py-16">
          <div className="mb-10 max-w-2xl">
            <p className="text-xs font-semibold uppercase tracking-widest text-[#38BDF8]">
              Designed For Clarity & Depth
            </p>
            <h2 className="font-display mt-2 text-3xl font-bold text-white sm:text-4xl">
              Everything You Need to Remember What Matters
            </h2>
          </div>

          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {[
              {
                icon: Orbit,
                title: 'Interactive Memory Galaxy',
                desc: 'Explore your life as a glowing constellation. Click any memory node to inspect previews, tags, and why memories connect.',
                color: 'text-[#38BDF8]',
              },
              {
                icon: Camera,
                title: 'Multimodal Smart Capture',
                desc: 'Drop photos, videos, PDFs, voice recordings, and notes. AI extracts text, summaries, and dates for your confirmation.',
                color: 'text-[#8B5CF6]',
              },
              {
                icon: Search,
                title: 'English, Tamil & Tanglish Search',
                desc: 'Search semantically across languages — ask "பிறந்தநாள் photos", "old Java notes", or "college project voice memo".',
                color: 'text-[#C4B5FD]',
              },
              {
                icon: MessageSquareText,
                title: 'Grounded AI Memory Chat',
                desc: 'Converse with your personal archive. Every answer cites clickable source memories and stays strictly honest when data is absent.',
                color: 'text-emerald-300',
              },
              {
                icon: Clock,
                title: 'Time Travel & Forgotten Treasures',
                desc: 'Jump across daily, monthly, and yearly timelines, revisit On This Day moments, and resurface forgotten milestones.',
                color: 'text-amber-300',
              },
              {
                icon: BrainCircuit,
                title: 'Insights & Milestone Analytics',
                desc: 'Track monthly capture rhythms, dominant life topics, project milestones, and user-controlled reminders.',
                color: 'text-rose-300',
              },
            ].map((f) => {
              const Icon = f.icon;
              return (
                <div key={f.title} className="glass-panel glass-panel-hover rounded-2xl p-6">
                  <div className="mb-4 inline-flex h-11 w-11 items-center justify-center rounded-xl border border-white/10 bg-white/5">
                    <Icon className={`h-5 w-5 ${f.color}`} />
                  </div>
                  <h3 className="font-display text-lg font-semibold text-white">{f.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-300/85">{f.desc}</p>
                </div>
              );
            })}
          </div>
        </section>

        {/* How It Works */}
        <section id="how-it-works" className="mx-auto max-w-7xl px-6 py-16">
          <div className="glass-panel rounded-3xl p-8 sm:p-10">
            <h2 className="font-display text-center text-3xl font-bold text-white">
              How MemoryMap AI Works
            </h2>
            <div className="mt-10 grid gap-6 md:grid-cols-3">
              {[
                {
                  step: '01',
                  icon: FileText,
                  title: 'Capture Any Format',
                  desc: 'Drag and drop photos, PDFs, voice notes, videos, or quick reflections from desktop or mobile.',
                },
                {
                  step: '02',
                  icon: Sparkles,
                  title: 'Review & Connect',
                  desc: 'AI extracts text, summarizes context, suggests tags and dates, and links related people and projects with your approval.',
                },
                {
                  step: '03',
                  icon: Compass,
                  title: 'Rediscover Anytime',
                  desc: 'Navigate your Memory Galaxy, chat with your timeline, or ask natural questions in seconds.',
                },
              ].map((item) => {
                const Icon = item.icon;
                return (
                  <div
                    key={item.step}
                    className="rounded-2xl border border-white/10 bg-[#080B18]/70 p-6"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-xs font-semibold text-[#38BDF8]">
                        STEP {item.step}
                      </span>
                      <Icon className="h-5 w-5 text-[#C4B5FD]" />
                    </div>
                    <h3 className="font-display mt-4 text-lg font-semibold text-white">
                      {item.title}
                    </h3>
                    <p className="mt-2 text-sm leading-relaxed text-slate-300/85">{item.desc}</p>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* Privacy-First Section */}
        <section id="privacy" className="mx-auto max-w-7xl px-6 py-16">
          <div className="gradient-border-card glass-panel p-8 sm:p-10">
            <div className="grid items-center gap-8 lg:grid-cols-12">
              <div className="lg:col-span-7">
                <div className="inline-flex items-center gap-2 rounded-full border border-emerald-400/30 bg-emerald-500/10 px-3 py-1 text-xs font-medium text-emerald-300">
                  <ShieldCheck className="h-3.5 w-3.5" />
                  Privacy-First Personal Vault
                </div>
                <h2 className="font-display mt-4 text-3xl font-bold text-white">
                  Your Life Story Belongs Strictly to You.
                </h2>
                <p className="mt-3 text-sm leading-relaxed text-slate-300">
                  Personal memories require uncompromising trust. Every record, embedding, and file
                  in MemoryMap AI is isolated per authenticated user with strict Row Level Security,
                  private storage policies, and one-click export or permanent deletion.
                </p>
              </div>
              <div className="grid gap-3 sm:grid-cols-2 lg:col-span-5">
                {[
                  { icon: Lock, label: 'Row Level Security (RLS)' },
                  { icon: ShieldCheck, label: 'Private Signed File Access' },
                  { icon: Mic, label: 'User-Confirmed AI Metadata' },
                  { icon: Upload, label: 'Full JSON Export & Delete' },
                ].map((p) => {
                  const Icon = p.icon;
                  return (
                    <div
                      key={p.label}
                      className="flex items-center gap-3 rounded-xl border border-white/10 bg-[#080B18]/75 p-4 text-sm text-slate-200"
                    >
                      <Icon className="h-4 w-4 shrink-0 text-[#38BDF8]" />
                      <span>{p.label}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="relative z-10 border-t border-white/10 bg-[#080B18]/90 px-6 py-10">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 sm:flex-row">
          <div className="flex items-center gap-2.5">
            <Orbit className="h-5 w-5 text-[#8B5CF6]" />
            <span className="font-display text-sm font-semibold text-white">MEMORYMAP AI</span>
            <span className="text-xs text-slate-400">
              — Every Memory Has a Place. Every Story Has a Connection.
            </span>
          </div>
          <div className="flex items-center gap-5 text-xs text-slate-400">
            <Link to="/auth" className="hover:text-white">
              Sign In
            </Link>
            <button
              type="button"
              onClick={() => handleLaunchDemo('/app')}
              className="hover:text-white"
            >
              Interactive Demo
            </button>
            <span>© {new Date().getFullYear()} MemoryMap AI</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
