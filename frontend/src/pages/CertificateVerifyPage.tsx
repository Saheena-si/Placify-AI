import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { AlertTriangle, CheckCircle2, ShieldAlert, ShieldCheck } from 'lucide-react';
import { BrandLogo } from '@/components/BrandLogo';
import { ThemeToggle } from '@/components/ThemeToggle';
import { verifyPublicCertificate } from '@/services/certificateApi';
import type { PublicCertificateVerification } from '@/types/certificate';

export function CertificateVerifyPage() {
  const { certificateId } = useParams<{ certificateId: string }>();
  const [record, setRecord] = useState<PublicCertificateVerification | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!certificateId) return;
    setLoading(true);
    verifyPublicCertificate(certificateId)
      .then((data) => {
        setRecord(data);
        setError(null);
      })
      .catch(() => {
        setError('Certificate record not found or invalid verification code.');
      })
      .finally(() => setLoading(false));
  }, [certificateId]);

  return (
    <div className="min-h-screen bg-slate-50 px-4 py-8 text-slate-900 dark:bg-navy-950 dark:text-slate-100">
      <div className="mx-auto flex max-w-2xl items-center justify-between">
        <BrandLogo to="/" showTagline />
        <ThemeToggle />
      </div>

      <main className="mx-auto mt-8 max-w-2xl rounded-2xl border border-slate-200 bg-white p-8 shadow-sm dark:border-navy-800 dark:bg-navy-900">
        {loading ? (
          <p className="text-sm text-slate-500">Verifying certificate record...</p>
        ) : error || !record ? (
          <div className="text-center">
            <AlertTriangle className="mx-auto h-10 w-10 text-amber-500" />
            <h1 className="mt-3 text-xl font-bold text-navy-950 dark:text-white">
              Certificate Not Verified
            </h1>
            <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">{error}</p>
            <Link to="/" className="mt-5 inline-block text-xs font-semibold text-royal-600">
              ← Return to Placify AI
            </Link>
          </div>
        ) : (
          <div>
            <div className="flex items-center gap-3">
              {record.status === 'active' ? (
                <ShieldCheck className="h-8 w-8 text-emerald-500" />
              ) : (
                <ShieldAlert className="h-8 w-8 text-rose-500" />
              )}
              <div>
                <h1 className="text-xl font-bold text-navy-950 dark:text-white">
                  {record.status === 'active'
                    ? 'Verified Placify AI Certificate'
                    : 'Revoked Certificate'}
                </h1>
                <p className="text-xs text-slate-500">{record.certificate_code}</p>
              </div>
            </div>

            <dl className="mt-6 grid gap-4 rounded-xl border border-slate-200 bg-slate-50 p-5 text-sm dark:border-navy-800 dark:bg-navy-950 sm:grid-cols-2">
              <div>
                <dt className="text-xs text-slate-500">Status</dt>
                <dd className="mt-1 inline-flex items-center gap-1 font-semibold capitalize">
                  {record.status === 'active' && (
                    <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                  )}
                  {record.status}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Issuing Organization</dt>
                <dd className="mt-1 font-semibold">{record.issuing_organization}</dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Recipient</dt>
                <dd className="mt-1 font-semibold">{record.student_name}</dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Course Completed</dt>
                <dd className="mt-1 font-semibold">{record.course_title}</dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Completion Date</dt>
                <dd className="mt-1 font-semibold">
                  {new Date(record.completion_date).toLocaleDateString()}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Issue Date</dt>
                <dd className="mt-1 font-semibold">
                  {new Date(record.issued_at).toLocaleDateString()}
                </dd>
              </div>
            </dl>

            {record.revoked_reason && (
              <p className="mt-4 rounded-xl border border-rose-300 bg-rose-50 p-3 text-xs text-rose-700 dark:border-rose-800 dark:bg-rose-950/50 dark:text-rose-300">
                Revocation note: {record.revoked_reason}
              </p>
            )}

            <p className="mt-5 text-xs text-slate-500 dark:text-slate-400">
              {record.credential_notice}
            </p>
          </div>
        )}
      </main>
    </div>
  );
}
