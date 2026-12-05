import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Award,
  BarChart3,
  BookOpen,
  Bot,
  Briefcase,
  CheckCircle2,
  ChevronDown,
  Code2,
  Compass,
  FileCheck2,
  MessageSquareCode,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { Footer } from '@/components/Footer';
import { PublicNavbar } from '@/components/PublicNavbar';

const FEATURES = [
  {
    icon: Bot,
    title: 'AI Personal Learning Assistant',
    description:
      'Set any technical learning goal and learn step by step with explanations, dry runs, practice prompts, and adaptive feedback.',
  },
  {
    icon: BookOpen,
    title: 'Free Technical Courses',
    description:
      'Access structured courses across Programming, DSA, Web Development, CS Fundamentals, Dev Tools, AI, and Cybersecurity at zero cost.',
  },
  {
    icon: Award,
    title: 'Free Completion Certificates',
    description:
      'Earn verifiable Placify AI PDF certificates with QR codes once you satisfy verified video, assignment, and final assessment criteria.',
  },
  {
    icon: Code2,
    title: 'DSA and Coding Practice',
    description:
      'Practice 18 core DSA topics from Complexity and Arrays to Graphs and Dynamic Programming with hints and submission history.',
  },
  {
    icon: Briefcase,
    title: 'Placement Preparation Tracker',
    description:
      'Track DSA milestones, core subjects (OOP, DBMS, OS, CN), aptitude, projects, skills, and target company deadlines in one place.',
  },
  {
    icon: MessageSquareCode,
    title: 'AI Mock Interviews',
    description:
      'Rehearse HR, technical, DSA, database, and project-explanation rounds one question at a time with structured feedback reports.',
  },
  {
    icon: BarChart3,
    title: 'Progress Analytics',
    description:
      'Monitor study hours, learning streaks, course completion, and topic-level strengths using real activity records.',
  },
];

const COURSE_PREVIEWS = [
  {
    category: 'Programming',
    title: 'Python Programming for Beginners',
    level: 'Beginner',
    summary: 'Variables, control flow, functions, data structures, file handling, and a capstone mini project.',
  },
  {
    category: 'DSA',
    title: 'DSA with Python & Java',
    level: 'Intermediate',
    summary: 'Arrays, strings, hashing, two pointers, trees, graphs, and dynamic programming patterns.',
  },
  {
    category: 'Web Development',
    title: 'Full Stack Web Development',
    level: 'Beginner to Intermediate',
    summary: 'HTML/CSS, JavaScript, React.js, REST APIs, databases, and portfolio-ready web projects.',
  },
  {
    category: 'CS Fundamentals',
    title: 'SQL, DBMS, OS & Computer Networks',
    level: 'Core Placement',
    summary: 'Essential theory, queries, normalization, concurrency, scheduling, and networking concepts for interviews.',
  },
  {
    category: 'Development Tools',
    title: 'Git, GitHub & Python Automation',
    level: 'Practical',
    summary: 'Version control workflows, branching, pull requests, and scripting repetitive engineering tasks.',
  },
  {
    category: 'Advanced Tech',
    title: 'AI, Machine Learning & Cybersecurity',
    level: 'Foundational',
    summary: 'Core concepts, ethical security principles, model workflows, and real-world engineering applications.',
  },
];

const STEPS = [
  {
    step: '01',
    icon: Compass,
    title: 'Create Your Account & Goal',
    description:
      'Register with your college details and define your target engineering role or subject goal.',
  },
  {
    step: '02',
    icon: Sparkles,
    title: 'Follow Roadmaps & Free Courses',
    description:
      'Study structured lessons, watch course videos, and practice interactively with the AI tutor.',
  },
  {
    step: '03',
    icon: FileCheck2,
    title: 'Build Projects & Complete Assessments',
    description:
      'Submit coding assignments, pass quizzes, solve DSA problems, and log projects in your placement tracker.',
  },
  {
    step: '04',
    icon: ShieldCheck,
    title: 'Earn Certificates & Prepare for Interviews',
    description:
      'Download QR-verified PDF certificates and practice technical and HR mock interviews.',
  },
];

const FAQS = [
  {
    question: 'Are all courses and certificates on Placify AI really free?',
    answer:
      'Yes. All structured courses in the Placify AI library and platform-issued PDF completion certificates are free for students who complete the verified course requirements.',
  },
  {
    question: 'How are course completion certificates verified?',
    answer:
      'Eligibility is calculated strictly on the backend from verified progress, mandatory assignments, module completion, and final assessment scores. Each certificate receives a unique ID and QR code linking to a public verification page.',
  },
  {
    question: 'Are Placify AI certificates government or university accredited?',
    answer:
      'No. Placify AI issues platform-level course completion certificates to document verified learning on Placify AI and does not claim external government or university accreditation.',
  },
  {
    question: 'Can I sign in with both email and phone number?',
    answer:
      'Yes. Placify AI supports Supabase email/password authentication as well as phone OTP login when an SMS provider is configured in Supabase Auth.',
  },
];

export function LandingPage() {
  const [openFaqIndex, setOpenFaqIndex] = useState<number | null>(0);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 dark:bg-navy-950 dark:text-slate-100">
      <PublicNavbar />

      {/* Hero Section */}
      <section id="home" className="relative overflow-hidden border-b border-slate-200/80 dark:border-navy-800">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(37,99,235,0.14),transparent_45%),radial-gradient(circle_at_bottom_left,rgba(124,58,237,0.12),transparent_45%)]"
        />
        <div className="relative mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8 lg:py-28">
          <div className="mx-auto max-w-3xl text-center">
            <span className="inline-flex items-center gap-2 rounded-full border border-royal-500/30 bg-royal-500/10 px-4 py-1.5 text-xs font-semibold tracking-wide text-royal-700 dark:text-royal-400">
              <Sparkles className="h-3.5 w-3.5" />
              Placify AI — Learn. Build. Practice. Get Placed.
            </span>

            <h1 className="mt-6 text-4xl font-extrabold tracking-tight text-navy-950 dark:text-white sm:text-5xl lg:text-6xl">
              Your Journey from Learning to Getting Placed Starts Here.
            </h1>

            <p className="mt-6 text-lg leading-relaxed text-slate-600 dark:text-slate-300">
              Learn new skills, get personalized AI guidance, complete free courses, earn
              certificates, and prepare confidently for your dream job.
            </p>

            <div className="mt-9 flex flex-col items-center justify-center gap-4 sm:flex-row">
              <Link
                to="/register"
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-royal-600 to-accent-purple px-6 py-3.5 text-sm font-semibold text-white shadow-md transition hover:opacity-95 sm:w-auto"
              >
                <span>Start Learning Free</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
              <a
                href="#courses"
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-6 py-3.5 text-sm font-semibold text-navy-950 transition hover:bg-slate-100 dark:border-navy-800 dark:bg-navy-900 dark:text-white dark:hover:bg-navy-800 sm:w-auto"
              >
                <span>Explore Courses</span>
              </a>
            </div>
          </div>

          {/* Architecture Highlights Strip (Factual Platform Pillars, No Fake Metrics) */}
          <div className="mt-16 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[
              { label: 'Free Course Library', detail: 'Structured technical tracks' },
              { label: 'AI Personal Tutor', detail: 'Step-by-step interactive guidance' },
              { label: 'Verified PDF Certificates', detail: 'QR-backed completion records' },
              { label: 'Placement Ecosystem', detail: 'DSA, core CS & mock interviews' },
            ].map((item) => (
              <div
                key={item.label}
                className="rounded-2xl border border-slate-200/90 bg-white/90 p-5 shadow-sm dark:border-navy-800 dark:bg-navy-900/90"
              >
                <div className="flex items-center gap-2 text-sm font-semibold text-navy-950 dark:text-white">
                  <CheckCircle2 className="h-4 w-4 text-royal-600 dark:text-accent-violet" />
                  <span>{item.label}</span>
                </div>
                <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">{item.detail}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section id="features" className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8">
        <div className="max-w-2xl">
          <p className="text-xs font-bold uppercase tracking-wider text-royal-600 dark:text-accent-violet">
            Platform Capabilities
          </p>
          <h2 className="mt-2 text-3xl font-bold tracking-tight text-navy-950 dark:text-white">
            Everything college students need in one structured ecosystem
          </h2>
          <p className="mt-3 text-slate-600 dark:text-slate-300">
            Designed to take you from foundational programming concepts to confident technical and
            HR interviews without fragmented tools.
          </p>
        </div>

        <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map((feature) => {
            const Icon = feature.icon;
            return (
              <div
                key={feature.title}
                className="group rounded-2xl border border-slate-200 bg-white p-6 shadow-sm transition hover:-translate-y-0.5 hover:border-royal-500/40 hover:shadow-md dark:border-navy-800 dark:bg-navy-900"
              >
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-royal-500/10 text-royal-600 dark:bg-accent-purple/20 dark:text-accent-violet">
                  <Icon className="h-5 w-5" />
                </div>
                <h3 className="mt-4 text-lg font-semibold text-navy-950 dark:text-white">
                  {feature.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                  {feature.description}
                </p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Course Previews */}
      <section
        id="courses"
        className="border-y border-slate-200 bg-white py-20 dark:border-navy-800 dark:bg-navy-900/50"
      >
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
            <div className="max-w-2xl">
              <p className="text-xs font-bold uppercase tracking-wider text-royal-600 dark:text-accent-violet">
                Free Course Tracks
              </p>
              <h2 className="mt-2 text-3xl font-bold tracking-tight text-navy-950 dark:text-white">
                Structured learning paths across 6 technical domains
              </h2>
              <p className="mt-3 text-slate-600 dark:text-slate-300">
                Every course is free to enroll, with modules, lessons, assignments, quizzes, and
                verifiable completion certificates.
              </p>
            </div>
            <Link
              to="/register"
              className="inline-flex items-center gap-2 text-sm font-semibold text-royal-600 hover:underline dark:text-accent-violet"
            >
              <span>Create an account to enroll</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {COURSE_PREVIEWS.map((course) => (
              <div
                key={course.title}
                className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-slate-50/70 p-6 dark:border-navy-800 dark:bg-navy-950/70"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="rounded-full bg-royal-500/10 px-3 py-1 text-xs font-semibold text-royal-700 dark:bg-royal-500/20 dark:text-royal-300">
                      {course.category}
                    </span>
                    <span className="text-xs font-medium text-emerald-600 dark:text-emerald-400">
                      Free
                    </span>
                  </div>
                  <h3 className="mt-4 text-lg font-semibold text-navy-950 dark:text-white">
                    {course.title}
                  </h3>
                  <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">{course.summary}</p>
                </div>

                <div className="mt-5 flex items-center justify-between border-t border-slate-200 pt-4 text-xs text-slate-500 dark:border-navy-800 dark:text-slate-400">
                  <span>Level: {course.level}</span>
                  <span>Certificate Included</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* How It Works & About */}
      <section id="how-it-works" className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-2xl text-center">
          <p className="text-xs font-bold uppercase tracking-wider text-royal-600 dark:text-accent-violet">
            How Placify AI Works
          </p>
          <h2 className="mt-2 text-3xl font-bold tracking-tight text-navy-950 dark:text-white">
            A clear workflow from first lesson to placement readiness
          </h2>
        </div>

        <div className="mt-12 grid gap-6 md:grid-cols-2 lg:grid-cols-4">
          {STEPS.map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.step}
                className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-navy-800 dark:bg-navy-900"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold tracking-widest text-royal-600 dark:text-accent-violet">
                    STEP {item.step}
                  </span>
                  <Icon className="h-5 w-5 text-slate-400" />
                </div>
                <h3 className="mt-4 text-base font-semibold text-navy-950 dark:text-white">
                  {item.title}
                </h3>
                <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
                  {item.description}
                </p>
              </div>
            );
          })}
        </div>

        <div
          id="about"
          className="mt-16 rounded-3xl bg-gradient-to-br from-navy-950 via-navy-900 to-royal-700 p-8 text-white shadow-lg sm:p-12"
        >
          <div className="grid gap-8 lg:grid-cols-2 lg:items-center">
            <div>
              <h2 className="text-2xl font-bold sm:text-3xl">
                Built around verifiable learning, not vanity metrics
              </h2>
              <p className="mt-4 text-sm leading-relaxed text-slate-200 sm:text-base">
                Placify AI separates student accounts with strict row-level security, verifies
                assessment and completion requirements on the backend, and generates QR-verifiable
                certificates only when criteria are genuinely met.
              </p>
            </div>
            <div className="flex flex-col gap-3 sm:flex-row lg:justify-end">
              <Link
                to="/register"
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-white px-6 py-3 text-sm font-semibold text-navy-950 transition hover:bg-slate-100"
              >
                <span>Create Free Student Account</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                to="/login"
                className="inline-flex items-center justify-center rounded-xl border border-white/30 px-6 py-3 text-sm font-semibold text-white transition hover:bg-white/10"
              >
                Sign In
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* FAQ Section */}
      <section
        id="faq"
        className="border-t border-slate-200 bg-white py-20 dark:border-navy-800 dark:bg-navy-900/40"
      >
        <div className="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8">
          <h2 className="text-center text-3xl font-bold tracking-tight text-navy-950 dark:text-white">
            Frequently Asked Questions
          </h2>
          <div className="mt-10 space-y-3">
            {FAQS.map((faq, index) => {
              const isOpen = openFaqIndex === index;
              return (
                <div
                  key={faq.question}
                  className="rounded-2xl border border-slate-200 bg-slate-50/60 dark:border-navy-800 dark:bg-navy-900"
                >
                  <button
                    type="button"
                    onClick={() => setOpenFaqIndex(isOpen ? null : index)}
                    aria-expanded={isOpen}
                    className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left text-sm font-semibold text-navy-950 dark:text-white"
                  >
                    <span>{faq.question}</span>
                    <ChevronDown
                      className={`h-4 w-4 shrink-0 text-slate-500 transition-transform ${
                        isOpen ? 'rotate-180' : ''
                      }`}
                    />
                  </button>
                  {isOpen && (
                    <div className="border-t border-slate-200 px-5 py-4 text-sm leading-relaxed text-slate-600 dark:border-navy-800 dark:text-slate-300">
                      {faq.answer}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      <Footer />
    </div>
  );
}
