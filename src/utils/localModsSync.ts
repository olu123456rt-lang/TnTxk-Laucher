import { ContentKind, GameInstance, InstalledMod } from '../types/launcher';

export interface ScannedLocalContentItem {
  name: string;
  fileName: string;
  kind: ContentKind;
  enabled: boolean;
  sizeKb: number;
  version?: string;
  author?: string;
  description?: string;
  iconUrl?: string;
  modId?: string;
  sha1?: string;
  originDir?: 'instance' | 'skGameDir' | 'minecraft';
}

export interface ScanInstanceContentResult {
  ok: boolean;
  supported: boolean;
  isRemoteHost?: boolean;
  instanceDir?: string;
  modsDir?: string;
  items: ScannedLocalContentItem[];
  mcFallbackItems: ScannedLocalContentItem[];
  error?: string;
}

export interface DeleteDiskContentResult {
  ok: boolean;
  deleted: boolean;
  deletedPaths?: string[];
  error?: string;
}

export interface HostBridgeFlags {
  isWindowsHost: boolean;
  localExecutorConnected: boolean;
}

/**
 * Matches the exact folder naming logic used by powershellGenerator.ts
 * so the launcher always inspects the real %APPDATA%\.tntxk\instances\<folder> directory.
 */
export function sanitizeInstanceFolderName(name: string): string {
  return name.replace(/[^a-zA-Z0-9_-]+/g, '_').replace(/^_+|_+$/g, '') || 'Instancia';
}

/**
 * Normalizes a mod/pack filename so `sodium.jar` and `sodium.jar.disabled` map to the same entry.
 */
export function normalizeModFileKey(fileName: string): string {
  return fileName.trim().toLowerCase().replace(/\.disabled$/i, '');
}

/**
 * Also builds a loose basename key ignoring `.jar`/`.zip`/`.disabled` for safer catalog matching.
 */
export function normalizeModBaseKey(fileName: string): string {
  return normalizeModFileKey(fileName).replace(/\.(jar|zip|mrpack)$/i, '');
}

function getBridgeBase(flags: HostBridgeFlags): { base: string; mode: 'express' | 'executor' } | null {
  if (flags.isWindowsHost) return { base: '/api', mode: 'express' };
  if (flags.localExecutorConnected) return { base: 'http://127.0.0.1:25595', mode: 'executor' };
  return null;
}

/**
 * Merges real files discovered on disk into `instance.mods`.
 * - Preserves existing catalog metadata (icons, slugs, descriptions) when matched.
 * - Automatically adds newly pasted `.jar` / `.zip` / `.disabled` files along with their embedded JAR icons.
 * - Removes previously auto-detected disk entries (`id.startsWith('disk-')`) if deleted from disk.
 */
export function mergeScannedContentIntoInstance(
  instance: GameInstance,
  scannedItems: ScannedLocalContentItem[]
): {
  updated: GameInstance;
  addedCount: number;
  updatedCount: number;
  removedCount: number;
  changed: boolean;
} {
  const existingMods = [...instance.mods];
  const byExactKey = new Map<string, number>();
  const matchedIndices = new Set<number>();

  existingMods.forEach((mod, idx) => {
    const key = `${mod.kind || 'mod'}::${normalizeModFileKey(mod.fileName)}`;
    byExactKey.set(key, idx);
    const looseKey = `*::${normalizeModFileKey(mod.fileName)}`;
    if (!byExactKey.has(looseKey)) byExactKey.set(looseKey, idx);
  });

  let addedCount = 0;
  let updatedCount = 0;
  let removedCount = 0;

  const newAdditions: InstalledMod[] = [];
  const seenDiskKeys = new Set<string>();

  for (const item of scannedItems) {
    const normFile = normalizeModFileKey(item.fileName);
    const kind = item.kind || 'mod';
    const dedupeKey = `${kind}::${normFile}`;
    if (seenDiskKeys.has(dedupeKey)) continue;
    seenDiskKeys.add(dedupeKey);

    const exactIdx = byExactKey.get(dedupeKey) ?? byExactKey.get(`*::${normFile}`);

    if (exactIdx !== undefined) {
      matchedIndices.add(exactIdx);
      const prev = existingMods[exactIdx];
      const nextFileName = item.fileName;
      const nextEnabled = item.enabled;
      const nextSizeKb = item.sizeKb || prev.sizeKb;
      const nextKind = prev.kind || kind;
      const nextName =
        prev.source === 'local' && item.name && prev.name === normalizeModBaseKey(prev.fileName)
          ? item.name
          : prev.name;
      const nextVersion =
        prev.source === 'local' && item.version && (!prev.version || prev.version === instance.mcVersion)
          ? item.version
          : prev.version;
      const nextAuthor =
        prev.source === 'local' &&
        item.author &&
        (!prev.author || prev.author === 'Arquivo local' || prev.author === 'Pasta local')
          ? item.author
          : prev.author;
      const nextDesc =
        prev.source === 'local' &&
        item.description &&
        (!prev.description || prev.description.startsWith('Detectado na pasta') || prev.description.startsWith('Mod detectado'))
          ? item.description
          : prev.description;
      const nextIconUrl = prev.iconUrl || item.iconUrl || undefined;
      const nextSlug = prev.slug || item.modId || undefined;

      if (
        prev.fileName !== nextFileName ||
        prev.enabled !== nextEnabled ||
        prev.sizeKb !== nextSizeKb ||
        prev.kind !== nextKind ||
        prev.name !== nextName ||
        prev.version !== nextVersion ||
        prev.author !== nextAuthor ||
        prev.description !== nextDesc ||
        prev.iconUrl !== nextIconUrl ||
        prev.slug !== nextSlug
      ) {
        existingMods[exactIdx] = {
          ...prev,
          fileName: nextFileName,
          enabled: nextEnabled,
          sizeKb: nextSizeKb,
          kind: nextKind,
          name: nextName,
          version: nextVersion,
          author: nextAuthor,
          description: nextDesc,
          iconUrl: nextIconUrl,
          slug: nextSlug,
        };
        updatedCount += 1;
      }
      continue;
    }

    const safeId = normFile.replace(/[^a-z0-9._-]+/g, '-');
    const cleanFallbackName = item.fileName.replace(/\.disabled$/i, '').replace(/\.(jar|zip|mrpack)$/i, '');
    const kindLabel =
      kind === 'shader'
        ? 'Shader'
        : kind === 'resourcepack'
          ? 'Pacote de recursos'
          : kind === 'datapack'
            ? 'Pacote de dados'
            : 'Mod';

    newAdditions.push({
      id: `disk-${kind}-${safeId}`,
      name: (item.name || '').trim() || cleanFallbackName,
      fileName: item.fileName,
      version: (item.version || '').trim() || instance.mcVersion,
      author: (item.author || '').trim() || 'Pasta local',
      enabled: item.enabled,
      source: 'local',
      sizeKb: Math.max(1, item.sizeKb || 1),
      description:
        (item.description || '').trim() ||
        `${kindLabel} detectado automaticamente na pasta (${item.fileName}).`,
      kind,
      slug: item.modId || undefined,
      iconUrl: item.iconUrl || undefined,
    });
    addedCount += 1;
  }

  const cleanedExisting = existingMods.filter((mod, idx) => {
    if (mod.id.startsWith('disk-') && !matchedIndices.has(idx)) {
      removedCount += 1;
      return false;
    }
    return true;
  });

  const changed = addedCount > 0 || updatedCount > 0 || removedCount > 0;
  return {
    updated: changed
      ? {
          ...instance,
          mods: [...newAdditions, ...cleanedExisting],
        }
      : instance,
    addedCount,
    updatedCount,
    removedCount,
    changed,
  };
}

/**
 * Looks up official mod icons/covers on Modrinth (by SHA-1 hash first, then by title/slug fallback)
 * for local mods that didn't carry an embedded PNG icon inside their JAR.
 */
export async function lookupMissingModIcons(
  mods: Array<{ fileName: string; name: string; sha1?: string; modId?: string; iconUrl?: string; kind?: ContentKind }>
): Promise<Record<string, { iconUrl?: string; title?: string; description?: string; slug?: string }>> {
  const candidates = mods.filter((m) => !m.iconUrl && (m.kind || 'mod') === 'mod').slice(0, 50);
  if (candidates.length === 0) return {};

  try {
    const resp = await fetch('/api/mods/lookup-icons', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        items: candidates.map((c) => ({
          fileName: c.fileName,
          name: c.name,
          sha1: c.sha1 || '',
          modId: c.modId || '',
        })),
      }),
    });
    if (!resp.ok) return {};
    const data = await resp.json();
    return data?.results && typeof data.results === 'object' ? data.results : {};
  } catch {
    return {};
  }
}

export async function scanInstanceContentFromHost(
  instance: GameInstance,
  flags: HostBridgeFlags
): Promise<ScanInstanceContentResult> {
  const bridge = getBridgeBase(flags);
  if (!bridge) {
    return {
      ok: false,
      supported: false,
      items: [],
      mcFallbackItems: [],
      error: 'Conector Windows desconectado.',
    };
  }

  const safeName = sanitizeInstanceFolderName(instance.name);
  const params = new URLSearchParams({ instanceName: safeName });
  if (instance.skGameDir) params.set('skGameDir', instance.skGameDir);

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 12000);
    const resp = await fetch(`${bridge.base}/instance/content/scan?${params.toString()}`, {
      cache: 'no-store',
      signal: controller.signal,
    });
    clearTimeout(timer);

    if (resp.status === 404) {
      return {
        ok: false,
        supported: false,
        items: [],
        mcFallbackItems: [],
        error: 'Seu conector local é antigo e ainda não tem leitura automática de mods.',
      };
    }

    if (!resp.ok) {
      return {
        ok: false,
        supported: true,
        items: [],
        mcFallbackItems: [],
        error: `Falha ao ler a pasta da instância (HTTP ${resp.status}).`,
      };
    }

    const data = await resp.json();
    if (!data?.ok) {
      return {
        ok: false,
        supported: true,
        items: [],
        mcFallbackItems: [],
        error: data?.error || 'Não foi possível ler a pasta local.',
      };
    }

    if (data.isRemoteHost) {
      return {
        ok: true,
        supported: false,
        isRemoteHost: true,
        items: [],
        mcFallbackItems: [],
      };
    }

    return {
      ok: true,
      supported: true,
      instanceDir: data.instanceDir,
      modsDir: data.modsDir,
      items: Array.isArray(data.items) ? data.items : [],
      mcFallbackItems: Array.isArray(data.mcFallbackItems) ? data.mcFallbackItems : [],
    };
  } catch {
    return {
      ok: false,
      supported: true,
      items: [],
      mcFallbackItems: [],
      error: 'Não foi possível conectar à pasta local do Windows agora.',
    };
  }
}

export async function toggleInstanceContentOnHost(
  instance: GameInstance,
  fileName: string,
  kind: ContentKind,
  enabled: boolean,
  flags: HostBridgeFlags
): Promise<{ ok: boolean; fileName?: string }> {
  const bridge = getBridgeBase(flags);
  if (!bridge) return { ok: false };
  try {
    const resp = await fetch(`${bridge.base}/instance/content/toggle`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        instanceName: sanitizeInstanceFolderName(instance.name),
        skGameDir: instance.skGameDir || '',
        kind,
        fileName,
        enabled,
      }),
    });
    if (!resp.ok) return { ok: false };
    const data = await resp.json();
    return { ok: Boolean(data?.ok), fileName: data?.fileName };
  } catch {
    return { ok: false };
  }
}

export async function deleteInstanceContentOnHost(
  instance: GameInstance,
  fileName: string,
  kind: ContentKind,
  flags: HostBridgeFlags
): Promise<DeleteDiskContentResult> {
  const bridge = getBridgeBase(flags);
  if (!bridge) return { ok: false, deleted: false, error: 'Conector Windows desconectado.' };
  try {
    const resp = await fetch(`${bridge.base}/instance/content/delete`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        instanceName: sanitizeInstanceFolderName(instance.name),
        rawInstanceName: instance.name,
        skGameDir: instance.skGameDir || '',
        kind,
        fileName,
      }),
    });
    if (!resp.ok) {
      return { ok: false, deleted: false, error: `Falha ao apagar no Windows (HTTP ${resp.status}).` };
    }
    const data = await resp.json();
    return {
      ok: Boolean(data?.ok),
      deleted: Boolean(data?.deleted ?? data?.ok),
      deletedPaths: Array.isArray(data?.deletedPaths) ? data.deletedPaths : [],
      error: data?.error || undefined,
    };
  } catch {
    return { ok: false, deleted: false, error: 'Erro ao comunicar com o conector do Windows.' };
  }
}

export async function importMcModsToInstanceOnHost(
  instance: GameInstance,
  fileNames: string[],
  flags: HostBridgeFlags
): Promise<boolean> {
  const bridge = getBridgeBase(flags);
  if (!bridge || fileNames.length === 0) return false;
  try {
    const resp = await fetch(`${bridge.base}/instance/content/import-from-mc`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        instanceName: sanitizeInstanceFolderName(instance.name),
        fileNames,
      }),
    });
    if (!resp.ok) return false;
    const data = await resp.json();
    return Boolean(data?.ok);
  } catch {
    return false;
  }
}

export interface DeleteInstanceFolderResult {
  ok: boolean;
  deleted: boolean;
  deletedPaths?: string[];
  error?: string;
}

export async function deleteInstanceFolderOnHost(
  instance: GameInstance,
  flags: HostBridgeFlags
): Promise<DeleteInstanceFolderResult> {
  const bridge = getBridgeBase(flags);
  if (!bridge) {
    return { ok: false, deleted: false, error: 'Conector Windows desconectado.' };
  }
  try {
    const resp = await fetch(`${bridge.base}/instance/delete-folder`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        instanceName: sanitizeInstanceFolderName(instance.name),
        rawInstanceName: instance.name,
      }),
    });
    if (resp.status === 404) {
      return {
        ok: false,
        deleted: false,
        error: 'Seu conector Windows está desatualizado e ainda não apaga a pasta da instância.',
      };
    }
    if (!resp.ok) {
      return { ok: false, deleted: false, error: `Falha ao apagar pasta (HTTP ${resp.status}).` };
    }
    const data = await resp.json();
    return {
      ok: Boolean(data?.ok),
      deleted: Boolean(data?.deleted ?? data?.ok),
      deletedPaths: Array.isArray(data?.deletedPaths) ? data.deletedPaths : [],
      error: data?.error || undefined,
    };
  } catch {
    return { ok: false, deleted: false, error: 'Erro ao comunicar com o conector do Windows.' };
  }
}

export async function openInstanceFolderOnHost(
  instance: GameInstance,
  subfolder: 'root' | 'mods' | 'resourcepacks' | 'shaderpacks' | 'datapacks' | 'saves' | 'screenshots',
  flags: HostBridgeFlags
): Promise<boolean> {
  const bridge = getBridgeBase(flags);
  if (!bridge) return false;
  try {
    const resp = await fetch(`${bridge.base}/instance/content/open-folder`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        instanceName: sanitizeInstanceFolderName(instance.name),
        skGameDir: instance.skGameDir || '',
        subfolder,
      }),
    });
    if (!resp.ok) return false;
    const data = await resp.json();
    return Boolean(data?.ok);
  } catch {
    return false;
  }
}
