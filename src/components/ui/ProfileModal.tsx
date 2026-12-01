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

const BASE_PATH = (import.meta.env.BASE_URL || '/').replace(/\/?$/, '/');

const PRESET_AVATARS = [1, 2, 3, 4, 5, 6, 7, 8].map((num) => ({
  id: `pp-${num}`,
  label: `PP ${num}`,
  src: `${BASE_PATH}avatars/pp-${num}.png`,
}));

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

const RAINBOW_WHEEL_BG =
  'conic-gradient(from 0deg, #ff0000 0deg, #ff7a00 52deg, #ffd500 95deg, #22c55e 142deg, #06b6d4 190deg, #2563eb 238deg, #9333ea 285deg, #ec4899 328deg, #ff0000 360deg)';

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
  const [failedUrls, setFailedUrls] = useState<Record<string, boolean>>({});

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
      setFailedUrls({});
      setErrorMsg(null);
      setSuccessMsg(null);
    }
  }, [isOpen, profile]);

  if (!isOpen) return null;

  const { canChange, nextAllowedDate, daysRemaining } = getUsernameCooldownInfo(profile);
  const isCustomColorActive = !BG_COLOR_PRESETS.some(
    (hex) => hex.toLowerCase() === bgColorInput.toLowerCase()
  );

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

  const markImageFailed = (src: string) => {
    setFailedUrls((prev) => ({ ...prev, [src]: true }));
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

  const showMainAvatarImg = Boolean(avatarUrlInput) && !failedUrls[avatarUrlInput];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-xs p-4 overflow-y-auto">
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
            className="p-1.5 rounded-lg text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* PP ronde bien ancrée en bas + puce "+" */}
        <div className="flex flex-col items-center gap-3">
          <div className="relative">
            <div
              style={{ backgroundColor: bgColorInput }}
              className="relative w-24 h-24 rounded-full ring-2 ring-white/25 dark:ring-white/20 shadow-[inset_0_-12px_20px_rgba(0,0,0,0.35),0_8px_22px_rgba(0,0,0,0.4)] flex items-end justify-center overflow-hidden transition-colors"
            >
              {showMainAvatarImg ? (
                <img
                  src={avatarUrlInput}
                  alt="Photo de profil"
                  onError={() => markImageFailed(avatarUrlInput)}
                  className="w-full h-full object-contain object-bottom px-1 pt-2 pb-0 scale-120 translate-y-2 drop-shadow-[0_4px_6px_rgba(0,0,0,0.35)]"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center">
                  <User className="w-10 h-10 text-white" />
                </div>
              )}
              <div className="pointer-events-none absolute inset-x-0 bottom-0 h-5 bg-gradient-to-t from-black/35 to-transparent" />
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

          <div className="text-center space-y-0.5">
            <p className="text-sm font-extrabold text-zinc-900 dark:text-zinc-100">
              {usernameInput.trim() ? `@${usernameInput.trim()}` : '@pseudo'}
            </p>
            {email && (
              <p className="text-[11px] text-zinc-500 dark:text-zinc-400">{email}</p>
            )}
          </div>
        </div>

        {/* Panel de sélection : 9 cercles identiques (8 PP + 1 URL) */}
        {isPickerOpen && (
          <div className="p-4 rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950/75 space-y-3.5">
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

            <div className="grid grid-cols-3 gap-3 place-items-center py-1">
              {PRESET_AVATARS.map((preset) => {
                const isSelected = avatarUrlInput === preset.src && !showCustomUrlField;
                const hasFailed = Boolean(failedUrls[preset.src]);
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => handleSelectPreset(preset.src)}
                    style={{ backgroundColor: bgColorInput }}
                    title={preset.label}
                    className={`relative w-20 h-20 rounded-full flex items-end justify-center overflow-hidden shadow-[inset_0_-10px_16px_rgba(0,0,0,0.32),0_4px_12px_rgba(0,0,0,0.28)] transition-all ${
                      isSelected
                        ? 'ring-2 ring-white ring-offset-2 ring-offset-zinc-50 dark:ring-offset-zinc-950 scale-105'
                        : 'ring-1 ring-white/20 opacity-90 hover:opacity-100 hover:scale-105'
                    }`}
                  >
                    {hasFailed ? (
                      <span className="w-full h-full flex items-center justify-center text-[11px] font-bold text-white">
                        {preset.label}
                      </span>
                    ) : (
                      <img
                        src={preset.src}
                        alt={preset.label}
                        onError={() => markImageFailed(preset.src)}
                        className="w-full h-full object-contain object-bottom px-1 pt-1.5 pb-0 scale-120 translate-y-2 drop-shadow-[0_3px_5px_rgba(0,0,0,0.35)]"
                      />
                    )}
                    <div className="pointer-events-none absolute inset-x-0 bottom-0 h-4 bg-gradient-to-t from-black/30 to-transparent" />
                  </button>
                );
              })}

              {/* 9e cercle : "+" pour ajouter une PP depuis une URL */}
              <button
                type="button"
                onClick={handleOpenCustomUrlSlot}
                title="Ajouter une PP depuis une URL"
                className={`w-20 h-20 rounded-full border-2 border-dashed flex flex-col items-center justify-center gap-0.5 transition-all hover:scale-105 ${
                  showCustomUrlField
                    ? 'border-[#FE5000] bg-[#FE5000]/15 text-[#FE5000]'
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

        {/* Palette d'arrière-plan + pastille arc-en-ciel sans centre blanc */}
        <div className="space-y-2.5">
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-zinc-700 dark:text-zinc-300">
            <Palette className="w-3.5 h-3.5 text-[#FE5000]" />
            Couleur de l'arrière-plan
          </span>

          <div className="flex flex-wrap items-center gap-2.5 pt-0.5">
            {BG_COLOR_PRESETS.map((hex) => {
              const active = bgColorInput.toLowerCase() === hex.toLowerCase();
              return (
                <button
                  key={hex}
                  type="button"
                  onClick={() => setBgColorInput(hex)}
                  style={{ backgroundColor: hex }}
                  aria-label={`Couleur ${hex}`}
                  className={`w-7 h-7 rounded-full shadow-[0_2px_6px_rgba(0,0,0,0.45)] transition-all ${
                    active
                      ? 'ring-2 ring-white ring-offset-2 ring-offset-white dark:ring-offset-zinc-900 scale-110'
                      : 'ring-1 ring-white/25 opacity-90 hover:opacity-100 hover:scale-105'
                  }`}
                />
              );
            })}

            <label
              title="Couleur personnalisée"
              aria-label="Couleur personnalisée"
              style={{ backgroundImage: RAINBOW_WHEEL_BG }}
              className={`relative w-7 h-7 rounded-full shadow-[0_2px_6px_rgba(0,0,0,0.45)] cursor-pointer overflow-hidden transition-all ${
                isCustomColorActive
                  ? 'ring-2 ring-white ring-offset-2 ring-offset-white dark:ring-offset-zinc-900 scale-110'
                  : 'ring-1 ring-white/25 opacity-95 hover:opacity-100 hover:scale-105'
              }`}
            >
              <input
                type="color"
                value={bgColorInput}
                onChange={(e) => setBgColorInput(e.target.value)}
                className="sr-only"
              />
            </label>
          </div>
        </div>

        {/* Cooldown pseudo 30 jours */}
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

          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-xs font-semibold text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
            >
              Fermer
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 rounded-xl bg-[#FE5000] hover:bg-[#e04600] text-white text-xs font-bold disabled:opacity-50 transition-colors"
            >
              {saving ? 'Enregistrement...' : 'Enregistrer'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};