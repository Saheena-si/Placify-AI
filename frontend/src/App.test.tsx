import { StrictMode } from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AxiosError, AxiosHeaders, CanceledError } from 'axios';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AppRoutes } from './App';
import { ThemeProvider } from '@/context/ThemeContext';
import * as aiApi from '@/services/aiApi';
import * as api from '@/services/api';
import * as courseApi from '@/services/courseApi';
import * as dashboardApi from '@/services/dashboardApi';

const mockUseAuth = vi.fn();

vi.mock('@/context/AuthContext', () => ({
  AuthProvider: ({ children }: { children: React.ReactNode }) => <>{children}</>,
  useAuth: () => mockUseAuth(),
}));

function renderRoute(initialEntry: string) {
  return render(
    <ThemeProvider>
      <MemoryRouter initialEntries={[initialEntry]}>
        <AppRoutes />
      </MemoryRouter>
    </ThemeProvider>
  );
}

describe('Placify AI Phase 2 & 3 Frontend', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.localStorage.clear();
    mockUseAuth.mockReturnValue({
      session: null,
      user: null,
      profile: null,
      role: 'student',
      loading: false,
      isConfigured: false,
      isAuthenticated: false,
      signUpWithEmail: vi.fn().mockResolvedValue({ error: null }),
      signInWithEmail: vi.fn().mockResolvedValue({ error: null }),
      sendPhoneOtp: vi.fn().mockResolvedValue({ error: null }),
      verifyPhoneOtp: vi.fn().mockResolvedValue({ error: null }),
      requestPasswordReset: vi.fn().mockResolvedValue({ error: null }),
      updatePassword: vi.fn().mockResolvedValue({ error: null }),
      signOut: vi.fn().mockResolvedValue(undefined),
      refreshProfile: vi.fn().mockResolvedValue(undefined),
      updateProfile: vi.fn().mockResolvedValue({ error: null }),
    });
  });

  it('renders public landing page with hero heading, tagline, and CTAs', () => {
    renderRoute('/');

    expect(
      screen.getByRole('heading', {
        name: 'Your Journey from Learning to Getting Placed Starts Here.',
      })
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Start Learning Free/i })).toBeInTheDocument();
    expect(screen.getAllByRole('link', { name: /Explore Courses/i }).length).toBeGreaterThanOrEqual(
      2
    );
  });

  it('toggles light and dark theme', async () => {
    const user = userEvent.setup();
    renderRoute('/');

    const toggles = screen.getAllByRole('button', { name: /switch to dark theme/i });
    await user.click(toggles[0]);
    expect(document.documentElement.classList.contains('dark')).toBe(true);
  });

  it('validates registration form fields with Zod', async () => {
    const user = userEvent.setup();
    renderRoute('/register');

    await user.click(screen.getByRole('button', { name: /Create Student Account/i }));

    expect(
      await screen.findByText(/Full name must be at least 2 characters/i)
    ).toBeInTheDocument();
    expect(screen.getByText(/Enter a valid email address/i)).toBeInTheDocument();
  });

  it('switches login page between Email & Password and Phone & OTP modes', async () => {
    const user = userEvent.setup();
    renderRoute('/login');

    expect(screen.getByLabelText(/Email Address/i)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Phone & OTP/i }));
    expect(screen.getByLabelText(/Phone Number \(E\.164\)/i)).toBeInTheDocument();
  });

  it('redirects unauthenticated users away from protected dashboard', () => {
    renderRoute('/dashboard');
    expect(screen.getByText(/Welcome back to Placify AI/i)).toBeInTheDocument();
  });

  it('renders authenticated student name, sidebar navigation, and real dashboard empty states', async () => {
    vi.spyOn(dashboardApi, 'fetchDashboardOverview').mockResolvedValue({
      student_name: 'Ananya Verma',
      student_code: 'STU-1234ABCD',
      college: 'NIT Trichy',
      department: 'CSE',
      graduation_year: 2027,
      overall_preparation_progress: 0,
      total_learning_hours: 0,
      daily_learning_streak: 0,
      dsa_problems_solved: null,
      courses_enrolled: 0,
      courses_completed: 0,
      certificates_earned: null,
      projects_completed: null,
      active_roadmap: null,
      placement_summary: { dsa_status: 'Coming in Phase 9' },
    });
    vi.spyOn(dashboardApi, 'fetchDashboardActivity').mockResolvedValue({
      weekly_hours: 0,
      total_sessions: 0,
      active_days: 0,
      has_activity: false,
      daily: [],
    });
    vi.spyOn(dashboardApi, 'fetchRecentActivities').mockResolvedValue([]);
    vi.spyOn(dashboardApi, 'fetchDashboardLearningProgress').mockResolvedValue({
      continue_learning: [],
      enrolled_courses: [],
      courses_module_available: false,
    });
    vi.spyOn(dashboardApi, 'fetchDashboardRecommendations').mockResolvedValue({
      items: [],
      ai_module_available: false,
    });

    mockUseAuth.mockReturnValue({
      session: { access_token: 'test-token' },
      user: { id: 'u1', email: 'ananya@college.edu', user_metadata: { full_name: 'Ananya Verma' } },
      profile: {
        id: 'u1',
        student_code: 'STU-1234ABCD',
        full_name: 'Ananya Verma',
        email: 'ananya@college.edu',
        phone: '+919876543210',
        college: 'NIT Trichy',
        department: 'CSE',
        current_study_year: 3,
        graduation_year: 2027,
        avatar_url: null,
        account_status: 'active',
        role: 'student',
        created_at: '2026-12-04T00:00:00Z',
        updated_at: '2026-12-04T00:00:00Z',
      },
      role: 'student',
      loading: false,
      isConfigured: true,
      isAuthenticated: true,
      signUpWithEmail: vi.fn(),
      signInWithEmail: vi.fn(),
      sendPhoneOtp: vi.fn(),
      verifyPhoneOtp: vi.fn(),
      requestPasswordReset: vi.fn(),
      updatePassword: vi.fn(),
      signOut: vi.fn(),
      refreshProfile: vi.fn(),
      updateProfile: vi.fn(),
    });

    renderRoute('/dashboard');

    expect(screen.getByRole('heading', { name: /Welcome back, Ananya Verma!/i })).toBeInTheDocument();
    expect(screen.getByText(/Student ID: STU-1234ABCD/i)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'AI Learning Assistant' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'My Certificates' })).toBeInTheDocument();

    expect(
      await screen.findByText('Start your personalized learning journey with AI.')
    ).toBeInTheDocument();
    expect(screen.getByText('No learning activity recorded this week')).toBeInTheDocument();
  });

  it('surfaces backend API error details on dashboard failure instead of hiding them', async () => {
    const axiosErr = new AxiosError(
      'Service Unavailable',
      'ERR_BAD_RESPONSE',
      undefined,
      {},
      {
        status: 503,
        statusText: 'Service Unavailable',
        headers: {},
        config: { headers: new AxiosHeaders() },
        data: {
          detail:
            'DATABASE_URL in backend/.env still contains placeholder text (YOUR-DATABASE-PASSWORD).',
        },
      }
    );

    vi.spyOn(dashboardApi, 'fetchDashboardOverview').mockRejectedValue(axiosErr);
    vi.spyOn(dashboardApi, 'fetchDashboardActivity').mockRejectedValue(axiosErr);
    vi.spyOn(dashboardApi, 'fetchRecentActivities').mockRejectedValue(axiosErr);
    vi.spyOn(dashboardApi, 'fetchDashboardLearningProgress').mockRejectedValue(axiosErr);
    vi.spyOn(dashboardApi, 'fetchDashboardRecommendations').mockRejectedValue(axiosErr);

    mockUseAuth.mockReturnValue({
      session: { access_token: 'test-token' },
      user: { id: 'u1', email: 'ananya@college.edu', user_metadata: { full_name: 'Ananya Verma' } },
      profile: null,
      role: 'student',
      loading: false,
      isConfigured: true,
      isAuthenticated: true,
      signUpWithEmail: vi.fn(),
      signInWithEmail: vi.fn(),
      sendPhoneOtp: vi.fn(),
      verifyPhoneOtp: vi.fn(),
      requestPasswordReset: vi.fn(),
      updatePassword: vi.fn(),
      signOut: vi.fn(),
      refreshProfile: vi.fn(),
      updateProfile: vi.fn(),
    });

    renderRoute('/dashboard');

    expect(
      await screen.findByText(/Backend API error \(HTTP 503\): DATABASE_URL in backend\/\.env/i)
    ).toBeInTheDocument();
  });

  it('does not fire dashboard API requests while auth session is still loading', () => {
    const ovSpy = vi.spyOn(dashboardApi, 'fetchDashboardOverview');
    mockUseAuth.mockReturnValue({
      session: null,
      user: null,
      profile: null,
      role: 'student',
      loading: true,
      isConfigured: true,
      isAuthenticated: false,
      signUpWithEmail: vi.fn(),
      signInWithEmail: vi.fn(),
      sendPhoneOtp: vi.fn(),
      verifyPhoneOtp: vi.fn(),
      requestPasswordReset: vi.fn(),
      updatePassword: vi.fn(),
      signOut: vi.fn(),
      refreshProfile: vi.fn(),
      updateProfile: vi.fn(),
    });

    renderRoute('/dashboard');
    expect(screen.getByText(/Verifying session.../i)).toBeInTheDocument();
    expect(ovSpy).not.toHaveBeenCalled();
  });

  it('renders student profile details and saves permitted updates', async () => {
    const user = userEvent.setup();
    const updateProfile = vi.fn().mockResolvedValue({
      error: null,
      message: 'Profile updated successfully.',
    });
    mockUseAuth.mockReturnValue({
      session: { access_token: 'test-token' },
      user: { id: 'u1', email: 'ananya@college.edu', user_metadata: { full_name: 'Ananya Verma' } },
      profile: {
        id: 'u1',
        student_code: 'STU-1234ABCD',
        full_name: 'Ananya Verma',
        email: 'ananya@college.edu',
        phone: '+919876543210',
        college: 'NIT Trichy',
        department: 'CSE',
        current_study_year: 3,
        graduation_year: 2027,
        avatar_url: null,
        account_status: 'active',
        role: 'student',
        created_at: '2026-12-04T00:00:00Z',
        updated_at: '2026-12-04T00:00:00Z',
      },
      role: 'student',
      loading: false,
      isConfigured: true,
      isAuthenticated: true,
      signUpWithEmail: vi.fn(),
      signInWithEmail: vi.fn(),
      sendPhoneOtp: vi.fn(),
      verifyPhoneOtp: vi.fn(),
      requestPasswordReset: vi.fn(),
      updatePassword: vi.fn(),
      signOut: vi.fn(),
      refreshProfile: vi.fn(),
      updateProfile,
    });

    renderRoute('/profile');

    expect(screen.getByText('STU-1234ABCD')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Save Profile/i }));

    await waitFor(() => {
      expect(updateProfile).toHaveBeenCalledTimes(1);
      expect(screen.getByText('Profile updated successfully.')).toBeInTheDocument();
    });
  });

  it('renders AI Assistant with missing Gemini key notice and suggested prompts', async () => {
    vi.spyOn(aiApi, 'fetchAIStatus').mockResolvedValue({
      configured: false,
      model: 'gemini-2.5-flash',
      message: 'GEMINI_API_KEY is not configured in backend/.env.',
    });
    vi.spyOn(aiApi, 'fetchAIConversations').mockResolvedValue([]);

    mockUseAuth.mockReturnValue({
      session: { access_token: 'test-token' },
      user: { id: 'u1', email: 'ananya@college.edu', user_metadata: { full_name: 'Ananya Verma' } },
      profile: null,
      role: 'student',
      loading: false,
      isConfigured: true,
      isAuthenticated: true,
      signUpWithEmail: vi.fn(),
      signInWithEmail: vi.fn(),
      sendPhoneOtp: vi.fn(),
      verifyPhoneOtp: vi.fn(),
      requestPasswordReset: vi.fn(),
      updatePassword: vi.fn(),
      signOut: vi.fn(),
      refreshProfile: vi.fn(),
      updateProfile: vi.fn(),
    });

    renderRoute('/ai-assistant');

    expect(await screen.findByText('Google Gemini API Key Not Configured')).toBeInTheDocument();
    expect(screen.getByText('I want to learn DSA using Python.')).toBeInTheDocument();
  });

  it('renders Roadmaps page and generates a roadmap', async () => {
    const user = userEvent.setup();
    vi.spyOn(aiApi, 'fetchAIStatus').mockResolvedValue({
      configured: true,
      model: 'gemini-2.5-flash',
      message: 'Configured',
    });
    vi.spyOn(aiApi, 'fetchMyRoadmaps').mockResolvedValue([]);
    vi.spyOn(aiApi, 'generateAIRoadmap').mockResolvedValue({
      id: 'rm-1',
      title: 'Software Engineer Roadmap',
      learning_goal: 'Software Engineer',
      description: 'End-to-end engineering path.',
      difficulty: 'beginner',
      estimated_duration: '8 weeks',
      required_skills: ['Python', 'DSA'],
      prerequisites: [],
      status: 'active',
      progress_percentage: 0,
      created_at: '2026-12-04T00:00:00Z',
      updated_at: '2026-12-04T00:00:00Z',
      modules: [
        {
          id: 'mod-1',
          title: 'Module 1: Core Programming',
          description: 'Variables and control flow',
          topics: ['Variables'],
          resources: [],
          estimated_duration: '2 weeks',
          order_index: 0,
          status: 'not_started',
          lessons: [
            {
              id: 'l-1',
              module_id: 'mod-1',
              title: 'Lesson 1: Variables',
              topic: 'Variables',
              difficulty: 'beginner',
              estimated_duration: '20 mins',
              lesson_content: null,
              order_index: 0,
              is_completed: false,
              completed_at: null,
            },
          ],
        },
      ],
    });

    mockUseAuth.mockReturnValue({
      session: { access_token: 'test-token' },
      user: { id: 'u1', email: 'ananya@college.edu', user_metadata: { full_name: 'Ananya Verma' } },
      profile: null,
      role: 'student',
      loading: false,
      isConfigured: true,
      isAuthenticated: true,
      signUpWithEmail: vi.fn(),
      signInWithEmail: vi.fn(),
      sendPhoneOtp: vi.fn(),
      verifyPhoneOtp: vi.fn(),
      requestPasswordReset: vi.fn(),
      updatePassword: vi.fn(),
      signOut: vi.fn(),
      refreshProfile: vi.fn(),
      updateProfile: vi.fn(),
    });

    renderRoute('/roadmaps');

    expect(await screen.findByText('No saved roadmaps yet')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Generate Roadmap/i }));

    expect(await screen.findByText('Module 1: Core Programming')).toBeInTheDocument();
  });

  it('renders Free Courses catalog and handles authenticated enrollment', async () => {
    const user = userEvent.setup();
    vi.spyOn(courseApi, 'fetchCourses').mockResolvedValue([
      {
        id: 'c-1',
        title: 'Python Programming for Beginners',
        slug: 'python-programming-for-beginners',
        description: 'Learn Python from scratch.',
        category: 'Programming',
        difficulty: 'beginner',
        instructor_name: 'Placify AI Curriculum Team',
        thumbnail_url: null,
        estimated_duration: '8 hours',
        is_free: true,
        is_published: true,
        module_count: 3,
        lesson_count: 11,
        is_enrolled: false,
        enrollment_status: null,
        progress_percentage: 0,
      },
      {
        id: 'c-2',
        title: 'SQL and DBMS',
        slug: 'sql-and-dbms',
        description: 'Upcoming DBMS course.',
        category: 'Computer Science',
        difficulty: 'beginner',
        instructor_name: 'Placify AI Curriculum Team',
        thumbnail_url: null,
        estimated_duration: '6 hours',
        is_free: true,
        is_published: false,
        module_count: 0,
        lesson_count: 0,
        is_enrolled: false,
        enrollment_status: null,
        progress_percentage: 0,
      },
    ]);
    const enrollSpy = vi.spyOn(courseApi, 'enrollInCourse').mockResolvedValue({
      id: 'enr-1',
      course_id: 'c-1',
      course_title: 'Python Programming for Beginners',
      course_slug: 'python-programming-for-beginners',
      category: 'Programming',
      difficulty: 'beginner',
      thumbnail_url: null,
      status: 'enrolled',
      progress_percentage: 0,
      completed_lessons: 0,
      total_lessons: 11,
      last_accessed_lesson_id: null,
      last_accessed_lesson_title: null,
      enrolled_at: '2026-12-04T00:00:00Z',
      completed_at: null,
    });

    mockUseAuth.mockReturnValue({
      session: { access_token: 'test-token' },
      user: { id: 'u1', email: 'ananya@college.edu', user_metadata: { full_name: 'Ananya Verma' } },
      profile: null,
      role: 'student',
      loading: false,
      isConfigured: true,
      isAuthenticated: true,
      signUpWithEmail: vi.fn(),
      signInWithEmail: vi.fn(),
      sendPhoneOtp: vi.fn(),
      verifyPhoneOtp: vi.fn(),
      requestPasswordReset: vi.fn(),
      updatePassword: vi.fn(),
      signOut: vi.fn(),
      refreshProfile: vi.fn(),
      updateProfile: vi.fn(),
    });

    renderRoute('/courses');

    expect(await screen.findByText('Python Programming for Beginners')).toBeInTheDocument();
    expect(screen.getByText('Coming Soon')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Enroll Free/i }));
    await waitFor(() => {
      expect(enrollSpy).toHaveBeenCalledWith('c-1');
    });
  });

  it('ignores StrictMode aborted requests and surfaces genuine course API errors', async () => {
    const fetchSpy = vi
      .spyOn(courseApi, 'fetchCourses')
      .mockImplementationOnce(async () => {
        throw new CanceledError('canceled');
      })
      .mockResolvedValueOnce([
        {
          id: 'c-1',
          title: 'DSA with Python',
          slug: 'dsa-with-python',
          description: 'Master DSA.',
          category: 'DSA',
          difficulty: 'intermediate',
          instructor_name: 'Placify AI Curriculum Team',
          thumbnail_url: null,
          estimated_duration: '12 hours',
          is_free: true,
          is_published: true,
          module_count: 3,
          lesson_count: 11,
          is_enrolled: false,
          enrollment_status: null,
          progress_percentage: 0,
        },
      ]);

    render(
      <StrictMode>
        <ThemeProvider>
          <MemoryRouter initialEntries={['/courses']}>
            <AppRoutes />
          </MemoryRouter>
        </ThemeProvider>
      </StrictMode>
    );

    expect(await screen.findByText('DSA with Python')).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(fetchSpy).toHaveBeenCalledTimes(2);

    // Now test genuine API timeout failure
    fetchSpy.mockRejectedValueOnce(
      new AxiosError('timeout of 25000ms exceeded', 'ECONNABORTED')
    );

    const user = userEvent.setup();
    await user.selectOptions(screen.getByLabelText('Filter by category'), 'DSA');

    expect(
      await screen.findByText(/Backend API request timed out/i)
    ).toBeInTheDocument();
  });

  it('preserves Phase 1 backend health status route at /status', async () => {
    vi.spyOn(api, 'fetchHealth').mockResolvedValue({
      status: 'ok',
      service: 'Placify AI API',
      version: '0.1.0',
      environment: 'development',
    });

    renderRoute('/status');

    await waitFor(() => {
      expect(screen.getByText(/OK — Placify AI API v0\.1\.0/)).toBeInTheDocument();
    });
  });
});
