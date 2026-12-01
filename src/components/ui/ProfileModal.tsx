import React, { useEffect, useState } from 'react';
import { X, User, Clock, CheckCircle2, AlertCircle } from 'lucide-react';
import type { UserProfile } from '../../types/database';
import { getUsernameCooldownInfo } from '../../hooks/useAuth';

interface ProfileModalProps {
  isOpen: boolean;
  email: string | undefined;
  profile: UserProfile | null;
  onClose: () => void;
  onUpdateUsername: (newUsername: string) => Promise<{ error: Error | null }>;
}

export const ProfileModal: React.FC<ProfileModalProps> = ({
  isOpen,
  email,
  profile,
  onClose,
  onUpdateUsername,
}) => {
  const [usernameInput, setUsernameInput] = useState('');
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setUsernameInput(profile?.username || '');
      setErrorMsg(null);
      setSuccessMsg(null);
    }
  }, [isOpen, profile]);

  if (!isOpen) return null;

  const { canChange, nextAllowedDate, daysRemaining } = getUsernameCooldownInfo(profile);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setErrorMsg(null);
    setSuccessMsg(null);

    const { error } = await onUpdateUsername(usernameInput);
    setSaving(false);

    if (error) {
      setErrorMsg(error.message);
    } else {
      setSuccessMsg('Pseudo mis à jour ! Prochaine modification possible dans 30 jours.');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
      <div className="bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-200 dark:border-zinc-800 w-full max-w-md p-6 shadow-2xl space-y-5">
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

        <div className="text-xs text-zinc-500 dark:text-zinc-400">
          E-mail du compte : <span className="font-semibold text-zinc-800 dark:text-zinc-200">{email}</span>
        </div>

        <div className="p-3 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950/60 text-xs flex items-start gap-2.5">
          <Clock className="w-4 h-4 text-[#FE5000] shrink-0 mt-0.5" />
          <div>
            {canChange ? (
              <p className="text-emerald-700 dark:text-emerald-400 font-semibold">
                Vous pouvez modifier votre pseudo dès maintenant (verrouillé ensuite pendant 30 jours).
              </p>
            ) : (
              <p className="text-zinc-700 dark:text-zinc-300">
                Modification disponible dans{' '}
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
              disabled={!canChange || saving}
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
              disabled={!canChange || saving}
              className="px-4 py-2 rounded-xl bg-[#FE5000] hover:bg-[#e04600] text-white text-xs font-bold disabled:opacity-50"
            >
              {saving ? 'Enregistrement...' : 'Enregistrer le pseudo'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};