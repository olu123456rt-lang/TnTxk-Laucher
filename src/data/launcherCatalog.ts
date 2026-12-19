import {
  Account,
  CatalogMod,
  GameInstance,
  InstanceIconId,
  JavaRuntime,
  JavaVersionNumber,
  MinecraftVersionInfo,
  ModLoader,
} from '../types/launcher';

export function getRequiredJavaVersion(mcVersion: string): JavaVersionNumber {
  const clean = mcVersion.trim().toLowerCase();

  if (clean.startsWith('b1.') || clean.startsWith('a1.') || clean.startsWith('rd-') || clean.startsWith('c0.')) {
    return 8;
  }

  // Snapshots (e.g. 24w14a+, 25w10a+, 26w...)
  const snapMatch = clean.match(/^(\d{2})w(\d{2})/);
  if (snapMatch) {
    const year = parseInt(snapMatch[1], 10);
    const week = parseInt(snapMatch[2], 10);
    if (year >= 26 || (year === 25 && week >= 40)) return 25;
    if (year > 24 || (year === 24 && week >= 14)) return 21;
    if (year >= 22 || (year === 21 && week >= 19)) return 17;
    if (year === 21 && week >= 11) return 16;
    return 8;
  }

  // Standard semantic versions (26.x or 1.x.y)
  const parts = clean.split('.').map((n) => parseInt(n.replace(/[^0-9]/g, ''), 10));
  const major = parts[0] || 1;
  const minor = parts[1] || 0;
  const patch = parts[2] || 0;

  if (major >= 26) return 25;
  if (major > 1) return 21;
  if (minor >= 22) return 25;
  if (minor >= 21) return 21;
  if (minor === 20 && patch >= 5) return 21;
  if (minor >= 18) return 17;
  if (minor === 17) return 16;
  return 8;
}

export const INITIAL_JAVA_RUNTIMES: JavaRuntime[] = [
  {
    version: 25,
    label: 'Java 25 LTS (Temurin)',
    vendor: 'Eclipse Adoptium',
    releaseTag: 'jdk-25.0.2+10',
    sizeMb: 192,
    installed: false,
    installPath: 'C:\\Users\\Player\\AppData\\Roaming\\.tntxk\\runtime\\java-25\\bin\\javaw.exe',
  },
  {
    version: 21,
    label: 'Java 21 LTS (Temurin)',
    vendor: 'Eclipse Adoptium',
    releaseTag: 'jdk-21.0.6+7',
    sizeMb: 184,
    installed: false,
    installPath: 'C:\\Users\\Player\\AppData\\Roaming\\.tntxk\\runtime\\java-21\\bin\\javaw.exe',
  },
  {
    version: 17,
    label: 'Java 17 LTS (Temurin)',
    vendor: 'Eclipse Adoptium',
    releaseTag: 'jdk-17.0.14+7',
    sizeMb: 172,
    installed: false,
    installPath: 'C:\\Users\\Player\\AppData\\Roaming\\.tntxk\\runtime\\java-17\\bin\\javaw.exe',
  },
  {
    version: 16,
    label: 'Java 16 (Temurin)',
    vendor: 'Eclipse Adoptium',
    releaseTag: 'jdk-16.0.2+7',
    sizeMb: 165,
    installed: false,
    installPath: 'C:\\Users\\Player\\AppData\\Roaming\\.tntxk\\runtime\\java-16\\bin\\javaw.exe',
  },
  {
    version: 8,
    label: 'Java 8 LTS (Temurin)',
    vendor: 'Eclipse Adoptium',
    releaseTag: 'jdk8u442-b06',
    sizeMb: 108,
    installed: false,
    installPath: 'C:\\Users\\Player\\AppData\\Roaming\\.tntxk\\runtime\\java-8\\bin\\javaw.exe',
  },
];

export const LOADER_INFO: Record<ModLoader, { label: string; description: string; color: string }> = {
  vanilla: {
    label: 'Vanilla',
    description: 'Minecraft oficial puro sem carregador de mods.',
    color: 'text-slate-300',
  },
  fabric: {
    label: 'Fabric',
    description: 'Leve, rápido e ideal para mods de desempenho e 1.21+.',
    color: 'text-amber-300',
  },
  forge: {
    label: 'Forge',
    description: 'Carregador clássico com suporte aos maiores modpacks.',
    color: 'text-sky-300',
  },
  neoforge: {
    label: 'NeoForge',
    description: 'Evolução moderna do Forge para versões 1.20.1+ e 1.21+.',
    color: 'text-orange-300',
  },
};

export const INSTANCE_ICON_LIST: { id: InstanceIconId; label: string }[] = [
  { id: 'tnt', label: 'TNT' },
  { id: 'grass', label: 'Bloco de Grama' },
  { id: 'diamond_sword', label: 'Espada de Diamante' },
  { id: 'pickaxe', label: 'Picareta' },
  { id: 'crafting', label: 'Bancada' },
  { id: 'redstone', label: 'Redstone' },
  { id: 'ender_pearl', label: 'Pérola do Ender' },
  { id: 'creeper', label: 'Creeper' },
  { id: 'command', label: 'Bloco de Comando' },
  { id: 'golden_apple', label: 'Maçã Dourada' },
  { id: 'chest', label: 'Baú' },
  { id: 'netherite', label: 'Netherite' },
];

export interface SkinPreset {
  id: string;
  name: string;
  model: 'classic' | 'slim';
  primaryHex: string;
  secondaryHex: string;
  skinTone: string;
  hairHex: string;
  eyeHex: string;
}

export const SKIN_PRESETS: SkinPreset[] = [
  {
    id: 'tnt_knight',
    name: 'TnT Knight',
    model: 'classic',
    primaryHex: '#DC2626',
    secondaryHex: '#1E293B',
    skinTone: '#E5B89B',
    hairHex: '#1C1917',
    eyeHex: '#EF4444',
  },
  {
    id: 'steve',
    name: 'Steve Clássico',
    model: 'classic',
    primaryHex: '#0EA5E9',
    secondaryHex: '#3B2F7F',
    skinTone: '#C89674',
    hairHex: '#3B2417',
    eyeHex: '#4F46E5',
  },
  {
    id: 'alex',
    name: 'Alex Aventureira',
    model: 'slim',
    primaryHex: '#4D7C0F',
    secondaryHex: '#78350F',
    skinTone: '#F1C6A7',
    hairHex: '#D97706',
    eyeHex: '#15803D',
  },
  {
    id: 'enderman',
    name: 'Enderman Urbano',
    model: 'classic',
    primaryHex: '#18181B',
    secondaryHex: '#27272A',
    skinTone: '#111113',
    hairHex: '#09090B',
    eyeHex: '#C084FC',
  },
  {
    id: 'creeper_hoodie',
    name: 'Creeper Gamer',
    model: 'classic',
    primaryHex: '#16A34A',
    secondaryHex: '#14532D',
    skinTone: '#22C55E',
    hairHex: '#14532D',
    eyeHex: '#052E16',
  },
  {
    id: 'crimson_miner',
    name: 'Minerador do Nether',
    model: 'classic',
    primaryHex: '#991B1B',
    secondaryHex: '#451A03',
    skinTone: '#D4A373',
    hairHex: '#451A03',
    eyeHex: '#F59E0B',
  },
];

export interface CapePreset {
  id: string;
  name: string;
  bgHex: string;
  accentHex: string;
  pattern: 'none' | 'tnt' | 'creeper' | 'pickaxe' | 'cherry' | 'migrator' | 'stars';
}

export const CAPE_PRESETS: CapePreset[] = [
  { id: 'none', name: 'Sem Capa', bgHex: 'transparent', accentHex: 'transparent', pattern: 'none' },
  { id: 'tntxk', name: 'TnTxk Oficial', bgHex: '#991B1B', accentHex: '#F8FAFC', pattern: 'tnt' },
  { id: 'migrator', name: 'Migrator', bgHex: '#7F1D1D', accentHex: '#FACC15', pattern: 'migrator' },
  { id: 'minecon_2011', name: 'MineCon 2011', bgHex: '#B91C1C', accentHex: '#111827', pattern: 'creeper' },
  { id: 'minecon_2016', name: 'MineCon 2016', bgHex: '#334155', accentHex: '#CBD5E1', pattern: 'stars' },
  { id: 'cherry', name: 'Cherry Blossom', bgHex: '#F472B6', accentHex: '#FCE7F3', pattern: 'cherry' },
  { id: 'vanilla', name: 'Capa Vanilla', bgHex: '#15803D', accentHex: '#78350F', pattern: 'pickaxe' },
];

export const FALLBACK_MINECRAFT_VERSIONS: MinecraftVersionInfo[] = [
  { id: '1.21.5', type: 'release', releaseTime: '2025-03-25T12:00:00Z' },
  { id: '1.21.4', type: 'release', releaseTime: '2024-12-03T12:00:00Z' },
  { id: '1.21.3', type: 'release', releaseTime: '2024-10-23T12:00:00Z' },
  { id: '1.21.1', type: 'release', releaseTime: '2024-08-08T12:00:00Z' },
  { id: '1.21', type: 'release', releaseTime: '2024-06-13T12:00:00Z' },
  { id: '1.20.6', type: 'release', releaseTime: '2024-04-29T12:00:00Z' },
  { id: '1.20.4', type: 'release', releaseTime: '2023-12-07T12:00:00Z' },
  { id: '1.20.1', type: 'release', releaseTime: '2023-06-12T12:00:00Z' },
  { id: '1.19.4', type: 'release', releaseTime: '2023-03-14T12:00:00Z' },
  { id: '1.19.2', type: 'release', releaseTime: '2022-08-05T12:00:00Z' },
  { id: '1.18.2', type: 'release', releaseTime: '2022-02-28T12:00:00Z' },
  { id: '1.17.1', type: 'release', releaseTime: '2021-07-06T12:00:00Z' },
  { id: '1.16.5', type: 'release', releaseTime: '2021-01-15T12:00:00Z' },
  { id: '1.14.4', type: 'release', releaseTime: '2019-07-19T12:00:00Z' },
  { id: '1.12.2', type: 'release', releaseTime: '2017-09-18T12:00:00Z' },
  { id: '1.8.9', type: 'release', releaseTime: '2015-12-09T12:00:00Z' },
  { id: '1.7.10', type: 'release', releaseTime: '2014-06-26T12:00:00Z' },
  { id: '1.6.4', type: 'release', releaseTime: '2013-09-19T12:00:00Z' },
  { id: '1.5.2', type: 'release', releaseTime: '2013-05-02T12:00:00Z' },
  { id: '1.2.5', type: 'release', releaseTime: '2012-04-04T12:00:00Z' },
  { id: '1.0', type: 'release', releaseTime: '2011-11-18T12:00:00Z' },
  { id: '25w14craftmine', type: 'snapshot', releaseTime: '2025-04-01T12:00:00Z' },
  { id: '25w10a', type: 'snapshot', releaseTime: '2025-03-05T12:00:00Z' },
  { id: '24w45a', type: 'snapshot', releaseTime: '2024-11-06T12:00:00Z' },
  { id: 'b1.7.3', type: 'old_beta', releaseTime: '2011-07-08T12:00:00Z' },
  { id: 'a1.2.6', type: 'old_alpha', releaseTime: '2010-12-03T12:00:00Z' },
];

export const BUILTIN_MODS_CATALOG: CatalogMod[] = [
  {
    id: 'sodium',
    slug: 'sodium',
    name: 'Sodium',
    summary: 'Motor de renderização moderno que multiplica o FPS e reduz engasgos.',
    author: 'jellysquid3',
    downloads: 95400000,
    categories: ['optimization', 'fabric', 'neoforge'],
    fileName: 'sodium-fabric-0.6.9.jar',
    supportedLoaders: ['fabric', 'neoforge'],
  },
  {
    id: 'fabric-api',
    slug: 'fabric-api',
    name: 'Fabric API',
    summary: 'Biblioteca essencial exigida pela maioria dos mods no Fabric.',
    author: 'modmuss50',
    downloads: 148000000,
    categories: ['library', 'fabric'],
    fileName: 'fabric-api-0.115.0.jar',
    supportedLoaders: ['fabric'],
  },
  {
    id: 'iris',
    slug: 'iris',
    name: 'Iris Shaders',
    summary: 'Suporte a Shaders modernos compatível com Sodium e altas taxas de FPS.',
    author: 'coderbot',
    downloads: 61200000,
    categories: ['shaders', 'fabric', 'neoforge'],
    fileName: 'iris-1.8.8.jar',
    supportedLoaders: ['fabric', 'neoforge'],
  },
  {
    id: 'lithium',
    slug: 'lithium',
    name: 'Lithium',
    summary: 'Otimização de física, IA de mobs e ticks do servidor sem alterar a jogabilidade.',
    author: 'jellysquid3',
    downloads: 54100000,
    categories: ['optimization', 'fabric', 'neoforge'],
    fileName: 'lithium-0.14.7.jar',
    supportedLoaders: ['fabric', 'neoforge'],
  },
  {
    id: 'jei',
    slug: 'jei',
    name: 'Just Enough Items (JEI)',
    summary: 'Visualize receitas de crafting, fornalha e usos de todos os itens.',
    author: 'mezz',
    downloads: 88300000,
    categories: ['utility', 'forge', 'neoforge', 'fabric'],
    fileName: 'jei-19.21.0.jar',
    supportedLoaders: ['forge', 'neoforge', 'fabric'],
  },
  {
    id: 'xaeros-minimap',
    slug: 'xaeros-minimap',
    name: "Xaero's Minimap",
    summary: 'Minimapa em estilo vanilla com marcações de waypoints e radar de entidades.',
    author: 'xaero96',
    downloads: 42900000,
    categories: ['map', 'fabric', 'forge', 'neoforge'],
    fileName: 'Xaeros_Minimap_25.1.0.jar',
    supportedLoaders: ['fabric', 'forge', 'neoforge'],
  },
  {
    id: 'create',
    slug: 'create',
    name: 'Create',
    summary: 'Engrenagens, automação cinética, trens e fábricas integradas ao mundo.',
    author: 'simibubi',
    downloads: 51800000,
    categories: ['technology', 'forge', 'neoforge', 'fabric'],
    fileName: 'create-6.0.2.jar',
    supportedLoaders: ['forge', 'neoforge', 'fabric'],
  },
  {
    id: 'waystones',
    slug: 'waystones',
    name: 'Waystones',
    summary: 'Teletransporte entre obeliscos descobertos pelo mapa.',
    author: 'BlayTheNinth',
    downloads: 34500000,
    categories: ['adventure', 'forge', 'neoforge', 'fabric'],
    fileName: 'waystones-21.1.11.jar',
    supportedLoaders: ['forge', 'neoforge', 'fabric'],
  },
  {
    id: 'modmenu',
    slug: 'modmenu',
    name: 'Mod Menu',
    summary: 'Adiciona tela de lista e configuração rápida dos mods instalados.',
    author: 'Prospector',
    downloads: 72100000,
    categories: ['utility', 'fabric'],
    fileName: 'modmenu-13.0.2.jar',
    supportedLoaders: ['fabric'],
  },
  {
    id: 'embeddium',
    slug: 'embeddium',
    name: 'Embeddium',
    summary: 'Port otimizado do Sodium focado em estabilidade para Forge e NeoForge.',
    author: 'embeddedt',
    downloads: 29400000,
    categories: ['optimization', 'forge', 'neoforge'],
    fileName: 'embeddium-0.3.31.jar',
    supportedLoaders: ['forge', 'neoforge'],
  },
  {
    id: 'appleskin',
    slug: 'appleskin',
    name: 'AppleSkin',
    summary: 'Exibe saturação, exaustão e recuperação exata de fome na barra de comida.',
    author: 'squeek502',
    downloads: 46700000,
    categories: ['utility', 'fabric', 'forge', 'neoforge'],
    fileName: 'appleskin-3.0.6.jar',
    supportedLoaders: ['fabric', 'forge', 'neoforge'],
  },
  {
    id: 'distant-horizons',
    slug: 'distant-horizons',
    name: 'Distant Horizons',
    summary: 'Renderize centenas de chunks de distância com baixo impacto no desempenho.',
    author: 'James_Seibel',
    downloads: 18900000,
    categories: ['worldgen', 'fabric', 'forge', 'neoforge'],
    fileName: 'DistantHorizons-2.3.0.jar',
    supportedLoaders: ['fabric', 'forge', 'neoforge'],
    kind: 'mod',
  },
  {
    id: 'e4mc',
    slug: 'e4mc',
    name: 'e4mc (Jogar com Amigos LAN)',
    summary: 'Transforma o "Abrir para LAN" em um link público para amigos entrarem sem Hamachi ou Radmin.',
    author: 'vgskye',
    downloads: 16200000,
    categories: ['utility', 'fabric', 'forge', 'neoforge'],
    fileName: 'e4mc.jar',
    supportedLoaders: ['fabric', 'forge', 'neoforge'],
    kind: 'mod',
  },
  {
    id: 'world-host',
    slug: 'world-host',
    name: 'World Host (Multiplayer Direto)',
    summary: 'Compartilhe seu mundo singleplayer com amigos direto da tela de jogo (1.16.5 a 1.21.4).',
    author: 'Gaming32',
    downloads: 7400000,
    categories: ['utility', 'fabric', 'forge', 'neoforge'],
    fileName: 'world-host.jar',
    supportedLoaders: ['fabric', 'forge', 'neoforge'],
    kind: 'mod',
  },
];

export const BUILTIN_SHADERS_CATALOG: CatalogMod[] = [
  {
    id: 'complementary-reimagined',
    slug: 'complementary-reimagined',
    name: 'Complementary Reimagined',
    summary: 'Preserva o visual clássico do Minecraft com iluminação, nuvens e reflexos incríveis.',
    author: 'EminGT',
    downloads: 48200000,
    categories: ['shader'],
    fileName: 'ComplementaryReimagined.zip',
    kind: 'shader',
  },
  {
    id: 'complementary-unbound',
    slug: 'complementary-unbound',
    name: 'Complementary Unbound',
    summary: 'Versão realista do Complementary com água espelhada e sombras suaves.',
    author: 'EminGT',
    downloads: 39100000,
    categories: ['shader'],
    fileName: 'ComplementaryUnbound.zip',
    kind: 'shader',
  },
  {
    id: 'bsl-shaders',
    slug: 'bsl-shaders',
    name: 'BSL Shaders',
    summary: 'Shader clássico vibrante com bloom, névoa volumétrica e ótimo desempenho.',
    author: 'capttatsu',
    downloads: 64500000,
    categories: ['shader'],
    fileName: 'BSL_Shaders.zip',
    kind: 'shader',
  },
  {
    id: 'solas-shader',
    slug: 'solas-shader',
    name: 'Solas Shader',
    summary: 'Céu estrelado detalhado, aurora boreal e iluminação volumétrica otimizada.',
    author: 'Septem',
    downloads: 14700000,
    categories: ['shader'],
    fileName: 'SolasShader.zip',
    kind: 'shader',
  },
  {
    id: 'make-up-ultra-fast',
    slug: 'makeup-ultra-fast-shaders',
    name: 'MakeUp - Ultra Fast',
    summary: 'Shader super leve feito para PCs fracos manterem FPS alto.',
    author: 'XavierFST',
    downloads: 27400000,
    categories: ['shader'],
    fileName: 'MakeUp-UltraFast.zip',
    kind: 'shader',
  },
];

export const BUILTIN_MODPACKS_CATALOG: CatalogMod[] = [
  {
    id: 'fabulously-optimized',
    slug: 'fabulously-optimized',
    name: 'Fabulously Optimized',
    summary: 'Modpack focado em máximo FPS com Sodium, Iris Shaders e recursos estilo OptiFine.',
    author: 'robotkoer',
    downloads: 19400000,
    categories: ['modpack', 'fabric'],
    fileName: 'Fabulously-Optimized.mrpack',
    supportedLoaders: ['fabric'],
    kind: 'modpack',
  },
  {
    id: 'simply-optimized',
    slug: 'sop',
    name: 'Simply Optimized',
    summary: 'Pacote minimalista extremo para desempenho puro no Fabric.',
    author: 'HyperSoop',
    downloads: 8900000,
    categories: ['modpack', 'fabric'],
    fileName: 'Simply-Optimized.mrpack',
    supportedLoaders: ['fabric'],
    kind: 'modpack',
  },
  {
    id: 'additive',
    slug: 'additive',
    name: 'Additive',
    summary: 'Modpack leve com desempenho e suporte a shaders e pacotes de textura.',
    author: 'devin',
    downloads: 5100000,
    categories: ['modpack', 'fabric', 'neoforge'],
    fileName: 'Additive.mrpack',
    supportedLoaders: ['fabric', 'neoforge'],
    kind: 'modpack',
  },
  {
    id: 'all-of-fabric',
    slug: 'all-of-fabric-7',
    name: 'All of Fabric',
    summary: 'Grande pacote de aventura, tecnologia, magia e exploração para Fabric.',
    author: 'TeamAOF',
    downloads: 4200000,
    categories: ['modpack', 'fabric'],
    fileName: 'All-of-Fabric.mrpack',
    supportedLoaders: ['fabric'],
    kind: 'modpack',
  },
];

export const BUILTIN_RESOURCEPACKS_CATALOG: CatalogMod[] = [
  {
    id: 'fresh-animations',
    slug: 'fresh-animations',
    name: 'Fresh Animations',
    summary: 'Renova todas as animações de mobs e aldeões deixando o jogo muito mais vivo.',
    author: 'FreshLX',
    downloads: 34200000,
    categories: ['resourcepack'],
    fileName: 'FreshAnimations.zip',
    kind: 'resourcepack',
  },
  {
    id: 'faithful-32x',
    slug: 'faithful-32x',
    name: 'Faithful 32x',
    summary: 'Texturas em 32x32 fiéis ao estilo original do Minecraft com o dobro de detalhes.',
    author: 'Faithful_Team',
    downloads: 29800000,
    categories: ['resourcepack'],
    fileName: 'Faithful-32x.zip',
    kind: 'resourcepack',
  },
  {
    id: 'better-leaves',
    slug: 'better-leaves',
    name: "Motschen's Better Leaves",
    summary: 'Deixa as folhas das árvores mais cheias e naturais sem pesar no FPS.',
    author: 'Motschen',
    downloads: 11200000,
    categories: ['resourcepack'],
    fileName: 'BetterLeaves.zip',
    kind: 'resourcepack',
  },
  {
    id: 'xali-s-enhanced-vanilla',
    slug: 'xalis-enhanced-vanilla',
    name: "xali's Enhanced Vanilla",
    summary: 'Melhora blocos, minérios, folhagens e variações naturais mantendo o estilo vanilla.',
    author: 'xalixilax',
    downloads: 9400000,
    categories: ['resourcepack'],
    fileName: 'xalis-Enhanced-Vanilla.zip',
    kind: 'resourcepack',
  },
];

export const DEFAULT_ACCOUNTS: Account[] = [
  {
    id: 'acc-offline-1',
    username: 'TnTxkPlayer',
    type: 'offline',
    uuid: '3f8b2c1a-7e44-3d91-9b12-88401e72c901',
    skinPresetId: 'tnt_knight',
    skinModel: 'classic',
    capePresetId: 'tntxk',
    createdAt: Date.now() - 86400000 * 3,
  },
];

export const DEFAULT_INSTANCES: GameInstance[] = [
  {
    id: 'inst-fabric-1214',
    name: 'Survival TnTxk Otimizado',
    mcVersion: '1.21.4',
    loader: 'fabric',
    loaderVersion: '0.16.10',
    iconId: 'tnt',
    ramMb: 4096,
    jvmArgs: '-XX:+UseG1GC -XX:+ParallelRefProcEnabled -XX:MaxGCPauseMillis=200',
    mods: [
      {
        id: 'mod-1',
        name: 'Fabric API',
        fileName: 'fabric-api-0.115.0+1.21.4.jar',
        version: '0.115.0',
        author: 'modmuss50',
        enabled: true,
        source: 'catalog',
        sizeKb: 2140,
        description: 'Biblioteca essencial exigida pela maioria dos mods no Fabric.',
      },
      {
        id: 'mod-2',
        name: 'Sodium',
        fileName: 'sodium-fabric-0.6.9+mc1.21.4.jar',
        version: '0.6.9',
        author: 'jellysquid3',
        enabled: true,
        source: 'catalog',
        sizeKb: 1180,
        description: 'Motor de renderização moderno que multiplica o FPS.',
      },
    ],
    playTimeMinutes: 145,
    createdAt: Date.now() - 86400000 * 2,
  },
  {
    id: 'inst-vanilla-1215',
    name: 'Vanilla Mais Recente',
    mcVersion: '1.21.5',
    loader: 'vanilla',
    loaderVersion: 'Oficial',
    iconId: 'grass',
    ramMb: 2048,
    jvmArgs: '-XX:+UseG1GC',
    mods: [],
    playTimeMinutes: 40,
    createdAt: Date.now() - 86400000,
  },
  {
    id: 'inst-neoforge-1211',
    name: 'Aventura & Create',
    mcVersion: '1.21.1',
    loader: 'neoforge',
    loaderVersion: '21.1.124-beta',
    iconId: 'redstone',
    ramMb: 6144,
    jvmArgs: '-XX:+UseG1GC -XX:MaxGCPauseMillis=130',
    mods: [
      {
        id: 'mod-3',
        name: 'Create',
        fileName: 'create-1.21.1-6.0.2.jar',
        version: '6.0.2',
        author: 'simibubi',
        enabled: true,
        source: 'catalog',
        sizeKb: 14820,
        description: 'Engrenagens, automação cinética e trens.',
      },
    ],
    playTimeMinutes: 310,
    createdAt: Date.now() - 86400000 * 5,
  },
  {
    id: 'inst-forge-1165',
    name: 'Clássico Modpack 1.16.5',
    mcVersion: '1.16.5',
    loader: 'forge',
    loaderVersion: '36.2.42',
    iconId: 'diamond_sword',
    ramMb: 4096,
    jvmArgs: '-XX:+UseG1GC',
    mods: [
      {
        id: 'mod-4',
        name: 'Just Enough Items (JEI)',
        fileName: 'jei-1.16.5-7.8.0.jar',
        version: '7.8.0',
        author: 'mezz',
        enabled: true,
        source: 'catalog',
        sizeKb: 980,
        description: 'Visualize receitas de crafting e itens.',
      },
    ],
    playTimeMinutes: 520,
    createdAt: Date.now() - 86400000 * 10,
  },
];

export function generateOfflineUuid(username: string): string {
  let hash = 0;
  for (let i = 0; i < username.length; i++) {
    hash = (hash * 31 + username.charCodeAt(i)) >>> 0;
  }
  const hex = hash.toString(16).padStart(8, '0');
  return `${hex}-4d2a-3b91-9e04-${hex}a1b2`;
}
