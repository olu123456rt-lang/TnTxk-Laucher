import { GameInstance } from '../types/launcher';

export interface ImportMrpackResult {
  instance: GameInstance;
  source: 'tntxk' | 'mrpack';
  stats: {
    totalMods: number;
    restoredSettings: boolean;
    hasCustomIcon: boolean;
  };
}

export interface ExportMrpackResult {
  fileName: string;
  resolvedDownloadsCount: number;
  totalModsCount: number;
}

const MAX_MRPACK_BYTES = 6 * 1024 * 1024; // 6 MB

function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const res = typeof reader.result === 'string' ? reader.result : '';
      const commaIdx = res.indexOf(',');
      resolve(commaIdx >= 0 ? res.slice(commaIdx + 1) : res);
    };
    reader.onerror = () => reject(new Error('Falha ao ler o arquivo selecionado.'));
    reader.readAsDataURL(file);
  });
}

function buildDownloadFileName(instanceName: string): string {
  const safeSlug =
    instanceName
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'instancia';
  return `TnTxk-${safeSlug}.mrpack`;
}

export async function exportInstanceAsMrpack(instance: GameInstance): Promise<ExportMrpackResult> {
  const resp = await fetch('/api/instances/export-mrpack', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ instance }),
  });

  if (!resp.ok) {
    const errPayload = await resp.json().catch(() => null);
    throw new Error(errPayload?.error || 'Não foi possível exportar a instância agora.');
  }

  const resolvedHeader = Number(resp.headers.get('X-TnTxk-Resolved-Files') || '0');
  const blob = await resp.blob();
  const fileName = buildDownloadFileName(instance.name);
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1500);

  return {
    fileName,
    resolvedDownloadsCount: Number.isFinite(resolvedHeader) ? resolvedHeader : 0,
    totalModsCount: instance.mods.length,
  };
}

export async function importInstanceFromMrpackFile(file: File): Promise<ImportMrpackResult> {
  if (!/\.(mrpack|zip)$/i.test(file.name)) {
    throw new Error('Selecione um arquivo válido .mrpack (ou .zip compatível com Modrinth).');
  }
  if (file.size > MAX_MRPACK_BYTES) {
    throw new Error('Arquivo muito grande (limite de 6 MB para pacotes .mrpack).');
  }
  if (file.size === 0) {
    throw new Error('O arquivo selecionado está vazio.');
  }

  const base64 = await fileToBase64(file);
  const resp = await fetch('/api/instances/import-mrpack', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      fileName: file.name,
      base64,
    }),
  });

  const payload = await resp.json().catch(() => null);
  if (!resp.ok || !payload?.ok || !payload?.instance) {
    throw new Error(payload?.error || 'Não foi possível ler este arquivo .mrpack.');
  }

  const raw = payload.instance as GameInstance;
  const now = Date.now();
  const uniqueId = `inst-${now}-${Math.random().toString(36).slice(2, 7)}`;

  return {
    instance: {
      ...raw,
      id: uniqueId,
      createdAt: now,
      lastPlayedAt: undefined,
      playTimeMinutes: 0,
      source: 'tntxk',
    },
    source: payload.source === 'tntxk' ? 'tntxk' : 'mrpack',
    stats: {
      totalMods: Number(payload.stats?.totalMods ?? raw.mods.length),
      restoredSettings: Boolean(payload.stats?.restoredSettings),
      hasCustomIcon: Boolean(payload.stats?.hasCustomIcon),
    },
  };
}
