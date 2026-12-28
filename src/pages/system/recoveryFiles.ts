import type { ConfigFile } from '@/api/modules/recovery';

export function saveFile({ filename, data }: ConfigFile) {
  const url = URL.createObjectURL(new Blob([data], { type: 'application/xml' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}
