import { apiClient } from '@/services/api';
import type {
  CertificateEligibility,
  CertificateRecord,
  PublicCertificateVerification,
} from '@/types/certificate';

export async function fetchMyCertificates(): Promise<CertificateRecord[]> {
  const response = await apiClient.get<CertificateRecord[]>('/api/v1/certificates');
  return response.data;
}

export async function fetchCertificateEligibility(): Promise<CertificateEligibility[]> {
  const response = await apiClient.get<CertificateEligibility[]>(
    '/api/v1/certificates/eligibility'
  );
  return response.data;
}

export async function generateCertificate(courseId: string): Promise<CertificateRecord> {
  const response = await apiClient.post<CertificateRecord>('/api/v1/certificates/generate', {
    course_id: courseId,
  });
  return response.data;
}

export async function downloadCertificatePdfBlob(certificateId: string): Promise<Blob> {
  const response = await apiClient.get(`/api/v1/certificates/${certificateId}/pdf`, {
    responseType: 'blob',
  });
  return response.data as Blob;
}

export async function verifyPublicCertificate(
  verificationCode: string
): Promise<PublicCertificateVerification> {
  const response = await apiClient.get<PublicCertificateVerification>(
    `/api/v1/certificates/verify/${encodeURIComponent(verificationCode)}`
  );
  return response.data;
}
