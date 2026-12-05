import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  Award,
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
  Eye,
  Loader2,
  ShieldCheck,
} from 'lucide-react';
import { extractApiErrorMessage } from '@/services/api';
import {
  downloadCertificatePdfBlob,
  fetchCertificateEligibility,
  fetchMyCertificates,
  generateCertificate,
} from '@/services/certificateApi';
import type { CertificateEligibility, CertificateRecord } from '@/types/certificate';

export function CertificatesPage() {
  const [certificates, setCertificates] = useState<CertificateRecord[]>([]);
  const [eligibility, setEligibility] = useState<CertificateEligibility[]>([]);
  const [loading, setLoading] = useState(true);
  const [generatingCourseId, setGeneratingCourseId] = useState<string | null>(null);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [previewCert, setPreviewCert] = useState<CertificateRecord | null>(null);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [certs, elig] = await Promise.all([
        fetchMyCertificates(),
        fetchCertificateEligibility(),
      ]);
      setCertificates(certs);
      setEligibility(elig);
    } catch (err) {
      setError(extractApiErrorMessage(err, 'Unable to load certificates and eligibility records.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleGenerate = async (courseId: string) => {
    setGeneratingCourseId(courseId);
    setError(null);
    try {
      await generateCertificate(courseId);
      await loadData();
    } catch (err) {
      setError(extractApiErrorMessage(err, 'Could not generate certificate.'));
    } finally {
      setGeneratingCourseId(null);
    }
  };

  const handleDownload = async (cert: CertificateRecord) => {
    setDownloadingId(cert.id);
    setError(null);
    try {
      const blob = await downloadCertificatePdfBlob(cert.id);
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `placify-certificate-${cert.certificate_code}.pdf`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      setError(extractApiErrorMessage(err, 'Failed to download PDF certificate.'));
    } finally {
      setDownloadingId(null);
    }
  };

  const handleCopyVerifyLink = async (cert: CertificateRecord) => {
    await navigator.clipboard?.writeText(cert.verification_url);
    setCopiedCode(cert.certificate_code);
    setTimeout(() => setCopiedCode(null), 2000);
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-navy-950 dark:text-white">
          My Certificates
        </h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          Platform-issued course completion certificates with QR codes and public verification.
        </p>
      </div>

      {error && (
        <div role="alert" className="flex items-center gap-2 rounded-xl border border-rose-300 bg-rose-50 px-4 py-3 text-xs text-rose-700 dark:border-rose-800 dark:bg-rose-950/50 dark:text-rose-300">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {loading ? (
        <div className="h-44 animate-pulse rounded-2xl border border-slate-200 bg-white dark:border-navy-800 dark:bg-navy-900" />
      ) : (
        <>
          {/* Earned Certificates */}
          <section className="space-y-4">
            <h2 className="text-base font-semibold text-navy-950 dark:text-white">
              Earned Certificates ({certificates.length})
            </h2>

            {certificates.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center dark:border-navy-800 dark:bg-navy-900">
                <Award className="mx-auto h-8 w-8 text-slate-400" />
                <p className="mt-3 text-sm font-semibold text-navy-950 dark:text-white">
                  No certificates earned yet
                </p>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  Satisfy all course lesson, assignment, and final quiz requirements below to unlock your free PDF certificate.
                </p>
              </div>
            ) : (
              <div className="grid gap-4 md:grid-cols-2">
                {certificates.map((cert) => (
                  <div
                    key={cert.id}
                    className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-navy-800 dark:bg-navy-900"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-xs font-bold text-royal-600 dark:text-accent-violet">
                        <ShieldCheck className="h-4 w-4" />
                        {cert.certificate_code}
                      </span>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold capitalize ${
                          cert.status === 'active'
                            ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                            : 'bg-rose-500/10 text-rose-700 dark:text-rose-300'
                        }`}
                      >
                        {cert.status}
                      </span>
                    </div>

                    <h3 className="mt-3 text-lg font-bold text-navy-950 dark:text-white">
                      {cert.course_title}
                    </h3>
                    <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                      Issued to {cert.student_name} on{' '}
                      {new Date(cert.issued_at).toLocaleDateString()}
                    </p>

                    <div className="mt-4 flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => setPreviewCert(cert)}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold hover:bg-slate-50 dark:border-navy-800 dark:hover:bg-navy-800"
                      >
                        <Eye className="h-3.5 w-3.5" />
                        <span>Preview</span>
                      </button>

                      {cert.status === 'active' && (
                        <button
                          type="button"
                          disabled={downloadingId === cert.id}
                          onClick={() => void handleDownload(cert)}
                          className="inline-flex items-center gap-1.5 rounded-xl bg-royal-600 px-3 py-2 text-xs font-semibold text-white hover:bg-royal-700 disabled:opacity-60"
                        >
                          {downloadingId === cert.id ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <Download className="h-3.5 w-3.5" />
                          )}
                          <span>Download PDF</span>
                        </button>
                      )}

                      <Link
                        to={`/verify/${cert.certificate_code}`}
                        className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold hover:bg-slate-50 dark:border-navy-800"
                      >
                        <ExternalLink className="h-3.5 w-3.5" />
                        <span>Verify</span>
                      </Link>

                      <button
                        type="button"
                        onClick={() => void handleCopyVerifyLink(cert)}
                        className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold hover:bg-slate-50 dark:border-navy-800"
                      >
                        <Copy className="h-3.5 w-3.5" />
                        <span>{copiedCode === cert.certificate_code ? 'Copied' : 'Copy Link'}</span>
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Eligibility Tracker */}
          <section className="space-y-4">
            <h2 className="text-base font-semibold text-navy-950 dark:text-white">
              Course Certificate Eligibility
            </h2>
            {eligibility.length === 0 ? (
              <p className="text-xs text-slate-500">
                Enroll in a free course to track your certificate eligibility.
              </p>
            ) : (
              <div className="grid gap-4 md:grid-cols-2">
                {eligibility.map((item) => (
                  <div
                    key={item.course_id}
                    className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-navy-800 dark:bg-navy-900"
                  >
                    <h3 className="text-sm font-bold text-navy-950 dark:text-white">
                      {item.course_title}
                    </h3>
                    <ul className="mt-3 space-y-1.5 text-xs text-slate-600 dark:text-slate-300">
                      <li>
                        • Lessons: {item.lesson_progress_pct}% / {item.required_lesson_pct}%{' '}
                        {item.lessons_met ? '✓' : ''}
                      </li>
                      <li>
                        • Approved mandatory assignments: {item.mandatory_assignments_approved} /{' '}
                        {item.mandatory_assignments_total} {item.assignments_met ? '✓' : ''}
                      </li>
                      <li>
                        • Final assessment:{' '}
                        {item.final_quiz_best_score !== null
                          ? `${item.final_quiz_best_score}%`
                          : 'Not attempted'}{' '}
                        (min {item.required_quiz_pct}%) {item.quiz_met ? '✓' : ''}
                      </li>
                    </ul>

                    <div className="mt-4">
                      {item.already_issued ? (
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                          <CheckCircle2 className="h-4 w-4" />
                          Certificate Issued ({item.certificate_code})
                        </span>
                      ) : item.eligible ? (
                        <button
                          type="button"
                          disabled={generatingCourseId === item.course_id}
                          onClick={() => void handleGenerate(item.course_id)}
                          className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-royal-600 to-accent-purple px-4 py-2 text-xs font-semibold text-white"
                        >
                          {generatingCourseId === item.course_id && (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          )}
                          <span>Generate Free Certificate</span>
                        </button>
                      ) : (
                        <p className="text-[11px] text-amber-700 dark:text-amber-300">
                          Remaining: {item.missing_reasons.join(' · ')}
                        </p>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </>
      )}

      {/* Preview Modal */}
      {previewCert && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-navy-950/60 p-4 backdrop-blur-sm">
          <div className="w-full max-w-2xl rounded-2xl border-4 border-navy-900 bg-white p-8 text-center text-navy-950 shadow-2xl">
            <p className="text-xs font-bold tracking-widest text-royal-600">PLACIFY AI</p>
            <h3 className="mt-2 text-2xl font-extrabold tracking-wide">
              CERTIFICATE OF COMPLETION
            </h3>
            <p className="mt-4 text-xs text-slate-500">This certifies that</p>
            <p className="mt-1 text-2xl font-bold">{previewCert.student_name}</p>
            <p className="mt-3 text-xs text-slate-500">successfully completed</p>
            <p className="mt-1 text-lg font-bold text-royal-600">{previewCert.course_title}</p>
            <p className="mt-4 text-xs text-slate-500">
              ID: {previewCert.certificate_code} · Issued{' '}
              {new Date(previewCert.issued_at).toLocaleDateString()}
            </p>
            <p className="mt-2 text-[10px] text-slate-400">
              Platform-issued certificate by Placify AI (not government or university accredited).
            </p>
            <button
              type="button"
              onClick={() => setPreviewCert(null)}
              className="mt-6 rounded-xl bg-navy-900 px-5 py-2 text-xs font-semibold text-white"
            >
              Close Preview
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
