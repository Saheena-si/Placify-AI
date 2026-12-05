import { useCallback, useEffect, useState } from 'react';
import {
  Bookmark,
  CheckCircle2,
  Code2,
  Eye,
  Lightbulb,
  RotateCcw,
  Save,
} from 'lucide-react';
import { extractApiErrorMessage } from '@/services/api';
import {
  fetchDSAProblems,
  fetchDSAStats,
  updateDSAProgress,
  type DSAProblemItem,
  type DSAStats,
} from '@/services/dsaPlacementApi';

const DSA_TOPICS = [
  'All',
  'Arrays',
  'Strings',
  'Hashing',
  'Two pointers',
  'Sliding window',
  'Binary search',
  'Sorting',
  'Recursion',
  'Linked lists',
  'Stacks',
  'Queues',
  'Trees',
  'Graphs',
  'Dynamic programming',
  'Greedy algorithms',
];

export function DSAPracticePage() {
  const [problems, setProblems] = useState<DSAProblemItem[]>([]);
  const [stats, setStats] = useState<DSAStats | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [topic, setTopic] = useState('All');
  const [difficulty, setDifficulty] = useState('All');
  const [bookmarkedOnly, setBookmarkedOnly] = useState(false);
  const [revisionOnly, setRevisionOnly] = useState(false);
  const [language, setLanguage] = useState<'Python' | 'Java'>('Python');
  const [codeDraft, setCodeDraft] = useState('');
  const [notesDraft, setNotesDraft] = useState('');
  const [showHints, setShowHints] = useState(false);
  const [showEditorial, setShowEditorial] = useState(false);
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [list, st] = await Promise.all([
        fetchDSAProblems({
          topic: topic === 'All' ? undefined : topic,
          difficulty: difficulty === 'All' ? undefined : difficulty,
          bookmarked_only: bookmarkedOnly || undefined,
          revision_only: revisionOnly || undefined,
        }),
        fetchDSAStats(),
      ]);
      setProblems(list);
      setStats(st);
      setSelectedId((prev) => (prev && list.some((p) => p.id === prev) ? prev : list[0]?.id ?? null));
    } catch (err) {
      setError(extractApiErrorMessage(err, 'Unable to load DSA practice problems.'));
    } finally {
      setLoading(false);
    }
  }, [topic, difficulty, bookmarkedOnly, revisionOnly]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const selected = problems.find((p) => p.id === selectedId) ?? problems[0] ?? null;

  useEffect(() => {
    if (selected) {
      setLanguage(selected.last_language === 'Java' ? 'Java' : 'Python');
      setCodeDraft(selected.last_code_draft ?? '');
      setNotesDraft(selected.notes ?? '');
      setShowHints(false);
      setShowEditorial(false);
    }
  }, [selected?.id]);

  const handleSave = async (
    updates: Partial<{
      status: 'unsolved' | 'attempted' | 'solved';
      is_bookmarked: boolean;
      in_revision_list: boolean;
    }>
  ) => {
    if (!selected) return;
    setSaving(true);
    setError(null);
    try {
      const updated = await updateDSAProgress(selected.id, {
        ...updates,
        last_language: language,
        last_code_draft: codeDraft,
        notes: notesDraft,
      });
      setProblems((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
      const st = await fetchDSAStats();
      setStats(st);
    } catch (err) {
      setError(extractApiErrorMessage(err, 'Unable to save DSA progress.'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-navy-950 dark:text-white">
            DSA Practice Arena
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Practice core interview problems across 15 DSA topics with hints, editorials, and Python/Java reference implementations.
          </p>
        </div>

        {stats && (
          <div className="flex flex-wrap gap-2 text-xs font-semibold">
            <span className="rounded-xl bg-emerald-500/10 px-3 py-1.5 text-emerald-700 dark:text-emerald-300">
              Solved: {stats.solved_count}/{stats.total_problems}
            </span>
            <span className="rounded-xl bg-slate-100 px-3 py-1.5 text-slate-700 dark:bg-navy-900 dark:text-slate-300">
              Easy {stats.easy_solved} · Med {stats.medium_solved} · Hard {stats.hard_solved}
            </span>
          </div>
        )}
      </div>

      {/* Filters */}
      {error && (
        <div role="alert" className="rounded-xl border border-rose-300 bg-rose-50 px-4 py-3 text-xs text-rose-700 dark:border-rose-800 dark:bg-rose-950/50 dark:text-rose-300">
          {error}
        </div>
      )}
      <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-navy-800 dark:bg-navy-900">
        <select
          value={topic}
          onChange={(e) => setTopic(e.target.value)}
          aria-label="Filter by DSA topic"
          className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs dark:border-navy-800 dark:bg-navy-950 dark:text-white"
        >
          {DSA_TOPICS.map((t) => (
            <option key={t} value={t}>
              {t === 'All' ? 'All Topics' : t}
            </option>
          ))}
        </select>

        <select
          value={difficulty}
          onChange={(e) => setDifficulty(e.target.value)}
          aria-label="Filter by difficulty"
          className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs dark:border-navy-800 dark:bg-navy-950 dark:text-white"
        >
          <option value="All">All Difficulties</option>
          <option value="Easy">Easy</option>
          <option value="Medium">Medium</option>
          <option value="Hard">Hard</option>
        </select>

        <button
          type="button"
          onClick={() => setBookmarkedOnly((p) => !p)}
          className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold ${
            bookmarkedOnly
              ? 'border-royal-600 bg-royal-500/10 text-royal-700 dark:text-royal-300'
              : 'border-slate-200 text-slate-600 dark:border-navy-800 dark:text-slate-300'
          }`}
        >
          <Bookmark className="h-3.5 w-3.5" />
          <span>Bookmarked</span>
        </button>

        <button
          type="button"
          onClick={() => setRevisionOnly((p) => !p)}
          className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold ${
            revisionOnly
              ? 'border-accent-purple bg-accent-purple/10 text-accent-purple dark:text-accent-violet'
              : 'border-slate-200 text-slate-600 dark:border-navy-800 dark:text-slate-300'
          }`}
        >
          <RotateCcw className="h-3.5 w-3.5" />
          <span>Revision List</span>
        </button>
      </div>

      {loading ? (
        <div className="h-64 animate-pulse rounded-2xl border border-slate-200 bg-white dark:border-navy-800 dark:bg-navy-900" />
      ) : (
        <div className="grid gap-6 lg:grid-cols-12">
          {/* Problem List */}
          <aside className="space-y-2 rounded-2xl border border-slate-200 bg-white p-3 shadow-sm dark:border-navy-800 dark:bg-navy-900 lg:col-span-4">
            {problems.length === 0 ? (
              <p className="p-4 text-xs text-slate-500">No problems match your filters.</p>
            ) : (
              problems.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setSelectedId(p.id)}
                  className={`flex w-full items-center justify-between gap-2 rounded-xl px-3 py-2.5 text-left text-xs transition ${
                    selected?.id === p.id
                      ? 'bg-royal-500/10 font-semibold text-royal-700 dark:bg-accent-purple/20 dark:text-white'
                      : 'hover:bg-slate-50 dark:hover:bg-navy-800'
                  }`}
                >
                  <div className="min-w-0">
                    <p className="truncate font-semibold">{p.title}</p>
                    <p className="text-[11px] text-slate-500">
                      {p.topic} · {p.difficulty}
                    </p>
                  </div>
                  {p.status === 'solved' && (
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-500" />
                  )}
                </button>
              ))
            )}
          </aside>

          {/* Problem Workspace */}
          {selected && (
            <section className="space-y-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-navy-800 dark:bg-navy-900 lg:col-span-8">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <span className="text-xs font-semibold text-royal-600 dark:text-accent-violet">
                    {selected.topic} · {selected.difficulty}
                  </span>
                  <h2 className="mt-1 text-xl font-bold text-navy-950 dark:text-white">
                    {selected.title}
                  </h2>
                </div>

                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => void handleSave({ is_bookmarked: !selected.is_bookmarked })}
                    className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-semibold ${
                      selected.is_bookmarked
                        ? 'border-royal-500 bg-royal-500/10 text-royal-700 dark:text-royal-300'
                        : 'border-slate-200 dark:border-navy-800'
                    }`}
                  >
                    <Bookmark className="h-3.5 w-3.5" />
                    <span>{selected.is_bookmarked ? 'Bookmarked' : 'Bookmark'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      void handleSave({ in_revision_list: !selected.in_revision_list })
                    }
                    className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-semibold ${
                      selected.in_revision_list
                        ? 'border-accent-purple bg-accent-purple/10 text-accent-purple'
                        : 'border-slate-200 dark:border-navy-800'
                    }`}
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    <span>{selected.in_revision_list ? 'In Revision' : 'Revise Later'}</span>
                  </button>
                </div>
              </div>

              <p className="text-sm leading-relaxed text-slate-700 dark:text-slate-300">
                {selected.statement}
              </p>

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="rounded-xl bg-slate-50 p-3 text-xs dark:bg-navy-950">
                  <p className="font-semibold">Examples</p>
                  {selected.examples.map((ex, i) => (
                    <div key={i} className="mt-1.5 font-mono text-[11px]">
                      <p>Input: {ex.input}</p>
                      <p>Output: {ex.output}</p>
                    </div>
                  ))}
                </div>
                <div className="rounded-xl bg-slate-50 p-3 text-xs dark:bg-navy-950">
                  <p className="font-semibold">Constraints</p>
                  <ul className="mt-1.5 list-disc pl-4 text-[11px] text-slate-600 dark:text-slate-400">
                    {selected.constraints.map((c) => (
                      <li key={c}>{c}</li>
                    ))}
                  </ul>
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => setShowHints((p) => !p)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold dark:border-navy-800"
                >
                  <Lightbulb className="h-3.5 w-3.5 text-amber-500" />
                  <span>{showHints ? 'Hide Hints' : 'Show Hints'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowEditorial((p) => !p)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold dark:border-navy-800"
                >
                  <Eye className="h-3.5 w-3.5 text-royal-600" />
                  <span>{showEditorial ? 'Hide Editorial & Solutions' : 'Editorial & Solutions'}</span>
                </button>
              </div>

              {showHints && (
                <div className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
                  {selected.hints.map((h) => (
                    <p key={h}>• {h}</p>
                  ))}
                </div>
              )}

              {showEditorial && (
                <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs dark:border-navy-800 dark:bg-navy-950">
                  <p className="font-semibold text-navy-950 dark:text-white">Editorial</p>
                  <p className="text-slate-600 dark:text-slate-300">{selected.editorial}</p>
                  <p className="font-semibold text-navy-950 dark:text-white">
                    Reference ({language})
                  </p>
                  <pre className="overflow-x-auto rounded-lg bg-navy-950 p-3 text-slate-100">
                    <code>
                      {language === 'Python' ? selected.python_solution : selected.java_solution}
                    </code>
                  </pre>
                </div>
              )}

              {/* Practice Draft Scratchpad */}
              <div className="space-y-3 border-t border-slate-200 pt-4 dark:border-navy-800">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold">
                    <Code2 className="h-4 w-4 text-royal-600" />
                    Practice Scratchpad (Saved to your account; not executed on server)
                  </span>
                  <div className="flex gap-1.5">
                    {(['Python', 'Java'] as const).map((lang) => (
                      <button
                        key={lang}
                        type="button"
                        onClick={() => setLanguage(lang)}
                        className={`rounded-lg px-3 py-1 text-xs font-semibold ${
                          language === lang
                            ? 'bg-royal-600 text-white'
                            : 'border border-slate-200 dark:border-navy-800'
                        }`}
                      >
                        {lang}
                      </button>
                    ))}
                  </div>
                </div>

                <textarea
                  rows={6}
                  value={codeDraft}
                  onChange={(e) => setCodeDraft(e.target.value)}
                  placeholder={`Write your ${language} approach or solution draft here...`}
                  className="w-full rounded-xl border border-slate-300 bg-slate-50 p-3 font-mono text-xs dark:border-navy-800 dark:bg-navy-950 dark:text-white"
                />
                <input
                  type="text"
                  value={notesDraft}
                  onChange={(e) => setNotesDraft(e.target.value)}
                  placeholder="Personal complexity notes or edge cases..."
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs dark:border-navy-800 dark:bg-navy-950 dark:text-white"
                />

                <div className="flex flex-wrap justify-between gap-2">
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => void handleSave({ status: 'attempted' })}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold hover:bg-slate-50 dark:border-navy-800"
                  >
                    <Save className="h-3.5 w-3.5" />
                    <span>Save as Attempted</span>
                  </button>
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => void handleSave({ status: 'solved' })}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    <span>Mark Solved</span>
                  </button>
                </div>
              </div>
            </section>
          )}
        </div>
      )}
    </div>
  );
}
