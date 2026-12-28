import React from 'react';
import { MonitorPlay, Play, Smartphone, X } from 'lucide-react';
import { getRequiredJavaVersion, LOADER_INFO } from '../data/launcherCatalog';
import { Account, GameInstance } from '../types/launcher';
import { InstanceIcon } from './InstanceIcon';

interface PlayConfirmModalProps {
  isOpen: boolean;
  instance: GameInstance | null;
  account: Account;
  isConnectedToPc: boolean;
  devicePlatform?: 'pc' | 'mobile';
  mobilePerfProfile?: 'ultra_leve' | 'equilibrado';
  onCancel: () => void;
  onConfirm: (instance: GameInstance) => void;
}

export const PlayConfirmModal: React.FC<PlayConfirmModalProps> = ({
  isOpen,
  instance,
  account,
  isConnectedToPc,
  devicePlatform = 'pc',
  mobilePerfProfile = 'ultra_leve',
  onCancel,
  onConfirm,
}) => {
  if (!isOpen || !instance) return null;

  const javaVer = getRequiredJavaVersion(instance.mcVersion);
  const isMobile = devicePlatform === 'mobile';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
      <div className="w-full max-w-md bg-[#111620] border border-white/10 rounded-xl shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-white/10">
          <div className="flex items-center gap-2.5">
            {isMobile ? (
              <Smartphone className="w-5 h-5 text-emerald-400" />
            ) : (
              <MonitorPlay className="w-5 h-5 text-emerald-400" />
            )}
            <h2 className="text-base font-semibold text-white">
              {isMobile ? 'Você quer jogar no Celular?' : 'Você quer jogar agora?'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onCancel}
            className="p-1.5 text-slate-400 hover:text-white hover:bg-white/5 rounded-lg transition-colors"
            aria-label="Fechar"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          <div className="flex items-center gap-3.5 p-3.5 rounded-lg bg-[#0B0E14] border border-white/10">
            <InstanceIcon iconId={instance.iconId} customUrl={instance.customIconDataUrl} size={46} />
            <div className="min-w-0">
              <div className="text-sm font-semibold text-white truncate">{instance.name}</div>
              <div className="text-xs text-slate-400 font-mono tabular-nums mt-0.5">
                Minecraft {instance.mcVersion} · {LOADER_INFO[instance.loader].label} · Java {javaVer}
              </div>
              <div className="text-xs text-emerald-400 mt-0.5 truncate">
                Conta: {account.username} ({account.type === 'microsoft' ? 'Microsoft' : 'Offline'})
              </div>
            </div>
          </div>

          <p className="text-sm text-slate-300 leading-relaxed">
            {isMobile
              ? isConnectedToPc
                ? mobilePerfProfile === 'ultra_leve'
                  ? 'Ao confirmar, o Executor Mobile conectado aplica o modo Ultra Leve (4 chunks · 45 FPS) e abre o Minecraft Java real no seu celular.'
                  : 'Ao confirmar, o Executor Mobile conectado aplica o modo Equilibrado (6 chunks · 60 FPS) e abre o Minecraft Java real no seu celular.'
                : 'O navegador do celular não consegue abrir o Minecraft Java (.jar) direto aqui dentro — só um app Android nativo (APK) como MojoLauncher ou Zalith Launcher 2 tem Java/OpenGL embutidos. Ao continuar, você vê os links oficiais e pode baixar o pacote .mrpack se quiser importar lá.'
              : isConnectedToPc
              ? 'Ao confirmar, tudo roda integrado na aba Console (sem abrir tela preta) e o Minecraft abre direto no seu PC.'
              : 'Ao confirmar, vamos preparar na aba Console e abrir o Minecraft Java diretamente no seu computador.'}
          </p>

          {account.username.trim().toLowerCase() === 'tntxkplayer' && (
            <div className="p-3 rounded-lg bg-amber-500/10 border border-amber-500/30 text-xs text-amber-200 leading-relaxed">
              Dica para jogar com amigo: você ainda está com o nick padrão <span className="font-mono">TnTxkPlayer</span>. Mude seu nick na aba <strong>Amigos</strong> ou em <strong>Conta</strong> se o seu amigo também estiver usando o mesmo nome.
            </div>
          )}

          <div className="flex items-center justify-end gap-3 pt-1">
            <button
              type="button"
              onClick={onCancel}
              className="px-4 py-2 text-sm font-medium text-slate-300 hover:text-white hover:bg-white/5 rounded-lg transition-colors"
            >
              Não, cancelar
            </button>
            <button
              type="button"
              onClick={() => onConfirm(instance)}
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-semibold rounded-lg transition-colors"
            >
              <Play className="w-4 h-4 fill-current" />
              {isMobile && !isConnectedToPc
                ? 'Ver opções no celular'
                : isMobile
                ? 'Sim, abrir no Celular'
                : 'Sim, abrir no meu PC'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
