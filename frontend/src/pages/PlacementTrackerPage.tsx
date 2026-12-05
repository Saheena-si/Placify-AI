import { useCallback, useEffect, useState } from 'react';
import { Briefcase, CheckSquare, Plus, Square, Target, Trash2 } from 'lucide-react';
import { extractApiErrorMessage } from '@/services/api';
import {
  addChecklistItem,
  createJobApplication,
  deleteJobApplication,
  deleteStudentSkill,
  fetchPlacementOverview,
  savePlacementGoal,
  saveStudentSkill,
  toggleChecklistItem,
  updateJobApplication,
  type PlacementOverview,
} from '@/services/dsaPlacementApi';

const APP_STATUSES = [
  'Interested',
  'Preparing',
  'Applied',
  'Online Assessment',
  'Technical Interview',
  'HR Interview',
  'Selected',
  'Rejected',
];

const CHECKLIST_CATEGORIES = [
  'OOP',
  'DBMS',
  'Operating Systems',
  'Computer Networks',
  'Aptitude',
  'Resume',
  'General',
];

export function PlacementTrackerPage() {
  const [data, setData] = useState<PlacementOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Goal form
  const [targetRole, setTargetRole] = useState('Software Engineer');
  const [companiesText, setCompaniesText] = useState('');
  const [dailyGoal, setDailyGoal] = useState(2);
  const [resumeStatus, setResumeStatus] = useState<'not_started' | 'draft' | 'reviewed' | 'ready'>(
    'not_started'
  );

  // Application form
  const [companyName, setCompanyName] = useState('');
  const [jobRole, setJobRole] = useState('');
  const [appStatus, setAppStatus] = useState('Interested');
  const [appNotes, setAppNotes] = useState('');

  // Checklist & Skills forms
  const [checkCategory, setCheckCategory] = useState('DBMS');
  const [checkTitle, setCheckTitle] = useState('');
  const [skillName, setSkillName] = useState('');
  const [skillProficiency, setSkillProficiency] = useState<'Beginner' | 'Intermediate' | 'Advanced'>(
    'Intermediate'
  );
  const [skillNeedsWork, setSkillNeedsWork] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const ov = await fetchPlacementOverview();
      setData(ov);
      setTargetRole(ov.goal.target_role);
      setCompaniesText(ov.goal.target_companies.join(', '));
      setDailyGoal(ov.goal.daily_dsa_goal);
      setResumeStatus(ov.goal.resume_status);
    } catch (err) {
      setError(extractApiErrorMessage(err, 'Unable to load placement tracker data.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleSaveGoal = async (e: React.FormEvent) => {
    e.preventDefault();
    await savePlacementGoal({
      target_role: targetRole.trim() || 'Software Engineer',
      target_companies: companiesText
        .split(',')
        .map((c) => c.trim())
        .filter(Boolean),
      daily_dsa_goal: Number(dailyGoal) || 2,
      resume_status: resumeStatus,
      target_deadline: data?.goal.target_deadline ?? null,
    });
    await loadData();
  };

  const handleAddApplication = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!companyName.trim() || !jobRole.trim()) return;
    await createJobApplication({
      company_name: companyName.trim(),
      job_role: jobRole.trim(),
      status: appStatus,
      notes: appNotes.trim() || null,
    });
    setCompanyName('');
    setJobRole('');
    setAppNotes('');
    await loadData();
  };

  const handleAddChecklist = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!checkTitle.trim()) return;
    await addChecklistItem({ category: checkCategory, title: checkTitle.trim() });
    setCheckTitle('');
    await loadData();
  };

  const handleAddSkill = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!skillName.trim()) return;
    await saveStudentSkill({
      name: skillName.trim(),
      category: 'Technical',
      proficiency: skillProficiency,
      needs_improvement: skillNeedsWork,
    });
    setSkillName('');
    setSkillNeedsWork(false);
    await loadData();
  };

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-navy-950 dark:text-white">
          Placement Preparation Tracker
        </h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          Manage your target career goal, private job applications, core CS checklist, and skill readiness.
        </p>
      </div>

      {error && (
        <div role="alert" className="rounded-xl border border-rose-300 bg-rose-50 px-4 py-3 text-xs text-rose-700 dark:border-rose-800 dark:bg-rose-950/50 dark:text-rose-300">
          {error}
        </div>
      )}

      {loading || !data ? (
        <div className="h-64 animate-pulse rounded-2xl border border-slate-200 bg-white dark:border-navy-800 dark:bg-navy-900" />
      ) : (
        <>
          {/* Career Goal & Resume Status */}
          <form
            onSubmit={handleSaveGoal}
            className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-navy-800 dark:bg-navy-900"
          >
            <div className="flex items-center gap-2 text-sm font-semibold text-navy-950 dark:text-white">
              <Target className="h-4 w-4 text-royal-600 dark:text-accent-violet" />
              <span>Career Goal &amp; Target Companies</span>
            </div>

            <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div>
                <label className="block text-xs font-medium">Target Role</label>
                <input
                  type="text"
                  value={targetRole}
                  onChange={(e) => setTargetRole(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs dark:border-navy-800 dark:bg-navy-950 dark:text-white"
                />
              </div>
              <div>
                <label className="block text-xs font-medium">Target Companies (comma-separated)</label>
                <input
                  type="text"
                  value={companiesText}
                  onChange={(e) => setCompaniesText(e.target.value)}
                  placeholder="Google, Atlassian, Razorpay"
                  className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs dark:border-navy-800 dark:bg-navy-950 dark:text-white"
                />
              </div>
              <div>
                <label className="block text-xs font-medium">Daily DSA Goal</label>
                <input
                  type="number"
                  min={1}
                  max={50}
                  value={dailyGoal}
                  onChange={(e) => setDailyGoal(Number(e.target.value))}
                  className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs dark:border-navy-800 dark:bg-navy-950 dark:text-white"
                />
              </div>
              <div>
                <label className="block text-xs font-medium">Resume Status</label>
                <select
                  value={resumeStatus}
                  onChange={(e) =>
                    setResumeStatus(
                      e.target.value as 'not_started' | 'draft' | 'reviewed' | 'ready'
                    )
                  }
                  className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs dark:border-navy-800 dark:bg-navy-950 dark:text-white"
                >
                  <option value="not_started">Not Started</option>
                  <option value="draft">Draft</option>
                  <option value="reviewed">Reviewed</option>
                  <option value="ready">Ready</option>
                </select>
              </div>
            </div>

            <div className="mt-4 flex justify-end">
              <button
                type="submit"
                className="rounded-xl bg-royal-600 px-4 py-2 text-xs font-semibold text-white hover:bg-royal-700"
              >
                Save Placement Goal
              </button>
            </div>
          </form>

          {/* Job Applications Tracker */}
          <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-navy-800 dark:bg-navy-900">
            <div className="flex items-center gap-2 text-base font-semibold text-navy-950 dark:text-white">
              <Briefcase className="h-4 w-4 text-royal-600 dark:text-accent-violet" />
              <span>Job Applications ({data.applications.length})</span>
            </div>

            <form onSubmit={handleAddApplication} className="mt-4 grid gap-3 sm:grid-cols-4">
              <input
                type="text"
                value={companyName}
                onChange={(e) => setCompanyName(e.target.value)}
                placeholder="Company name"
                className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs dark:border-navy-800 dark:bg-navy-950 dark:text-white"
              />
              <input
                type="text"
                value={jobRole}
                onChange={(e) => setJobRole(e.target.value)}
                placeholder="Job role (e.g., SDE Intern)"
                className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs dark:border-navy-800 dark:bg-navy-950 dark:text-white"
              />
              <select
                value={appStatus}
                onChange={(e) => setAppStatus(e.target.value)}
                className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs dark:border-navy-800 dark:bg-navy-950 dark:text-white"
              >
                {APP_STATUSES.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
              <button
                type="submit"
                className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-royal-600 to-accent-purple px-4 py-2 text-xs font-semibold text-white"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Add Application</span>
              </button>
            </form>

            {data.applications.length === 0 ? (
              <p className="mt-4 text-xs text-slate-500">
                No applications tracked yet. Add companies you are preparing for or applying to.
              </p>
            ) : (
              <div className="mt-4 space-y-2.5">
                {data.applications.map((app) => (
                  <div
                    key={app.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs dark:border-navy-800 dark:bg-navy-950"
                  >
                    <div>
                      <p className="font-bold text-navy-950 dark:text-white">
                        {app.company_name} — {app.job_role}
                      </p>
                      {app.notes && <p className="mt-0.5 text-slate-500">{app.notes}</p>}
                    </div>
                    <div className="flex items-center gap-2">
                      <select
                        value={app.status}
                        onChange={(e) =>
                          void updateJobApplication(app.id, { status: e.target.value }).then(loadData)
                        }
                        aria-label={`Status for ${app.company_name}`}
                        className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs dark:border-navy-800 dark:bg-navy-900 dark:text-white"
                      >
                        {APP_STATUSES.map((st) => (
                          <option key={st} value={st}>
                            {st}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        onClick={() => void deleteJobApplication(app.id).then(loadData)}
                        aria-label={`Delete ${app.company_name}`}
                        className="rounded p-1.5 text-slate-400 hover:text-rose-600"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Core Subjects Checklist & Skills */}
          <div className="grid gap-6 lg:grid-cols-2">
            <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-navy-800 dark:bg-navy-900">
              <h2 className="text-base font-semibold text-navy-950 dark:text-white">
                Core CS &amp; Aptitude Checklist
              </h2>
              <form onSubmit={handleAddChecklist} className="mt-3 flex flex-wrap gap-2">
                <select
                  value={checkCategory}
                  onChange={(e) => setCheckCategory(e.target.value)}
                  className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs dark:border-navy-800 dark:bg-navy-950 dark:text-white"
                >
                  {CHECKLIST_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  value={checkTitle}
                  onChange={(e) => setCheckTitle(e.target.value)}
                  placeholder="Topic (e.g., ACID Properties)"
                  className="flex-1 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs dark:border-navy-800 dark:bg-navy-950 dark:text-white"
                />
                <button
                  type="submit"
                  className="rounded-xl bg-royal-600 px-3.5 py-2 text-xs font-semibold text-white"
                >
                  Add
                </button>
              </form>

              <ul className="mt-4 space-y-2">
                {data.checklist.length === 0 ? (
                  <li className="text-xs text-slate-500">
                    Add OOP, DBMS, OS, CN, or Aptitude topics to track revision.
                  </li>
                ) : (
                  data.checklist.map((item) => (
                    <li
                      key={item.id}
                      className="flex items-center gap-2.5 rounded-xl bg-slate-50 px-3 py-2 text-xs dark:bg-navy-950"
                    >
                      <button
                        type="button"
                        onClick={() =>
                          void toggleChecklistItem(item.id, !item.is_completed).then(loadData)
                        }
                        className="text-royal-600"
                      >
                        {item.is_completed ? (
                          <CheckSquare className="h-4 w-4 text-emerald-500" />
                        ) : (
                          <Square className="h-4 w-4 text-slate-400" />
                        )}
                      </button>
                      <span className={item.is_completed ? 'line-through text-slate-400' : ''}>
                        [{item.category}] {item.title}
                      </span>
                    </li>
                  ))
                )}
              </ul>
            </section>

            <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-navy-800 dark:bg-navy-900">
              <h2 className="text-base font-semibold text-navy-950 dark:text-white">
                Skills Inventory
              </h2>
              <form onSubmit={handleAddSkill} className="mt-3 flex flex-wrap gap-2">
                <input
                  type="text"
                  value={skillName}
                  onChange={(e) => setSkillName(e.target.value)}
                  placeholder="Skill (e.g., PostgreSQL, React)"
                  className="flex-1 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs dark:border-navy-800 dark:bg-navy-950 dark:text-white"
                />
                <select
                  value={skillProficiency}
                  onChange={(e) =>
                    setSkillProficiency(e.target.value as 'Beginner' | 'Intermediate' | 'Advanced')
                  }
                  className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs dark:border-navy-800 dark:bg-navy-950 dark:text-white"
                >
                  <option value="Beginner">Beginner</option>
                  <option value="Intermediate">Intermediate</option>
                  <option value="Advanced">Advanced</option>
                </select>
                <button
                  type="submit"
                  className="rounded-xl bg-royal-600 px-3.5 py-2 text-xs font-semibold text-white"
                >
                  Save
                </button>
              </form>

              <div className="mt-4 flex flex-wrap gap-2">
                {data.skills.length === 0 ? (
                  <p className="text-xs text-slate-500">No skills added yet.</p>
                ) : (
                  data.skills.map((skill) => (
                    <span
                      key={skill.id}
                      className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs dark:border-navy-800 dark:bg-navy-950"
                    >
                      <span className="font-semibold">{skill.name}</span>
                      <span className="text-[10px] text-slate-500">{skill.proficiency}</span>
                      <button
                        type="button"
                        onClick={() => void deleteStudentSkill(skill.id).then(loadData)}
                        className="text-slate-400 hover:text-rose-500"
                      >
                        ×
                      </button>
                    </span>
                  ))
                )}
              </div>
            </section>
          </div>
        </>
      )}
    </div>
  );
}
