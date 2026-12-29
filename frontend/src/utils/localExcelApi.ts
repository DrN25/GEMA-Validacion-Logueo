export interface LocalExcelStatus {
  available: boolean;
  dataDir: string;
  activeFile: string | null;
  fullPath: string | null;
  exists: boolean;
  mtimeMs: number | null;
  size: number | null;
  files: string[];
}

export interface LocalExcelEvent extends LocalExcelStatus {
  type: 'status' | 'changed';
}

export async function fetchLocalExcelStatus(): Promise<LocalExcelStatus | null> {
  try {
    const res = await fetch('/api/local-excel/status', { cache: 'no-store' });
    if (!res.ok) return null;
    const ct = res.headers.get('content-type') || '';
    if (!ct.includes('application/json')) return null;
    const data = (await res.json()) as Partial<LocalExcelStatus>;
    if (!data.available) return null;
    return data as LocalExcelStatus;
  } catch {
    return null;
  }
}

export async function uploadLocalExcel(fileName: string, buffer: ArrayBuffer): Promise<LocalExcelStatus> {
  const res = await fetch('/api/local-excel/upload', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/octet-stream',
      'X-File-Name': encodeURIComponent(fileName),
    },
    body: buffer,
  });
  const payload = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error((payload as { error?: string }).error || `Error HTTP ${res.status}`);
  }
  return payload as LocalExcelStatus;
}

export async function downloadLocalExcelFile(fileName?: string): Promise<{
  buffer: ArrayBuffer;
  fileName: string;
  mtimeMs: number | null;
}> {
  const query = fileName ? `?name=${encodeURIComponent(fileName)}` : '';
  const res = await fetch(`/api/local-excel/file${query}`, { cache: 'no-store' });
  if (!res.ok) {
    const payload = await res.json().catch(() => ({}));
    throw new Error((payload as { error?: string }).error || `Error HTTP ${res.status}`);
  }
  const buffer = await res.arrayBuffer();
  const headerName = res.headers.get('x-file-name');
  const resolvedName = headerName ? decodeURIComponent(headerName) : fileName || 'datos.xlsx';
  const mtimeHeader = res.headers.get('x-file-mtime');
  const mtimeMs = mtimeHeader ? Number(mtimeHeader) : null;
  return {
    buffer,
    fileName: resolvedName,
    mtimeMs: mtimeMs !== null && Number.isFinite(mtimeMs) ? mtimeMs : null,
  };
}

export async function openLocalExcelFolder(): Promise<void> {
  const res = await fetch('/api/local-excel/open-folder', { method: 'POST' });
  if (!res.ok) {
    const payload = await res.json().catch(() => ({}));
    throw new Error((payload as { error?: string }).error || `Error HTTP ${res.status}`);
  }
}

export async function openLocalExcelFile(): Promise<void> {
  const res = await fetch('/api/local-excel/open-file', { method: 'POST' });
  if (!res.ok) {
    const payload = await res.json().catch(() => ({}));
    throw new Error((payload as { error?: string }).error || `Error HTTP ${res.status}`);
  }
}

export function subscribeLocalExcelEvents(
  onEvent: (evt: LocalExcelEvent) => void,
  onError?: () => void,
): () => void {
  if (typeof EventSource === 'undefined') return () => {};
  const es = new EventSource('/api/local-excel/events');
  es.onmessage = (e) => {
    try {
      const parsed = JSON.parse(e.data) as LocalExcelEvent;
      if (parsed && parsed.available) onEvent(parsed);
    } catch {
      // ignore malformed keepalive payloads
    }
  };
  es.onerror = () => {
    onError?.();
  };
  return () => es.close();
}
