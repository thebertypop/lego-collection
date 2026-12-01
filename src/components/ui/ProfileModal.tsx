import React, { useEffect, useState } from 'react';
import {
  X,
  User,
  Clock,
  CheckCircle2,
  AlertCircle,
  Plus,
  Link2,
  Palette,
} from 'lucide-react';
import type { UserProfile } from '../../types/database';
import { getUsernameCooldownInfo, type UpdateProfilePayload } from '../../hooks/useAuth';

interface ProfileModalProps {
  isOpen: boolean;
  email: string | undefined;
  profile: UserProfile | null;
  onClose: () => void;
  onUpdateProfile: (payload: UpdateProfilePayload) => Promise<{ error: Error | null }>;
}

const makeTransparentPngDataUrl = (
  draw: (ctx: CanvasRenderingContext2D) => void
): string => {
  if (typeof document === 'undefined') return '';
  const canvas = document.createElement('canvas');
  canvas.width = 160;
  canvas.height = 160;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';
  ctx.clearRect(0, 0, 160, 160);
  draw(ctx);
  return canvas.toDataURL('image/png');
};

const PRESET_AVATARS = [
  {
    id: 'brick-classic',
    label: 'Brique 2x4',
    src: makeTransparentPngDataUrl((ctx) => {
      ctx.fillStyle = 'rgba(255,255,255,0.92)';
      ctx.beginPath();
      ctx.roundRect(24, 48, 112, 76, 14);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.78)';
      [38, 66, 94, 122].forEach((x) => {
        ctx.beginPath();
        ctx.roundRect(x - 8, 34, 16, 16, 4);
        ctx.fill();
      });
    }),
  },
  {
    id: 'visor-hero',
    label: 'Visière',
    src: makeTransparentPngDataUrl((ctx) => {
      ctx.fillStyle = 'rgba(255,255,255,0.92)';
      ctx.beginPath();
      ctx.roundRect(30, 34, 100, 92, 24);
      ctx.fill();
      ctx.fillStyle = '#18181b';
      ctx.beginPath();
      ctx.roundRect(42, 62, 76, 26, 10);
      ctx.fill();
    }),
  },
  {
    id: 'star-badge',
    label: 'Étoile',
    src: makeTransparentPngDataUrl((ctx) => {
      ctx.fillStyle = 'rgba(255,255,255,0.94)';
      ctx.beginPath();
      const cx = 80;
      const cy = 82;
      for (let i = 0; i < 10; i++) {
        const r = i % 2 === 0 ? 48 : 22;
        const angle = (i * Math.PI) / 5 - Math.PI / 2;
        const x = cx + Math.cos(angle) * r;
        const y = cy + Math.sin(angle) * r;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.closePath();
      ctx.fill();
    }),
  },
  {
    id: 'bolt-turbo',
    label: 'Éclair',
    src: makeTransparentPngDataUrl((ctx) => {
      ctx.fillStyle = 'rgba(255,255,255,0.94)';
      ctx.beginPath();
      ctx.moveTo(92, 24);
      ctx.lineTo(42, 88);
      ctx.lineTo(76, 88);
      ctx.lineTo(66, 136);
      ctx.lineTo(118, 72);
      ctx.lineTo(84, 72);
      ctx.closePath();
      ctx.fill();
    }),
  },
  {
    id: 'crown-king',
    label: 'Couronne',
    src: makeTransparentPngDataUrl((ctx) => {
      ctx.fillStyle = 'rgba(255,255,255,0.94)';
      ctx.beginPath();
      ctx.moveTo(28, 114);
      ctx.lineTo(24, 52);
      ctx.lineTo(56, 82);
      ctx.lineTo(80, 42);
      ctx.lineTo(104, 82);
      ctx.lineTo(136, 52);
      ctx.lineTo(132, 114);
      ctx.closePath();
      ctx.fill();
    }),
  },
  {
    id: 'bot-visor',
    label: 'Droid',
    src: makeTransparentPngDataUrl((ctx) => {
      ctx.fillStyle = 'rgba(255,255,255,0.92)';
      ctx.beginPath();
      ctx.roundRect(36, 40, 88, 80, 22);
      ctx.fill();
      ctx.fillStyle = '#18181b';
      ctx.beginPath();
      ctx.arc(62, 76, 10, 0, Math.PI * 2);
      ctx.arc(98, 76, 10, 0, Math.PI * 2);
      ctx.fill();
    }),
  },
  {
    id: 'shield-crest',
    label: 'Blason',
    src: makeTransparentPngDataUrl((ctx) => {
      ctx.fillStyle = 'rgba(255,255,255,0.94)';
      ctx.beginPath();
      ctx.moveTo(80, 26);
      ctx.lineTo(126, 44);
      ctx.lineTo(118, 96);
      ctx.quadraticCurveTo(80, 134, 80, 134);
      ctx.quadraticCurveTo(80, 134, 42, 96);
      ctx.lineTo(34, 44);
      ctx.closePath();
      ctx.fill();
    }),
  },
  {
    id: 'prism-hex',
    label: 'Hexagone',
    src: makeTransparentPngDataUrl((ctx) => {
      ctx.fillStyle = 'rgba(255,255,255,0.94)';
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const angle = (i * Math.PI) / 3 - Math.PI / 6;
        const x = 80 + Math.cos(angle) * 48;
        const y = 80 + Math.sin(angle) * 48;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.closePath();
      ctx.fill();
    }),
  },
];

const BG_COLOR_PRESETS = [
  '#FE5000',
  '#10b981',
  '#3b82f6',
  '#8b5cf6',
  '#ec4899',
  '#f59e0b',
  '#18181b',
  '#06b6d4',
];

export const ProfileModal: React.FC<ProfileModalProps> = ({
  isOpen,
  email,
  profile,
  onClose,
  onUpdateProfile,
}) => {
  const [usernameInput, setUsernameInput] = useState('');
  const [avatarUrlInput, setAvatarUrlInput] = useState<string>('');
  const [customUrlInput, setCustomUrlInput] = useState<string>('');
  const [showCustomUrlField, setShowCustomUrlField] = useState(false);
  const [bgColorInput, setBgColorInput] = useState<string>('#FE5000');
  const [isPickerOpen, setIsPickerOpen] = useState(false);

  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      const currentAvatar = profile?.avatar_url || PRESET_AVATARS[0]?.src || '';
      setUsernameInput(profile?.username || '');
      setAvatarUrlInput(currentAvatar);
      setCustomUrlInput(
        profile?.avatar_url && !PRESET_AVATARS.some((p) => p.src === profile.avatar_url)
          ? profile.avatar_url
          : ''
      );
      setShowCustomUrlField(
        Boolean(
          profile?.avatar_url && !PRESET_AVATARS.some((p) => p.src === profile.avatar_url)
        )
      );
      setBgColorInput(profile?.avatar_bg_color || '#FE5000');
      setIsPickerOpen(false);
      setErrorMsg(null);
      setSuccessMsg(null);
    }
  }, [isOpen, profile]);

  if (!isOpen) return null;

  const { canChange, nextAllowedDate, daysRemaining } = getUsernameCooldownInfo(profile);

  const handleSelectPreset = (src: string) => {
    setAvatarUrlInput(src);
    setShowCustomUrlField(false);
    setIsPickerOpen(false);
  };

  const handleOpenCustomUrlSlot = () => {
    setShowCustomUrlField(true);
    if (customUrlInput.trim()) {
      setAvatarUrlInput(customUrlInput.trim());
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setErrorMsg(null);
    setSuccessMsg(null);

    const effectiveAvatarUrl = showCustomUrlField
      ? customUrlInput.trim() || avatarUrlInput.trim()
      : avatarUrlInput.trim();

    const { error } = await onUpdateProfile({
      username: usernameInput,
      avatarUrl: effectiveAvatarUrl || null,
      avatarBgColor: bgColorInput,
    });
    setSaving(false);

    if (error) {
      setErrorMsg(error.message);
    } else {
      setSuccessMsg('Profil enregistré !');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 overflow-y-auto">
      <div className="bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-200 dark:border-zinc-800 w-full max-w-md p-6 shadow-2xl space-y-5 my-auto">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <User className="w-5 h-5 text-[#FE5000]" />
            <h2 className="text-lg font-extrabold text-zinc-900 dark:text-zinc-100">
              Mon profil
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Aperçu PP avec fond coloré + puce "+" pour ouvrir le panel de choix */}
        <div className="flex flex-col items-center gap-3">
          <div className="relative">
            <div
              style={{ backgroundColor: bgColorInput }}
              className="w-24 h-24 rounded-full border-2 border-zinc-200 dark:border-zinc-700 flex items-center justify-center overflow-hidden shadow-md transition-colors"
            >
              {avatarUrlInput ? (
                <img
                  src={avatarUrlInput}
                  alt="Photo de profil"
                  className="w-full h-full object-contain p-1.5"
                />
              ) : (
                <User className="w-10 h-10 text-white" />
              )}
            </div>

            <button
              type="button"
              onClick={() => setIsPickerOpen((prev) => !prev)}
              title="Choisir ou modifier la photo de profil"
              aria-label="Choisir ou modifier la photo de profil"
              className="absolute -bottom-1 -right-1 w-8 h-8 rounded-full bg-[#FE5000] hover:bg-[#e04600] text-white border-2 border-white dark:border-zinc-900 flex items-center justify-center shadow-md transition-transform active:scale-95"
            >
              <Plus className="w-4 h-4 stroke-[2.75]" />
            </button>
          </div>

          <div className="text-center">
            <p className="text-sm font-extrabold text-zinc-900 dark:text-zinc-100">
              {usernameInput.trim() ? `@${usernameInput.trim()}` : '@pseudo'}
            </p>
            {email && (
              <p className="text-[11px] text-zinc-500 dark:text-zinc-400">{email}</p>
            )}
          </div>
        </div>

        {/* Panel de choix de PP (8 PNG transparents + 9e case "+" URL) */}
        {isPickerOpen && (
          <div className="p-3.5 rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950/70 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-zinc-800 dark:text-zinc-200">
                Choisir une PP (PNG transparent)
              </span>
              <button
                type="button"
                onClick={() => setIsPickerOpen(false)}
                className="text-[11px] font-semibold text-zinc-500 hover:text-[#FE5000]"
              >
                Fermer
              </button>
            </div>

            <div className="grid grid-cols-3 gap-2">
              {PRESET_AVATARS.map((preset) => {
                const isSelected = avatarUrlInput === preset.src && !showCustomUrlField;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => handleSelectPreset(preset.src)}
                    style={{ backgroundColor: bgColorInput }}
                    title={preset.label}
                    className={`h-16 rounded-xl flex items-center justify-center p-2 border-2 transition-all ${
                      isSelected
                        ? 'border-white ring-2 ring-[#FE5000] scale-[1.02]'
                        : 'border-transparent opacity-90 hover:opacity-100'
                    }`}
                  >
                    <img
                      src={preset.src}
                      alt={preset.label}
                      className="w-full h-full object-contain"
                    />
                  </button>
                );
              })}

              {/* 9e case : "+" pour ajouter une PP depuis une URL */}
              <button
                type="button"
                onClick={handleOpenCustomUrlSlot}
                title="Ajouter une PP depuis une URL"
                className={`h-16 rounded-xl border-2 border-dashed flex flex-col items-center justify-center gap-1 transition-colors ${
                  showCustomUrlField
                    ? 'border-[#FE5000] bg-[#FE5000]/10 text-[#FE5000]'
                    : 'border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-zinc-600 dark:text-zinc-300 hover:border-[#FE5000]'
                }`}
              >
                <Plus className="w-5 h-5" />
                <span className="text-[10px] font-bold">URL</span>
              </button>
            </div>

            {showCustomUrlField && (
              <div className="space-y-1.5 pt-1">
                <label className="block text-[11px] font-semibold text-zinc-700 dark:text-zinc-300">
                  URL de la photo de profil
                </label>
                <div className="relative">
                  <Link2 className="w-3.5 h-3.5 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="url"
                    value={customUrlInput}
                    onChange={(e) => {
                      const val = e.target.value;
                      setCustomUrlInput(val);
                      if (val.trim()) setAvatarUrlInput(val.trim());
                    }}
                    placeholder="https://exemple.com/mon-avatar.png"
                    className="w-full pl-8 pr-3 py-2 rounded-xl border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-xs text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-[#FE5000]"
                  />
                </div>
              </div>
            )}
          </div>
        )}

        {/* Choix de la couleur d'arrière-plan */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-zinc-700 dark:text-zinc-300">
              <Palette className="w-3.5 h-3.5 text-[#FE5000]" />
              Couleur de l'arrière-plan
            </span>
            <input
              type="color"
              value={bgColorInput}
              onChange={(e) => setBgColorInput(e.target.value)}
              aria-label="Couleur personnalisée de l'arrière-plan"
              className="w-7 h-7 rounded-lg cursor-pointer bg-transparent border-0"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {BG_COLOR_PRESETS.map((hex) => {
              const active = bgColorInput.toLowerCase() === hex.toLowerCase();
              return (
                <button
                  key={hex}
                  type="button"
                  onClick={() => setBgColorInput(hex)}
                  style={{ backgroundColor: hex }}
                  aria-label={`Couleur ${hex}`}
                  className={`w-6 h-6 rounded-full transition-transform ${
                    active ? 'ring-2 ring-offset-2 ring-[#FE5000] scale-110' : 'opacity-85 hover:opacity-100'
                  }`}
                />
              );
            })}
          </div>
        </div>

        {/* Info cooldown pseudo 30 jours */}
        <div className="p-3 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950/60 text-xs flex items-start gap-2.5">
          <Clock className="w-4 h-4 text-[#FE5000] shrink-0 mt-0.5" />
          <div>
            {canChange ? (
              <p className="text-emerald-700 dark:text-emerald-400 font-semibold">
                Vous pouvez modifier votre pseudo dès maintenant (verrouillé ensuite pendant 30 jours).
              </p>
            ) : (
              <p className="text-zinc-700 dark:text-zinc-300">
                Modification du pseudo disponible dans{' '}
                <span className="font-bold text-[#FE5000]">{daysRemaining} jour(s)</span>
                {nextAllowedDate
                  ? ` (à partir du ${nextAllowedDate.toLocaleDateString('fr-FR')}).`
                  : '.'}
              </p>
            )}
          </div>
        </div>

        {errorMsg && (
          <div className="flex items-center gap-2 p-3 rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800 text-xs text-red-700 dark:text-red-300">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {successMsg && (
          <div className="flex items-center gap-2 p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 text-xs text-emerald-700 dark:text-emerald-300 font-semibold">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{successMsg}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold mb-1 text-zinc-700 dark:text-zinc-300">
              Pseudo
            </label>
            <input
              type="text"
              required
              minLength={3}
              maxLength={24}
              disabled={saving}
              value={usernameInput}
              onChange={(e) => setUsernameInput(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 text-sm text-zinc-900 dark:text-zinc-100 disabled:opacity-60 focus:outline-none focus:ring-2 focus:ring-[#FE5000]"
            />
          </div>

          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-xs font-semibold text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800"
            >
              Fermer
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 rounded-xl bg-[#FE5000] hover:bg-[#e04600] text-white text-xs font-bold disabled:opacity-50"
            >
              {saving ? 'Enregistrement...' : 'Enregistrer'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};