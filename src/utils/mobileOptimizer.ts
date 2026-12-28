export type MobilePerfProfileId = 'ultra_leve' | 'equilibrado' | 'max_fps';
export type MobileEngineId = 'mojolauncher' | 'zalith' | 'pojav';
export type MobileGpuId = 'adreno' | 'mali' | 'other';

export interface MobileModSpec {
  slug: string;
  label: string;
  kind?: 'mod' | 'shader' | 'resourcepack' | 'datapack';
  note: string;
}

export interface MobilePerfProfile {
  id: MobilePerfProfileId;
  name: string;
  shortName: string;
  badge: string;
  ramRange: string;
  fpsGoal: string;
  description: string;
  renderDistance: number;
  simulationDistance: number;
  entityDistanceScaling: number;
  maxFps: number;
  particles: number; // 0 = All, 1 = Decreased, 2 = Minimal
  resolutionScale: 60 | 75 | 100;
  mods: MobileModSpec[];
}

export interface MobileEngineInfo {
  id: MobileEngineId;
  name: string;
  shortName: string;
  badge: string;
  description: string;
  releaseUrl: string;
  repoLabel: string;
  importSteps: string[];
}

export interface MobileGpuInfo {
  id: MobileGpuId;
  name: string;
  chips: string;
  recommendedRenderer: string;
  fallbackRenderer: string;
  tip: string;
}

export const MOBILE_MC_VERSIONS = ['1.21.4', '1.21.1', '1.20.4', '1.20.1', '1.19.4', '1.18.2', '1.16.5'] as const;

export const MOBILE_RAM_OPTIONS = [2, 3, 4, 6, 8, 12] as const;

export const MOBILE_ENGINES: MobileEngineInfo[] = [
  {
    id: 'mojolauncher',
    name: 'MojoLauncher',
    shortName: 'Mojo',
    badge: 'Recomendado · Popular',
    description: 'Fork moderno do PojavLauncher focado em celulares Android com suporte a Fabric, Forge, controles touch e Java automático.',
    releaseUrl: 'https://github.com/MojoLauncher/MojoLauncher/releases/latest',
    repoLabel: 'APK Oficial · MojoLauncher (GitHub)',
    importSteps: [
      'Se ainda não tem o MojoLauncher, baixe e instale o arquivo .apk no link oficial abaixo (apenas uma vez).',
      'NÃO clique no .mrpack em Downloads. Abra o app MojoLauncher → toque em "Criar perfil" / "Importar Modpack" e selecione o arquivo TnTxk-Celular-...mrpack.',
      'Nas configurações do perfil, cole as flags JVM, ajuste a RAM e selecione o renderizador recomendado para sua GPU.',
    ],
  },
  {
    id: 'zalith',
    name: 'Zalith Launcher 2',
    shortName: 'Zalith 2',
    badge: 'Importação 1 Clique',
    description: 'Interface Android moderna baseada no núcleo do PojavLauncher com importação nativa rápida de arquivos .mrpack e gerenciamento de versões.',
    releaseUrl: 'https://github.com/ZalithLauncher/ZalithLauncher2/releases/latest',
    repoLabel: 'APK Oficial · Zalith Launcher 2 (GitHub)',
    importSteps: [
      'Se ainda não tem o Zalith Launcher 2, baixe e instale o arquivo .apk no link oficial abaixo (apenas uma vez).',
      'NÃO clique no .mrpack em Downloads. Abra o Zalith 2 → Versões → Importar Modpack (.mrpack) e escolha o arquivo TnTxk-Celular-...mrpack.',
      'Confira a RAM, o renderizador recomendado para sua GPU e toque em Jogar.',
    ],
  },
  {
    id: 'pojav',
    name: 'PojavLauncher',
    shortName: 'Pojav',
    badge: 'Clássico',
    description: 'Base clássica open-source para rodar Minecraft Java no Android com amplo suporte a renderizadores e controles personalizados.',
    releaseUrl: 'https://github.com/PojavLauncherTeam',
    repoLabel: 'GitHub Oficial · PojavLauncherTeam',
    importSteps: [
      'Abra o PojavLauncher já instalado no seu Android.',
      'NÃO clique no .mrpack em Downloads. Dentro do Pojav, crie uma instância Fabric com a mesma versão e importe o modpack (.mrpack) ou copie os mods/options.txt.',
      'Aplique a RAM e as flags JVM do TnTxk para eliminar travamentos.',
    ],
  },
];

export const MOBILE_GPU_PROFILES: MobileGpuInfo[] = [
  {
    id: 'adreno',
    name: 'Adreno (Snapdragon)',
    chips: 'Qualcomm Snapdragon',
    recommendedRenderer: 'Zink / LTW (OpenGL 4.x)',
    fallbackRenderer: 'Holy GL4ES',
    tip: 'GPUs Adreno costumam ter o melhor FPS com LTW ou Zink (Turnip). Se algum mod piscar, mude para Holy GL4ES.',
  },
  {
    id: 'mali',
    name: 'Mali (MediaTek / Exynos)',
    chips: 'Helio, Dimensity, Exynos',
    recommendedRenderer: 'Holy GL4ES / MobileGlues',
    fallbackRenderer: 'GL4ES (1.1.4)',
    tip: 'Em GPUs Mali, Holy GL4ES evita travamentos de shader e entrega FPS muito mais estável.',
  },
  {
    id: 'other',
    name: 'PowerVR / Xclipse / Outro',
    chips: 'Outros processadores',
    recommendedRenderer: 'Holy GL4ES',
    fallbackRenderer: 'ANGLE / GL4ES padrão',
    tip: 'Use Holy GL4ES e escala de resolução 75% para manter a fluidez constante em combates e exploração.',
  },
];

export const MOBILE_PERF_PROFILES: MobilePerfProfile[] = [
  {
    id: 'ultra_leve',
    name: 'Ultra Leve (Celular Fraco)',
    shortName: 'Ultra Leve',
    badge: 'Máximo FPS',
    ramRange: '2–3 GB RAM',
    fpsGoal: '60+ FPS estáveis',
    description: 'Corta tudo que pesa no processador e na GPU mantendo o jogo bonito e liso até em aparelhos simples.',
    renderDistance: 4,
    simulationDistance: 3,
    entityDistanceScaling: 0.65,
    maxFps: 120,
    particles: 2,
    resolutionScale: 60,
    mods: [
      { slug: 'fabric-api', label: 'Fabric API', note: 'Base obrigatória para mods' },
      { slug: 'sodium', label: 'Sodium', note: 'Motor gráfico ultra rápido' },
      { slug: 'lithium', label: 'Lithium', note: 'Física e IA otimizadas' },
      { slug: 'ferrite-core', label: 'FerriteCore', note: 'Corta uso de RAM em até 50%' },
      { slug: 'entityculling', label: 'Entity Culling', note: 'Não desenha mobs escondidos' },
      { slug: 'immediatelyfast', label: 'ImmediatelyFast', note: 'Acelera HUD, texto e mobs' },
      { slug: 'modernfix', label: 'ModernFix', note: 'Carregamento rápido e menos travas' },
      { slug: 'dynamic-fps', label: 'Dynamic FPS', note: 'Reduz aquecimento em segundo plano' },
      { slug: 'moreculling', label: 'More Culling', note: 'Pula faces invisíveis de blocos' },
      { slug: 'enhanced-block-entities', label: 'Enhanced Block Entities', note: 'Baús e placas sem queda de FPS' },
    ],
  },
  {
    id: 'equilibrado',
    name: 'Equilibrado (Fluidez + Visão)',
    shortName: 'Equilibrado',
    badge: 'Mais usado',
    ramRange: '4–6 GB RAM',
    fpsGoal: '60–90 FPS',
    description: 'Ótimo equilíbrio entre distância de visão confortável, carregamento suave de chunks e bateria fria.',
    renderDistance: 6,
    simulationDistance: 4,
    entityDistanceScaling: 0.85,
    maxFps: 160,
    particles: 1,
    resolutionScale: 75,
    mods: [
      { slug: 'fabric-api', label: 'Fabric API', note: 'Base obrigatória para mods' },
      { slug: 'sodium', label: 'Sodium', note: 'Motor gráfico ultra rápido' },
      { slug: 'sodium-extra', label: 'Sodium Extra', note: 'Opções extras de FPS e tela' },
      { slug: 'lithium', label: 'Lithium', note: 'Física e IA otimizadas' },
      { slug: 'ferrite-core', label: 'FerriteCore', note: 'Economia real de memória RAM' },
      { slug: 'entityculling', label: 'Entity Culling', note: 'Não desenha mobs escondidos' },
      { slug: 'immediatelyfast', label: 'ImmediatelyFast', note: 'Acelera HUD e renderização 2D' },
      { slug: 'modernfix', label: 'ModernFix', note: 'Menos engasgos ao abrir mundos' },
      { slug: 'moreculling', label: 'More Culling', note: 'Otimização extra de blocos' },
    ],
  },
  {
    id: 'max_fps',
    name: 'Fluidez Máxima (60–120+ FPS)',
    shortName: 'Fluidez Máxima',
    badge: 'Alto alcance',
    ramRange: '6–12 GB RAM',
    fpsGoal: '90–144 FPS',
    description: 'Para celulares fortes ou gamers: mantém distância maior sem abrir mão da engine completa de aceleração.',
    renderDistance: 8,
    simulationDistance: 5,
    entityDistanceScaling: 1.0,
    maxFps: 260,
    particles: 1,
    resolutionScale: 100,
    mods: [
      { slug: 'fabric-api', label: 'Fabric API', note: 'Base obrigatória para mods' },
      { slug: 'sodium', label: 'Sodium', note: 'Motor gráfico ultra rápido' },
      { slug: 'sodium-extra', label: 'Sodium Extra', note: 'Controle fino de animações' },
      { slug: 'reeses-sodium-options', label: "Reese's Sodium Options", note: 'Menu limpo no celular' },
      { slug: 'lithium', label: 'Lithium', note: 'Física e ticks acelerados' },
      { slug: 'ferrite-core', label: 'FerriteCore', note: 'Estabilidade de memória' },
      { slug: 'entityculling', label: 'Entity Culling', note: 'Ignora entidades fora da tela' },
      { slug: 'immediatelyfast', label: 'ImmediatelyFast', note: 'Aceleração imediata de HUD' },
      { slug: 'modernfix', label: 'ModernFix', note: 'Inicialização e chunks suaves' },
      { slug: 'dynamic-fps', label: 'Dynamic FPS', note: 'Protege contra superaquecimento' },
    ],
  },
];

export function getMobileProfileById(id: MobilePerfProfileId): MobilePerfProfile {
  return MOBILE_PERF_PROFILES.find((p) => p.id === id) || MOBILE_PERF_PROFILES[0];
}

export function getMobileEngineById(id: MobileEngineId): MobileEngineInfo {
  return MOBILE_ENGINES.find((e) => e.id === id) || MOBILE_ENGINES[0];
}

export function getMobileGpuById(id: MobileGpuId): MobileGpuInfo {
  return MOBILE_GPU_PROFILES.find((g) => g.id === id) || MOBILE_GPU_PROFILES[0];
}

/**
 * Safe JVM heap allocation for Android devices so the OS low-memory killer never crashes Minecraft.
 */
export function getRecommendedMobileRamMb(deviceRamGb: number): number {
  if (deviceRamGb <= 2) return 1100;
  if (deviceRamGb <= 3) return 1536;
  if (deviceRamGb <= 4) return 2200;
  if (deviceRamGb <= 6) return 3200;
  if (deviceRamGb <= 8) return 4096;
  return 5120;
}

/**
 * Real G1GC low-pause JVM arguments tuned for Android ARM64 launchers (MojoLauncher / Zalith / PojavLauncher).
 */
export function buildMobileJvmArgs(deviceRamGb: number, perfProfile: MobilePerfProfileId): string {
  const maxMb = getRecommendedMobileRamMb(deviceRamGb);
  const minMb = Math.max(512, Math.round(maxMb * 0.5));
  const pauseTarget = perfProfile === 'ultra_leve' ? 40 : 50;
  return [
    `-Xms${minMb}M`,
    `-Xmx${maxMb}M`,
    '-XX:+UseG1GC',
    '-XX:+UnlockExperimentalVMOptions',
    '-XX:+ParallelRefProcEnabled',
    `-XX:MaxGCPauseMillis=${pauseTarget}`,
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
}

export interface MobileMrpackRequest {
  instanceName: string;
  mcVersion: string;
  loader?: string;
  loaderVersion?: string;
  perfProfile: MobilePerfProfileId;
  targetEngine: MobileEngineId;
  gpuType: MobileGpuId;
  deviceRamGb: number;
  resolutionScale?: 60 | 75 | 100;
  mods?: Array<{ slug?: string; kind?: string; name?: string; fileName?: string; version?: string; author?: string; enabled?: boolean; source?: 'local' | 'catalog'; sizeKb?: number; description?: string; iconUrl?: string }>;
  skinBase64?: string;
  includeOptimizationStack?: boolean;
}

export interface MobileMrpackResult {
  fileName: string;
  resolvedFiles: number;
  profile: MobilePerfProfileId;
  allocatedRamMb: number;
}

export async function downloadMobileTurboMrpack(req: MobileMrpackRequest): Promise<MobileMrpackResult> {
  const profile = getMobileProfileById(req.perfProfile);
  const allocatedRamMb = getRecommendedMobileRamMb(req.deviceRamGb);
  const jvmArgs = buildMobileJvmArgs(req.deviceRamGb, req.perfProfile);

  const resp = await fetch('/api/mobile/export-mrpack', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      instanceName: req.instanceName,
      mcVersion: req.mcVersion,
      loader: req.loader || 'fabric',
      loaderVersion: req.loaderVersion || (req.mcVersion.startsWith('1.21') ? '0.16.10' : '0.16.9'),
      perfProfile: req.perfProfile,
      targetEngine: req.targetEngine,
      gpuType: req.gpuType,
      deviceRamGb: req.deviceRamGb,
      allocatedRamMb,
      jvmArgs,
      resolutionScale: req.resolutionScale ?? profile.resolutionScale,
      includeOptimizationStack: req.includeOptimizationStack !== false,
      mods: req.mods && req.mods.length > 0 ? req.mods : profile.mods.map((m) => ({ slug: m.slug, kind: m.kind || 'mod', name: m.label, enabled: true })),
      ...(req.skinBase64 ? { skinBase64: req.skinBase64 } : {}),
    }),
  });

  if (!resp.ok) {
    let errText = 'Não foi possível gerar o pacote .mrpack para celular agora.';
    try {
      const data = (await resp.json()) as { error?: string };
      if (data?.error) errText = data.error;
    } catch {
      // ignore non-json error
    }
    throw new Error(errText);
  }

  const resolvedFiles = Number(resp.headers.get('X-TnTxk-Resolved-Files') || '0');
  const blob = await resp.blob();
  const safeSlug =
    req.instanceName
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'tntxk-celular';
  const fileName = `TnTxk-Celular-${safeSlug}-${req.mcVersion}.mrpack`;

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
    resolvedFiles: Number.isFinite(resolvedFiles) ? resolvedFiles : 0,
    profile: req.perfProfile,
    allocatedRamMb,
  };
}
