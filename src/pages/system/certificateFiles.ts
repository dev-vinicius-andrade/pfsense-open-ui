import { useQueryClient } from '@tanstack/react-query';
import { systemQueryKeys } from '@/api/modules/system';
import { certificateQueryKeys } from '@/api/modules/certificates';

/** Every list here refers to the others, so a change reloads all three. */
export function useReloadCertificates() {
  const queryClient = useQueryClient();
  return () => Promise.all([
    queryClient.invalidateQueries({ queryKey: systemQueryKeys.certificates }),
    queryClient.invalidateQueries({ queryKey: certificateQueryKeys.authorities }),
    queryClient.invalidateQueries({ queryKey: certificateQueryKeys.revocationLists }),
  ]);
}

export function saveFile(content: Blob | string, filename: string) {
  const blob = typeof content === 'string' ? new Blob([content], { type: 'application/x-pem-file' }) : content;
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

export const fileName = (name: string, extension: string) => `${name.replace(/[^\w.-]+/g, '_') || 'certificate'}.${extension}`;
