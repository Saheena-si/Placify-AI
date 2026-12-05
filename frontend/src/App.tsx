import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { Footer } from '@/components/Footer';
import { ProtectedRoute } from '@/components/ProtectedRoute';
import { PublicNavbar } from '@/components/PublicNavbar';
import { AuthProvider, useAuth } from '@/context/AuthContext';
import { ThemeProvider } from '@/context/ThemeContext';
import { DashboardLayout } from '@/layouts/DashboardLayout';
import { AIAssistantPage } from '@/pages/AIAssistantPage';
import { AssessmentsPage } from '@/pages/AssessmentsPage';
import { CertificateVerifyPage } from '@/pages/CertificateVerifyPage';
import { CertificatesPage } from '@/pages/CertificatesPage';
import { ComingSoonPage } from '@/pages/ComingSoonPage';
import { CourseDetailPage } from '@/pages/CourseDetailPage';
import { CoursePlayerPage } from '@/pages/CoursePlayerPage';
import { CoursesPage } from '@/pages/CoursesPage';
import { DSAPracticePage } from '@/pages/DSAPracticePage';
import { DashboardPage } from '@/pages/DashboardPage';
import { LandingPage } from '@/pages/LandingPage';
import { MyLearningPage } from '@/pages/MyLearningPage';
import { PlacementTrackerPage } from '@/pages/PlacementTrackerPage';
import { ProfilePage } from '@/pages/ProfilePage';
import { RoadmapsPage } from '@/pages/RoadmapsPage';
import { SettingsPage } from '@/pages/SettingsPage';
import { StatusPage } from '@/pages/StatusPage';
import { ForgotPasswordPage } from '@/pages/auth/ForgotPasswordPage';
import { LoginPage } from '@/pages/auth/LoginPage';
import { RegisterPage } from '@/pages/auth/RegisterPage';
import { ResetPasswordPage } from '@/pages/auth/ResetPasswordPage';

function ProtectedDashboardShell({ children }: { children: React.ReactNode }) {
  return (
    <ProtectedRoute>
      <DashboardLayout>{children}</DashboardLayout>
    </ProtectedRoute>
  );
}

function AdaptiveCourseShell({ children }: { children: React.ReactNode }) {
  const { isAuthenticated } = useAuth();
  if (isAuthenticated) {
    return <DashboardLayout>{children}</DashboardLayout>;
  }
  return (
    <div className="flex min-h-screen flex-col bg-slate-50 text-slate-900 dark:bg-navy-950 dark:text-slate-100">
      <PublicNavbar />
      <main className="flex-1 px-4 py-8 sm:px-6 lg:px-8">{children}</main>
      <Footer />
    </div>
  );
}

export function AppRoutes() {
  return (
    <Routes>
      {/* Public Routes */}
      <Route path="/" element={<LandingPage />} />
      <Route path="/login" element={<LoginPage />} />
      <Route path="/register" element={<RegisterPage />} />
      <Route path="/forgot-password" element={<ForgotPasswordPage />} />
      <Route path="/reset-password" element={<ResetPasswordPage />} />
      <Route path="/verify/:certificateId" element={<CertificateVerifyPage />} />
      <Route path="/status" element={<StatusPage />} />

      {/* Protected Workspace Routes */}
      <Route
        path="/dashboard"
        element={
          <ProtectedDashboardShell>
            <DashboardPage />
          </ProtectedDashboardShell>
        }
      />
      <Route
        path="/profile"
        element={
          <ProtectedDashboardShell>
            <ProfilePage />
          </ProtectedDashboardShell>
        }
      />
      <Route
        path="/settings"
        element={
          <ProtectedDashboardShell>
            <SettingsPage />
          </ProtectedDashboardShell>
        }
      />

      {/* Future-Phase Navigation Placeholders */}
      <Route
        path="/ai-assistant"
        element={
          <ProtectedDashboardShell>
            <AIAssistantPage />
          </ProtectedDashboardShell>
        }
      />
      <Route
        path="/roadmaps"
        element={
          <ProtectedDashboardShell>
            <RoadmapsPage />
          </ProtectedDashboardShell>
        }
      />
      <Route
        path="/courses"
        element={
          <AdaptiveCourseShell>
            <CoursesPage />
          </AdaptiveCourseShell>
        }
      />
      <Route
        path="/courses/:courseId"
        element={
          <AdaptiveCourseShell>
            <CourseDetailPage />
          </AdaptiveCourseShell>
        }
      />
      <Route
        path="/courses/:courseId/learn"
        element={
          <ProtectedDashboardShell>
            <CoursePlayerPage />
          </ProtectedDashboardShell>
        }
      />
      <Route
        path="/my-learning"
        element={
          <ProtectedDashboardShell>
            <MyLearningPage />
          </ProtectedDashboardShell>
        }
      />
      <Route
        path="/assignments"
        element={
          <ProtectedDashboardShell>
            <AssessmentsPage defaultTab="assignments" />
          </ProtectedDashboardShell>
        }
      />
      <Route
        path="/quizzes"
        element={
          <ProtectedDashboardShell>
            <AssessmentsPage defaultTab="quizzes" />
          </ProtectedDashboardShell>
        }
      />
      <Route
        path="/courses/:courseId/assessments"
        element={
          <ProtectedDashboardShell>
            <AssessmentsPage />
          </ProtectedDashboardShell>
        }
      />
      <Route
        path="/dsa-practice"
        element={
          <ProtectedDashboardShell>
            <DSAPracticePage />
          </ProtectedDashboardShell>
        }
      />
      <Route
        path="/placement-tracker"
        element={
          <ProtectedDashboardShell>
            <PlacementTrackerPage />
          </ProtectedDashboardShell>
        }
      />
      <Route
        path="/mock-interviews"
        element={
          <ProtectedDashboardShell>
            <ComingSoonPage
              title="AI Mock Interviews"
              phase="Phase 11"
              description="Practice HR, Technical, DSA, Python, Java, Project, and Database interviews with structured AI feedback reports."
            />
          </ProtectedDashboardShell>
        }
      />
      <Route
        path="/projects"
        element={
          <ProtectedDashboardShell>
            <ComingSoonPage
              title="My Projects"
              phase="Phase 10"
              description="Document portfolio projects, tech stacks, GitHub repositories, live deployments, and completion status."
            />
          </ProtectedDashboardShell>
        }
      />
      <Route
        path="/certificates"
        element={
          <ProtectedDashboardShell>
            <CertificatesPage />
          </ProtectedDashboardShell>
        }
      />
      <Route
        path="/analytics"
        element={
          <ProtectedDashboardShell>
            <ComingSoonPage
              title="Progress Analytics"
              phase="Phase 12"
              description="Inspect study hours, learning streaks, DSA problem stats, mock interview scores, and course completion charts."
            />
          </ProtectedDashboardShell>
        }
      />

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

export function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <BrowserRouter>
          <AppRoutes />
        </BrowserRouter>
      </AuthProvider>
    </ThemeProvider>
  );
}

export default App;
