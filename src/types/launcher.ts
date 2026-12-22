export type AccountType = 'offline' | 'microsoft';

export type SkinModelType = 'classic' | 'slim';

export interface Account {
  id: string;
  username: string;
  type: AccountType;
  uuid: string;
  email?: string;
  skinPresetId: string;
  customSkinDataUrl?: string;
  skinModel: SkinModelType;
  capePresetId: string;
  customCapeDataUrl?: string;
  createdAt: number;
}

export type ModLoader = 'vanilla' | 'fabric' | 'forge' | 'neoforge';

export type JavaVersionNumber = 8 | 16 | 17 | 21 | 25;

export interface JavaRuntime {
  version: JavaVersionNumber;
  label: string;
  vendor: string;
  releaseTag: string;
  sizeMb: number;
  installed: boolean;
  installPath: string;
  installedAt?: number;
}

export type ContentKind = 'mod' | 'shader' | 'modpack' | 'resourcepack' | 'datapack';

export interface InstalledMod {
  id: string;
  name: string;
  fileName: string;
  version: string;
  author: string;
  enabled: boolean;
  source: 'catalog' | 'local';
  sizeKb: number;
  description: string;
  kind?: ContentKind;
  slug?: string;
  iconUrl?: string;
}

export type InstanceIconId =
  | 'grass'
  | 'tnt'
  | 'diamond_sword'
  | 'pickaxe'
  | 'crafting'
  | 'redstone'
  | 'ender_pearl'
  | 'creeper'
  | 'command'
  | 'golden_apple'
  | 'chest'
  | 'netherite'
  | 'custom';

export interface GameInstance {
  id: string;
  name: string;
  mcVersion: string;
  loader: ModLoader;
  loaderVersion: string;
  iconId: InstanceIconId;
  customIconDataUrl?: string;
  ramMb: number;
  jvmArgs: string;
  mods: InstalledMod[];
  lastPlayedAt?: number;
  playTimeMinutes: number;
  createdAt: number;
  source?: 'tntxk' | 'sklauncher';
  skProfileId?: string;
  skVersionId?: string;
  skGameDir?: string;
}

export interface SklauncherImportedItem {
  skId: string;
  name: string;
  versionId: string;
  mcVersion: string;
  loader: ModLoader;
  loaderVersion: string;
  ramMb?: number;
  jvmArgs?: string;
  gameDir?: string;
  mods: { name: string; fileName: string; sizeKb?: number }[];
  kind: 'profile' | 'version';
}

export interface SklauncherScanResponse {
  ok: boolean;
  found: boolean;
  hasSklauncher: boolean;
  mcPath?: string;
  isRemoteHost?: boolean;
  items: SklauncherImportedItem[];
}

export interface MinecraftVersionInfo {
  id: string;
  type: 'release' | 'snapshot' | 'old_beta' | 'old_alpha';
  releaseTime: string;
}

export interface CatalogMod {
  id: string;
  slug: string;
  name: string;
  summary: string;
  author: string;
  downloads: number;
  categories: string[];
  fileName: string;
  supportedLoaders?: ModLoader[];
  kind?: ContentKind;
  source?: 'modrinth' | 'curseforge' | string;
  iconUrl?: string;
  bannerUrl?: string;
  recommended?: boolean;
  projectUrl?: string;
}

export interface FriendServerEntry {
  id: string;
  name: string;
  address: string;
  mcVersion?: string;
  note?: string;
  addedAt: number;
}

export type ThemeMode = 'system' | 'light' | 'dark' | 'oled';

export type AccentId =
  | 'violet'
  | 'red'
  | 'orange'
  | 'amber'
  | 'emerald'
  | 'teal'
  | 'sky'
  | 'pink';

export type LayoutMode = 'modern' | 'classic';

export type DeviceEditionMode = 'auto' | 'pc' | 'mobile';

export interface LauncherSettings {
  language: 'pt-BR' | 'en';
  deviceMode: DeviceEditionMode;
  mobilePerfProfile: 'ultra_leve' | 'equilibrado';
  theme: ThemeMode;
  accent: AccentId;
  layout: LayoutMode;
  cosmicBg: boolean;
  transparentIslands: boolean;
  autoStart: boolean;
  startMinimized: boolean;
  minimizeToTray: boolean;
  minimizeOnLaunch: boolean;
  hideDefaultInstances: boolean;
  doubleClickToLaunch: boolean;
  openConsoleInWindow: boolean;
  disablePlaytime: boolean;
  skipDeleteConfirm: boolean;
  hideModSuggestions: boolean;
  multiContentSelect: boolean;
  allowAlphaBetaMods: boolean;
  bitsPerSecond: boolean;
  useModrinthForBlocked: boolean;
  performanceMode: boolean;
  hardwareAccel: boolean;
  dedicatedGpu: boolean;
  disableQuickPlay: boolean;
  defaultJavaOrigin: 'zulu' | 'openj9' | 'graalvm' | 'temurin' | 'mojang';
  defaultJvmArgs: string[];
  defaultEnvVars: string;
  preLaunchCmd: string;
  wrapperCmd: string;
  postExitCmd: string;
  usageAnalytics: boolean;
  discordRichPresence: boolean;
  friendsListOnline: boolean;
  encryptedDns: boolean;
  notificationsEnabled: boolean;
  notificationSounds: boolean;
  notifyNewRelease: boolean;
  notifyNewSnapshot: boolean;
  notifyDownloadDone: boolean;
  notifyInstallError: boolean;
  notifyFriendActivity: boolean;
}

export const DEFAULT_LAUNCHER_SETTINGS: LauncherSettings = {
  language: 'pt-BR',
  deviceMode: 'auto',
  mobilePerfProfile: 'ultra_leve',
  theme: 'dark',
  accent: 'violet',
  layout: 'modern',
  cosmicBg: true,
  transparentIslands: true,
  autoStart: false,
  startMinimized: false,
  minimizeToTray: true,
  minimizeOnLaunch: true,
  hideDefaultInstances: false,
  doubleClickToLaunch: true,
  openConsoleInWindow: false,
  disablePlaytime: false,
  skipDeleteConfirm: false,
  hideModSuggestions: false,
  multiContentSelect: false,
  allowAlphaBetaMods: false,
  bitsPerSecond: false,
  useModrinthForBlocked: true,
  performanceMode: false,
  hardwareAccel: true,
  dedicatedGpu: true,
  disableQuickPlay: false,
  defaultJavaOrigin: 'zulu',
  defaultJvmArgs: ['-XX:+UseG1GC', '-XX:+ParallelRefProcEnabled'],
  defaultEnvVars: 'KEY=value',
  preLaunchCmd: '',
  wrapperCmd: '',
  postExitCmd: '',
  usageAnalytics: false,
  discordRichPresence: true,
  friendsListOnline: true,
  encryptedDns: true,
  notificationsEnabled: true,
  notificationSounds: true,
  notifyNewRelease: true,
  notifyNewSnapshot: false,
  notifyDownloadDone: true,
  notifyInstallError: true,
  notifyFriendActivity: true,
};


