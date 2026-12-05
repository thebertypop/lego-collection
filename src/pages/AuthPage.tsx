import React, { useEffect, useState } from 'react';
import {
  Mail,
  Lock,
  User,
  Moon,
  Sun,
  CheckCircle2,
  AlertCircle,
  Eye,
  EyeOff,
} from 'lucide-react';
import { supabase } from '../lib/supabase';
import { BrandLogo } from '../components/ui/BrandLogo';

const THEME_STORAGE_KEY = 'brickbybrick-theme';
const BASE_PATH = (import.meta.env.BASE_URL || '/').replace(/\/?$/, '/');

export const AuthPage: React.FC = () => {
  const [mode, setMode] = useState<'login' | 'register' | 'forgot'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [username, setUsername] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [darkMode, setDarkMode] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    const saved = localStorage.getItem(THEME_STORAGE_KEY);
    if (saved) return saved === 'dark';
    return document.documentElement.classList.contains('dark');
  });

  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) {
      root.classList.add('dark');
      localStorage.setItem(THEME_STORAGE_KEY, 'dark');
    } else {
      root.classList.remove('dark');
      localStorage.setItem(THEME_STORAGE_KEY, 'light');
    }
  }, [darkMode]);

  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);

  const redirectTo = `${window.location.origin}${BASE_PATH}`;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setErrorMsg(null);
    setInfoMsg(null);

    try {
      const cleanEmail = email.trim();
      const cleanUsername = username.trim();

      if (mode === 'login') {
        const { error } = await supabase.auth.signInWithPassword({
          email: cleanEmail,
          password,
        });
        if (error) setErrorMsg(error.message);
      } else if (mode === 'register') {
        const { error } = await supabase.auth.signUp({
          email: cleanEmail,
          password,
          options: {
            emailRedirectTo: redirectTo,
            data: cleanUsername ? { username: cleanUsername } : undefined,
          },
        });
        if (error) {
          setErrorMsg(error.message);
        } else {
          setInfoMsg(
            'Compte créé ! Vérifiez votre boîte mail pour confirmer votre adresse, puis connectez-vous.'
          );
          setMode('login');
        }
      } else {
        const { error } = await supabase.auth.resetPasswordForEmail(cleanEmail, {
          redirectTo,
        });
        if (error) {
          setErrorMsg(error.message);
        } else {
          setInfoMsg('E-mail de réinitialisation envoyé. Consultez votre boîte de réception.');
          setMode('login');
        }
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Une erreur est survenue.');
    } finally {
      setLoading(false);
    }
  };

  const titleColor = darkMode ? '#f4f4f5' : '#18181b';

  return (
    <div className="min-h-screen bg-zinc-100 dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 flex flex-col justify-between p-4 sm:p-6 transition-colors">
      {/* Barre haute avec toggle thème sombre/clair */}
      <div className="w-full max-w-md mx-auto flex items-center justify-end">
        <button
          type="button"
          onClick={() => setDarkMode((prev) => !prev)}
          title={darkMode ? 'Passer en mode clair' : 'Passer en mode sombre'}
          aria-label={darkMode ? 'Passer en mode clair' : 'Passer en mode sombre'}
          className="inline-flex items-center gap-2 px-3 py-2 rounded-xl border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-zinc-800 dark:text-zinc-100 text-xs font-semibold hover:border-[#FE5000] transition-colors shadow-2xs"
        >
          {darkMode ? (
            <>
              <Sun className="w-4 h-4 text-amber-400" />
              <span>Mode clair</span>
            </>
          ) : (
            <>
              <Moon className="w-4 h-4 text-zinc-700" />
              <span>Mode sombre</span>
            </>
          )}
        </button>
      </div>

      {/* Carte d'authentification */}
      <div className="w-full max-w-md mx-auto bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-200 dark:border-zinc-800 p-6 sm:p-8 shadow-xl space-y-6 my-auto">
        <div className="flex flex-col items-center text-center gap-3">
          <BrandLogo
            alt="BRICKbyBRICK"
            darkMode={darkMode}
            className="h-16 w-auto object-contain"
          />
          <div>
            <h1
              style={{ color: titleColor }}
              className="text-2xl font-extrabold tracking-tight text-zinc-900 dark:text-zinc-100"
            >
              BRICKbyBRICK
            </h1>
            <p className="text-xs sm:text-sm text-zinc-600 dark:text-zinc-400 mt-1">
              {mode === 'login' && 'Connectez-vous à votre collection LEGO'}
              {mode === 'register' && 'Créez votre compte collectionneur'}
              {mode === 'forgot' && 'Réinitialisez votre mot de passe'}
            </p>
          </div>
        </div>

        {/* Sélecteur Connexion / Inscription */}
        {mode !== 'forgot' && (
          <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-zinc-100 dark:bg-zinc-800/90 border border-zinc-200 dark:border-zinc-700">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setErrorMsg(null);
                setInfoMsg(null);
              }}
              style={{
                color: mode === 'login' ? '#ffffff' : titleColor,
              }}
              className={`py-2 rounded-lg text-xs font-bold transition-colors ${
                mode === 'login'
                  ? 'bg-[#FE5000] text-white shadow-2xs'
                  : 'text-zinc-800 dark:text-zinc-200 hover:bg-white/60 dark:hover:bg-zinc-700/60'
              }`}
            >
              Connexion
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('register');
                setErrorMsg(null);
                setInfoMsg(null);
              }}
              style={{
                color: mode === 'register' ? '#ffffff' : titleColor,
              }}
              className={`py-2 rounded-lg text-xs font-bold transition-colors ${
                mode === 'register'
                  ? 'bg-[#FE5000] text-white shadow-2xs'
                  : 'text-zinc-800 dark:text-zinc-200 hover:bg-white/60 dark:hover:bg-zinc-700/60'
              }`}
            >
              Inscription
            </button>
          </div>
        )}

        {errorMsg && (
          <div className="flex items-start gap-2.5 p-3.5 rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800 text-xs text-red-700 dark:text-red-300">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{errorMsg}</span>
          </div>
        )}

        {infoMsg && (
          <div className="flex items-start gap-2.5 p-3.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 text-xs text-emerald-700 dark:text-emerald-300 font-medium">
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{infoMsg}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {mode === 'register' && (
            <div>
              <label className="block text-xs font-semibold mb-1.5 text-zinc-700 dark:text-zinc-300">
                Pseudo
              </label>
              <div className="relative">
                <User className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  required
                  minLength={3}
                  maxLength={24}
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="ex: brucedwayne"
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 text-sm text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-[#FE5000]"
                />
              </div>
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold mb-1.5 text-zinc-700 dark:text-zinc-300">
              Adresse e-mail
            </label>
            <div className="relative">
              <Mail className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="vous@exemple.com"
                className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 text-sm text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-[#FE5000]"
              />
            </div>
          </div>

          {mode !== 'forgot' && (
            <div>
              <label className="block text-xs font-semibold mb-1.5 text-zinc-700 dark:text-zinc-300">
                Mot de passe
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full pl-10 pr-10 py-2.5 rounded-xl border border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 text-sm text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-[#FE5000]"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}
                  className="p-1 text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200 absolute right-2.5 top-1/2 -translate-y-1/2"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>
          )}

          {mode === 'login' && (
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => {
                  setMode('forgot');
                  setErrorMsg(null);
                  setInfoMsg(null);
                }}
                className="text-xs font-semibold text-zinc-600 dark:text-zinc-400 hover:text-[#FE5000]"
              >
                Mot de passe oublié ?
              </button>
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full py-2.5 px-4 rounded-xl bg-[#FE5000] hover:bg-[#e04600] text-white text-sm font-bold shadow-sm disabled:opacity-50 transition-colors"
          >
            {loading
              ? 'Traitement...'
              : mode === 'login'
                ? 'Se connecter'
                : mode === 'register'
                  ? 'Créer mon compte'
                  : 'Envoyer le lien'}
          </button>
        </form>

        {mode === 'forgot' && (
          <div className="text-center">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setErrorMsg(null);
                setInfoMsg(null);
              }}
              className="text-xs font-semibold text-[#FE5000] hover:underline"
            >
              Retour à la connexion
            </button>
          </div>
        )}
      </div>

      <div className="h-4" />
    </div>
  );
};