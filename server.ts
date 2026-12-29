import express from 'express';
import crypto from 'crypto';
import fs from 'fs';
import os from 'os';
import path from 'path';
import zlib from 'zlib';
import { spawn } from 'child_process';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

interface MojangVersion {
  id: string;
  type: 'release' | 'snapshot' | 'old_beta' | 'old_alpha';
  releaseTime: string;
}

const FALLBACK_VERSIONS: MojangVersion[] = [
  { id: '1.21.11', type: 'release', releaseTime: '2025-12-09T12:23:30+00:00' },
  { id: '1.21.10', type: 'release', releaseTime: '2025-10-07T12:00:00+00:00' },
  { id: '1.21.8', type: 'release', releaseTime: '2025-07-17T12:00:00+00:00' },
  { id: '1.21.7', type: 'release', releaseTime: '2025-06-30T12:00:00+00:00' },
  { id: '1.21.6', type: 'release', releaseTime: '2025-06-17T12:00:00+00:00' },
  { id: '1.21.5', type: 'release', releaseTime: '2025-03-25T12:00:00+00:00' },
  { id: '1.21.4', type: 'release', releaseTime: '2024-12-03T12:00:00+00:00' },
  { id: '1.21.3', type: 'release', releaseTime: '2024-10-23T12:00:00+00:00' },
  { id: '1.21.1', type: 'release', releaseTime: '2024-08-08T12:00:00+00:00' },
  { id: '1.21', type: 'release', releaseTime: '2024-06-13T12:00:00+00:00' },
  { id: '1.20.6', type: 'release', releaseTime: '2024-04-29T12:00:00+00:00' },
  { id: '1.20.4', type: 'release', releaseTime: '2023-12-07T12:00:00+00:00' },
  { id: '1.20.2', type: 'release', releaseTime: '2023-09-21T12:00:00+00:00' },
  { id: '1.20.1', type: 'release', releaseTime: '2023-06-12T12:00:00+00:00' },
  { id: '1.19.4', type: 'release', releaseTime: '2023-03-14T12:00:00+00:00' },
  { id: '1.19.2', type: 'release', releaseTime: '2022-08-05T12:00:00+00:00' },
  { id: '1.18.2', type: 'release', releaseTime: '2022-02-28T12:00:00+00:00' },
  { id: '1.17.1', type: 'release', releaseTime: '2021-07-06T12:00:00+00:00' },
  { id: '1.16.5', type: 'release', releaseTime: '2021-01-15T12:00:00+00:00' },
  { id: '1.15.2', type: 'release', releaseTime: '2020-01-21T12:00:00+00:00' },
  { id: '1.14.4', type: 'release', releaseTime: '2019-07-19T12:00:00+00:00' },
  { id: '1.13.2', type: 'release', releaseTime: '2018-10-22T12:00:00+00:00' },
  { id: '1.12.2', type: 'release', releaseTime: '2017-09-18T12:00:00+00:00' },
  { id: '1.11.2', type: 'release', releaseTime: '2016-12-21T12:00:00+00:00' },
  { id: '1.10.2', type: 'release', releaseTime: '2016-06-23T12:00:00+00:00' },
  { id: '1.9.4', type: 'release', releaseTime: '2016-05-10T12:00:00+00:00' },
  { id: '1.8.9', type: 'release', releaseTime: '2015-12-09T12:00:00+00:00' },
  { id: '1.7.10', type: 'release', releaseTime: '2014-06-26T12:00:00+00:00' },
  { id: '1.6.4', type: 'release', releaseTime: '2013-09-19T12:00:00+00:00' },
  { id: '1.5.2', type: 'release', releaseTime: '2013-05-02T12:00:00+00:00' },
  { id: '1.4.7', type: 'release', releaseTime: '2013-01-09T12:00:00+00:00' },
  { id: '1.2.5', type: 'release', releaseTime: '2012-04-04T12:00:00+00:00' },
  { id: '1.0', type: 'release', releaseTime: '2011-11-18T12:00:00+00:00' },
  { id: '25w14craftmine', type: 'snapshot', releaseTime: '2025-04-01T12:00:00+00:00' },
  { id: '25w10a', type: 'snapshot', releaseTime: '2025-03-05T12:00:00+00:00' },
  { id: '24w45a', type: 'snapshot', releaseTime: '2024-11-06T12:00:00+00:00' },
  { id: '24w14potato', type: 'snapshot', releaseTime: '2024-04-01T12:00:00+00:00' },
  { id: 'b1.7.3', type: 'old_beta', releaseTime: '2011-07-08T12:00:00+00:00' },
  { id: 'b1.3_01', type: 'old_beta', releaseTime: '2011-02-23T12:00:00+00:00' },
  { id: 'a1.2.6', type: 'old_alpha', releaseTime: '2010-12-03T12:00:00+00:00' },
  { id: 'rd-132211', type: 'old_alpha', releaseTime: '2009-05-13T20:11:00+00:00' },
];

interface CachedVersions {
  latest: { release: string; snapshot: string };
  versions: MojangVersion[];
  source: 'mojang' | 'fallback';
  fetchedAt: number;
}

let cachedVersions: CachedVersions | null = null;
let cachedForgeData: { promos: Record<string, string>; allCoords: string[]; fetchedAt: number } | null = null;
let cachedNeoForgeData: { versions: string[]; fetchedAt: number } | null = null;

async function getRealForgeData() {
  const now = Date.now();
  if (cachedForgeData && now - cachedForgeData.fetchedAt < 1000 * 60 * 30) {
    return cachedForgeData;
  }
  const [promosRes, metaRes] = await Promise.all([
    fetch('https://files.minecraftforge.net/net/minecraftforge/forge/promotions_slim.json', {
      signal: AbortSignal.timeout(5000),
    }),
    fetch('https://maven.minecraftforge.net/net/minecraftforge/forge/maven-metadata.xml', {
      signal: AbortSignal.timeout(5000),
    }),
  ]);
  const promosJson = promosRes.ok ? await promosRes.json() : { promos: {} };
  const metaXml = metaRes.ok ? await metaRes.text() : '';
  const allCoords = Array.from(metaXml.matchAll(/<version>([^<]+)<\/version>/g)).map((m) => m[1]);
  cachedForgeData = {
    promos: promosJson?.promos || {},
    allCoords,
    fetchedAt: now,
  };
  return cachedForgeData;
}

async function getRealNeoForgeVersions() {
  const now = Date.now();
  if (cachedNeoForgeData && now - cachedNeoForgeData.fetchedAt < 1000 * 60 * 30) {
    return cachedNeoForgeData.versions;
  }
  const res = await fetch('https://maven.neoforged.net/releases/net/neoforged/neoforge/maven-metadata.xml', {
    signal: AbortSignal.timeout(5000),
  });
  const xml = res.ok ? await res.text() : '';
  const versions = Array.from(xml.matchAll(/<version>([^<]+)<\/version>/g)).map((m) => m[1]);
  cachedNeoForgeData = { versions, fetchedAt: now };
  return versions;
}

function getWindowsTntxkRoot(): string {
  const appData = process.env.APPDATA || path.join(os.homedir(), 'AppData', 'Roaming');
  return path.join(appData, '.tntxk');
}

function findInstalledJavaOnDisk(runtimeRoot: string): number[] {
  const candidates = [8, 16, 17, 21, 25];
  const installed: number[] = [];
  for (const ver of candidates) {
    const dir = path.join(runtimeRoot, `java-${ver}`);
    if (fs.existsSync(dir)) {
      installed.push(ver);
    }
  }
  return installed;
}

function parseSkVer(rawId: string, verJson?: { id?: string; inheritsFrom?: string; mainClass?: string } | null) {
  const id = String(verJson?.id || rawId || '').trim();
  const lower = id.toLowerCase();
  const mc = String(verJson?.mainClass || '').toLowerCase();
  const inh = verJson?.inheritsFrom ? String(verJson.inheritsFrom).trim() : '';

  if (lower.includes('fabric') || mc.includes('fabricmc')) {
    const m = id.match(/fabric-loader-([^-]+)-(.+)$/i);
    return { mcVersion: inh || (m ? m[2] : '1.21.4'), loader: 'fabric', loaderVersion: m ? m[1] : '0.20.1' };
  }
  if (lower.includes('neoforge') || mc.includes('neoforged')) {
    const m = id.match(/neoforge-([0-9a-zA-Z._-]+)/i);
    return { mcVersion: inh || '1.21.1', loader: 'neoforge', loaderVersion: m ? m[1] : '21.1.124-beta' };
  }
  if (lower.includes('forge') || mc.includes('minecraftforge') || mc.includes('cpw.mods')) {
    const m = id.match(/^([0-9]+\.[0-9]+(?:\.[0-9]+)?)-forge-([0-9.]+)/i);
    return { mcVersion: inh || (m ? m[1] : '1.20.1'), loader: 'forge', loaderVersion: m ? m[2] : '47.2.0' };
  }
  return { mcVersion: inh || id || '1.21.4', loader: 'vanilla', loaderVersion: 'Oficial' };
}

function readModsInDir(dirPath: string) {
  if (!fs.existsSync(dirPath)) return [];
  try {
    return fs
      .readdirSync(dirPath)
      .filter((f) => f.toLowerCase().endsWith('.jar'))
      .map((f) => {
        const st = fs.statSync(path.join(dirPath, f));
        return { name: f.replace(/\.jar$/i, ''), fileName: f, sizeKb: Math.max(1, Math.round(st.size / 1024)) };
      });
  } catch {
    return [];
  }
}

function scanSklauncherOnDisk() {
  const appData = process.env.APPDATA || path.join(os.homedir(), 'AppData', 'Roaming');
  const mcDir = path.join(appData, '.minecraft');
  if (!fs.existsSync(mcDir)) {
    return { ok: true, found: false, hasSklauncher: false, mcPath: mcDir, items: [] };
  }

  let hasSklauncher = fs.existsSync(path.join(mcDir, 'sklauncher')) || fs.existsSync(path.join(appData, '.sklauncher'));
  const versionsDir = path.join(mcDir, 'versions');
  const versionMap = new Map<string, { id?: string; inheritsFrom?: string; mainClass?: string }>();

  if (fs.existsSync(versionsDir)) {
    for (const entry of fs.readdirSync(versionsDir, { withFileTypes: true })) {
      if (!entry.isDirectory()) continue;
      const jsonPath = path.join(versionsDir, entry.name, `${entry.name}.json`);
      if (fs.existsSync(jsonPath)) {
        try {
          versionMap.set(entry.name, JSON.parse(fs.readFileSync(jsonPath, 'utf8')));
        } catch {
          versionMap.set(entry.name, { id: entry.name });
        }
      } else if (fs.existsSync(path.join(versionsDir, entry.name, `${entry.name}.jar`))) {
        versionMap.set(entry.name, { id: entry.name });
      }
    }
  }

  const globalMods = readModsInDir(path.join(mcDir, 'mods'));
  let profiles: Record<string, { name?: string; lastVersionId?: string; gameDir?: string; javaArgs?: string }> = {};

  for (const cand of [path.join(mcDir, 'launcher_profiles.json'), path.join(mcDir, 'sklauncher', 'profiles.json')]) {
    if (fs.existsSync(cand)) {
      try {
        const data = JSON.parse(fs.readFileSync(cand, 'utf8'));
        if (data?.profiles && typeof data.profiles === 'object') {
          profiles = { ...profiles, ...data.profiles };
        }
        if (cand.includes('sklauncher') || data?.selectedProfile) hasSklauncher = true;
      } catch {
        // ignore
      }
    }
  }

  const items: Array<Record<string, unknown>> = [];
  const covered = new Set<string>();

  for (const [k, prof] of Object.entries(profiles)) {
    const rawVer = String(prof?.lastVersionId || '').trim();
    if (!rawVer || rawVer === 'latest-release' || rawVer === 'latest-snapshot') continue;
    covered.add(rawVer.toLowerCase());
    const vJson = versionMap.get(rawVer) || null;
    const parsed = parseSkVer(rawVer, vJson);
    const modList = prof?.gameDir ? readModsInDir(path.join(prof.gameDir, 'mods')) : parsed.loader !== 'vanilla' ? globalMods : [];
    items.push({
      skId: `profile:${k}`,
      name: String(prof?.name || rawVer).trim() || rawVer,
      versionId: rawVer,
      mcVersion: parsed.mcVersion,
      loader: parsed.loader,
      loaderVersion: parsed.loaderVersion,
      jvmArgs: prof?.javaArgs,
      gameDir: prof?.gameDir,
      mods: modList,
      kind: 'profile',
    });
  }

  for (const [verId, vJson] of versionMap.entries()) {
    const id = String(vJson?.id || verId).trim();
    if (covered.has(id.toLowerCase())) continue;
    const parsed = parseSkVer(id, vJson);
    items.push({
      skId: `version:${id}`,
      name: parsed.loader === 'vanilla' ? `SKlauncher ${parsed.mcVersion}` : `SKlauncher ${parsed.mcVersion} (${parsed.loader})`,
      versionId: id,
      mcVersion: parsed.mcVersion,
      loader: parsed.loader,
      loaderVersion: parsed.loaderVersion,
      mods: parsed.loader !== 'vanilla' ? globalMods : [],
      kind: 'version',
    });
  }

  return { ok: true, found: items.length > 0, hasSklauncher, mcPath: mcDir, items };
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '15mb' }));

  const getPublicOrigin = (req: express.Request): string => {
    if (process.env.APP_URL) return String(process.env.APP_URL).replace(/\/+$/, '');
    const proto = String(req.headers['x-forwarded-proto'] || req.protocol || 'https').split(',')[0].trim();
    const host = String(req.headers['x-forwarded-host'] || req.headers.host || '127.0.0.1:3000').split(',')[0].trim();
    return `${proto}://${host}`;
  };

  app.get('/robots.txt', (req, res) => {
    const origin = getPublicOrigin(req);
    res.type('text/plain').send(`User-agent: *\nAllow: /\nSitemap: ${origin}/sitemap.xml\n`);
  });

  app.get(['/google2f027a4ec493e290.html', '/download/google2f027a4ec493e290.html'], (_req, res) => {
    res.type('text/html').send('google-site-verification: google2f027a4ec493e290.html');
  });

  app.get(['/sitemap.xml', '/download/sitemap.xml'], (req, res) => {
    const origin = getPublicOrigin(req);
    const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url>
    <loc>${origin}/</loc>
    <changefreq>weekly</changefreq>
    <priority>1.0</priority>
  </url>
  <url>
    <loc>${origin}/download</loc>
    <changefreq>weekly</changefreq>
    <priority>0.9</priority>
  </url>
</urlset>`;
    res.type('application/xml').send(xml);
  });

  app.get('/api/app/version', (_req, res) => {
    const candidates = [
      path.resolve(__dirname, 'public', 'version.json'),
      path.resolve(__dirname, 'dist', 'version.json'),
    ];
    for (const filePath of candidates) {
      if (fs.existsSync(filePath)) {
        try {
          const parsed = JSON.parse(fs.readFileSync(filePath, 'utf-8'));
          res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, max-age=0');
          return res.json(parsed);
        } catch {
          // fall through to next candidate
        }
      }
    }
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, max-age=0');
    return res.json({
      version: '2.3.32',
      releasedAt: '29/12/2026',
      title: 'TnTxk Launcher v2.3.32 — Download Direto de TnTxkLauncher-2.3.32-setup.exe',
      summary: 'Agora o site baixa o instalador real TnTxkLauncher-2.3.32-setup.exe direto em 1 clique, sem mandar para o GitHub.',
      highlights: [
        'Instalador real Windows compilado e baixado diretamente pelo site.',
        'Assistente completo em português, barra de carregamento e pergunta final para abrir o launcher.',
        'Motor interno embutido sem precisar de TnTxk-Executor.bat separado.',
      ],
      history: [],
    });
  });

  // Global Minecraft Servers Directory (1,500+ real verified servers via LunarClient/ServerMappings CDN)
  interface CachedGlobalServer {
    id: string;
    name: string;
    address: string;
    description: string;
    primaryVersion: string;
    versionRange: string;
    minecraftVersions: string[];
    primaryRegion: string;
    regions: string[];
    languages: string[];
    primaryGameType: string;
    gameTypes: string[];
    crossplay: boolean;
    logoUrl: string;
    bannerUrl: string;
    primaryColor: string;
    website?: string;
    discord?: string;
  }

  let serverDirectoryCache: { fetchedAt: number; servers: CachedGlobalServer[] } | null = null;
  const liveStatusCache = new Map<string, { fetchedAt: number; data: Record<string, unknown> }>();

  const formatVersionRange = (versions: string[], primaryVersion?: string): string => {
    const clean = versions.filter(Boolean);
    if (clean.length === 0) return primaryVersion || 'Qualquer';
    const parseSem = (v: string) =>
      v
        .replace(/\*/g, '0')
        .split('.')
        .map((n) => parseInt(n, 10) || 0);
    const sorted = [...clean].sort((a, b) => {
      const pa = parseSem(a);
      const pb = parseSem(b);
      for (let i = 0; i < 3; i += 1) {
        if ((pa[i] ?? 0) !== (pb[i] ?? 0)) return (pa[i] ?? 0) - (pb[i] ?? 0);
      }
      return 0;
    });
    const first = sorted[0].replace(/\.\*$/, '');
    const last = sorted[sorted.length - 1].replace(/\.\*$/, '');
    return first === last ? first : `${first} – ${last}`;
  };

  const getGlobalServersDirectory = async (): Promise<CachedGlobalServer[]> => {
    const now = Date.now();
    if (serverDirectoryCache && now - serverDirectoryCache.fetchedAt < 30 * 60 * 1000) {
      return serverDirectoryCache.servers;
    }
    const resp = await fetch('https://servermappings.lunarclientcdn.com/servers.json', {
      signal: AbortSignal.timeout(12000),
      headers: { 'User-Agent': 'TnTxk-Launcher/2.3.0' },
    });
    if (!resp.ok) {
      if (serverDirectoryCache) return serverDirectoryCache.servers;
      throw new Error(`HTTP ${resp.status}`);
    }
    const raw = (await resp.json()) as Array<Record<string, any>>;
    const normalized: CachedGlobalServer[] = raw
      .filter((s) => s && !s.inactive && typeof s.primaryAddress === 'string' && s.primaryAddress.trim())
      .map((s) => {
        const versions = Array.isArray(s.minecraftVersions) ? (s.minecraftVersions as string[]) : [];
        const localizedDesc =
          s.localizedDescriptions?.['pt-BR'] ||
          s.localizedDescriptions?.['pt-PT'] ||
          s.description ||
          '';
        const regions = Array.isArray(s.regions)
          ? (s.regions as string[])
          : s.primaryRegion
            ? [String(s.primaryRegion)]
            : [];
        const languages = Array.isArray(s.languages)
          ? (s.languages as string[])
          : s.primaryLanguage
            ? [String(s.primaryLanguage)]
            : [];
        const gameTypes = Array.isArray(s.gameTypes) ? (s.gameTypes as string[]) : [];
        const images = (s.images || {}) as Record<string, string>;
        const primaryRegion = String(s.primaryRegion || regions[0] || 'GLOBAL');
        return {
          id: String(s.id || s.primaryAddress),
          name: String(s.name || s.primaryAddress),
          address: String(s.primaryAddress).trim(),
          description: String(localizedDesc).trim(),
          primaryVersion: String(s.primaryMinecraftVersion || versions[0] || ''),
          versionRange: formatVersionRange(versions, s.primaryMinecraftVersion),
          minecraftVersions: versions,
          primaryRegion,
          regions,
          languages,
          primaryGameType: String(s.primaryGameType || gameTypes[0] || ''),
          gameTypes,
          crossplay: Boolean(s.crossplay),
          logoUrl: String(images['logo-128'] || images['logo-256'] || images.logo || ''),
          bannerUrl: String(images['background-480'] || images['background-720'] || images.background || ''),
          primaryColor: String(s.primaryColor || '#7C6CF0'),
          website: typeof s.website === 'string' && s.website.startsWith('http') ? s.website : undefined,
          discord:
            typeof s.socials?.discord === 'string' && s.socials.discord.startsWith('http')
              ? s.socials.discord
              : undefined,
        };
      });

    // Prioritize servers with BR/PT language, banners & popular modes so the first page shines
    normalized.sort((a, b) => {
      const aPt = a.languages.includes('pt-BR') || a.languages.includes('pt-PT') ? 1 : 0;
      const bPt = b.languages.includes('pt-BR') || b.languages.includes('pt-PT') ? 1 : 0;
      if (aPt !== bPt) return bPt - aPt;
      const aRich = (a.bannerUrl ? 2 : 0) + (a.logoUrl ? 1 : 0);
      const bRich = (b.bannerUrl ? 2 : 0) + (b.logoUrl ? 1 : 0);
      if (aRich !== bRich) return bRich - aRich;
      return a.name.localeCompare(b.name);
    });

    serverDirectoryCache = { fetchedAt: now, servers: normalized };
    return normalized;
  };

  app.get('/api/servers/directory', async (req, res) => {
    try {
      const all = await getGlobalServersDirectory();
      const q = String(req.query.q || '').trim().toLowerCase();
      const region = String(req.query.region || 'ALL').trim().toUpperCase();
      const gameType = String(req.query.gameType || 'ALL').trim();
      const version = String(req.query.version || '').trim().toLowerCase();
      const crossplay = String(req.query.crossplay || '') === 'true';
      const limit = Math.min(60, Math.max(6, Number(req.query.limit) || 24));
      const requestedPage = Math.max(1, Number(req.query.page) || 1);

      const gameTypeCounts = new Map<string, number>();
      for (const s of all) {
        for (const gt of s.gameTypes) {
          gameTypeCounts.set(gt, (gameTypeCounts.get(gt) || 0) + 1);
        }
      }
      const topGameTypes = [...gameTypeCounts.entries()]
        .sort((a, b) => b[1] - a[1])
        .slice(0, 20)
        .map(([name, count]) => ({ name, count }));

      const filtered = all.filter((s) => {
        if (region === 'BR') {
          if (!s.languages.includes('pt-BR') && !s.languages.includes('pt-PT')) return false;
        } else if (region !== 'ALL') {
          if (s.primaryRegion !== region && !s.regions.includes(region)) return false;
        }
        if (gameType !== 'ALL') {
          const target = gameType.toLowerCase();
          if (
            !s.gameTypes.some((gt) => gt.toLowerCase() === target) &&
            s.primaryGameType.toLowerCase() !== target
          ) {
            return false;
          }
        }
        if (crossplay && !s.crossplay) return false;
        if (version) {
          const matchVer =
            s.minecraftVersions.some((v) => v.toLowerCase().includes(version)) ||
            s.primaryVersion.toLowerCase().includes(version) ||
            s.versionRange.toLowerCase().includes(version);
          if (!matchVer) return false;
        }
        if (q) {
          const hay = `${s.name} ${s.address} ${s.description} ${s.gameTypes.join(' ')} ${s.languages.join(' ')}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      });

      const totalPages = Math.max(1, Math.ceil(filtered.length / limit));
      const page = Math.min(requestedPage, totalPages);
      const start = (page - 1) * limit;

      res.setHeader('Cache-Control', 'public, max-age=300');
      res.json({
        total: all.length,
        filteredTotal: filtered.length,
        page,
        totalPages,
        limit,
        gameTypes: topGameTypes,
        servers: filtered.slice(start, start + limit),
      });
    } catch (err) {
      console.error('Error loading global servers directory:', err);
      res.status(502).json({ error: 'Falha ao consultar o catálogo global de servidores.' });
    }
  });

  app.get('/api/servers/status', async (req, res) => {
    const ip = String(req.query.ip || '').trim().toLowerCase();
    if (!ip || ip.length > 120 || /[^a-z0-9.:-]/.test(ip)) {
      return res.status(400).json({ error: 'Endereço de servidor inválido.' });
    }
    const now = Date.now();
    const cached = liveStatusCache.get(ip);
    if (cached && now - cached.fetchedAt < 60 * 1000) {
      return res.json(cached.data);
    }

    try {
      let result: Record<string, unknown> | null = null;
      try {
        const r = await fetch(`https://api.mcstatus.io/v2/status/java/${encodeURIComponent(ip)}`, {
          signal: AbortSignal.timeout(6000),
        });
        if (r.ok) {
          const j = (await r.json()) as Record<string, any>;
          result = {
            online: Boolean(j.online),
            playersOnline: Number(j.players?.online ?? 0),
            playersMax: Number(j.players?.max ?? 0),
            versionName: String(j.version?.name_clean || j.version?.name_raw || ''),
            motdClean: String(j.motd?.clean || '').trim(),
            iconDataUrl: typeof j.icon === 'string' ? j.icon : undefined,
          };
        }
      } catch {
        // try fallback provider
      }

      if (!result) {
        const r2 = await fetch(`https://api.mcsrvstat.us/3/${encodeURIComponent(ip)}`, {
          signal: AbortSignal.timeout(6000),
          headers: { 'User-Agent': 'TnTxk-Launcher/2.3.0' },
        });
        if (r2.ok) {
          const j2 = (await r2.json()) as Record<string, any>;
          result = {
            online: Boolean(j2.online),
            playersOnline: Number(j2.players?.online ?? 0),
            playersMax: Number(j2.players?.max ?? 0),
            versionName: String(j2.version || ''),
            motdClean: Array.isArray(j2.motd?.clean) ? j2.motd.clean.join('\n').trim() : '',
            iconDataUrl: typeof j2.icon === 'string' ? j2.icon : undefined,
          };
        }
      }

      if (!result) {
        return res.status(502).json({ error: 'Servidor não respondeu ao ping.' });
      }
      liveStatusCache.set(ip, { fetchedAt: now, data: result });
      return res.json(result);
    } catch {
      return res.status(502).json({ error: 'Falha ao consultar status do servidor.' });
    }
  });

  app.get('/api/system/info', (_req, res) => {
    const isWindows = process.platform === 'win32';
    const root = isWindows ? getWindowsTntxkRoot() : path.join(os.homedir(), '.tntxk');
    const runtimeDir = path.join(root, 'runtime');
    const installedJavaVersions = isWindows ? findInstalledJavaOnDisk(runtimeDir) : [];

    res.json({
      platform: process.platform,
      isWindows,
      tntxkRoot: root,
      installedJavaVersions,
    });
  });

  app.get('/api/mobile/executor.sh', (req, res) => {
    const proto = String(req.headers['x-forwarded-proto'] || req.protocol || 'https');
    const host = String(req.headers['x-forwarded-host'] || req.headers.host || '127.0.0.1:3000');
    const origin = `${proto}://${host}`;
    const script = `#!/usr/bin/env bash
if [ -z "\${BASH_VERSION:-}" ] && command -v bash >/dev/null 2>&1; then
  exec bash "$0" "$@"
fi
set +x
set -u
export DEBIAN_FRONTEND=noninteractive
PORT=25596
ROOT_DIR="$HOME/.tntxk-mobile"
SCRIPTS_DIR="$ROOT_DIR/scripts"
mkdir -p "$ROOT_DIR" "$SCRIPTS_DIR" "$ROOT_DIR/logs"

clear 2>/dev/null || true
echo "============================================"
echo "  TnTxk Mobile Executor - Criador: luigifgiko"
echo "============================================"

if ! command -v python3 >/dev/null 2>&1; then
  echo "[1/3] Instalando Python silenciosamente (aguarde)..."
  if command -v pkg >/dev/null 2>&1; then
    yes | pkg update -y -o Dpkg::Options::="--force-confnew" >/dev/null 2>&1 || true
    yes | pkg install -y -o Dpkg::Options::="--force-confnew" python >/dev/null 2>&1 || true
  fi
fi

if ! command -v python3 >/dev/null 2>&1; then
  echo "[ERRO] Python 3 nao encontrado. No Termux (F-Droid), rode: pkg install -y python"
  exit 1
fi
echo "[1/3] Python pronto."

if command -v termux-setup-storage >/dev/null 2>&1 && [ ! -d "$HOME/storage/shared" ]; then
  echo "[2/3] Liberando acesso ao armazenamento..."
  termux-setup-storage >/dev/null 2>&1 || true
else
  echo "[2/3] Armazenamento pronto."
fi

cat > "$ROOT_DIR/bridge.py" <<'PYEOF'
import json, os, re, shutil, signal, subprocess, threading, time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import parse_qs, urlparse

PORT = 25596
ROOT_DIR = os.path.expanduser("~/.tntxk-mobile")
SCRIPTS_DIR = os.path.join(ROOT_DIR, "scripts")
os.makedirs(SCRIPTS_DIR, exist_ok=True)
JOBS = {}
JOBS_LOCK = threading.Lock()

class MobileHTTPServer(ThreadingHTTPServer):
    allow_reuse_address = True

def read_mobile_specs():
    total_mb, avail_mb = 3072, 1400
    try:
        with open("/proc/meminfo", "r", encoding="utf-8", errors="ignore") as f:
            txt = f.read()
        m_tot = re.search(r"MemTotal:\\s+(\\d+)\\s+kB", txt)
        m_avl = re.search(r"MemAvailable:\\s+(\\d+)\\s+kB", txt)
        if m_tot: total_mb = max(512, int(m_tot.group(1)) // 1024)
        if m_avl: avail_mb = max(256, int(m_avl.group(1)) // 1024)
    except Exception:
        pass
    java_ver = 0
    if shutil.which("java"):
        try:
            out = subprocess.check_output(["java", "-version"], stderr=subprocess.STDOUT, text=True, timeout=3)
            m = re.search(r'version "(\\d+)', out)
            if m:
                v = int(m.group(1))
                java_ver = 8 if v == 1 else v
        except Exception:
            pass
    runtimes = []
    home_shared = os.path.expanduser("~/storage/shared")
    for pkg_name, label, mc_path in [
        ("net.kdt.pojavlaunch", "PojavLauncher", "/sdcard/games/PojavLauncher/.minecraft"),
        ("net.kdt.pojavlaunch", "PojavLauncher", "/sdcard/Android/data/net.kdt.pojavlaunch/files/.minecraft"),
        ("net.kdt.pojavlaunch", "PojavLauncher", os.path.join(home_shared, "Android/data/net.kdt.pojavlaunch/files/.minecraft")),
        ("com.movtery.zalithlauncher", "Zalith Launcher", "/sdcard/Android/data/com.movtery.zalithlauncher/files/.minecraft"),
        ("com.tungsten.fcl", "Fold Craft Launcher", "/sdcard/FCL/.minecraft"),
    ]:
        if os.path.exists(mc_path) or os.path.exists(os.path.dirname(mc_path)):
            if not any(r["mcDir"] == mc_path for r in runtimes):
                runtimes.append({"id": pkg_name, "label": label, "mcDir": mc_path})
    return {
        "totalRamMb": total_mb,
        "availRamMb": avail_mb,
        "recommendedRamMb": max(768, min(2048, int(total_mb * 0.38))),
        "cpuCores": os.cpu_count() or 4,
        "javaVersion": java_ver,
        "hasTermuxX11": bool(shutil.which("termux-x11")),
        "detectedAndroidLaunchers": runtimes,
    }

def start_job(script_name, script_content):
    safe_name = re.sub(r"[^a-zA-Z0-9_-]", "", script_name or "") or "tntxk-mobile"
    script_path = os.path.join(SCRIPTS_DIR, f"{safe_name}.sh")
    with open(script_path, "w", encoding="utf-8", newline="\\n") as f:
        f.write(script_content.replace("\\r\\n", "\\n"))
    os.chmod(script_path, 0o755)
    job_id = f"mob-{int(time.time() * 1000)}"
    job = {"id": job_id, "proc": None, "lines": [], "status": "running", "exitCode": None}
    with JOBS_LOCK:
        JOBS[job_id] = job
    def runner():
        try:
            proc = subprocess.Popen(["bash", script_path], stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True, bufsize=1)
            job["proc"] = proc
            if proc.stdout:
                for raw_line in iter(proc.stdout.readline, ""):
                    line = raw_line.rstrip("\\r\\n")
                    if line:
                        with JOBS_LOCK:
                            job["lines"].append(line)
                            if len(job["lines"]) > 2500:
                                job["lines"] = job["lines"][-2000:]
            rc = proc.wait()
            with JOBS_LOCK:
                job["status"] = "exited"
                job["exitCode"] = int(rc)
        except Exception as exc:
            with JOBS_LOCK:
                job["lines"].append(f"[ERRO TNTXK MOBILE] {exc}")
                job["status"] = "exited"
                job["exitCode"] = 1
    threading.Thread(target=runner, daemon=True).start()
    return job_id, script_path

class Handler(BaseHTTPRequestHandler):
    def log_message(self, format, *args): return
    def _cors_headers(self):
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "Content-Type")
        self.send_header("Access-Control-Allow-Private-Network", "true")
    def _send_json(self, code, obj):
        body = json.dumps(obj).encode("utf-8")
        self.send_response(code)
        self._cors_headers()
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)
    def do_OPTIONS(self):
        self.send_response(204); self._cors_headers(); self.end_headers()
    def do_GET(self):
        parsed = urlparse(self.path)
        if parsed.path == "/status":
            specs = read_mobile_specs()
            self._send_json(200, {
                "ok": True, "platform": "android", "supportsEmbeddedLogs": True,
                "installedJavaVersions": [specs["javaVersion"]] if specs["javaVersion"] > 0 else [],
                "specs": specs,
            })
            return
        if parsed.path == "/logs":
            qs = parse_qs(parsed.query)
            job_id = (qs.get("jobId") or [""])[0]
            try: since = max(0, int((qs.get("since") or ["0"])[0]))
            except Exception: since = 0
            with JOBS_LOCK:
                job = JOBS.get(job_id)
                if not job:
                    self._send_json(404, {"ok": False, "error": "Job nao encontrado"}); return
                self._send_json(200, {
                    "ok": True, "status": job["status"], "exitCode": job["exitCode"],
                    "totalLines": len(job["lines"]), "lines": job["lines"][since:],
                })
            return
        self._send_json(404, {"ok": False, "error": "Rota nao encontrada"})
    def do_POST(self):
        length = int(self.headers.get("Content-Length", "0") or "0")
        raw = self.rfile.read(length) if length > 0 else b"{}"
        try: payload = json.loads(raw.decode("utf-8"))
        except Exception: payload = {}
        if self.path == "/launch":
            sc = payload.get("scriptContent", "")
            if not sc:
                self._send_json(400, {"ok": False, "error": "scriptContent vazio"}); return
            job_id, sp = start_job(payload.get("scriptName", "tntxk-mobile"), sc)
            self._send_json(200, {"ok": True, "jobId": job_id, "scriptPath": sp}); return
        if self.path == "/stop":
            jid = str(payload.get("jobId", ""))
            with JOBS_LOCK: job = JOBS.get(jid)
            if job and job.get("proc"):
                try: job["proc"].terminate()
                except Exception: pass
            self._send_json(200, {"ok": True}); return
        self._send_json(404, {"ok": False, "error": "Rota nao encontrada"})

if __name__ == "__main__":
    pid_file = os.path.join(ROOT_DIR, "bridge.pid")
    if os.path.exists(pid_file):
        try:
            old_pid = int(open(pid_file).read().strip())
            if old_pid != os.getpid():
                os.kill(old_pid, signal.SIGTERM)
                time.sleep(0.3)
        except Exception:
            pass
    with open(pid_file, "w") as pf:
        pf.write(str(os.getpid()))
    print("[3/3] Executor Mobile conectado em http://127.0.0.1:" + str(PORT), flush=True)
    print("Volte para o app TnTxk Launcher e clique em Jogar!", flush=True)
    MobileHTTPServer(("127.0.0.1", PORT), Handler).serve_forever()
PYEOF

# Launcher: ${origin}
exec python3 "$ROOT_DIR/bridge.py"
`;
    res.setHeader('Content-Type', 'text/x-shellscript; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="TnTxk-Mobile-Executor.sh"');
    res.send(script);
  });

  // Built-in pure Node ZIP builder (no external zip library needed)
  function computeCrc32(buf: Buffer): number {
    let crc = 0xffffffff;
    for (let i = 0; i < buf.length; i++) {
      crc ^= buf[i];
      for (let j = 0; j < 8; j++) {
        crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
      }
    }
    return (crc ^ 0xffffffff) >>> 0;
  }

  function createZipBuffer(entries: Array<{ name: string; data: Buffer }>): Buffer {
    const localParts: Buffer[] = [];
    const centralParts: Buffer[] = [];
    let offset = 0;

    for (const entry of entries) {
      const nameBuf = Buffer.from(entry.name.replace(/\\/g, '/'), 'utf8');
      const raw = entry.data;
      const compressed = zlib.deflateRawSync(raw);
      const crc = computeCrc32(raw);

      const localHeader = Buffer.alloc(30);
      localHeader.writeUInt32LE(0x04034b50, 0);
      localHeader.writeUInt16LE(20, 4);
      localHeader.writeUInt16LE(0x0800, 6); // UTF-8
      localHeader.writeUInt16LE(8, 8); // deflate
      localHeader.writeUInt16LE(0, 10);
      localHeader.writeUInt16LE(0, 12);
      localHeader.writeUInt32LE(crc, 14);
      localHeader.writeUInt32LE(compressed.length, 18);
      localHeader.writeUInt32LE(raw.length, 22);
      localHeader.writeUInt16LE(nameBuf.length, 26);
      localHeader.writeUInt16LE(0, 28);

      localParts.push(localHeader, nameBuf, compressed);

      const centralHeader = Buffer.alloc(46);
      centralHeader.writeUInt32LE(0x02014b50, 0);
      centralHeader.writeUInt16LE(20, 4);
      centralHeader.writeUInt16LE(20, 6);
      centralHeader.writeUInt16LE(0x0800, 8);
      centralHeader.writeUInt16LE(8, 10);
      centralHeader.writeUInt16LE(0, 12);
      centralHeader.writeUInt16LE(0, 14);
      centralHeader.writeUInt32LE(crc, 16);
      centralHeader.writeUInt32LE(compressed.length, 20);
      centralHeader.writeUInt32LE(raw.length, 24);
      centralHeader.writeUInt16LE(nameBuf.length, 28);
      centralHeader.writeUInt16LE(0, 30);
      centralHeader.writeUInt16LE(0, 32);
      centralHeader.writeUInt16LE(0, 34);
      centralHeader.writeUInt16LE(0, 36);
      centralHeader.writeUInt32LE(0, 38);
      centralHeader.writeUInt32LE(offset, 42);

      centralParts.push(centralHeader, nameBuf);
      offset += localHeader.length + nameBuf.length + compressed.length;
    }

    const centralSize = centralParts.reduce((s, b) => s + b.length, 0);
    const eocd = Buffer.alloc(22);
    eocd.writeUInt32LE(0x06054b50, 0);
    eocd.writeUInt16LE(0, 4);
    eocd.writeUInt16LE(0, 6);
    eocd.writeUInt16LE(entries.length, 8);
    eocd.writeUInt16LE(entries.length, 10);
    eocd.writeUInt32LE(centralSize, 12);
    eocd.writeUInt32LE(offset, 16);
    eocd.writeUInt16LE(0, 20);

    return Buffer.concat([...localParts, ...centralParts, eocd]);
  }

  app.get('/api/mobile/prepare', async (req, res) => {
    const mcVersion = String(req.query.mcVersion || '1.21.4').trim();
    const loader = String(req.query.loader || 'fabric').toLowerCase();
    const loaderVersion = String(req.query.loaderVersion || '').trim();
    const modsRaw = String(req.query.mods || '').trim();
    const modSlugs = modsRaw
      ? modsRaw
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean)
          .slice(0, 24)
      : [];

    let clientSizeMb = 26.4;
    let librariesCount = 54;
    let assetsCount = 920;
    let javaVersion = 21;
    let resolvedLoaderVersion = loaderVersion;
    let mojangFound = false;

    try {
      const mResp = await fetch('https://launchermeta.mojang.com/mc/game/version_manifest_v2.json', {
        signal: AbortSignal.timeout(4500),
      });
      if (mResp.ok) {
        const manifest = await mResp.json();
        const entry = Array.isArray(manifest?.versions)
          ? manifest.versions.find((v: { id: string }) => v.id === mcVersion) || manifest.versions[0]
          : null;
        if (entry?.url) {
          const vResp = await fetch(entry.url, { signal: AbortSignal.timeout(4500) });
          if (vResp.ok) {
            const vJson = await vResp.json();
            mojangFound = entry.id === mcVersion;
            const cSize = Number(vJson?.downloads?.client?.size || 0);
            if (cSize > 0) clientSizeMb = Math.round((cSize / (1024 * 1024)) * 10) / 10;
            if (Array.isArray(vJson?.libraries)) librariesCount = vJson.libraries.length;
            if (Number(vJson?.javaVersion?.majorVersion) > 0) {
              javaVersion = Number(vJson.javaVersion.majorVersion);
            }
            const totalAssetBytes = Number(vJson?.assetIndex?.totalSize || 0);
            if (totalAssetBytes > 0) {
              assetsCount = Math.max(400, Math.round(totalAssetBytes / 180000));
            }
          }
        }
      }
    } catch {
      // keep safe estimated metrics on network blip
    }

    if (loader === 'fabric') {
      try {
        const fResp = await fetch(
          `https://meta.fabricmc.net/v2/versions/loader/${encodeURIComponent(mcVersion)}`,
          { signal: AbortSignal.timeout(3500) }
        );
        if (fResp.ok) {
          const fList = await fResp.json();
          if (Array.isArray(fList) && fList[0]?.loader?.version) {
            if (!resolvedLoaderVersion || resolvedLoaderVersion === 'Estável' || resolvedLoaderVersion === 'Oficial') {
              resolvedLoaderVersion = String(fList[0].loader.version);
            }
          }
        }
      } catch {
        // ignore
      }
    }

    const resolvedMods: Array<{
      slug: string;
      fileName: string;
      url: string;
      size: number;
      sha1: string;
      sha512: string;
    }> = [];

    await Promise.all(
      modSlugs.map(async (slug) => {
        try {
          const u = `https://api.modrinth.com/v2/project/${encodeURIComponent(slug)}/version?game_versions=${encodeURIComponent(JSON.stringify([mcVersion]))}`;
          let resp = await fetch(u, {
            headers: { 'User-Agent': 'TnTxkLauncher/1.0' },
            signal: AbortSignal.timeout(3500),
          });
          let list = resp.ok ? await resp.json() : [];
          if (!Array.isArray(list) || list.length === 0) {
            resp = await fetch(
              `https://api.modrinth.com/v2/project/${encodeURIComponent(slug)}/version`,
              {
                headers: { 'User-Agent': 'TnTxkLauncher/1.0' },
                signal: AbortSignal.timeout(3500),
              }
            );
            list = resp.ok ? await resp.json() : [];
          }
          const primaryFile = list?.[0]?.files?.[0];
          if (primaryFile?.url && primaryFile?.filename) {
            resolvedMods.push({
              slug,
              fileName: String(primaryFile.filename),
              url: String(primaryFile.url),
              size: Number(primaryFile.size || 0),
              sha1: String(primaryFile.hashes?.sha1 || ''),
              sha512: String(primaryFile.hashes?.sha512 || ''),
            });
          }
        } catch {
          // ignore individual mod timeout
        }
      })
    );

    return res.json({
      ok: true,
      mcVersion,
      mojangFound,
      loader,
      loaderVersion: resolvedLoaderVersion || 'Oficial',
      javaVersion,
      clientSizeMb,
      librariesCount,
      assetsCount,
      modsCount: resolvedMods.length,
      resolvedMods,
      preparedAt: Date.now(),
    });
  });

  app.post('/api/mobile/export-mrpack', async (req, res) => {
    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
    const rawInstanceName = String(body.instanceName || 'TnTxk Celular').trim().slice(0, 64);
    const instanceName = rawInstanceName || 'TnTxk Celular';
    const rawMcVersion = String(body.mcVersion || '1.21.4').trim();
    const mcVersion = /^[0-9]+\.[0-9]+(?:\.[0-9]+)?$/.test(rawMcVersion) ? rawMcVersion : '1.21.4';
    const allowedLoaders = new Set(['fabric', 'quilt', 'forge', 'neoforge', 'vanilla']);
    const rawLoader = String(body.loader || 'fabric').toLowerCase();
    const loader = allowedLoaders.has(rawLoader) ? rawLoader : 'fabric';
    const loaderVersion = String(body.loaderVersion || (mcVersion.startsWith('1.21') ? '0.16.10' : '0.16.9'))
      .trim()
      .slice(0, 48);

    const perfProfile: 'ultra_leve' | 'equilibrado' | 'max_fps' =
      body.perfProfile === 'equilibrado'
        ? 'equilibrado'
        : body.perfProfile === 'max_fps'
        ? 'max_fps'
        : 'ultra_leve';
    const targetEngine: 'mojolauncher' | 'zalith' | 'pojav' =
      body.targetEngine === 'zalith'
        ? 'zalith'
        : body.targetEngine === 'pojav'
        ? 'pojav'
        : 'mojolauncher';
    const gpuType: 'adreno' | 'mali' | 'other' =
      body.gpuType === 'mali' ? 'mali' : body.gpuType === 'other' ? 'other' : 'adreno';
    const deviceRamNum = Number(body.deviceRamGb);
    const deviceRamGb = Number.isFinite(deviceRamNum)
      ? Math.max(2, Math.min(16, Math.round(deviceRamNum)))
      : 4;
    const allocatedRamMb =
      deviceRamGb <= 2 ? 1100 : deviceRamGb <= 3 ? 1536 : deviceRamGb <= 4 ? 2200 : deviceRamGb <= 6 ? 3200 : deviceRamGb <= 8 ? 4096 : 5120;
    const minRamMb = Math.max(512, Math.round(allocatedRamMb * 0.5));
    const resolutionScaleNum = Number(body.resolutionScale);
    const resolutionScale =
      resolutionScaleNum === 60 || resolutionScaleNum === 75 || resolutionScaleNum === 100
        ? resolutionScaleNum
        : perfProfile === 'ultra_leve'
        ? 60
        : perfProfile === 'equilibrado'
        ? 75
        : 100;
    const recommendedRenderer =
      gpuType === 'adreno'
        ? 'Zink / LTW (OpenGL 4.x)'
        : gpuType === 'mali'
        ? 'Holy GL4ES / MobileGlues'
        : 'Holy GL4ES';
    const defaultJvmArgs = [
      `-Xms${minRamMb}M`,
      `-Xmx${allocatedRamMb}M`,
      '-XX:+UseG1GC',
      '-XX:+UnlockExperimentalVMOptions',
      '-XX:+ParallelRefProcEnabled',
      `-XX:MaxGCPauseMillis=${perfProfile === 'ultra_leve' ? 40 : 50}`,
      '-XX:G1NewSizePercent=25',
      '-XX:G1MaxNewSizePercent=40',
      '-XX:G1HeapRegionSize=8M',
      '-XX:G1ReservePercent=15',
      '-XX:G1HeapWastePercent=5',
      '-XX:G1MixedGCCountTarget=4',
      '-XX:InitiatingHeapOccupancyPercent=20',
      '-XX:+DisableExplicitGC',
      '-XX:+UseStringDeduplication',
      '-Dfml.ignoreInvalidMinecraftCertificates=true',
    ].join(' ');
    const jvmArgs =
      typeof body.jvmArgs === 'string' && body.jvmArgs.trim().length > 0
        ? body.jvmArgs.trim().slice(0, 1024)
        : defaultJvmArgs;

    const includeOptimizationStack = body.includeOptimizationStack !== false;
    const optimizationSlugsByProfile: Record<'ultra_leve' | 'equilibrado' | 'max_fps', string[]> = {
      ultra_leve: [
        'fabric-api',
        'sodium',
        'lithium',
        'ferrite-core',
        'entityculling',
        'immediatelyfast',
        'modernfix',
        'dynamic-fps',
        'moreculling',
        'enhanced-block-entities',
      ],
      equilibrado: [
        'fabric-api',
        'sodium',
        'sodium-extra',
        'lithium',
        'ferrite-core',
        'entityculling',
        'immediatelyfast',
        'modernfix',
        'moreculling',
      ],
      max_fps: [
        'fabric-api',
        'sodium',
        'sodium-extra',
        'reeses-sodium-options',
        'lithium',
        'ferrite-core',
        'entityculling',
        'immediatelyfast',
        'modernfix',
        'dynamic-fps',
      ],
    };

    interface MobileModCandidate {
      slug: string;
      kind: string;
      name: string;
    }
    const rawMods: unknown[] = Array.isArray(body.mods) ? body.mods.slice(0, 32) : [];
    const candidateMap = new Map<string, MobileModCandidate>();
    for (const item of rawMods) {
      if (!item || typeof item !== 'object') continue;
      const m = item as Record<string, unknown>;
      if (m.enabled === false) continue;
      const slug = String(m.slug || '').trim().toLowerCase().slice(0, 96);
      if (!slug || !/^[a-z0-9_-]+$/.test(slug)) continue;
      const kind = String(m.kind || 'mod');
      candidateMap.set(slug, {
        slug,
        kind:
          kind === 'shader' || kind === 'resourcepack' || kind === 'datapack' ? kind : 'mod',
        name: String(m.name || slug).trim().slice(0, 96),
      });
    }
    if (includeOptimizationStack && loader === 'fabric') {
      for (const slug of optimizationSlugsByProfile[perfProfile]) {
        if (!candidateMap.has(slug)) {
          candidateMap.set(slug, { slug, kind: 'mod', name: slug });
        }
      }
    }

    const skinBase64 = typeof body.skinBase64 === 'string' ? body.skinBase64.trim() : '';
    const allowedCdnHosts = new Set([
      'cdn.modrinth.com',
      'edge.forgecdn.net',
      'mediafilez.forgecdn.net',
    ]);
    const isAllowedCdnUrl = (rawUrl: unknown): boolean => {
      try {
        const parsed = new URL(String(rawUrl || ''));
        return parsed.protocol === 'https:' && allowedCdnHosts.has(parsed.hostname.toLowerCase());
      } catch {
        return false;
      }
    };

    const files: Array<{
      path: string;
      hashes: Record<string, string>;
      env: { client: string; server: string };
      downloads: string[];
      fileSize: number;
    }> = [];
    const resolvedSlugs: string[] = [];

    // Resolve latest stable Fabric Loader for the chosen MC version so mods never fail version checks
    let resolvedFabricLoader = loaderVersion;
    if (loader === 'fabric') {
      try {
        const metaResp = await fetch(
          `https://meta.fabricmc.net/v2/versions/loader/${encodeURIComponent(mcVersion)}`,
          { headers: { 'User-Agent': 'TnTxkLauncher/2.3.26' }, signal: AbortSignal.timeout(3500) }
        );
        if (metaResp.ok) {
          const metaList = (await metaResp.json()) as Array<{ loader?: { version?: string; stable?: boolean } }>;
          const stableEntry = Array.isArray(metaList)
            ? metaList.find((e) => e?.loader?.stable && typeof e?.loader?.version === 'string') || metaList[0]
            : null;
          if (stableEntry?.loader?.version) {
            resolvedFabricLoader = stableEntry.loader.version;
          }
        }
      } catch {
        resolvedFabricLoader = mcVersion.startsWith('1.21') ? '0.20.1' : '0.16.14';
      }
    }

    await Promise.all(
      Array.from(candidateMap.values()).slice(0, 28).map(async (m) => {
        const folder =
          m.kind === 'shader'
            ? 'shaderpacks'
            : m.kind === 'resourcepack'
            ? 'resourcepacks'
            : m.kind === 'datapack'
            ? 'datapacks'
            : 'mods';
        try {
          const loaderQuery =
            m.kind === 'mod' && (loader === 'fabric' || loader === 'quilt' || loader === 'forge' || loader === 'neoforge')
              ? `&loaders=${encodeURIComponent(JSON.stringify([loader]))}`
              : '';
          let resp = await fetch(
            `https://api.modrinth.com/v2/project/${encodeURIComponent(m.slug)}/version?game_versions=${encodeURIComponent(JSON.stringify([mcVersion]))}${loaderQuery}`,
            { headers: { 'User-Agent': 'TnTxkLauncher/2.3.26' }, signal: AbortSignal.timeout(4000) }
          );
          let list = resp.ok ? await resp.json() : [];
          if (!Array.isArray(list) || list.length === 0) {
            if (m.kind === 'mod' && loader !== 'vanilla') {
              // Strictly skip incompatible versions so mobile never crashes on launch
              return;
            }
            resp = await fetch(
              `https://api.modrinth.com/v2/project/${encodeURIComponent(m.slug)}/version`,
              { headers: { 'User-Agent': 'TnTxkLauncher/2.3.26' }, signal: AbortSignal.timeout(4000) }
            );
            list = resp.ok ? await resp.json() : [];
          }
          const f0 = list?.[0]?.files?.[0];
          const cleanName = String(f0?.filename || '').replace(/[/\\]/g, '').slice(0, 140);
          if (cleanName && f0?.url && isAllowedCdnUrl(f0.url)) {
            files.push({
              path: `${folder}/${cleanName}`,
              hashes: {
                ...(f0.hashes?.sha1 ? { sha1: String(f0.hashes.sha1) } : {}),
                ...(f0.hashes?.sha512 ? { sha512: String(f0.hashes.sha512) } : {}),
              },
              env: {
                client: 'required',
                server: 'optional',
              },
              downloads: [String(f0.url)],
              fileSize: Number(f0.size || 0),
            });
            resolvedSlugs.push(m.slug);
          }
        } catch {
          // skip unreachable mod safely
        }
      })
    );

    const dependencies: Record<string, string> = { minecraft: mcVersion };
    if (loader === 'fabric' && resolvedFabricLoader && resolvedFabricLoader !== 'Oficial') {
      dependencies['fabric-loader'] = resolvedFabricLoader;
    } else if (loader === 'quilt' && loaderVersion && loaderVersion !== 'Oficial') {
      dependencies['quilt-loader'] = loaderVersion;
    } else if (loader === 'neoforge' && loaderVersion && loaderVersion !== 'Oficial') {
      dependencies.neoforge = loaderVersion;
    } else if (loader === 'forge' && loaderVersion && loaderVersion !== 'Oficial') {
      dependencies.forge = loaderVersion;
    }

    const profileLabel =
      perfProfile === 'ultra_leve'
        ? 'Ultra Leve'
        : perfProfile === 'equilibrado'
        ? 'Equilibrado'
        : 'Fluidez Máxima';

    const mrIndex = {
      formatVersion: 1,
      game: 'minecraft',
      versionId: `${mcVersion}-tntxk-mobile-${perfProfile}`,
      name: `${instanceName} (TnTxk Celular · ${profileLabel})`,
      summary: `Pacote Turbo FPS para ${targetEngine === 'mojolauncher' ? 'MojoLauncher' : targetEngine === 'zalith' ? 'Zalith Launcher 2' : 'PojavLauncher'} pelo TnTxk Launcher (Criador: luigifgiko).`,
      dependencies,
      files,
    };

    const renderDist = perfProfile === 'ultra_leve' ? 4 : perfProfile === 'equilibrado' ? 6 : 8;
    const simDist = perfProfile === 'ultra_leve' ? 3 : perfProfile === 'equilibrado' ? 4 : 5;
    const entityDist = perfProfile === 'ultra_leve' ? 0.65 : perfProfile === 'equilibrado' ? 0.85 : 1.0;
    const maxFps = perfProfile === 'ultra_leve' ? 120 : perfProfile === 'equilibrado' ? 160 : 260;
    const particles = perfProfile === 'ultra_leve' ? 2 : 1;
    const hasSkinPack = Boolean(skinBase64 && skinBase64.length <= 2_800_000);

    const optionsTxt = [
      `renderDistance:${renderDist}`,
      `simulationDistance:${simDist}`,
      `entityDistanceScaling:${entityDist}`,
      `maxFps:${maxFps}`,
      'enableVsync:false',
      'graphicsMode:0',
      'fancyGraphics:false',
      'ao:0',
      `particles:${particles}`,
      'renderClouds:false',
      'entityShadows:false',
      'mipmapLevels:0',
      `biomeBlendRadius:${perfProfile === 'ultra_leve' ? 0 : 1}`,
      'guiScale:3',
      'bobView:false',
      'lang:pt_br',
      'onboardAccessibility:false',
      'tutorialStep:none',
      hasSkinPack ? 'resourcePacks:["vanilla","file/tntxk_skin_pack.zip"]' : 'resourcePacks:["vanilla"]',
    ].join('\n');

    const sodiumOptions = {
      quality: {
        weather_quality: 'FAST',
        leaves_quality: 'FAST',
        enable_vignette: false,
      },
      advanced: {
        enable_memory_tracing: false,
        use_advanced_staging_buffers: true,
        cpu_render_ahead_limit: perfProfile === 'ultra_leve' ? 3 : 2,
      },
      performance: {
        chunk_builder_threads: 0,
        always_defer_chunk_updates_v2: true,
        animate_only_visible_textures: true,
        use_entity_culling: true,
        use_fog_occlusion: true,
        use_block_face_culling: true,
        use_no_error_g_l_context: true,
      },
      notifications: {
        has_cleared_donation_button: true,
        has_seen_donation_prompt: true,
      },
    };

    const mobileProfileJson = {
      schema: 'tntxk-mobile-v1',
      createdBy: 'TnTxk Launcher v2.3.26',
      creator: 'luigifgiko',
      targetEngine,
      perfProfile,
      gpuType,
      recommendedRenderer,
      deviceRamGb,
      allocatedRamMb,
      resolutionScale,
      jvmArgs,
      mcVersion,
      loader,
      loaderVersion: resolvedFabricLoader,
      resolvedMods: resolvedSlugs,
    };

    const tntxkInstanceMeta = {
      schema: 'tntxk-instance-v1',
      exportedAt: new Date().toISOString(),
      name: `${instanceName} (Celular)`,
      mcVersion,
      loader,
      loaderVersion,
      ramMb: allocatedRamMb,
      jvmArgs,
      iconId: 'grass',
      mods: Array.from(candidateMap.values()).map((c, idx) => ({
        id: `mob-mod-${idx + 1}`,
        name: c.name,
        fileName: `${c.slug}.jar`,
        version: mcVersion,
        author: 'Modrinth',
        enabled: true,
        source: 'catalog',
        sizeKb: 0,
        description: 'Otimização Turbo FPS para celular',
        kind: c.kind,
        slug: c.slug,
      })),
    };

    const zipEntries: Array<{ name: string; data: Buffer }> = [
      { name: 'modrinth.index.json', data: Buffer.from(JSON.stringify(mrIndex, null, 2), 'utf8') },
      { name: 'overrides/options.txt', data: Buffer.from(optionsTxt, 'utf8') },
      { name: 'overrides/config/sodium-options.json', data: Buffer.from(JSON.stringify(sodiumOptions, null, 2), 'utf8') },
      { name: 'overrides/tntxk-mobile-profile.json', data: Buffer.from(JSON.stringify(mobileProfileJson, null, 2), 'utf8') },
      { name: 'overrides/tntxk-instance.json', data: Buffer.from(JSON.stringify(tntxkInstanceMeta, null, 2), 'utf8') },
    ];

    const skinPackFormat = mcVersion.startsWith('1.21.4')
      ? 46
      : mcVersion.startsWith('1.21')
      ? 34
      : mcVersion.startsWith('1.20.4')
      ? 22
      : mcVersion.startsWith('1.20')
      ? 15
      : mcVersion.startsWith('1.19')
      ? 12
      : mcVersion.startsWith('1.18')
      ? 8
      : 6;

    if (hasSkinPack) {
      try {
        const skinBytes = Buffer.from(skinBase64, 'base64');
        if (skinBytes.length > 0 && skinBytes.length <= 2 * 1024 * 1024) {
          const skinZip = createZipBuffer([
            {
              name: 'pack.mcmeta',
              data: Buffer.from(
                JSON.stringify({ pack: { pack_format: skinPackFormat, description: 'TnTxk Skin Mobile' } }),
                'utf8'
              ),
            },
            { name: 'assets/minecraft/textures/entity/steve.png', data: skinBytes },
            { name: 'assets/minecraft/textures/entity/alex.png', data: skinBytes },
            { name: 'assets/minecraft/textures/entity/player/wide/steve.png', data: skinBytes },
            { name: 'assets/minecraft/textures/entity/player/slim/alex.png', data: skinBytes },
          ]);
          zipEntries.push({ name: 'overrides/resourcepacks/tntxk_skin_pack.zip', data: skinZip });
        }
      } catch {
        // ignore invalid base64
      }
    }

    const mrpackBuf = createZipBuffer(zipEntries);
    const safeSlug =
      instanceName
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '') || 'tntxk-celular';
    res.setHeader('Content-Type', 'application/x-modrinth-modpack+zip');
    res.setHeader('Content-Disposition', `attachment; filename="TnTxk-Celular-${safeSlug}.mrpack"`);
    res.setHeader('X-TnTxk-Resolved-Files', String(files.length));
    res.setHeader('X-TnTxk-Profile', perfProfile);
    res.send(mrpackBuf);
  });

  // Downloadable GitHub Actions kit to compile a standalone TnTxk Launcher APK based on open-source MojoLauncher
  app.get('/api/mobile/apk-kit', (req, res) => {
    const rawName = String(req.query.appName || 'TnTxk Launcher').trim();
    const appName = rawName.replace(/[<>"]/g, '').slice(0, 40) || 'TnTxk Launcher';
    const rawRam = Number(req.query.ramGb || 4);
    const ramGb = Number.isFinite(rawRam) ? Math.max(2, Math.min(16, Math.round(rawRam))) : 4;
    const allocatedRamMb =
      ramGb <= 2 ? 1100 : ramGb <= 3 ? 1536 : ramGb <= 4 ? 2200 : ramGb <= 6 ? 3200 : ramGb <= 8 ? 4096 : 5120;
    const minRamMb = Math.max(512, Math.round(allocatedRamMb * 0.5));
    const gpuType = req.query.gpu === 'mali' ? 'mali' : req.query.gpu === 'other' ? 'other' : 'adreno';
    const recommendedRenderer =
      gpuType === 'adreno'
        ? 'Zink / LTW (OpenGL 4.x)'
        : gpuType === 'mali'
        ? 'Holy GL4ES / MobileGlues'
        : 'Holy GL4ES';

    const workflowPath = path.join(process.cwd(), '.github', 'workflows', 'build-tntxk-apk.yml');
    const workflowContent = fs.existsSync(workflowPath)
      ? fs.readFileSync(workflowPath, 'utf8')
      : `# Coloque este arquivo em .github/workflows/build-tntxk-apk.yml\nname: Build TnTxk Android APK\non:\n  workflow_dispatch:\n`;

    const readmePtBr = `# Como gerar o SEU ${appName}.apk (Igual ao MojoLauncher)

Este kit cria um **aplicativo Android (.apk) real e independente** baseado no codigo aberto do **MojoLauncher** (fork do PojavLauncher), ja com o nome **${appName}** e o **icone TNT adaptativo do TnTxk** na gaveta de aplicativos do celular.

O APK gerado **baixa Java, Minecraft, bibliotecas, Fabric/Forge e mods automaticamente** quando voce cria uma instancia e aperta Jogar — abrindo o jogo direto dentro dele!

## Passo a passo (gratis pelo GitHub, sem programar)

1. Envie esta atualizacao (**v2.3.28**) para o seu repositorio no GitHub (\`.github/workflows/build-tntxk-apk.yml\` ja vai junto!).
2. Abra o seu repositorio no GitHub e toque na aba **Actions**.
3. No menu da esquerda, clique em **Build TnTxk Android APK (Base MojoLauncher)**.
4. Clique em **Run workflow** e aguarde ficar verde (o workflow ja seleciona automaticamente o APK completo com Java embutido).
5. Role ate **Artifacts** no final da pagina e baixe **TnTxk-Launcher-Android-APK**.
6. Descompacte o zip no celular, toque em \`TnTxk-Launcher-Android.apk\` e instale — ele vai aparecer na aba dos seus aplicativos com o icone do TnTxk!

## Configuracao Turbo FPS recomendada para o seu celular

- RAM do celular: ${ramGb} GB
- RAM recomendada no Java: ${allocatedRamMb} MB (minimo ${minRamMb} MB)
- Renderizador recomendado (${gpuType.toUpperCase()}): ${recommendedRenderer}
- Flags JVM: veja o arquivo \`tntxk-mobile-defaults.json\`

Criado para o TnTxk Launcher (Criador: luigifgiko).
Codigo base do motor Android: https://github.com/MojoLauncher/MojoLauncher
`;

    const defaultsJson = {
      schema: 'tntxk-apk-kit-v1',
      appName,
      creator: 'luigifgiko',
      baseEngine: 'https://github.com/MojoLauncher/MojoLauncher',
      deviceRamGb: ramGb,
      allocatedRamMb,
      gpuType,
      recommendedRenderer,
      jvmArgs: [
        `-Xms${minRamMb}M`,
        `-Xmx${allocatedRamMb}M`,
        '-XX:+UseG1GC',
        '-XX:+UnlockExperimentalVMOptions',
        '-XX:+ParallelRefProcEnabled',
        '-XX:MaxGCPauseMillis=40',
        '-XX:G1NewSizePercent=25',
        '-XX:G1MaxNewSizePercent=40',
        '-XX:G1HeapRegionSize=8M',
        '-XX:G1ReservePercent=15',
        '-XX:G1HeapWastePercent=5',
        '-XX:G1MixedGCCountTarget=4',
        '-XX:InitiatingHeapOccupancyPercent=20',
        '-XX:+DisableExplicitGC',
        '-XX:+UseStringDeduplication',
        '-Dfml.ignoreInvalidMinecraftCertificates=true',
      ].join(' '),
    };

    const zipEntries: Array<{ name: string; data: Buffer }> = [
      { name: '.github/workflows/build-tntxk-apk.yml', data: Buffer.from(workflowContent, 'utf8') },
      { name: 'README-GERAR-APK.md', data: Buffer.from(readmePtBr, 'utf8') },
      { name: 'tntxk-mobile-defaults.json', data: Buffer.from(JSON.stringify(defaultsJson, null, 2), 'utf8') },
    ];

    const iconPath = path.join(process.cwd(), 'public', 'pwa-512x512.png');
    if (fs.existsSync(iconPath)) {
      zipEntries.push({ name: 'public/pwa-512x512.png', data: fs.readFileSync(iconPath) });
    }

    const zipBuf = createZipBuffer(zipEntries);
    res.setHeader('Content-Type', 'application/zip');
    res.setHeader('Content-Disposition', 'attachment; filename="TnTxk-Android-APK-Kit.zip"');
    res.setHeader('Cache-Control', 'no-store');
    res.send(zipBuf);
  });

  // Direct 1-click download of the real compiled Windows Setup EXE (hosted right on this site!)
  function findLocalWindowsSetupExe(): { fullPath: string; fileName: string; sizeBytes: number } | null {
    const installersDir = path.join(process.cwd(), 'installers');
    if (!fs.existsSync(installersDir)) return null;
    const files = fs
      .readdirSync(installersDir)
      .filter((f) => /^TnTxkLauncher-.*-setup\.exe$/i.test(f) || /\.exe$/i.test(f))
      .sort()
      .reverse();
    if (!files.length) return null;
    const fileName = files[0];
    const fullPath = path.join(installersDir, fileName);
    const stat = fs.statSync(fullPath);
    if (!stat.isFile() || stat.size < 10_000) return null;
    return { fullPath, fileName, sizeBytes: stat.size };
  }

  app.get('/api/windows/download-setup', (_req, res) => {
    const found = findLocalWindowsSetupExe();
    if (!found) {
      return res.status(404).send('Instalador Setup.exe ainda não está disponível no servidor.');
    }
    res.setHeader('Content-Type', 'application/octet-stream');
    res.setHeader('Content-Disposition', `attachment; filename="${found.fileName}"`);
    res.setHeader('Content-Length', String(found.sizeBytes));
    res.setHeader('Cache-Control', 'no-store');
    return res.sendFile(found.fullPath);
  });

  // Check local compiled Setup EXE first (always direct site download — no GitHub redirect!)
  let cachedWinSetup: { checkedAt: number; payload: Record<string, unknown> } | null = null;
  app.get('/api/windows/latest-setup', async (_req, res) => {
    const localExe = findLocalWindowsSetupExe();
    if (localExe) {
      return res.json({
        available: true,
        source: 'site',
        name: localExe.fileName,
        sizeBytes: localExe.sizeBytes,
        downloadUrl: '/api/windows/download-setup',
      });
    }
    const now = Date.now();
    if (cachedWinSetup && now - cachedWinSetup.checkedAt < 5 * 60 * 1000) {
      return res.json(cachedWinSetup.payload);
    }
    const repo = 'olu123456rt-lang/TnTxk-Laucher';
    const actionsUrl = `https://github.com/${repo}/actions/workflows/build-tntxk-exe.yml`;
    try {
      const ghRes = await fetch(`https://api.github.com/repos/${repo}/releases/latest`, {
        headers: {
          Accept: 'application/vnd.github+json',
          'User-Agent': 'TnTxk-Launcher',
        },
        signal: AbortSignal.timeout(4500),
      });
      if (ghRes.ok) {
        const data = (await ghRes.json()) as {
          tag_name?: string;
          html_url?: string;
          published_at?: string;
          assets?: Array<{ name?: string; size?: number; browser_download_url?: string }>;
        };
        const assets = Array.isArray(data.assets) ? data.assets : [];
        const setupAsset =
          assets.find((a) => /-setup\.exe$/i.test(String(a.name || ''))) ||
          assets.find((a) => /\.exe$/i.test(String(a.name || '')));
        if (setupAsset?.browser_download_url) {
          const payload = {
            available: true,
            name: String(setupAsset.name || 'TnTxkLauncher-setup.exe'),
            sizeBytes: Number(setupAsset.size || 0),
            downloadUrl: setupAsset.browser_download_url,
            tag: String(data.tag_name || ''),
            releaseUrl: String(data.html_url || `https://github.com/${repo}/releases`),
            publishedAt: String(data.published_at || ''),
            actionsUrl,
          };
          cachedWinSetup = { checkedAt: now, payload };
          return res.json(payload);
        }
      }
    } catch {
      // Fallback below when offline or no release exists yet
    }
    const fallback = {
      available: false,
      actionsUrl,
      releasesUrl: `https://github.com/${repo}/releases`,
    };
    cachedWinSetup = { checkedAt: now, payload: fallback };
    return res.json(fallback);
  });

  // Downloadable GitHub Actions kit to compile a standalone Windows Setup EXE (SKLauncher-style)
  app.get('/api/windows/exe-kit', (_req, res) => {
    const wfPath = path.join(process.cwd(), '.github', 'workflows', 'build-tntxk-exe.yml');
    const mainPath = path.join(process.cwd(), 'desktop', 'main.cjs');
    const pkgPath = path.join(process.cwd(), 'desktop', 'package.json');
    const nshPath = path.join(process.cwd(), 'desktop', 'installer.nsh');
    const icoPath = path.join(process.cwd(), 'public', 'tntxk-logo.ico');

    const readmePtBr = `# Como gerar o SEU TnTxkLauncher-setup.exe (Igual ao SKLauncher)

Este kit gera um **instalador Windows real (\`TnTxkLauncher-2.3.31-setup.exe\`)** com o mesmo fluxo do **SKlauncher-setup**:
1. Tela de boas-vindas em Portugues do Brasil
2. Escolha da pasta onde instalar
3. **Tela de carregamento** com barra de progresso instalando o app e o motor interno (sem \`TnTxk-Executor.bat\` separado!)
4. Tela final perguntando: **"Posso abrir o TnTxk Launcher para voce agora?"**

## Passo a passo (gratis pelo GitHub, sem programar)

1. Envie esta atualizacao (**v2.3.31**) para o seu repositorio no GitHub (\`desktop/\` e \`.github/workflows/build-tntxk-exe.yml\` ja vao junto!).
2. Abra o seu repositorio no GitHub e clique na aba **Actions**.
3. No menu da esquerda, clique em **Build TnTxk Windows Setup EXE**.
4. Clique em **Run workflow** e aguarde ficar verde (~5 a 8 minutos).
5. O workflow publica automaticamente o **\`TnTxkLauncher-2.3.31-setup.exe\`** em **Releases** (e o botao do site passa a baixar o \`.exe\` direto em 1 clique!).
6. Voce tambem pode baixar direto em **Artifacts → TnTxk-Launcher-Setup-EXE**.

Criado para o TnTxk Launcher (Criador: luigifgiko).
`;

    const zipEntries: Array<{ name: string; data: Buffer }> = [
      { name: 'README-GERAR-EXE.md', data: Buffer.from(readmePtBr, 'utf8') },
    ];
    if (fs.existsSync(wfPath)) {
      zipEntries.push({ name: '.github/workflows/build-tntxk-exe.yml', data: fs.readFileSync(wfPath) });
    }
    if (fs.existsSync(mainPath)) {
      zipEntries.push({ name: 'desktop/main.cjs', data: fs.readFileSync(mainPath) });
    }
    if (fs.existsSync(pkgPath)) {
      zipEntries.push({ name: 'desktop/package.json', data: fs.readFileSync(pkgPath) });
    }
    if (fs.existsSync(nshPath)) {
      zipEntries.push({ name: 'desktop/installer.nsh', data: fs.readFileSync(nshPath) });
    }
    if (fs.existsSync(icoPath)) {
      zipEntries.push({ name: 'public/tntxk-logo.ico', data: fs.readFileSync(icoPath) });
    }

    const zipBuf = createZipBuffer(zipEntries);
    res.setHeader('Content-Type', 'application/zip');
    res.setHeader('Content-Disposition', 'attachment; filename="TnTxk-Windows-Setup-Kit.zip"');
    res.setHeader('Cache-Control', 'no-store');
    res.send(zipBuf);
  });

  // Safe pure-Node ZIP reader (STORE & DEFLATE, strict path & size limits)
  function isSafeZipEntryPath(rawName: string): boolean {
    if (!rawName || rawName.includes('\0')) return false;
    const normalized = rawName.replace(/\\/g, '/');
    if (normalized.startsWith('/') || /^[a-zA-Z]:/.test(normalized)) return false;
    const parts = normalized.split('/');
    return parts.every((seg) => seg !== '..');
  }

  function readZipEntries(
    zipBuf: Buffer,
    limits = { maxEntries: 128, maxEntryBytes: 4 * 1024 * 1024, maxTotalBytes: 16 * 1024 * 1024 }
  ): Map<string, Buffer> {
    if (zipBuf.length < 22) {
      throw new Error('Arquivo .mrpack inválido ou corrompido.');
    }
    const minOffset = Math.max(0, zipBuf.length - 65557);
    let eocdOffset = -1;
    for (let i = zipBuf.length - 22; i >= minOffset; i -= 1) {
      if (zipBuf.readUInt32LE(i) === 0x06054b50) {
        eocdOffset = i;
        break;
      }
    }
    if (eocdOffset < 0) {
      throw new Error('Cabeçalho ZIP (.mrpack) não encontrado.');
    }

    const totalEntries = zipBuf.readUInt16LE(eocdOffset + 10);
    const cdSize = zipBuf.readUInt32LE(eocdOffset + 12);
    const cdOffset = zipBuf.readUInt32LE(eocdOffset + 16);

    if (totalEntries > limits.maxEntries) {
      throw new Error(`O pacote contém arquivos demais (limite de ${limits.maxEntries}).`);
    }
    if (cdOffset + cdSize > zipBuf.length) {
      throw new Error('Diretório interno do .mrpack está truncado.');
    }

    const out = new Map<string, Buffer>();
    let pos = cdOffset;
    let totalExtracted = 0;

    for (let i = 0; i < totalEntries; i += 1) {
      if (pos + 46 > zipBuf.length || zipBuf.readUInt32LE(pos) !== 0x02014b50) {
        throw new Error('Estrutura interna inválida no .mrpack.');
      }
      const method = zipBuf.readUInt16LE(pos + 10);
      const compressedSize = zipBuf.readUInt32LE(pos + 20);
      const uncompressedSize = zipBuf.readUInt32LE(pos + 24);
      const nameLen = zipBuf.readUInt16LE(pos + 28);
      const extraLen = zipBuf.readUInt16LE(pos + 30);
      const commentLen = zipBuf.readUInt16LE(pos + 32);
      const localHeaderOffset = zipBuf.readUInt32LE(pos + 42);

      const entryName = zipBuf
        .subarray(pos + 46, pos + 46 + nameLen)
        .toString('utf8')
        .replace(/\\/g, '/');
      pos += 46 + nameLen + extraLen + commentLen;

      if (!isSafeZipEntryPath(entryName)) {
        throw new Error('O arquivo .mrpack contém um caminho não permitido.');
      }
      if (entryName.endsWith('/')) continue;

      if (uncompressedSize > limits.maxEntryBytes) {
        throw new Error(`Arquivo interno excede o limite de segurança: ${entryName}`);
      }
      if (totalExtracted + uncompressedSize > limits.maxTotalBytes) {
        throw new Error('Tamanho descompactado do .mrpack excede o limite permitido.');
      }

      if (localHeaderOffset + 30 > zipBuf.length || zipBuf.readUInt32LE(localHeaderOffset) !== 0x04034b50) {
        throw new Error('Entrada local inválida no .mrpack.');
      }
      const localNameLen = zipBuf.readUInt16LE(localHeaderOffset + 26);
      const localExtraLen = zipBuf.readUInt16LE(localHeaderOffset + 28);
      const dataStart = localHeaderOffset + 30 + localNameLen + localExtraLen;
      const dataEnd = dataStart + compressedSize;
      if (dataEnd > zipBuf.length) {
        throw new Error('Dados compactados incompletos no .mrpack.');
      }

      const compSlice = zipBuf.subarray(dataStart, dataEnd);
      let raw: Buffer;
      if (method === 0) {
        raw = Buffer.from(compSlice);
      } else if (method === 8) {
        raw = zlib.inflateRawSync(compSlice, { maxOutputLength: limits.maxEntryBytes });
      } else {
        throw new Error(`Método de compactação não suportado no .mrpack (${method}).`);
      }

      totalExtracted += raw.length;
      if (totalExtracted > limits.maxTotalBytes) {
        throw new Error('Tamanho descompactado do .mrpack excede o limite permitido.');
      }
      out.set(entryName, raw);
    }

    return out;
  }

  const ALLOWED_INSTANCE_LOADERS = new Set(['vanilla', 'fabric', 'forge', 'neoforge']);
  const ALLOWED_INSTANCE_ICONS = new Set([
    'grass',
    'tnt',
    'diamond_sword',
    'pickaxe',
    'crafting',
    'redstone',
    'ender_pearl',
    'creeper',
    'command',
    'golden_apple',
    'chest',
    'netherite',
    'custom',
  ]);
  const ALLOWED_CONTENT_KINDS = new Set(['mod', 'shader', 'modpack', 'resourcepack', 'datapack']);
  const ALLOWED_MRPACK_HOSTS = new Set([
    'cdn.modrinth.com',
    'edge.forgecdn.net',
    'mediafilez.forgecdn.net',
    'github.com',
    'objects.githubusercontent.com',
  ]);

  function sanitizeSafeImageUrl(raw: unknown): string | undefined {
    if (typeof raw !== 'string') return undefined;
    const trimmed = raw.trim();
    if (!trimmed) return undefined;
    if (/^data:image\/(png|jpeg|jpg|webp);base64,[A-Za-z0-9+/=\s]+$/i.test(trimmed)) {
      return trimmed.length <= 2_100_000 ? trimmed : undefined;
    }
    try {
      const parsed = new URL(trimmed);
      if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
        return parsed.toString();
      }
    } catch {
      return undefined;
    }
    return undefined;
  }

  function isSafeMrpackDownloadUrl(raw: unknown): boolean {
    if (typeof raw !== 'string') return false;
    try {
      const parsed = new URL(raw);
      return parsed.protocol === 'https:' && ALLOWED_MRPACK_HOSTS.has(parsed.hostname.toLowerCase());
    } catch {
      return false;
    }
  }

  // Full Instance Export as standard Modrinth .mrpack (includes TnTxk metadata + custom icon)
  app.post('/api/instances/export-mrpack', async (req, res) => {
    const rawInst = req.body?.instance;
    if (!rawInst || typeof rawInst !== 'object') {
      return res.status(400).json({ error: 'Instância inválida para exportação.' });
    }

    const name = String(rawInst.name || 'Instância TnTxk').trim().slice(0, 64) || 'Instância TnTxk';
    const mcVersion = String(rawInst.mcVersion || '1.21.4').trim();
    if (!/^[a-zA-Z0-9._+-]{1,32}$/.test(mcVersion)) {
      return res.status(400).json({ error: 'Versão do Minecraft inválida.' });
    }

    const loader = ALLOWED_INSTANCE_LOADERS.has(String(rawInst.loader || '').toLowerCase())
      ? String(rawInst.loader).toLowerCase()
      : 'vanilla';
    const loaderVersion = String(rawInst.loaderVersion || 'Oficial').trim().slice(0, 48) || 'Oficial';
    const iconId = ALLOWED_INSTANCE_ICONS.has(String(rawInst.iconId || ''))
      ? String(rawInst.iconId)
      : 'tnt';
    const ramMbNum = Number(rawInst.ramMb);
    const ramMb = Number.isFinite(ramMbNum)
      ? Math.max(512, Math.min(32768, Math.round(ramMbNum)))
      : 4096;
    const jvmArgs = String(rawInst.jvmArgs || '').trim().slice(0, 1024);

    interface NormalizedMrpackMod {
      id: string;
      name: string;
      fileName: string;
      version: string;
      author: string;
      enabled: boolean;
      source: 'local' | 'catalog';
      sizeKb: number;
      description: string;
      kind: string;
      slug?: string;
      iconUrl?: string;
    }

    const rawMods: unknown[] = Array.isArray(rawInst.mods) ? rawInst.mods.slice(0, 120) : [];
    const normalizedMods: NormalizedMrpackMod[] = rawMods
      .filter((m: unknown): m is Record<string, unknown> => Boolean(m && typeof m === 'object'))
      .map((m: Record<string, unknown>, idx: number): NormalizedMrpackMod => {
        const kind = ALLOWED_CONTENT_KINDS.has(String(m.kind || 'mod')) ? String(m.kind || 'mod') : 'mod';
        const safeFileName = String(m.fileName || `mod-${idx + 1}.jar`)
          .replace(/[/\\]/g, '')
          .slice(0, 120);
        const safeSlug = String(m.slug || '').trim().slice(0, 96) || undefined;
        const safeIcon = sanitizeSafeImageUrl(m.iconUrl);
        return {
          id: String(m.id || `mod-${idx + 1}`).slice(0, 96),
          name: String(m.name || safeFileName.replace(/\.(jar|zip|mrpack)$/i, '')).trim().slice(0, 96),
          fileName: safeFileName || `mod-${idx + 1}.jar`,
          version: String(m.version || '1.0').trim().slice(0, 48),
          author: String(m.author || 'Comunidade').trim().slice(0, 64),
          enabled: m.enabled !== false,
          source: m.source === 'local' ? 'local' : 'catalog',
          sizeKb: Number.isFinite(Number(m.sizeKb)) ? Math.max(0, Math.round(Number(m.sizeKb))) : 0,
          description: String(m.description || '').trim().slice(0, 320),
          kind,
          ...(safeSlug ? { slug: safeSlug } : {}),
          ...(safeIcon ? { iconUrl: safeIcon } : {}),
        };
      });

    // Resolve standard Modrinth download URLs for enabled mods/packs with slug
    const files: Array<{
      path: string;
      hashes: Record<string, string>;
      downloads: string[];
      fileSize: number;
    }> = [];
    const resolvedCandidates = normalizedMods.filter((m) => m.enabled && m.slug).slice(0, 36);

    await Promise.all(
      resolvedCandidates.map(async (mod) => {
        const slug = mod.slug!;
        const folder =
          mod.kind === 'shader'
            ? 'shaderpacks'
            : mod.kind === 'resourcepack'
            ? 'resourcepacks'
            : mod.kind === 'datapack'
            ? 'datapacks'
            : 'mods';
        try {
          const loaderFilter =
            mod.kind === 'mod' && loader !== 'vanilla'
              ? `&loaders=${encodeURIComponent(JSON.stringify([loader]))}`
              : '';
          let resp = await fetch(
            `https://api.modrinth.com/v2/project/${encodeURIComponent(slug)}/version?game_versions=${encodeURIComponent(JSON.stringify([mcVersion]))}${loaderFilter}`,
            { headers: { 'User-Agent': 'TnTxkLauncher/2.3.25' }, signal: AbortSignal.timeout(3500) }
          );
          let list = resp.ok ? await resp.json() : [];
          if (!Array.isArray(list) || list.length === 0) {
            resp = await fetch(
              `https://api.modrinth.com/v2/project/${encodeURIComponent(slug)}/version`,
              { headers: { 'User-Agent': 'TnTxkLauncher/2.3.25' }, signal: AbortSignal.timeout(3500) }
            );
            list = resp.ok ? await resp.json() : [];
          }
          const f0 = list?.[0]?.files?.[0];
          const cleanName = String(f0?.filename || '').replace(/[/\\]/g, '');
          if (cleanName && f0?.url && isSafeMrpackDownloadUrl(f0.url)) {
            files.push({
              path: `${folder}/${cleanName}`,
              hashes: {
                ...(f0.hashes?.sha1 ? { sha1: String(f0.hashes.sha1) } : {}),
                ...(f0.hashes?.sha512 ? { sha512: String(f0.hashes.sha512) } : {}),
              },
              downloads: [String(f0.url)],
              fileSize: Number(f0.size || 0),
            });
          }
        } catch {
          // ignore network timeout for single mod
        }
      })
    );

    const dependencies: Record<string, string> = { minecraft: mcVersion };
    if (loader === 'fabric' && loaderVersion && loaderVersion !== 'Oficial') {
      dependencies['fabric-loader'] = loaderVersion;
    } else if (loader === 'neoforge' && loaderVersion && loaderVersion !== 'Oficial') {
      dependencies.neoforge = loaderVersion;
    } else if (loader === 'forge' && loaderVersion && loaderVersion !== 'Oficial') {
      dependencies.forge = loaderVersion;
    }

    const mrIndex = {
      formatVersion: 1,
      game: 'minecraft',
      versionId: `${mcVersion}-${loader}-tntxk`,
      name,
      summary: `Exportado pelo TnTxk Launcher (${loader} ${mcVersion} · ${normalizedMods.length} item(ns))`,
      dependencies,
      files,
    };

    const zipEntries: Array<{ name: string; data: Buffer }> = [
      { name: 'modrinth.index.json', data: Buffer.from(JSON.stringify(mrIndex, null, 2), 'utf8') },
    ];

    let customIconFile: string | undefined;
    const rawIconDataUrl =
      typeof rawInst.customIconDataUrl === 'string' ? rawInst.customIconDataUrl.trim() : '';
    const iconMatch = rawIconDataUrl.match(/^data:image\/(png|jpeg|jpg|webp);base64,([A-Za-z0-9+/=\s]+)$/i);
    if (iconMatch) {
      const ext = iconMatch[1].toLowerCase() === 'jpeg' ? 'jpg' : iconMatch[1].toLowerCase();
      const iconBuf = Buffer.from(iconMatch[2].replace(/\s+/g, ''), 'base64');
      if (iconBuf.length > 0 && iconBuf.length <= 1_500_000) {
        customIconFile = `tntxk-icon.${ext}`;
        zipEntries.push({ name: `overrides/${customIconFile}`, data: iconBuf });
      }
    }

    const tntxkManifest = {
      schema: 'tntxk-instance-v1',
      exportedAt: new Date().toISOString(),
      name,
      mcVersion,
      loader,
      loaderVersion,
      iconId,
      ...(customIconFile ? { customIconFile } : {}),
      ramMb,
      jvmArgs,
      mods: normalizedMods,
    };
    zipEntries.push({
      name: 'overrides/tntxk-instance.json',
      data: Buffer.from(JSON.stringify(tntxkManifest, null, 2), 'utf8'),
    });

    const mrpackBuf = createZipBuffer(zipEntries);
    const safeSlug =
      name
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '') || 'instancia';

    res.setHeader('Content-Type', 'application/x-modrinth-modpack+zip');
    res.setHeader('Content-Disposition', `attachment; filename="TnTxk-${safeSlug}.mrpack"`);
    res.setHeader('X-TnTxk-Resolved-Files', String(files.length));
    res.send(mrpackBuf);
  });

  // 1-Click Instance Import from standard .mrpack (TnTxk exports or third-party Modrinth modpacks)
  app.post('/api/instances/import-mrpack', async (req, res) => {
    const base64 = typeof req.body?.base64 === 'string' ? req.body.base64.trim() : '';
    const fallbackName = String(req.body?.fileName || 'Instância Importada')
      .replace(/\.(mrpack|zip)$/i, '')
      .replace(/[_-]+/g, ' ')
      .trim()
      .slice(0, 64);

    if (!base64) {
      return res.status(400).json({ error: 'Arquivo .mrpack vazio ou não enviado.' });
    }
    if (base64.length > 8_500_000) {
      return res.status(413).json({ error: 'Arquivo .mrpack excede o limite de 6 MB.' });
    }

    try {
      const zipBuf = Buffer.from(base64, 'base64');
      const entries = readZipEntries(zipBuf);
      const indexBuf = entries.get('modrinth.index.json');
      if (!indexBuf) {
        return res.status(400).json({
          error: 'Este arquivo não contém modrinth.index.json. Selecione um pacote .mrpack válido.',
        });
      }

      const mrIndex = JSON.parse(indexBuf.toString('utf8')) as {
        formatVersion?: number;
        game?: string;
        name?: string;
        dependencies?: Record<string, string>;
        files?: Array<{ path?: string; fileSize?: number; downloads?: string[] }>;
      };

      if (mrIndex.formatVersion !== 1 || (mrIndex.game && mrIndex.game !== 'minecraft')) {
        return res.status(400).json({ error: 'Formato de .mrpack não suportado (esperado formatVersion 1 para Minecraft).' });
      }

      const deps = mrIndex.dependencies && typeof mrIndex.dependencies === 'object' ? mrIndex.dependencies : {};
      let detectedMcVersion = String(deps.minecraft || '1.21.4').trim();
      if (!/^[a-zA-Z0-9._+-]{1,32}$/.test(detectedMcVersion)) detectedMcVersion = '1.21.4';

      let detectedLoader: 'vanilla' | 'fabric' | 'forge' | 'neoforge' = 'vanilla';
      let detectedLoaderVersion = 'Oficial';
      if (deps['fabric-loader']) {
        detectedLoader = 'fabric';
        detectedLoaderVersion = String(deps['fabric-loader']).slice(0, 48);
      } else if (deps.neoforge) {
        detectedLoader = 'neoforge';
        detectedLoaderVersion = String(deps.neoforge).slice(0, 48);
      } else if (deps.forge) {
        detectedLoader = 'forge';
        detectedLoaderVersion = String(deps.forge).slice(0, 48);
      }

      let name = String(mrIndex.name || fallbackName || 'Instância Importada').trim().slice(0, 64);
      let iconId = 'tnt';
      let ramMb = 4096;
      let jvmArgs = '';
      let customIconDataUrl: string | undefined;
      let source: 'tntxk' | 'mrpack' = 'mrpack';
      let restoredSettings = false;
      let mods: Array<Record<string, unknown>> = [];

      const tntxkBuf = entries.get('overrides/tntxk-instance.json');
      if (tntxkBuf) {
        try {
          const tntxk = JSON.parse(tntxkBuf.toString('utf8')) as Record<string, unknown>;
          if (tntxk.schema === 'tntxk-instance-v1') {
            source = 'tntxk';
            restoredSettings = true;
            if (typeof tntxk.name === 'string' && tntxk.name.trim()) {
              name = tntxk.name.trim().slice(0, 64);
            }
            if (typeof tntxk.mcVersion === 'string' && /^[a-zA-Z0-9._+-]{1,32}$/.test(tntxk.mcVersion.trim())) {
              detectedMcVersion = tntxk.mcVersion.trim();
            }
            if (typeof tntxk.loader === 'string' && ALLOWED_INSTANCE_LOADERS.has(tntxk.loader.toLowerCase())) {
              detectedLoader = tntxk.loader.toLowerCase() as 'vanilla' | 'fabric' | 'forge' | 'neoforge';
            }
            if (typeof tntxk.loaderVersion === 'string' && tntxk.loaderVersion.trim()) {
              detectedLoaderVersion = tntxk.loaderVersion.trim().slice(0, 48);
            }
            if (typeof tntxk.iconId === 'string' && ALLOWED_INSTANCE_ICONS.has(tntxk.iconId)) {
              iconId = tntxk.iconId;
            }
            const ramNum = Number(tntxk.ramMb);
            if (Number.isFinite(ramNum)) {
              ramMb = Math.max(512, Math.min(32768, Math.round(ramNum)));
            }
            if (typeof tntxk.jvmArgs === 'string') {
              jvmArgs = tntxk.jvmArgs.trim().slice(0, 1024);
            }
            if (Array.isArray(tntxk.mods)) {
              mods = tntxk.mods.slice(0, 120).map((m: Record<string, unknown>, idx: number) => ({
                id: String(m?.id || `mod-${Date.now()}-${idx}`),
                name: String(m?.name || m?.fileName || `Mod ${idx + 1}`).slice(0, 96),
                fileName: String(m?.fileName || `mod-${idx + 1}.jar`).replace(/[/\\]/g, '').slice(0, 120),
                version: String(m?.version || '1.0').slice(0, 48),
                author: String(m?.author || 'Comunidade').slice(0, 64),
                enabled: m?.enabled !== false,
                source: m?.source === 'local' ? 'local' : 'catalog',
                sizeKb: Number.isFinite(Number(m?.sizeKb)) ? Math.max(0, Math.round(Number(m.sizeKb))) : 0,
                description: String(m?.description || '').slice(0, 320),
                kind: ALLOWED_CONTENT_KINDS.has(String(m?.kind || 'mod')) ? String(m?.kind || 'mod') : 'mod',
                ...(typeof m?.slug === 'string' && m.slug.trim() ? { slug: m.slug.trim().slice(0, 96) } : {}),
                ...(sanitizeSafeImageUrl(m?.iconUrl) ? { iconUrl: sanitizeSafeImageUrl(m?.iconUrl) } : {}),
              }));
            }
            if (typeof tntxk.customIconFile === 'string') {
              const safeIconKey = `overrides/${tntxk.customIconFile.replace(/[/\\]/g, '')}`;
              const iconBuf = entries.get(safeIconKey);
              if (iconBuf && iconBuf.length > 0 && iconBuf.length <= 1_500_000) {
                const mime = safeIconKey.endsWith('.jpg')
                  ? 'image/jpeg'
                  : safeIconKey.endsWith('.webp')
                  ? 'image/webp'
                  : 'image/png';
                customIconDataUrl = `data:${mime};base64,${iconBuf.toString('base64')}`;
              }
            }
          }
        } catch {
          // fallback cleanly to modrinth.index.json only
        }
      }

      // If no TnTxk mod list was embedded, derive mods from standard modrinth.index.json files[]
      if (mods.length === 0 && Array.isArray(mrIndex.files)) {
        mods = mrIndex.files.slice(0, 120).map((f, idx) => {
          const p = String(f?.path || '').replace(/\\/g, '/');
          const fileName = p.split('/').pop() || `arquivo-${idx + 1}.jar`;
          const kind = p.startsWith('shaderpacks/')
            ? 'shader'
            : p.startsWith('resourcepacks/')
            ? 'resourcepack'
            : p.startsWith('datapacks/')
            ? 'datapack'
            : 'mod';
          const cleanName = fileName
            .replace(/\.(jar|zip|mrpack)$/i, '')
            .replace(/[-_]+/g, ' ')
            .trim()
            .slice(0, 96);
          return {
            id: `mr-${idx + 1}-${fileName.slice(0, 24)}`,
            name: cleanName || fileName,
            fileName: fileName.slice(0, 120),
            version: 'Modrinth',
            author: 'Modrinth',
            enabled: true,
            source: 'catalog',
            sizeKb: Number.isFinite(Number(f?.fileSize)) ? Math.max(0, Math.round(Number(f.fileSize) / 1024)) : 0,
            description: 'Importado de pacote .mrpack',
            kind,
          };
        });
      }

      return res.json({
        ok: true,
        source,
        stats: {
          totalMods: mods.length,
          restoredSettings,
          hasCustomIcon: Boolean(customIconDataUrl),
        },
        instance: {
          name,
          mcVersion: detectedMcVersion,
          loader: detectedLoader,
          loaderVersion: detectedLoaderVersion,
          iconId,
          ...(customIconDataUrl ? { customIconDataUrl } : {}),
          ramMb,
          jvmArgs,
          mods,
        },
      });
    } catch (err) {
      return res.status(400).json({
        error: err instanceof Error ? err.message : 'Falha ao processar o arquivo .mrpack.',
      });
    }
  });

  app.get('/api/sklauncher/scan', (_req, res) => {
    if (process.platform !== 'win32') {
      return res.json({
        ok: true,
        found: false,
        hasSklauncher: false,
        isRemoteHost: true,
        items: [],
      });
    }
    return res.json(scanSklauncherOnDisk());
  });

  // Safe filename/folder sanitizers for local Windows instance content management
  const sanitizeInstFolder = (raw: string): string =>
    String(raw || '').replace(/[^a-zA-Z0-9_-]+/g, '_').replace(/^_+|_+$/g, '') || 'Instancia';

  const sanitizeBaseFile = (raw: string): string => path.basename(String(raw || '').trim());

  const contentSubdirForKind = (kind: string): string => {
    if (kind === 'shader' || kind === 'shaderpacks') return 'shaderpacks';
    if (kind === 'resourcepack' || kind === 'resourcepacks') return 'resourcepacks';
    if (kind === 'datapack' || kind === 'datapacks') return 'datapacks';
    return 'mods';
  };

  const iconMimeForPath = (entryName: string): string | null => {
    const lower = entryName.toLowerCase();
    if (lower.endsWith('.png')) return 'image/png';
    if (lower.endsWith('.jpg') || lower.endsWith('.jpeg')) return 'image/jpeg';
    if (lower.endsWith('.webp')) return 'image/webp';
    return null;
  };

  const pickIconPath = (iconVal: unknown): string => {
    if (typeof iconVal === 'string') return iconVal.trim();
    if (iconVal && typeof iconVal === 'object') {
      const entries = Object.entries(iconVal as Record<string, unknown>)
        .filter(([, v]) => typeof v === 'string' && String(v).trim().length > 0)
        .map(([k, v]) => ({ size: parseInt(k, 10) || 0, path: String(v).trim() }));
      if (entries.length === 0) return '';
      entries.sort((a, b) => b.size - a.size);
      const best = entries.find((e) => e.size >= 64 && e.size <= 256) || entries[0];
      return best.path;
    }
    return '';
  };

  const computeFileSha1 = (filePath: string): string => {
    try {
      const stat = fs.statSync(filePath);
      if (!stat.isFile() || stat.size > 150 * 1024 * 1024) return '';
      const hash = crypto.createHash('sha1');
      hash.update(fs.readFileSync(filePath));
      return hash.digest('hex').toLowerCase();
    } catch {
      return '';
    }
  };

  // Minimal zero-dependency ZIP central directory reader to extract mod metadata + embedded icons from .jar files
  const readZipBinaryEntry = (
    filePath: string,
    targetNames: string[],
    maxBytes = 512 * 1024
  ): { entryName: string; data: Buffer } | null => {
    let fd: number | null = null;
    try {
      const stat = fs.statSync(filePath);
      if (stat.size < 22 || stat.size > 150 * 1024 * 1024) return null;
      fd = fs.openSync(filePath, 'r');
      const tailLen = Math.min(stat.size, 65557);
      const tail = Buffer.alloc(tailLen);
      fs.readSync(fd, tail, 0, tailLen, stat.size - tailLen);
      let eocdOffset = -1;
      for (let i = tail.length - 22; i >= 0; i -= 1) {
        if (tail.readUInt32LE(i) === 0x06054b50) {
          eocdOffset = i;
          break;
        }
      }
      if (eocdOffset < 0) return null;
      const cdSize = tail.readUInt32LE(eocdOffset + 12);
      const cdOffset = tail.readUInt32LE(eocdOffset + 16);
      if (cdSize === 0 || cdOffset + cdSize > stat.size) return null;

      const cd = Buffer.alloc(cdSize);
      fs.readSync(fd, cd, 0, cdSize, cdOffset);
      const targetSet = new Set(targetNames.map((n) => n.replace(/^\/+/, '').replace(/\\/g, '/').toLowerCase()));
      let p = 0;
      while (p + 46 <= cd.length) {
        if (cd.readUInt32LE(p) !== 0x02014b50) break;
        const method = cd.readUInt16LE(p + 10);
        const compSize = cd.readUInt32LE(p + 20);
        const uncompSize = cd.readUInt32LE(p + 24);
        const nameLen = cd.readUInt16LE(p + 28);
        const extraLen = cd.readUInt16LE(p + 30);
        const commentLen = cd.readUInt16LE(p + 32);
        const localOffset = cd.readUInt32LE(p + 42);
        const entryName = cd.subarray(p + 46, p + 46 + nameLen).toString('utf8');
        const normalizedEntry = entryName.replace(/^\/+/, '').replace(/\\/g, '/').toLowerCase();
        if (targetSet.has(normalizedEntry) && compSize <= maxBytes && uncompSize <= maxBytes) {
          const lhdr = Buffer.alloc(30);
          fs.readSync(fd, lhdr, 0, 30, localOffset);
          if (lhdr.readUInt32LE(0) === 0x04034b50) {
            const lNameLen = lhdr.readUInt16LE(26);
            const lExtraLen = lhdr.readUInt16LE(28);
            const dataBuf = Buffer.alloc(compSize);
            fs.readSync(fd, dataBuf, 0, compSize, localOffset + 30 + lNameLen + lExtraLen);
            const out = method === 0 ? dataBuf : method === 8 ? zlib.inflateRawSync(dataBuf) : null;
            if (out && out.length <= maxBytes) return { entryName, data: out };
          }
        }
        p += 46 + nameLen + extraLen + commentLen;
      }
      return null;
    } catch {
      return null;
    } finally {
      if (fd !== null) {
        try {
          fs.closeSync(fd);
        } catch {
          // ignore
        }
      }
    }
  };

  const readZipTextEntry = (filePath: string, targetNames: string[]): { entryName: string; text: string } | null => {
    const bin = readZipBinaryEntry(filePath, targetNames, 512 * 1024);
    if (!bin) return null;
    return { entryName: bin.entryName, text: bin.data.toString('utf8') };
  };

  const extractEmbeddedJarIconDataUrl = (filePath: string, iconPath: string): string => {
    const cleaned = iconPath.replace(/^\/+/, '').replace(/\\/g, '/').trim();
    if (!cleaned) return '';
    const mime = iconMimeForPath(cleaned);
    if (!mime) return '';
    const bin = readZipBinaryEntry(filePath, [cleaned], 204800);
    if (!bin || bin.data.length === 0) return '';
    return `data:${mime};base64,${bin.data.toString('base64')}`;
  };

  const extractModMetadata = (filePath: string, fileName: string) => {
    const cleanBase = fileName.replace(/\.disabled$/i, '').replace(/\.(jar|zip|mrpack)$/i, '');
    const lower = fileName.replace(/\.disabled$/i, '').toLowerCase();
    const sha1 = computeFileSha1(filePath);
    if (!lower.endsWith('.jar')) {
      return { name: cleanBase, version: '', author: '', description: '', modId: '', iconUrl: '', sha1 };
    }
    const entry = readZipTextEntry(filePath, [
      'fabric.mod.json',
      'quilt.mod.json',
      'META-INF/neoforge.mods.toml',
      'META-INF/mods.toml',
    ]);
    if (!entry) return { name: cleanBase, version: '', author: '', description: '', modId: '', iconUrl: '', sha1 };

    try {
      const lowerEntry = entry.entryName.toLowerCase();
      if (lowerEntry.endsWith('.json')) {
        const j = JSON.parse(entry.text);
        if (lowerEntry === 'fabric.mod.json') {
          const authorVal = Array.isArray(j.authors)
            ? j.authors.map((a: unknown) => (typeof a === 'string' ? a : (a as { name?: string })?.name || '')).filter(Boolean).slice(0, 2).join(', ')
            : '';
          const iconPath = pickIconPath(j.icon);
          const iconUrl = iconPath ? extractEmbeddedJarIconDataUrl(filePath, iconPath) : '';
          return {
            name: typeof j.name === 'string' && j.name.trim() ? j.name.trim() : cleanBase,
            version: typeof j.version === 'string' ? j.version.trim() : '',
            author: authorVal,
            description: typeof j.description === 'string' ? j.description.trim() : '',
            modId: typeof j.id === 'string' ? j.id.trim() : '',
            iconUrl,
            sha1,
          };
        }
        const ql = j.quilt_loader?.metadata;
        if (ql) {
          const iconPath = pickIconPath(ql.icon);
          const iconUrl = iconPath ? extractEmbeddedJarIconDataUrl(filePath, iconPath) : '';
          return {
            name: typeof ql.name === 'string' && ql.name.trim() ? ql.name.trim() : cleanBase,
            version: typeof j.quilt_loader?.version === 'string' ? j.quilt_loader.version.trim() : '',
            author: '',
            description: typeof ql.description === 'string' ? ql.description.trim() : '',
            modId: typeof j.quilt_loader?.id === 'string' ? j.quilt_loader.id.trim() : '',
            iconUrl,
            sha1,
          };
        }
      } else {
        const nameMatch = entry.text.match(/^\s*displayName\s*=\s*"([^"]+)"/m);
        const modIdMatch = entry.text.match(/^\s*modId\s*=\s*"([^"]+)"/m);
        const verMatch = entry.text.match(/^\s*version\s*=\s*"([^"]+)"/m);
        const authMatch = entry.text.match(/^\s*authors\s*=\s*"([^"]+)"/m);
        const logoMatch = entry.text.match(/^\s*logoFile\s*=\s*"([^"]+)"/m);
        const descMatch = entry.text.match(/^\s*description\s*=\s*(?:'''([\s\S]*?)'''|"([^"]*)")/m);
        const rawVer = verMatch?.[1]?.trim() || '';
        const logoPath = logoMatch?.[1]?.trim() || '';
        const iconUrl = logoPath ? extractEmbeddedJarIconDataUrl(filePath, logoPath) : '';
        return {
          name: nameMatch?.[1]?.trim() || cleanBase,
          version: rawVer === '${file.jarVersion}' ? '' : rawVer,
          author: authMatch?.[1]?.trim() || '',
          description: (descMatch?.[1] || descMatch?.[2] || '').replace(/\s+/g, ' ').trim(),
          modId: modIdMatch?.[1]?.trim() || '',
          iconUrl,
          sha1,
        };
      }
    } catch {
      // ignore malformed metadata JSON/TOML
    }
    return { name: cleanBase, version: '', author: '', description: '', modId: '', iconUrl: '', sha1 };
  };

  const scanContentFolder = (
    dirPath: string,
    kind: 'mod' | 'resourcepack' | 'shader' | 'datapack',
    originDir: 'instance' | 'skGameDir' | 'minecraft'
  ) => {
    if (!dirPath || !fs.existsSync(dirPath)) return [];
    const allowedExt = kind === 'mod' ? ['.jar'] : ['.zip', '.jar'];
    const out: Array<Record<string, unknown>> = [];
    try {
      for (const f of fs.readdirSync(dirPath)) {
        const lower = f.toLowerCase();
        const isDisabled = lower.endsWith('.disabled');
        const activeName = isDisabled ? lower.slice(0, -'.disabled'.length) : lower;
        if (!allowedExt.some((ext) => activeName.endsWith(ext))) continue;
        const fullPath = path.join(dirPath, f);
        let st: fs.Stats;
        try {
          st = fs.statSync(fullPath);
          if (!st.isFile()) continue;
        } catch {
          continue;
        }
        const meta = extractModMetadata(fullPath, f);
        out.push({
          name: meta.name,
          fileName: f,
          kind,
          enabled: !isDisabled,
          sizeKb: Math.max(1, Math.round(st.size / 1024)),
          version: meta.version,
          author: meta.author,
          description: meta.description,
          modId: meta.modId,
          iconUrl: meta.iconUrl,
          sha1: meta.sha1,
          originDir,
        });
      }
    } catch {
      return [];
    }
    return out;
  };

  app.get('/api/instance/content/scan', (req, res) => {
    if (process.platform !== 'win32') {
      return res.json({
        ok: true,
        isRemoteHost: true,
        items: [],
        mcFallbackItems: [],
      });
    }
    const safeName = sanitizeInstFolder(String(req.query.instanceName || 'Instancia'));
    const skGameDir = String(req.query.skGameDir || '').trim();
    const rootDir = getWindowsTntxkRoot();
    const instanceDir = path.join(rootDir, 'instances', safeName);
    const mcDir = path.join(process.env.APPDATA || path.join(os.homedir(), 'AppData', 'Roaming'), '.minecraft');

    const kinds: Array<{ kind: 'mod' | 'resourcepack' | 'shader' | 'datapack'; folder: string }> = [
      { kind: 'mod', folder: 'mods' },
      { kind: 'resourcepack', folder: 'resourcepacks' },
      { kind: 'shader', folder: 'shaderpacks' },
      { kind: 'datapack', folder: 'datapacks' },
    ];

    const items: Array<Record<string, unknown>> = [];
    const seenKeys = new Set<string>();

    for (const k of kinds) {
      const fromInst = scanContentFolder(path.join(instanceDir, k.folder), k.kind, 'instance');
      for (const it of fromInst) {
        const key = `${k.kind}::${String(it.fileName).toLowerCase().replace(/\.disabled$/i, '')}`;
        if (!seenKeys.has(key)) {
          seenKeys.add(key);
          items.push(it);
        }
      }
      if (skGameDir && fs.existsSync(skGameDir)) {
        const fromSk = scanContentFolder(path.join(skGameDir, k.folder), k.kind, 'skGameDir');
        for (const it of fromSk) {
          const key = `${k.kind}::${String(it.fileName).toLowerCase().replace(/\.disabled$/i, '')}`;
          if (!seenKeys.has(key)) {
            seenKeys.add(key);
            items.push(it);
          }
        }
      }
    }

    const mcFallbackItems = scanContentFolder(path.join(mcDir, 'mods'), 'mod', 'minecraft').filter((it) => {
      const key = `mod::${String(it.fileName).toLowerCase().replace(/\.disabled$/i, '')}`;
      return !seenKeys.has(key);
    });

    return res.json({
      ok: true,
      instanceDir,
      modsDir: path.join(instanceDir, 'mods'),
      items,
      mcFallbackItems,
    });
  });

  const buildContentSearchDirs = (instanceName: unknown, rawInstanceName: unknown, skGameDir: unknown): string[] => {
    const safeName = sanitizeInstFolder(String(instanceName || 'Instancia'));
    const rootInstances = path.join(getWindowsTntxkRoot(), 'instances');
    const baseDirs = [path.join(rootInstances, safeName)];
    const rawBase = typeof rawInstanceName === 'string' ? path.basename(rawInstanceName.trim()) : '';
    if (rawBase && rawBase !== safeName && rawBase !== '.' && rawBase !== '..') {
      baseDirs.push(path.join(rootInstances, rawBase));
    }
    if (typeof skGameDir === 'string' && skGameDir.trim()) {
      baseDirs.push(skGameDir.trim());
    }
    const subfolders = ['mods', 'resourcepacks', 'shaderpacks', 'datapacks'];
    const dirs: string[] = [];
    const seen = new Set<string>();
    for (const base of baseDirs) {
      for (const sub of subfolders) {
        const d = path.join(base, sub);
        const key = d.toLowerCase();
        if (!seen.has(key)) {
          seen.add(key);
          dirs.push(d);
        }
      }
    }
    return dirs;
  };

  app.post('/api/instance/content/toggle', (req, res) => {
    if (process.platform !== 'win32') return res.json({ ok: false });
    const { instanceName, rawInstanceName, skGameDir, kind, fileName, enabled } = req.body || {};
    const safeFile = sanitizeBaseFile(fileName);
    if (!safeFile) return res.status(400).json({ ok: false });
    const preferredFolder = contentSubdirForKind(String(kind || 'mod'));
    const allDirs = buildContentSearchDirs(instanceName, rawInstanceName, skGameDir);
    const orderedDirs = [
      ...allDirs.filter((d) => path.basename(d).toLowerCase() === preferredFolder),
      ...allDirs.filter((d) => path.basename(d).toLowerCase() !== preferredFolder),
    ];
    const baseLower = safeFile.replace(/\.disabled$/i, '').toLowerCase();

    for (const dir of orderedDirs) {
      if (!fs.existsSync(dir)) continue;
      let entries: string[] = [];
      try {
        entries = fs.readdirSync(dir);
      } catch {
        continue;
      }
      const match = entries.find((f) => {
        const fl = f.toLowerCase();
        return fl === safeFile.toLowerCase() || fl === baseLower || fl === `${baseLower}.disabled`;
      });
      if (match) {
        const src = path.join(dir, match);
        const actualBase = match.replace(/\.disabled$/i, '');
        const desiredName = enabled ? actualBase : `${actualBase}.disabled`;
        const dst = path.join(dir, desiredName);
        if (src !== dst) {
          try {
            fs.renameSync(src, dst);
          } catch (err) {
            return res.json({ ok: false, error: (err as Error)?.message || 'Falha ao renomear arquivo.' });
          }
        }
        return res.json({ ok: true, fileName: desiredName });
      }
    }
    return res.json({ ok: false, error: 'Arquivo não encontrado na pasta da instância.' });
  });

  app.post('/api/instance/content/delete', (req, res) => {
    if (process.platform !== 'win32') {
      return res.json({ ok: false, deleted: false, deletedPaths: [], error: 'Servidor remoto não acessa sua pasta local.' });
    }
    const { instanceName, rawInstanceName, skGameDir, kind, fileName } = req.body || {};
    const safeFile = sanitizeBaseFile(fileName);
    if (!safeFile) {
      return res.status(400).json({ ok: false, deleted: false, deletedPaths: [], error: 'Nome de arquivo inválido.' });
    }
    const preferredFolder = contentSubdirForKind(String(kind || 'mod'));
    const allDirs = buildContentSearchDirs(instanceName, rawInstanceName, skGameDir);
    const orderedDirs = [
      ...allDirs.filter((d) => path.basename(d).toLowerCase() === preferredFolder),
      ...allDirs.filter((d) => path.basename(d).toLowerCase() !== preferredFolder),
    ];
    const baseLower = safeFile.replace(/\.disabled$/i, '').toLowerCase();

    const deletedPaths: string[] = [];
    const errors: string[] = [];

    for (const dir of orderedDirs) {
      if (!fs.existsSync(dir)) continue;
      let entries: string[] = [];
      try {
        entries = fs.readdirSync(dir);
      } catch {
        continue;
      }
      for (const f of entries) {
        const fl = f.toLowerCase();
        if (fl === safeFile.toLowerCase() || fl === baseLower || fl === `${baseLower}.disabled`) {
          const full = path.join(dir, f);
          try {
            const st = fs.statSync(full);
            if (!st.isFile()) continue;
            try {
              fs.chmodSync(full, 0o666);
            } catch {
              // ignore
            }
            fs.unlinkSync(full);
            deletedPaths.push(full);
          } catch (err) {
            errors.push((err as Error)?.message || `Não foi possível apagar ${f}`);
          }
        }
      }
    }
    const deleted = deletedPaths.length > 0;
    const errorMsg = deleted
      ? undefined
      : errors.length > 0
        ? `Não foi possível apagar o arquivo (feche o Minecraft se estiver aberto): ${errors[0]}`
        : 'Arquivo não encontrado na pasta da instância.';
    return res.json({ ok: deleted, deleted, deletedPaths, error: errorMsg });
  });

  // Modrinth icon & metadata lookup for local mods missing embedded JAR icons
  interface ModIconLookupEntry {
    iconUrl?: string;
    title?: string;
    description?: string;
    slug?: string;
  }
  const modIconCache = new Map<string, ModIconLookupEntry | null>();

  const cleanModQueryText = (rawName: string, fileName: string): string => {
    const base = (rawName || '').trim() || fileName.replace(/\.disabled$/i, '').replace(/\.(jar|zip|mrpack)$/i, '');
    return base
      .replace(/[\[\]()]/g, ' ')
      .replace(/\b(fabric|forge|neoforge|quilt|mc|mod)\b/gi, ' ')
      .replace(/[-_+]/g, ' ')
      .replace(/\bv?\d+(\.\d+){1,3}[a-z0-9-]*\b/gi, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  };

  const normalizeMatchToken = (s: string): string =>
    s.toLowerCase().replace(/[^a-z0-9]+/g, '');

  app.post('/api/mods/lookup-icons', async (req, res) => {
    const rawItems = Array.isArray(req.body?.items) ? req.body.items.slice(0, 50) : [];
    if (rawItems.length === 0) return res.json({ ok: true, results: {} });

    const headers = {
      'User-Agent': 'TnTxkLauncher/2.3.9 (mod-icon-lookup)',
      Accept: 'application/json',
    };

    const results: Record<string, ModIconLookupEntry> = {};
    const unresolved: Array<{ fileName: string; name: string; sha1: string; modId: string }> = [];

    for (const raw of rawItems) {
      const fileName = String(raw?.fileName || '').trim();
      if (!fileName) continue;
      const sha1 = String(raw?.sha1 || '').trim().toLowerCase();
      const modId = String(raw?.modId || '').trim();
      const name = String(raw?.name || '').trim();
      const cacheKey = sha1 ? `sha1:${sha1}` : `name:${normalizeMatchToken(modId || name || fileName)}`;
      if (modIconCache.has(cacheKey)) {
        const cached = modIconCache.get(cacheKey);
        if (cached && cached.iconUrl) results[fileName] = cached;
      } else {
        unresolved.push({ fileName, name, sha1, modId });
      }
    }

    // Step 1: Batch SHA-1 lookup on Modrinth (exact match)
    const shaItems = unresolved.filter((u) => /^[a-f0-9]{40}$/.test(u.sha1));
    const matchedFileNames = new Set<string>();
    if (shaItems.length > 0) {
      try {
        const hashResp = await fetch('https://api.modrinth.com/v2/version_files', {
          method: 'POST',
          headers: { ...headers, 'Content-Type': 'application/json' },
          body: JSON.stringify({
            hashes: Array.from(new Set(shaItems.map((u) => u.sha1))),
            algorithm: 'sha1',
          }),
        });
        if (hashResp.ok) {
          const versionMap = (await hashResp.json()) as Record<string, { project_id?: string }>;
          const projectIds = Array.from(
            new Set(
              Object.values(versionMap || {})
                .map((v) => v?.project_id)
                .filter((id): id is string => typeof id === 'string' && id.length > 0)
            )
          );
          if (projectIds.length > 0) {
            const projUrl = `https://api.modrinth.com/v2/projects?ids=${encodeURIComponent(JSON.stringify(projectIds))}`;
            const projResp = await fetch(projUrl, { headers });
            if (projResp.ok) {
              const projects = (await projResp.json()) as Array<{
                id?: string;
                slug?: string;
                title?: string;
                description?: string;
                icon_url?: string;
              }>;
              const projById = new Map<string, ModIconLookupEntry>();
              for (const p of projects || []) {
                if (!p?.id || !p.icon_url) continue;
                projById.set(p.id, {
                  iconUrl: p.icon_url,
                  title: p.title || undefined,
                  description: p.description || undefined,
                  slug: p.slug || undefined,
                });
              }
              for (const u of shaItems) {
                const pid = versionMap?.[u.sha1]?.project_id;
                const entry = pid ? projById.get(pid) : undefined;
                if (entry?.iconUrl) {
                  results[u.fileName] = entry;
                  matchedFileNames.add(u.fileName);
                  modIconCache.set(`sha1:${u.sha1}`, entry);
                }
              }
            }
          }
        }
      } catch {
        // continue to search fallback
      }
    }

    // Step 2: Cautious Modrinth search fallback for items without SHA-1 or no hash hit (max 12 per request)
    const fallbackItems = unresolved.filter((u) => !matchedFileNames.has(u.fileName)).slice(0, 12);
    await Promise.all(
      fallbackItems.map(async (u) => {
        const query = cleanModQueryText(u.name || u.modId, u.fileName);
        if (query.length < 2) return;
        const targetToken = normalizeMatchToken(u.name || u.modId || query);
        const modIdToken = normalizeMatchToken(u.modId || '');
        const cacheKey = u.sha1 ? `sha1:${u.sha1}` : `name:${normalizeMatchToken(u.modId || u.name || u.fileName)}`;
        try {
          const searchUrl = `https://api.modrinth.com/v2/search?query=${encodeURIComponent(query)}&limit=5&facets=${encodeURIComponent(
            '[["project_type:mod"]]'
          )}`;
          const sResp = await fetch(searchUrl, { headers });
          if (!sResp.ok) return;
          const sData = (await sResp.json()) as {
            hits?: Array<{
              slug?: string;
              title?: string;
              description?: string;
              icon_url?: string;
            }>;
          };
          const hits = Array.isArray(sData?.hits) ? sData.hits : [];
          const best = hits.find((h) => {
            if (!h?.icon_url) return false;
            const ht = normalizeMatchToken(h.title || '');
            const hs = normalizeMatchToken(h.slug || '');
            if (targetToken && (ht === targetToken || hs === targetToken)) return true;
            if (modIdToken && modIdToken.length >= 3 && (hs === modIdToken || ht === modIdToken)) return true;
            if (targetToken.length >= 4 && (ht.includes(targetToken) || targetToken.includes(ht)) && ht.length >= 4) {
              return true;
            }
            if (hs.length >= 4 && targetToken.length >= 4 && (hs.includes(targetToken) || targetToken.includes(hs))) {
              return true;
            }
            return false;
          });
          if (best?.icon_url) {
            const entry: ModIconLookupEntry = {
              iconUrl: best.icon_url,
              title: best.title || undefined,
              description: best.description || undefined,
              slug: best.slug || undefined,
            };
            results[u.fileName] = entry;
            modIconCache.set(cacheKey, entry);
          } else {
            modIconCache.set(cacheKey, null);
          }
        } catch {
          // ignore network errors per item
        }
      })
    );

    return res.json({ ok: true, results });
  });

  app.post('/api/instance/content/import-from-mc', (req, res) => {
    if (process.platform !== 'win32') return res.json({ ok: false });
    const { instanceName, fileNames } = req.body || {};
    if (!Array.isArray(fileNames) || fileNames.length === 0) return res.json({ ok: false });
    const safeName = sanitizeInstFolder(instanceName);
    const dstDir = path.join(getWindowsTntxkRoot(), 'instances', safeName, 'mods');
    const mcModsDir = path.join(process.env.APPDATA || path.join(os.homedir(), 'AppData', 'Roaming'), '.minecraft', 'mods');
    fs.mkdirSync(dstDir, { recursive: true });
    let copied = 0;
    for (const raw of fileNames) {
      const safeFile = sanitizeBaseFile(raw);
      if (!safeFile) continue;
      const src = path.join(mcModsDir, safeFile);
      const dst = path.join(dstDir, safeFile);
      if (fs.existsSync(src)) {
        try {
          fs.copyFileSync(src, dst);
          copied += 1;
        } catch {
          // ignore
        }
      }
    }
    return res.json({ ok: copied > 0, copied });
  });

  app.post('/api/instance/content/open-folder', (req, res) => {
    if (process.platform !== 'win32') return res.json({ ok: false });
    const { instanceName, skGameDir, subfolder } = req.body || {};
    const safeName = sanitizeInstFolder(instanceName);
    const allowedSubs = new Set(['mods', 'resourcepacks', 'shaderpacks', 'datapacks', 'saves', 'screenshots']);
    const sub = allowedSubs.has(String(subfolder || '')) ? String(subfolder) : '';
    const baseDir =
      skGameDir && typeof skGameDir === 'string' && fs.existsSync(skGameDir)
        ? skGameDir
        : path.join(getWindowsTntxkRoot(), 'instances', safeName);
    const targetDir = sub ? path.join(baseDir, sub) : baseDir;
    try {
      fs.mkdirSync(targetDir, { recursive: true });
      spawn('explorer.exe', [targetDir], { detached: true, stdio: 'ignore' }).unref();
      return res.json({ ok: true, path: targetDir });
    } catch {
      return res.json({ ok: false });
    }
  });

  app.post('/api/instance/delete-folder', (req, res) => {
    if (process.platform !== 'win32') {
      return res.json({ ok: false, deleted: false, deletedPaths: [], error: 'Servidor remoto não acessa sua pasta local.' });
    }
    const { instanceName, rawInstanceName } = req.body || {};
    const safeName = sanitizeInstFolder(String(instanceName || ''));
    const rootInstances = path.resolve(getWindowsTntxkRoot(), 'instances');
    const candidates = new Set<string>();
    if (safeName && safeName !== '.' && safeName !== '..') {
      candidates.add(safeName);
    }
    const rawBase = typeof rawInstanceName === 'string' ? path.basename(rawInstanceName.trim()) : '';
    const altSanitized = rawBase.replace(/[\\/:*?"<>|]+/g, '_').trim();
    if (altSanitized && altSanitized !== '.' && altSanitized !== '..') {
      candidates.add(altSanitized);
    }

    const deletedPaths: string[] = [];
    const errors: string[] = [];

    for (const folderName of candidates) {
      const target = path.resolve(rootInstances, folderName);
      // Strict containment check: only allow direct children of .tntxk/instances
      if (path.dirname(target).toLowerCase() !== rootInstances.toLowerCase()) continue;
      if (target.toLowerCase() === rootInstances.toLowerCase()) continue;
      if (!fs.existsSync(target)) continue;
      try {
        const st = fs.statSync(target);
        if (!st.isDirectory()) continue;
        fs.rmSync(target, { recursive: true, force: true, maxRetries: 2, retryDelay: 120 });
        deletedPaths.push(target);
      } catch (err) {
        errors.push((err as Error)?.message || `Não foi possível apagar ${folderName}`);
      }
    }

    const deleted = deletedPaths.length > 0;
    const errorMsg = deleted
      ? undefined
      : errors.length > 0
        ? `Não foi possível apagar a pasta (feche o Minecraft se estiver aberto): ${errors[0]}`
        : 'Pasta da instância não encontrada no disco.';
    return res.json({ ok: deleted, deleted, deletedPaths, error: errorMsg });
  });

  const windowsLaunchJobs = new Map<
    string,
    {
      pid?: number;
      lines: string[];
      partial: string;
      status: 'running' | 'exited';
      exitCode: number | null;
    }
  >();

  app.post('/api/windows/execute-ps', (req, res) => {
    if (process.platform !== 'win32') {
      return res.status(400).json({
        error: 'Este servidor está rodando na nuvem (Linux). Baixe o TnTxk-Executor.bat para rodar no seu Windows.',
      });
    }

    const { scriptName, scriptContent } = req.body || {};
    if (typeof scriptName !== 'string' || typeof scriptContent !== 'string') {
      return res.status(400).json({ error: 'Parâmetros inválidos.' });
    }

    const safeName = scriptName.replace(/[^a-zA-Z0-9_-]/g, '') || 'tntxk-launch';
    const scriptsDir = path.join(getWindowsTntxkRoot(), 'scripts');
    fs.mkdirSync(scriptsDir, { recursive: true });
    const scriptPath = path.join(scriptsDir, `${safeName}.ps1`);
    fs.writeFileSync(scriptPath, `\uFEFF${scriptContent}`, 'utf8');

    const jobId = `${Date.now()}-${Math.floor(Math.random() * 900 + 100)}`;
    const job = {
      pid: undefined as number | undefined,
      lines: [] as string[],
      partial: '',
      status: 'running' as 'running' | 'exited',
      exitCode: null as number | null,
    };
    windowsLaunchJobs.set(jobId, job);

    const pushChunk = (chunk: Buffer | string) => {
      const text = job.partial + chunk.toString('utf8');
      const parts = text.split(/\r?\n/);
      job.partial = parts.pop() ?? '';
      for (const p of parts) {
        if (p.trim() !== '') {
          job.lines.push(p);
          if (job.lines.length > 2500) job.lines.shift();
        }
      }
    };

    const child = spawn(
      'powershell.exe',
      ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', scriptPath],
      {
        detached: false,
        stdio: ['ignore', 'pipe', 'pipe'],
        windowsHide: true,
        env: { ...process.env, TNTXK_EMBEDDED: '1' },
      }
    );
    job.pid = child.pid;
    child.stdout?.on('data', pushChunk);
    child.stderr?.on('data', pushChunk);
    child.on('close', (code) => {
      if (job.partial.trim() !== '') {
        job.lines.push(job.partial.trim());
        job.partial = '';
      }
      job.status = 'exited';
      job.exitCode = typeof code === 'number' ? code : 0;
    });
    child.on('error', (err) => {
      job.lines.push(`[ERRO TNTXK] ${err.message}`);
      job.status = 'exited';
      job.exitCode = 1;
    });

    return res.json({ ok: true, jobId, scriptPath, hidden: true });
  });

  app.get('/api/windows/logs', (req, res) => {
    const jobId = String(req.query.jobId || '');
    const since = Math.max(0, Number(req.query.since || 0) || 0);
    const job = windowsLaunchJobs.get(jobId);
    if (!job) {
      return res.status(404).json({ ok: false, error: 'Job não encontrado' });
    }
    return res.json({
      ok: true,
      status: job.status,
      exitCode: job.exitCode,
      totalLines: job.lines.length,
      lines: job.lines.slice(since),
    });
  });

  app.post('/api/windows/stop', (req, res) => {
    const jobId = String(req.body?.jobId || '');
    const job = windowsLaunchJobs.get(jobId);
    if (job && job.pid && job.status === 'running') {
      try {
        if (process.platform === 'win32') {
          spawn('taskkill.exe', ['/PID', String(job.pid), '/T', '/F'], {
            windowsHide: true,
            stdio: 'ignore',
          });
        } else {
          process.kill(job.pid, 'SIGTERM');
        }
      } catch {
        // ignore
      }
    }
    return res.json({ ok: true });
  });

  app.get('/api/versions', async (_req, res) => {
    const now = Date.now();
    if (cachedVersions && now - cachedVersions.fetchedAt < 1000 * 60 * 30) {
      return res.json(cachedVersions);
    }
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 4500);
      const response = await fetch('https://launchermeta.mojang.com/mc/game/version_manifest_v2.json', {
        signal: controller.signal,
      });
      clearTimeout(timeout);
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const data = await response.json();
      const versions: MojangVersion[] = Array.isArray(data.versions)
        ? data.versions.map((v: MojangVersion) => ({
            id: v.id,
            type: v.type,
            releaseTime: v.releaseTime,
          }))
        : FALLBACK_VERSIONS;
      cachedVersions = {
        latest: data.latest ?? { release: '1.21.5', snapshot: '25w10a' },
        versions,
        source: 'mojang',
        fetchedAt: now,
      };
      return res.json(cachedVersions);
    } catch {
      const fallback: CachedVersions = {
        latest: { release: '1.21.11', snapshot: '25w10a' },
        versions: FALLBACK_VERSIONS,
        source: 'fallback',
        fetchedAt: now,
      };
      return res.json(fallback);
    }
  });

  app.get('/api/loaders', async (req, res) => {
    const mcVersion = String(req.query.mcVersion || '1.21.4').trim();
    const loader = String(req.query.loader || 'fabric').toLowerCase();

    if (loader === 'vanilla') {
      return res.json({ supported: true, versions: ['Oficial'] });
    }

    if (loader === 'fabric') {
      try {
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 4000);
        const resp = await fetch(`https://meta.fabricmc.net/v2/versions/loader/${encodeURIComponent(mcVersion)}`, {
          signal: controller.signal,
        });
        clearTimeout(timeout);
        if (resp.status === 400 || resp.status === 404) {
          return res.json({
            supported: false,
            versions: [],
            reason: `O Fabric não suporta a versão ${mcVersion} (Fabric funciona a partir da 1.14).`,
          });
        }
        if (resp.ok) {
          const data = await resp.json();
          if (Array.isArray(data) && data.length > 0) {
            const list = data.slice(0, 12).map((entry: { loader?: { version?: string } }) => entry.loader?.version).filter(Boolean);
            if (list.length > 0) {
              return res.json({ supported: true, versions: list });
            }
          }
          return res.json({
            supported: false,
            versions: [],
            reason: `O Fabric não possui builds para a versão ${mcVersion}.`,
          });
        }
      } catch {
        // fallback below on network failure only
      }
      return res.json({ supported: true, versions: ['0.20.1', '0.16.10', '0.16.9', '0.15.11'] });
    }

    if (loader === 'neoforge') {
      const parts = mcVersion.split('.');
      const major = parseInt(parts[0] || '1', 10);
      const minor = parseInt(parts[1] || '0', 10);
      const patch = parts[2] || '0';
      if (major === 1 && (minor < 20 || (minor === 20 && parseInt(patch, 10) < 2))) {
        return res.json({
          supported: false,
          versions: [],
          reason: `O NeoForge oficial funciona a partir da 1.20.2 (para ${mcVersion}, use Fabric ou Forge).`,
        });
      }
      try {
        const allNeo = await getRealNeoForgeVersions();
        const prefix = major >= 26 ? `${mcVersion}.` : `${minor}.${patch}.`;
        const matched = allNeo.filter((v) => v.startsWith(prefix)).reverse();
        if (matched.length > 0) {
          return res.json({ supported: true, versions: matched.slice(0, 15) });
        }
        return res.json({
          supported: false,
          versions: [],
          reason: `O NeoForge não possui builds publicadas para o Minecraft ${mcVersion}.`,
        });
      } catch {
        return res.json({
          supported: false,
          versions: [],
          reason: `Não foi possível consultar o repositório do NeoForge para ${mcVersion}.`,
        });
      }
    }

    if (loader === 'forge') {
      const parts = mcVersion.split('.');
      const major = parseInt(parts[0] || '1', 10);
      const minor = parseInt(parts[1] || '20', 10);
      const patch = parseInt(parts[2] || '0', 10);
      if (major === 1 && (minor < 5 || (minor === 5 && patch < 2))) {
        return res.json({
          supported: false,
          versions: [],
          reason: `O instalador automático do Forge existe a partir da 1.5.2 (${mcVersion} não é suportada).`,
        });
      }
      try {
        const fData = await getRealForgeData();
        const matchingCoords = fData.allCoords.filter((c) => c.startsWith(`${mcVersion}-`));
        const rec = fData.promos[`${mcVersion}-recommended`];
        const lat = fData.promos[`${mcVersion}-latest`];
        const ordered: string[] = [];
        const addVersion = (ver?: string) => {
          if (!ver) return;
          const clean = ver.startsWith(`${mcVersion}-`) ? ver.slice(mcVersion.length + 1) : ver;
          if (clean && !ordered.includes(clean)) ordered.push(clean);
        };
        addVersion(rec);
        addVersion(lat);
        for (let i = matchingCoords.length - 1; i >= 0 && ordered.length < 15; i--) {
          addVersion(matchingCoords[i]);
        }
        if (ordered.length > 0) {
          return res.json({ supported: true, versions: ordered });
        }
        return res.json({
          supported: false,
          versions: [],
          reason: `O Forge não possui builds para o Minecraft ${mcVersion} (tente Fabric ou Vanilla).`,
        });
      } catch {
        return res.json({
          supported: false,
          versions: [],
          reason: `Não foi possível consultar os builds do Forge para ${mcVersion}.`,
        });
      }
    }

    if (loader === 'quilt') {
      try {
        const resp = await fetch(`https://meta.quiltmc.org/v3/versions/loader/${encodeURIComponent(mcVersion)}`, {
          signal: AbortSignal.timeout(4500),
        });
        if (resp.status === 400 || resp.status === 404) {
          return res.json({
            supported: false,
            versions: [],
            reason: `O Quilt não possui builds para a versão ${mcVersion}.`,
          });
        }
        if (resp.ok) {
          const data = await resp.json();
          if (Array.isArray(data) && data.length > 0) {
            const list = data
              .slice(0, 12)
              .map((entry: { loader?: { version?: string } }) => entry.loader?.version)
              .filter(Boolean);
            if (list.length > 0) {
              return res.json({ supported: true, versions: list });
            }
          }
          return res.json({
            supported: false,
            versions: [],
            reason: `O Quilt não possui builds publicadas para ${mcVersion}.`,
          });
        }
      } catch {
        // fall through to unsupported message
      }
      return res.json({
        supported: false,
        versions: [],
        reason: `Não foi possível consultar o repositório do Quilt para ${mcVersion}.`,
      });
    }

    return res.json({ supported: false, versions: [], reason: `Loader '${loader}' não suportado.` });
  });

  interface CurseForgeSeed {
    section: 'mc-mods' | 'modpacks' | 'texture-packs' | 'shaders' | 'data-packs';
    slug: string;
    kind: 'mod' | 'modpack' | 'resourcepack' | 'shader' | 'datapack';
    name: string;
    summary: string;
    author: string;
    downloads: number;
    loaders: string[];
    categories: string[];
    recommended?: boolean;
  }

  const CURSEFORGE_SEEDS: CurseForgeSeed[] = [
    // CurseForge Modpacks
    {
      section: 'modpacks',
      slug: 'rlcraft',
      kind: 'modpack',
      name: 'RLCraft',
      summary: 'Sobrevivência extrema com dragões, masmorras, magia e progressão RPG no Forge.',
      author: 'Shivaxi',
      downloads: 30_800_000,
      loaders: ['forge'],
      categories: ['adventure', 'magic', 'cursed'],
      recommended: true,
    },
    {
      section: 'modpacks',
      slug: 'all-the-mods-10',
      kind: 'modpack',
      name: 'All the Mods 10 (ATM10)',
      summary: 'O maior modpack moderno de tecnologia, magia e exploração para NeoForge.',
      author: 'ATMTeam',
      downloads: 8_400_000,
      loaders: ['neoforge'],
      categories: ['technology', 'magic', 'adventure'],
      recommended: true,
    },
    {
      section: 'modpacks',
      slug: 'better-mc-forge-bmc4',
      kind: 'modpack',
      name: 'Better MC [FORGE]',
      summary: 'Expansão definitiva do Minecraft com novos chefões, dimensões e biomas.',
      author: 'LunaPixelStudios',
      downloads: 18_500_000,
      loaders: ['forge', 'neoforge'],
      categories: ['adventure'],
      recommended: true,
    },
    {
      section: 'modpacks',
      slug: 'dawncraft',
      kind: 'modpack',
      name: 'DawnCraft - Echoes of Legends',
      summary: 'RPG de ação com missões, combate estilo soulslike e chefões únicos.',
      author: 'bstylia14',
      downloads: 9_600_000,
      loaders: ['forge'],
      categories: ['adventure', 'magic'],
    },
    {
      section: 'modpacks',
      slug: 'the-pixelmon-modpack',
      kind: 'modpack',
      name: 'The Pixelmon Modpack',
      summary: 'Capture, treine e batalhe com criaturas em um mundo completo com ginásios.',
      author: 'PixelmonMod',
      downloads: 14_200_000,
      loaders: ['forge'],
      categories: ['adventure', 'mobs'],
      recommended: true,
    },
    {
      section: 'modpacks',
      slug: 'prominence-2-rpg',
      kind: 'modpack',
      name: 'Prominence II: Hasturian Era',
      summary: 'Modpack RPG com árvores de talentos, magias e chefões épicos no Fabric.',
      author: 'LunaPixelStudios',
      downloads: 6_200_000,
      loaders: ['fabric'],
      categories: ['adventure', 'magic'],
    },
    {
      section: 'modpacks',
      slug: 'skyfactory-4',
      kind: 'modpack',
      name: 'SkyFactory 4',
      summary: 'Comece em uma ilha no céu com automação completa, árvores de recursos e tech.',
      author: 'Darkosto',
      downloads: 11_900_000,
      loaders: ['forge'],
      categories: ['technology'],
    },
    // CurseForge Mods
    {
      section: 'mc-mods',
      slug: 'jei',
      kind: 'mod',
      name: 'Just Enough Items (JEI)',
      summary: 'Veja receitas, usos e itens de todos os mods instalados direto no inventário.',
      author: 'mezz',
      downloads: 295_000_000,
      loaders: ['forge', 'neoforge', 'fabric'],
      categories: ['utility'],
      recommended: true,
    },
    {
      section: 'mc-mods',
      slug: 'geckolib',
      kind: 'mod',
      name: 'GeckoLib',
      summary: 'Biblioteca de animação 3D para entidades, blocos, itens, armaduras e chefões.',
      author: 'Gecko',
      downloads: 142_000_000,
      loaders: ['forge', 'neoforge', 'fabric', 'quilt'],
      categories: ['utility', 'mobs'],
      recommended: true,
    },
    {
      section: 'mc-mods',
      slug: 'modernfix',
      kind: 'mod',
      name: 'ModernFix',
      summary: 'Mod all-in-one que melhora FPS, reduz uso de memória RAM e corrige bugs.',
      author: 'embeddedt',
      downloads: 87_600_000,
      loaders: ['forge', 'neoforge', 'fabric'],
      categories: ['optimization'],
      recommended: true,
    },
    {
      section: 'mc-mods',
      slug: 'jade',
      kind: 'mod',
      name: 'Jade 🔍',
      summary: 'Mostra informações detalhadas do bloco, baú ou mob que você está olhando.',
      author: 'Snownee',
      downloads: 77_200_000,
      loaders: ['forge', 'neoforge', 'fabric'],
      categories: ['utility'],
      recommended: true,
    },
    {
      section: 'mc-mods',
      slug: 'create',
      kind: 'mod',
      name: 'Create',
      summary: 'Engrenagens, trens, moinhos, esteiras e engenharia cinética avançada.',
      author: 'simibubi',
      downloads: 122_000_000,
      loaders: ['forge', 'neoforge', 'fabric'],
      categories: ['technology', 'decoration'],
      recommended: true,
    },
    {
      section: 'mc-mods',
      slug: 'biomes-o-plenty',
      kind: 'mod',
      name: "Biomes O' Plenty",
      summary: 'Adiciona dezenas de biomas novos, plantas, madeiras e paisagens ao mundo.',
      author: 'Forstride',
      downloads: 148_000_000,
      loaders: ['forge', 'neoforge', 'fabric'],
      categories: ['adventure', 'decoration'],
      recommended: true,
    },
    {
      section: 'mc-mods',
      slug: 'alexs-mobs',
      kind: 'mod',
      name: "Alex's Mobs",
      summary: 'Mais de 80 criaturas detalhadas com comportamentos e itens exclusivos.',
      author: 'sbom_xela',
      downloads: 89_000_000,
      loaders: ['forge', 'neoforge'],
      categories: ['adventure', 'mobs'],
      recommended: true,
    },
    {
      section: 'mc-mods',
      slug: 'mouse-tweaks',
      kind: 'mod',
      name: 'Mouse Tweaks',
      summary: 'Melhora arrasto, divisão de itens e atalhos com o mouse nos inventários.',
      author: 'YaLTeR',
      downloads: 190_000_000,
      loaders: ['forge', 'neoforge', 'fabric'],
      categories: ['utility'],
    },
    {
      section: 'mc-mods',
      slug: 'curios',
      kind: 'mod',
      name: 'Curios API',
      summary: 'Slots extras flexíveis de acessórios, anéis, amuletos e mochilas.',
      author: 'TheIllusiveC4',
      downloads: 165_000_000,
      loaders: ['forge', 'neoforge'],
      categories: ['utility'],
    },
    {
      section: 'mc-mods',
      slug: 'appleskin',
      kind: 'mod',
      name: 'AppleSkin',
      summary: 'Mostra saturação, exaustão e recuperação exata de cada comida no HUD.',
      author: 'squeek502',
      downloads: 158_000_000,
      loaders: ['forge', 'neoforge', 'fabric'],
      categories: ['utility'],
    },
    {
      section: 'mc-mods',
      slug: 'the-twilight-forest',
      kind: 'mod',
      name: 'The Twilight Forest',
      summary: 'Dimensão clássica de fantasia cheia de labirintos, castelos e chefões.',
      author: 'Benimatic',
      downloads: 112_000_000,
      loaders: ['forge', 'neoforge'],
      categories: ['adventure', 'magic', 'mobs'],
    },
    {
      section: 'mc-mods',
      slug: 'irons-spells-n-spellbooks',
      kind: 'mod',
      name: "Iron's Spells 'n Spellbooks",
      summary: 'Sistema completo de grimórios, varinhas, feitiços e torres de magos.',
      author: 'iron431',
      downloads: 34_000_000,
      loaders: ['forge', 'neoforge'],
      categories: ['magic', 'adventure'],
    },
    {
      section: 'mc-mods',
      slug: 'sophisticated-backpacks',
      kind: 'mod',
      name: 'Sophisticated Backpacks',
      summary: 'Mochilas expansíveis com upgrades de ímã, fornalha e mesa de trabalho.',
      author: 'P3pp3rF1y',
      downloads: 94_000_000,
      loaders: ['forge', 'neoforge', 'fabric'],
      categories: ['utility'],
    },
    {
      section: 'mc-mods',
      slug: 'applied-energistics-2',
      kind: 'mod',
      name: 'Applied Energistics 2',
      summary: 'Armazenamento digital em rede ME e autocrafting para bases gigantes.',
      author: 'Technici4n',
      downloads: 118_000_000,
      loaders: ['forge', 'neoforge', 'fabric'],
      categories: ['technology'],
    },
    {
      section: 'mc-mods',
      slug: 'ice-and-fire-dragons',
      kind: 'mod',
      name: 'Ice and Fire: Dragons',
      summary: 'Dragões de fogo, gelo e raio, hipogrifos e equipamentos lendários.',
      author: 'sbom_xela',
      downloads: 78_000_000,
      loaders: ['forge'],
      categories: ['adventure', 'magic', 'mobs'],
    },
    {
      section: 'mc-mods',
      slug: 'mekanism',
      kind: 'mod',
      name: 'Mekanism',
      summary: 'Máquinas industriais de alta tecnologia, jatos, reatores e armadura MekaSuit.',
      author: 'bradyaidanc',
      downloads: 103_000_000,
      loaders: ['forge', 'neoforge'],
      categories: ['technology'],
    },
    {
      section: 'mc-mods',
      slug: 'waystones',
      kind: 'mod',
      name: 'Waystones',
      summary: 'Obeliscos de teleporte pelo mapa para viajar rápido com amigos.',
      author: 'BlayTheNinth',
      downloads: 121_000_000,
      loaders: ['forge', 'neoforge', 'fabric'],
      categories: ['utility', 'adventure'],
    },
    // CurseForge Resource Packs, Shaders & Data Packs
    {
      section: 'texture-packs',
      slug: 'fresh-animations',
      kind: 'resourcepack',
      name: 'Fresh Animations',
      summary: 'Animações fluidas e expressões faciais vivas para todos os mobs.',
      author: 'FreshLX',
      downloads: 24_500_000,
      loaders: ['vanilla', 'fabric', 'forge', 'neoforge'],
      categories: ['utility', 'mobs'],
      recommended: true,
    },
    {
      section: 'texture-packs',
      slug: 'bare-bones-texture-pack',
      kind: 'resourcepack',
      name: 'Bare Bones Texture Pack',
      summary: 'Visual limpo e vibrante inspirado nos trailers oficiais do Minecraft.',
      author: 'RobotPantaloons',
      downloads: 19_200_000,
      loaders: ['vanilla', 'fabric', 'forge', 'neoforge'],
      categories: ['utility', 'decoration'],
    },
    {
      section: 'texture-packs',
      slug: 'stay-true',
      kind: 'resourcepack',
      name: 'Stay True',
      summary: 'Variações detalhadas de folhagens, pedras e biomas mantendo o estilo Vanilla.',
      author: 'haimcy',
      downloads: 22_000_000,
      loaders: ['vanilla', 'fabric', 'forge', 'neoforge'],
      categories: ['adventure', 'decoration'],
    },
    {
      section: 'shaders',
      slug: 'complementary-reimagined',
      kind: 'shader',
      name: 'Complementary Shaders - Reimagined',
      summary: 'Iluminação cinematográfica, nuvens volumétricas e reflexos sem pesar no FPS.',
      author: 'EminGT',
      downloads: 32_100_000,
      loaders: ['vanilla', 'fabric', 'forge', 'neoforge'],
      categories: ['optimization'],
      recommended: true,
    },
    {
      section: 'shaders',
      slug: 'bsl-shaders',
      kind: 'shader',
      name: 'BSL Shaders',
      summary: 'Cores quentes, sombras suaves e água realista clássica para qualquer PC.',
      author: 'capttatsu',
      downloads: 54_800_000,
      loaders: ['vanilla', 'fabric', 'forge', 'neoforge'],
      categories: ['optimization'],
      recommended: true,
    },
    {
      section: 'data-packs',
      slug: 'terralith',
      kind: 'datapack',
      name: 'Terralith',
      summary: 'Mais de 95 biomas novos no Overworld usando geração 100% vanilla.',
      author: 'StardustLabs',
      downloads: 14_500_000,
      loaders: ['vanilla', 'fabric', 'forge', 'neoforge', 'quilt'],
      categories: ['adventure', 'decoration'],
      recommended: true,
    },
  ];

  interface CfWidgetEntry {
    id?: number;
    title?: string;
    summary?: string;
    thumbnail?: string;
    downloadsTotal?: number;
    author?: string;
    projectUrl?: string;
    fetchedAt: number;
  }

  interface CatalogSearchItem {
    id: string;
    slug: string;
    name: string;
    summary: string;
    author: string;
    downloads: number;
    categories: string[];
    fileName: string;
    supportedLoaders?: string[];
    kind: 'mod' | 'shader' | 'modpack' | 'resourcepack' | 'datapack';
    source: 'modrinth' | 'curseforge';
    iconUrl: string;
    bannerUrl: string;
    recommended: boolean;
    projectUrl: string;
  }

  const cfWidgetCache = new Map<string, CfWidgetEntry>();

  async function enrichCurseForgeSeed(seed: CurseForgeSeed): Promise<CfWidgetEntry> {
    const key = `${seed.section}/${seed.slug}`;
    const cached = cfWidgetCache.get(key);
    const now = Date.now();
    if (cached && now - cached.fetchedAt < 1000 * 60 * 30) {
      return cached;
    }
    try {
      const resp = await fetch(`https://api.cfwidget.com/minecraft/${seed.section}/${seed.slug}`, {
        headers: { 'User-Agent': 'TnTxkLauncher/1.0' },
        signal: AbortSignal.timeout(3200),
      });
      if (resp.ok) {
        const data = await resp.json();
        const entry: CfWidgetEntry = {
          id: typeof data.id === 'number' ? data.id : undefined,
          title: typeof data.title === 'string' && data.title ? data.title : undefined,
          summary: typeof data.summary === 'string' && data.summary ? data.summary : undefined,
          thumbnail: typeof data.thumbnail === 'string' && data.thumbnail ? data.thumbnail : undefined,
          downloadsTotal:
            typeof data?.downloads?.total === 'number' ? data.downloads.total : undefined,
          author:
            Array.isArray(data?.members) && data.members[0]?.username
              ? String(data.members[0].username)
              : undefined,
          projectUrl: data?.urls?.curseforge || `https://www.curseforge.com/minecraft/${seed.section}/${seed.slug}`,
          fetchedAt: now,
        };
        cfWidgetCache.set(key, entry);
        return entry;
      }
    } catch {
      // ignore timeout and return cached/seed metadata
    }
    const fallback: CfWidgetEntry = { fetchedAt: now };
    cfWidgetCache.set(key, fallback);
    return fallback;
  }

  app.get('/api/mods/search', async (req, res) => {
    const query = String(req.query.q || '').trim();
    const loader = String(req.query.loader || 'all').toLowerCase();
    const mcVersion = String(req.query.version || '').trim();
    const sourceFilter = String(req.query.source || 'all').toLowerCase();
    const categoryFilter = String(req.query.category || '').trim().toLowerCase();
    const sortParam = String(req.query.sort || 'downloads').toLowerCase();
    const page = Math.max(1, parseInt(String(req.query.page || '1'), 10) || 1);
    const pageSize = Math.min(42, Math.max(6, parseInt(String(req.query.pageSize || '21'), 10) || 21));
    const rawType = String(req.query.type || 'mod').toLowerCase();
    const projectType = (['mod', 'shader', 'modpack', 'resourcepack', 'datapack'].includes(rawType)
      ? rawType
      : 'mod') as 'mod' | 'shader' | 'modpack' | 'resourcepack' | 'datapack';

    const ext = projectType === 'mod' ? 'jar' : projectType === 'modpack' ? 'mrpack' : 'zip';

    // Pre-filter CurseForge seeds synchronously so we know exact CF pagination slice before requesting Modrinth
    const qLower = query.toLowerCase();
    let matchingSeeds =
      sourceFilter === 'modrinth'
        ? []
        : CURSEFORGE_SEEDS.filter((seed) => {
            if (seed.kind !== projectType) return false;
            if (
              (projectType === 'mod' || projectType === 'modpack') &&
              loader !== 'all' &&
              loader !== 'vanilla' &&
              !seed.loaders.includes(loader)
            ) {
              return false;
            }
            if (categoryFilter && !seed.categories.includes(categoryFilter)) {
              return false;
            }
            if (
              qLower &&
              !seed.name.toLowerCase().includes(qLower) &&
              !seed.slug.toLowerCase().includes(qLower) &&
              !seed.summary.toLowerCase().includes(qLower) &&
              !seed.author.toLowerCase().includes(qLower)
            ) {
              return false;
            }
            return true;
          });

    const cfApiKey = process.env.CURSEFORGE_API_KEY;
    const cfPerPage =
      sourceFilter === 'curseforge' ? pageSize : sourceFilter === 'modrinth' ? 0 : 6;
    const cfStart = (page - 1) * cfPerPage;
    const cfOnThisPage =
      cfPerPage === 0 ? 0 : Math.max(0, Math.min(cfPerPage, matchingSeeds.length - cfStart));
    const cfBeforeThisPage = Math.min(matchingSeeds.length, cfStart);

    const mrLimit =
      sourceFilter === 'curseforge'
        ? 0
        : sourceFilter === 'modrinth'
        ? pageSize
        : Math.max(0, pageSize - cfOnThisPage);
    const mrOffset =
      sourceFilter === 'modrinth'
        ? (page - 1) * pageSize
        : Math.max(0, (page - 1) * pageSize - cfBeforeThisPage);

    const fetchModrinth = async (): Promise<{ hits: CatalogSearchItem[]; totalHits: number }> => {
      if (sourceFilter === 'curseforge' || mrLimit <= 0) return { hits: [], totalHits: 0 };
      const queryModrinth = async (includeVersion: boolean) => {
        const facets: string[][] = [[`project_type:${projectType}`]];
        if ((projectType === 'mod' || projectType === 'modpack') && loader !== 'vanilla' && loader !== 'all') {
          facets.push([`categories:${loader}`]);
        }
        if (categoryFilter) {
          facets.push([`categories:${categoryFilter}`]);
        }
        if (includeVersion && mcVersion) {
          facets.push([`versions:${mcVersion}`]);
        }
        const url = new URL('https://api.modrinth.com/v2/search');
        if (query) url.searchParams.set('query', query);
        url.searchParams.set('index', query ? 'relevance' : sortParam === 'name' ? 'newest' : 'downloads');
        url.searchParams.set('facets', JSON.stringify(facets));
        url.searchParams.set('limit', String(mrLimit));
        url.searchParams.set('offset', String(mrOffset));

        const resp = await fetch(url.toString(), {
          headers: { 'User-Agent': 'TnTxkLauncher/1.0' },
          signal: AbortSignal.timeout(4500),
        });
        if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
        return resp.json();
      };

      try {
        let data = await queryModrinth(true);
        if ((!data.hits || data.hits.length === 0) && mcVersion && page === 1) {
          data = await queryModrinth(false);
        }
        const mrHits: CatalogSearchItem[] = (data.hits || []).map(
          (item: {
            project_id: string;
            slug: string;
            title: string;
            description: string;
            author: string;
            downloads: number;
            categories?: string[];
            icon_url?: string;
            featured_gallery?: string;
            gallery?: string[];
          }) => {
            // Only populate bannerUrl when a real wide gallery screenshot exists (keeps square icons unstretched!)
            const galleryImg =
              item.featured_gallery ||
              (Array.isArray(item.gallery) && item.gallery.length > 0 ? item.gallery[0] : '') ||
              '';
            return {
              id: `mr-${item.project_id}`,
              slug: item.slug,
              name: item.title,
              summary: item.description,
              author: item.author,
              downloads: item.downloads || 0,
              categories: item.categories || [],
              fileName:
                projectType === 'mod' || projectType === 'modpack'
                  ? `${item.slug}-${mcVersion || 'latest'}-${loader === 'all' ? 'universal' : loader}.${ext}`
                  : `${item.slug}-${mcVersion || 'latest'}.${ext}`,
              kind: projectType,
              source: 'modrinth' as const,
              iconUrl: item.icon_url || '',
              bannerUrl: galleryImg,
              recommended: (item.downloads || 0) >= 2_500_000,
              projectUrl: `https://modrinth.com/${projectType}/${item.slug}`,
            };
          }
        );
        return {
          hits: mrHits,
          totalHits: typeof data.total_hits === 'number' ? data.total_hits : mrHits.length,
        };
      } catch {
        return { hits: [], totalHits: 0 };
      }
    };

    const fetchCurseForge = async (): Promise<{ hits: CatalogSearchItem[]; totalHits: number }> => {
      if (sourceFilter === 'modrinth') return { hits: [], totalHits: 0 };

      // Official CurseForge API when key is configured
      if (cfApiKey) {
        try {
          const classMap: Record<string, number> = {
            mod: 6,
            modpack: 4471,
            resourcepack: 12,
            shader: 6552,
            datapack: 6945,
          };
          const loaderTypeMap: Record<string, number> = { forge: 1, fabric: 4, quilt: 5, neoforge: 6 };
          const url = new URL('https://api.curseforge.com/v1/mods/search');
          url.searchParams.set('gameId', '432');
          url.searchParams.set('classId', String(classMap[projectType] || 6));
          url.searchParams.set('pageSize', String(cfPerPage || pageSize));
          url.searchParams.set('index', String((page - 1) * (cfPerPage || pageSize)));
          url.searchParams.set('sortField', sortParam === 'name' ? '4' : '2');
          url.searchParams.set('sortOrder', sortParam === 'name' ? 'asc' : 'desc');
          if (query) url.searchParams.set('searchFilter', query);
          if (mcVersion) url.searchParams.set('gameVersion', mcVersion);
          if (loaderTypeMap[loader]) url.searchParams.set('modLoaderType', String(loaderTypeMap[loader]));

          const resp = await fetch(url.toString(), {
            headers: { 'x-api-key': cfApiKey, Accept: 'application/json' },
            signal: AbortSignal.timeout(4500),
          });
          if (resp.ok) {
            const json = await resp.json();
            if (Array.isArray(json?.data) && json.data.length > 0) {
              const items: CatalogSearchItem[] = json.data.map(
                (m: {
                  id: number;
                  slug: string;
                  name: string;
                  summary: string;
                  downloadCount: number;
                  authors?: { name: string }[];
                  logo?: { thumbnailUrl?: string; url?: string };
                  screenshots?: { url?: string; thumbnailUrl?: string }[];
                  links?: { websiteUrl?: string };
                }) => ({
                  id: `cf-${m.id}`,
                  slug: m.slug,
                  name: m.name,
                  summary: m.summary,
                  author: m.authors?.[0]?.name || 'CurseForge',
                  downloads: m.downloadCount || 0,
                  categories: [],
                  fileName: `${m.slug}-${mcVersion || 'latest'}.${ext}`,
                  kind: projectType,
                  source: 'curseforge' as const,
                  iconUrl: m.logo?.thumbnailUrl || m.logo?.url || '',
                  bannerUrl: m.screenshots?.[0]?.url || m.screenshots?.[0]?.thumbnailUrl || '',
                  recommended: (m.downloadCount || 0) >= 5_000_000,
                  projectUrl: m.links?.websiteUrl || `https://www.curseforge.com/minecraft/${m.slug}`,
                })
              );
              const total =
                typeof json?.pagination?.totalCount === 'number'
                  ? json.pagination.totalCount
                  : items.length;
              return { hits: items, totalHits: total };
            }
          }
        } catch {
          // fall through to public cfwidget enrichment
        }
      }

      // Live CurseForge direct lookup by slug if user searched something custom on page 1
      if (qLower && matchingSeeds.length === 0 && page === 1) {
        const slugCandidate = qLower
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/^-+|-+$/g, '');
        const sectionMap: Record<
          string,
          'mc-mods' | 'modpacks' | 'texture-packs' | 'shaders' | 'data-packs'
        > = {
          mod: 'mc-mods',
          modpack: 'modpacks',
          resourcepack: 'texture-packs',
          shader: 'shaders',
          datapack: 'data-packs',
        };
        if (slugCandidate) {
          const live = await enrichCurseForgeSeed({
            section: sectionMap[projectType],
            slug: slugCandidate,
            kind: projectType,
            name: query,
            summary: '',
            author: 'CurseForge',
            downloads: 0,
            loaders: [loader],
            categories: [],
          });
          if (live.title) {
            matchingSeeds = [
              {
                section: sectionMap[projectType],
                slug: slugCandidate,
                kind: projectType,
                name: live.title,
                summary: live.summary || `Projeto CurseForge (${live.title})`,
                author: live.author || 'CurseForge',
                downloads: live.downloadsTotal || 150_000,
                loaders: [loader === 'all' ? 'forge' : loader],
                categories: [],
              },
            ];
          }
        }
      }

      const slice = matchingSeeds.slice(cfStart, cfStart + cfPerPage);
      const enriched = await Promise.all(
        slice.map(async (seed) => {
          const live = await enrichCurseForgeSeed(seed);
          const thumb = live.thumbnail || '';
          return {
            id: `cf-${live.id || seed.slug}`,
            slug: seed.slug,
            name: live.title || seed.name,
            summary: seed.summary || live.summary || '',
            author: live.author || seed.author,
            downloads: live.downloadsTotal || seed.downloads,
            categories: seed.categories,
            fileName: `${seed.slug}-${mcVersion || 'latest'}-${loader === 'all' ? seed.loaders[0] : loader}.${ext}`,
            supportedLoaders: seed.loaders,
            kind: seed.kind,
            source: 'curseforge' as const,
            iconUrl: thumb,
            bannerUrl: '',
            recommended: Boolean(seed.recommended),
            projectUrl:
              live.projectUrl || `https://www.curseforge.com/minecraft/${seed.section}/${seed.slug}`,
          };
        })
      );
      return { hits: enriched, totalHits: matchingSeeds.length };
    };

    const [mrRes, cfRes] = await Promise.all([fetchModrinth(), fetchCurseForge()]);
    const mrHits = mrRes.hits;
    const cfHits = cfRes.hits;

    // Merge Modrinth + CurseForge avoiding duplicate names if both appear in 'all'
    const merged: CatalogSearchItem[] = [];
    const seenNames = new Set<string>();
    const addUnique = (item: CatalogSearchItem) => {
      const norm = item.name.toLowerCase().trim();
      if (seenNames.has(norm)) return;
      seenNames.add(norm);
      merged.push(item);
    };

    if (sourceFilter === 'all') {
      // Interleave CurseForge and Modrinth items cleanly on the page
      const maxLen = Math.max(mrHits.length, cfHits.length);
      for (let i = 0; i < maxLen; i++) {
        if (i < mrHits.length) addUnique(mrHits[i]);
        if (i < cfHits.length) addUnique(cfHits[i]);
      }
    } else if (sourceFilter === 'curseforge') {
      cfHits.forEach(addUnique);
    } else {
      mrHits.forEach(addUnique);
    }

    const totalHits =
      sourceFilter === 'curseforge'
        ? cfRes.totalHits
        : sourceFilter === 'modrinth'
        ? mrRes.totalHits
        : mrRes.totalHits + cfRes.totalHits;

    const totalPages = Math.max(1, Math.ceil(Math.max(totalHits, merged.length) / pageSize));

    const recommended = merged
      .filter((m) => m.recommended || m.downloads >= 2_500_000)
      .slice(0, 6);

    return res.json({
      mods: merged,
      recommended,
      hits: merged,
      totalHits,
      page,
      pageSize,
      totalPages,
      sources: {
        modrinth: mrHits.length,
        curseforge: cfHits.length,
        modrinthTotal: mrRes.totalHits,
        curseforgeTotal: cfRes.totalHits,
      },
    });
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = process.env.TNTXK_DIST_DIR || path.resolve(__dirname, 'dist');
    app.use(
      express.static(distPath, {
        setHeaders: (res, filePath) => {
          const base = path.basename(filePath);
          if (
            base === 'index.html' ||
            base === 'version.json' ||
            base === 'sw.js' ||
            base === 'registerSW.js' ||
            base === 'manifest.webmanifest' ||
            /^workbox-.*\.js$/.test(base)
          ) {
            res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, max-age=0');
          }
        },
      })
    );
    app.get('*', (_req, res) => {
      res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, max-age=0');
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  const port = Number(process.env.PORT) || 3000;
  const host = process.env.HOST || '0.0.0.0';
  app.listen(port, host, () => {
    console.log(`TnTxk Launcher server running on http://${host}:${port}`);
  });
}

startServer();
