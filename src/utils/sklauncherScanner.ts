import {
  GameInstance,
  InstalledMod,
  InstanceIconId,
  ModLoader,
  SklauncherImportedItem,
  SklauncherScanResponse,
} from '../types/launcher';

export function parseSkVersionAndLoader(
  rawVersionId: string,
  versionJson?: { id?: string; inheritsFrom?: string; mainClass?: string } | null
): { mcVersion: string; loader: ModLoader; loaderVersion: string } {
  const id = String(versionJson?.id || rawVersionId || '').trim();
  const lower = id.toLowerCase();
  const mainClass = String(versionJson?.mainClass || '').toLowerCase();
  const inheritsFrom = versionJson?.inheritsFrom ? String(versionJson.inheritsFrom).trim() : '';

  if (lower.includes('fabric') || mainClass.includes('fabricmc')) {
    const match = id.match(/fabric-loader-([^-]+)-(.+)$/i);
    const loaderVersion = match ? match[1] : '0.20.1';
    const mcVersion = inheritsFrom || (match ? match[2] : id.replace(/fabric-loader-[^-]+-?/i, '')) || '1.21.4';
    return { mcVersion, loader: 'fabric', loaderVersion };
  }

  if (lower.includes('neoforge') || mainClass.includes('neoforged')) {
    const match = id.match(/neoforge-([0-9a-zA-Z._-]+)/i);
    const loaderVersion = match ? match[1] : '21.1.124-beta';
    const mcVersion = inheritsFrom || '1.21.1';
    return { mcVersion, loader: 'neoforge', loaderVersion };
  }

  if (lower.includes('forge') || mainClass.includes('minecraftforge') || mainClass.includes('cpw.mods')) {
    const dashMatch = id.match(/^([0-9]+\.[0-9]+(?:\.[0-9]+)?)-forge-([0-9.]+)/i);
    const mcVersion = inheritsFrom || (dashMatch ? dashMatch[1] : id.split('-')[0]) || '1.20.1';
    const loaderVersion = dashMatch ? dashMatch[2] : id.replace(/^.*forge-/i, '') || '47.2.0';
    return { mcVersion, loader: 'forge', loaderVersion };
  }

  return {
    mcVersion: inheritsFrom || id || '1.21.4',
    loader: 'vanilla',
    loaderVersion: 'Oficial',
  };
}

function parseRamFromJavaArgs(javaArgs?: string): number | undefined {
  if (!javaArgs) return undefined;
  const gMatch = javaArgs.match(/-Xmx\s*(\d+)\s*G/i);
  if (gMatch) return Math.min(16384, Math.max(1024, parseInt(gMatch[1], 10) * 1024));
  const mMatch = javaArgs.match(/-Xmx\s*(\d+)\s*M/i);
  if (mMatch) return Math.min(16384, Math.max(1024, parseInt(mMatch[1], 10)));
  return undefined;
}

function pickIconForLoader(loader: ModLoader, kind: 'profile' | 'version'): InstanceIconId {
  if (loader === 'fabric') return 'tnt';
  if (loader === 'neoforge') return 'redstone';
  if (loader === 'forge') return 'diamond_sword';
  return kind === 'profile' ? 'grass' : 'crafting';
}

export async function scanSklauncherFileList(files: FileList): Promise<SklauncherScanResponse> {
  const fileMap = new Map<string, File>();
  let rootName = '.minecraft';

  for (let i = 0; i < files.length; i++) {
    const f = files[i];
    const rel = (f.webkitRelativePath || f.name).replace(/\\/g, '/');
    const parts = rel.split('/');
    if (parts.length > 1) {
      rootName = parts[0];
      fileMap.set(parts.slice(1).join('/').toLowerCase(), f);
    } else {
      fileMap.set(rel.toLowerCase(), f);
    }
  }

  const versionJsonMap = new Map<string, { id?: string; inheritsFrom?: string; mainClass?: string }>();
  const globalMods: { name: string; fileName: string; sizeKb?: number }[] = [];
  const dirModsMap = new Map<string, { name: string; fileName: string; sizeKb?: number }[]>();

  let hasSklauncher = false;
  let profilesRaw: Record<string, { name?: string; lastVersionId?: string; gameDir?: string; javaArgs?: string }> = {};

  for (const [pathLower, file] of fileMap.entries()) {
    if (pathLower.includes('sklauncher')) {
      hasSklauncher = true;
    }

    if (pathLower === 'launcher_profiles.json' || pathLower === 'sklauncher/profiles.json') {
      try {
        const parsed = JSON.parse(await file.text());
        if (parsed?.profiles && typeof parsed.profiles === 'object') {
          profilesRaw = { ...profilesRaw, ...parsed.profiles };
        }
        if (parsed?.clientToken || parsed?.selectedProfile || pathLower.includes('sklauncher')) {
          hasSklauncher = true;
        }
      } catch {
        // ignore invalid json
      }
    }

    const verMatch = pathLower.match(/^versions\/([^/]+)\/([^/]+)\.json$/);
    if (verMatch && verMatch[1] === verMatch[2]) {
      try {
        const parsed = JSON.parse(await file.text());
        versionJsonMap.set(verMatch[1], parsed);
      } catch {
        versionJsonMap.set(verMatch[1], { id: verMatch[1] });
      }
    }

    const modMatch = pathLower.match(/^(?:(instances\/[^/]+)\/)?mods\/([^/]+\.jar)$/);
    if (modMatch) {
      const modEntry = {
        name: modMatch[2].replace(/\.jar$/i, ''),
        fileName: modMatch[2],
        sizeKb: Math.max(1, Math.round(file.size / 1024)),
      };
      if (modMatch[1]) {
        const arr = dirModsMap.get(modMatch[1]) || [];
        arr.push(modEntry);
        dirModsMap.set(modMatch[1], arr);
      } else {
        globalMods.push(modEntry);
      }
    }
  }

  const items: SklauncherImportedItem[] = [];
  const coveredVersionIds = new Set<string>();

  for (const [profileKey, prof] of Object.entries(profilesRaw)) {
    const rawVer = String(prof?.lastVersionId || '').trim();
    if (!rawVer || rawVer === 'latest-release' || rawVer === 'latest-snapshot') continue;
    coveredVersionIds.add(rawVer.toLowerCase());
    const vJson =
      versionJsonMap.get(rawVer) ||
      Array.from(versionJsonMap.entries()).find(([k]) => k.toLowerCase() === rawVer.toLowerCase())?.[1] ||
      null;
    const parsed = parseSkVersionAndLoader(rawVer, vJson);
    const profName = String(prof?.name || rawVer).trim() || rawVer;

    let mods: { name: string; fileName: string; sizeKb?: number }[] = [];
    if (prof?.gameDir) {
      const normalized = prof.gameDir.replace(/\\/g, '/').toLowerCase();
      const instHit = Array.from(dirModsMap.entries()).find(([dir]) => normalized.includes(dir));
      if (instHit) mods = instHit[1];
    } else if (parsed.loader !== 'vanilla') {
      mods = globalMods;
    }

    items.push({
      skId: `profile:${profileKey}`,
      name: profName,
      versionId: rawVer,
      mcVersion: parsed.mcVersion,
      loader: parsed.loader,
      loaderVersion: parsed.loaderVersion,
      ramMb: parseRamFromJavaArgs(prof?.javaArgs),
      jvmArgs: prof?.javaArgs,
      gameDir: prof?.gameDir,
      mods,
      kind: 'profile',
    });
  }

  for (const [folderName, vJson] of versionJsonMap.entries()) {
    const id = String(vJson?.id || folderName).trim();
    if (coveredVersionIds.has(id.toLowerCase())) continue;
    const parsed = parseSkVersionAndLoader(id, vJson);
    items.push({
      skId: `version:${id}`,
      name:
        parsed.loader === 'vanilla'
          ? `SKlauncher ${parsed.mcVersion}`
          : `SKlauncher ${parsed.mcVersion} (${parsed.loader})`,
      versionId: id,
      mcVersion: parsed.mcVersion,
      loader: parsed.loader,
      loaderVersion: parsed.loaderVersion,
      mods: parsed.loader !== 'vanilla' ? globalMods : [],
      kind: 'version',
    });
  }

  return {
    ok: true,
    found: items.length > 0 || fileMap.size > 0,
    hasSklauncher: hasSklauncher || Object.keys(profilesRaw).length > 0,
    mcPath: rootName,
    items,
  };
}

export function mergeSklauncherInstances(
  items: SklauncherImportedItem[],
  existing: GameInstance[]
): { merged: GameInstance[]; addedCount: number; updatedCount: number } {
  const next = [...existing];
  let addedCount = 0;
  let updatedCount = 0;

  items.forEach((item, idx) => {
    const existingIdx = next.findIndex(
      (inst) =>
        (inst.skProfileId && inst.skProfileId === item.skId) ||
        (inst.source === 'sklauncher' &&
          inst.skVersionId === item.versionId &&
          inst.name.toLowerCase() === item.name.toLowerCase()) ||
        (inst.mcVersion === item.mcVersion &&
          inst.loader === item.loader &&
          inst.name.toLowerCase() === item.name.toLowerCase())
    );

    const convertedMods: InstalledMod[] = (item.mods || []).map((m, mi) => ({
      id: `sk-mod-${Date.now()}-${idx}-${mi}`,
      name: m.name,
      fileName: m.fileName,
      version: 'SKlauncher',
      author: 'Importado do PC',
      enabled: true,
      source: 'local',
      sizeKb: m.sizeKb || 256,
      description: 'Mod importado automaticamente da pasta do SKlauncher/.minecraft.',
    }));

    if (existingIdx >= 0) {
      const prev = next[existingIdx];
      const mergedMods = [...prev.mods];
      for (const cm of convertedMods) {
        if (!mergedMods.some((pm) => pm.fileName.toLowerCase() === cm.fileName.toLowerCase())) {
          mergedMods.push(cm);
        }
      }
      next[existingIdx] = {
        ...prev,
        source: 'sklauncher',
        skProfileId: item.skId,
        skVersionId: item.versionId,
        skGameDir: item.gameDir || prev.skGameDir,
        mods: mergedMods,
      };
      updatedCount++;
    } else {
      const created: GameInstance = {
        id: `sk-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
        name: item.name,
        mcVersion: item.mcVersion,
        loader: item.loader,
        loaderVersion: item.loaderVersion || (item.loader === 'vanilla' ? 'Oficial' : '0.20.1'),
        iconId: pickIconForLoader(item.loader, item.kind),
        ramMb: item.ramMb || 4096,
        jvmArgs: item.jvmArgs || '-XX:+UseG1GC -XX:+ParallelRefProcEnabled',
        mods: convertedMods,
        playTimeMinutes: 0,
        createdAt: Date.now() - idx * 100,
        source: 'sklauncher',
        skProfileId: item.skId,
        skVersionId: item.versionId,
        skGameDir: item.gameDir,
      };
      next.unshift(created);
      addedCount++;
    }
  });

  return { merged: next, addedCount, updatedCount };
}
