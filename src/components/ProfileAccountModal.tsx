import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Camera,
  Check,
  ChevronRight,
  Copy,
  LogIn,
  LogOut,
  Pencil,
  RefreshCw,
  Settings as SettingsIcon,
  Shuffle,
  Trash2,
  User,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import {
  getRecentGoogleAccounts,
  logOut,
  removeRecentGoogleAccount,
  signIn,
  type RecentGoogleAccount,
} from '../firebase';
import { useAuth } from '../lib/AuthContext';
import { useLanguage } from '../lib/LanguageContext';
import { useUsageLimits } from '../lib/UsageLimitContext';
import { StudyBadgeEmblem } from './StudyBadgeEmblem';
import { StudentProfileDetailsEditor } from './StudentProfileDetailsEditor';
import {
  fetchStudentProfileDetails,
  saveStudentProfileDetails,
} from '../lib/studentProfileDetails';

interface ProfileAccountModalProps {
  isOpen: boolean;
  onClose: () => void;
  placement?: 'top-right' | 'center';
  showSettingsLink?: boolean;
  initialEditUsername?: boolean;
}

export const ProfileAccountModal: React.FC<ProfileAccountModalProps> = ({
  isOpen,
  onClose,
  placement = 'center',
  showSettingsLink = false,
  initialEditUsername = false,
}) => {
  const {
    user,
    displayName: googleDisplayName,
    photoURL: googlePhotoURL,
    hasCustomPhoto,
    updateAccountDisplayName,
    updateAccountPhoto,
    resetAccountPhoto,
  } = useAuth();
  const resolvedGoogleName = (googleDisplayName || user?.displayName || user?.email?.split('@')[0] || 'Student').trim();
  const resolvedGooglePhoto =
    googlePhotoURL ||
    user?.photoURL ||
    `https://ui-avatars.com/api/?name=${encodeURIComponent(resolvedGoogleName)}`;
  const { t } = useLanguage();
  const {
    studyXp,
    currentBadge,
    tierInfo,
    openBadgesModal,
    guestId,
    guestUsername,
    guestPhotoURL,
    updateGuestUsername,
    updateGuestPhoto,
    removeGuestPhoto,
    generateUniqueGuestUsername,
  } = useUsageLimits();
  const navigate = useNavigate();

  const [authBusy, setAuthBusy] = useState<'google' | 'guest' | 'signout' | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);
  const [recentAccounts, setRecentAccounts] = useState<RecentGoogleAccount[]>([]);
  const [copiedId, setCopiedId] = useState(false);
  const guestPhotoInputRef = useRef<HTMLInputElement | null>(null);
  const googlePhotoInputRef = useRef<HTMLInputElement | null>(null);
  const [guestPhotoBusy, setGuestPhotoBusy] = useState(false);
  const [guestPhotoMsg, setGuestPhotoMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [googlePhotoBusy, setGooglePhotoBusy] = useState(false);
  const [googlePhotoMsg, setGooglePhotoMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const handleGooglePhotoSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setGooglePhotoBusy(true);
    setGooglePhotoMsg(null);
    const res = await updateAccountPhoto(file);
    setGooglePhotoBusy(false);
    if (!res.ok) {
      setGooglePhotoMsg({ type: 'err', text: res.error || 'Could not update photo.' });
    } else {
      setGooglePhotoMsg({ type: 'ok', text: 'Profile photo updated!' });
      window.setTimeout(() => setGooglePhotoMsg(null), 2500);
    }
  };

  const handleResetGooglePhoto = async () => {
    setGooglePhotoBusy(true);
    setGooglePhotoMsg(null);
    const res = await resetAccountPhoto();
    setGooglePhotoBusy(false);
    if (!res.ok) {
      setGooglePhotoMsg({ type: 'err', text: res.error || 'Could not reset photo.' });
    } else {
      setGooglePhotoMsg({ type: 'ok', text: 'Restored default Google photo.' });
      window.setTimeout(() => setGooglePhotoMsg(null), 2200);
    }
  };

  const handleGuestPhotoSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setGuestPhotoBusy(true);
    setGuestPhotoMsg(null);
    const res = await updateGuestPhoto(file);
    setGuestPhotoBusy(false);
    if (!res.ok) {
      setGuestPhotoMsg({ type: 'err', text: res.error || 'Could not upload photo.' });
    } else {
      setGuestPhotoMsg({ type: 'ok', text: 'Profile photo updated!' });
      window.setTimeout(() => setGuestPhotoMsg(null), 2500);
    }
  };

  const handleRemoveGuestPhoto = async () => {
    setGuestPhotoBusy(true);
    setGuestPhotoMsg(null);
    await removeGuestPhoto();
    setGuestPhotoBusy(false);
    setGuestPhotoMsg({ type: 'ok', text: 'Profile photo removed.' });
    window.setTimeout(() => setGuestPhotoMsg(null), 2000);
  };

  const handleCopyPermanentId = async () => {
    try {
      await navigator.clipboard.writeText(guestId);
      setCopiedId(true);
      window.setTimeout(() => setCopiedId(false), 1800);
    } catch {
      // Clipboard blocked
    }
  };

  // Guest Username Editor State
  const [editingUsername, setEditingUsername] = useState(false);
  const [draftUsername, setDraftUsername] = useState('');
  const [usernameBusy, setUsernameBusy] = useState(false);
  const [generatingName, setGeneratingName] = useState(false);
  const [usernameFeedback, setUsernameFeedback] = useState<{
    type: 'ok' | 'err';
    text: string;
    suggestions?: string[];
  } | null>(null);

  // Google Account Name Editor State
  const [editingGoogleName, setEditingGoogleName] = useState(false);
  const [draftGoogleName, setDraftGoogleName] = useState('');
  const [googleNameBusy, setGoogleNameBusy] = useState(false);
  const [googleNameFeedback, setGoogleNameFeedback] = useState<{
    type: 'ok' | 'err';
    text: string;
  } | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setAuthError(null);
    setRecentAccounts(getRecentGoogleAccounts());
    setUsernameFeedback(null);
    setGoogleNameFeedback(null);
    if (!user && initialEditUsername) {
      setEditingUsername(true);
      setDraftUsername(guestUsername);
      setEditingGoogleName(false);
    } else if (user && initialEditUsername) {
      setEditingGoogleName(true);
      setDraftGoogleName(resolvedGoogleName);
      setEditingUsername(false);
    } else {
      setEditingUsername(false);
      setEditingGoogleName(false);
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose, user, initialEditUsername, guestUsername, resolvedGoogleName]);

  const handleOpenGoogleNameEditor = () => {
    setDraftGoogleName(resolvedGoogleName);
    setGoogleNameFeedback(null);
    setEditingGoogleName(true);
  };

  const handleSaveGoogleName = async () => {
    const candidate = draftGoogleName.replace(/\s+/g, ' ').trim();
    if (candidate.length < 2) {
      setGoogleNameFeedback({
        type: 'err',
        text: 'Please enter at least 2 characters for your name.',
      });
      return;
    }
    setGoogleNameBusy(true);
    setGoogleNameFeedback(null);
    const res = await updateAccountDisplayName(candidate);
    setGoogleNameBusy(false);

    if (!res.ok) {
      setGoogleNameFeedback({
        type: 'err',
        text: res.error || 'Could not save your name. Please try again.',
      });
      return;
    }

    const nextName = res.displayName || candidate;
    setDraftGoogleName(nextName);
    if (user?.uid) {
      void fetchStudentProfileDetails(user.uid).then((existing) => {
        void saveStudentProfileDetails({
          accountId: user.uid,
          accountType: 'google',
          fullName: nextName,
          classLevel: existing?.classLevel || '',
          dateOfBirth: existing?.dateOfBirth || '',
          country: existing?.country || 'India',
          state: existing?.state || '',
          district: existing?.district || '',
          bio: existing?.bio || '',
          achievements: existing?.achievements || '',
        });
      });
    }
    setGoogleNameFeedback({
      type: 'ok',
      text: `Name updated: ${nextName}`,
    });
    window.setTimeout(() => {
      setEditingGoogleName(false);
    }, 850);
  };

  const handleOpenUsernameEditor = () => {
    setDraftUsername(guestUsername);
    setUsernameFeedback(null);
    setEditingUsername(true);
  };

  const handleGenerateUsername = async () => {
    setGeneratingName(true);
    setUsernameFeedback(null);
    try {
      const hint =
        draftUsername.trim() && !draftUsername.trim().toLowerCase().startsWith('guest_')
          ? draftUsername.trim()
          : undefined;
      const fresh = await generateUniqueGuestUsername(hint);
      setDraftUsername(fresh);
    } finally {
      setGeneratingName(false);
    }
  };

  const handleSaveUsername = async (candidateOverride?: string) => {
    const candidate = (candidateOverride ?? draftUsername).trim();
    if (!candidate) {
      setUsernameFeedback({
        type: 'err',
        text: 'Please enter a username (3–32 characters).',
      });
      return;
    }
    setUsernameBusy(true);
    setUsernameFeedback(null);
    const res = await updateGuestUsername(candidate);
    setUsernameBusy(false);

    if (!res.ok) {
      setUsernameFeedback({
        type: 'err',
        text: res.message || 'This username is already taken. Please try another.',
        suggestions: res.suggestions,
      });
      return;
    }

    const nextName = res.username || candidate;
    setDraftUsername(nextName);
    if (!user && guestId) {
      void fetchStudentProfileDetails(guestId).then((existing) => {
        void saveStudentProfileDetails({
          accountId: guestId,
          accountType: 'guest',
          fullName: nextName,
          classLevel: existing?.classLevel || '',
          dateOfBirth: existing?.dateOfBirth || '',
          country: existing?.country || 'India',
          state: existing?.state || '',
          district: existing?.district || '',
          bio: existing?.bio || '',
          achievements: existing?.achievements || '',
        });
      });
    }
    setUsernameFeedback({
      type: 'ok',
      text: `Username saved: ${nextName}`,
    });
    setTimeout(() => {
      setEditingUsername(false);
    }, 900);
  };

  const handleGoogleSignIn = async (loginHint?: string) => {
    setAuthBusy('google');
    setAuthError(null);
    try {
      await signIn(loginHint ? { loginHint } : undefined);
      setRecentAccounts(getRecentGoogleAccounts());
      onClose();
    } catch (err: any) {
      const code = String(err?.code || '');
      if (code !== 'auth/popup-closed-by-user' && code !== 'auth/cancelled-popup-request') {
        setAuthError(err?.message || 'Google sign-in failed. Please try again.');
      }
    } finally {
      setAuthBusy(null);
    }
  };

  const handleSwitchToGuest = async () => {
    setAuthBusy('guest');
    setAuthError(null);
    try {
      await logOut();
      onClose();
    } catch (err: any) {
      setAuthError(err?.message || 'Could not switch to Guest account.');
    } finally {
      setAuthBusy(null);
    }
  };

  const handleSignOut = async () => {
    setAuthBusy('signout');
    setAuthError(null);
    try {
      await logOut();
      onClose();
      navigate('/login');
    } catch (err: any) {
      setAuthError(err?.message || 'Sign out failed. Please try again.');
    } finally {
      setAuthBusy(null);
    }
  };

  const containerPositionClass =
    placement === 'top-right'
      ? 'items-start justify-end pt-16 px-3 sm:px-4'
      : 'items-center justify-center p-4';

  const cardMotion =
    placement === 'top-right'
      ? {
          initial: { opacity: 0, y: -10, scale: 0.96 },
          animate: { opacity: 1, y: 0, scale: 1 },
          exit: { opacity: 0, y: -10, scale: 0.96 },
        }
      : {
          initial: { opacity: 0, y: 16, scale: 0.96 },
          animate: { opacity: 1, y: 0, scale: 1 },
          exit: { opacity: 0, y: 16, scale: 0.96 },
        };

  return (
    <AnimatePresence>
      {isOpen && (
        <div key="profile-account-modal" className={`fixed inset-0 z-[72] flex ${containerPositionClass}`}>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/45 backdrop-blur-[2px]"
          />
          <motion.div
            initial={cardMotion.initial}
            animate={cardMotion.animate}
            exit={cardMotion.exit}
            transition={{ duration: 0.16 }}
            className={`relative z-10 w-full max-w-xs sm:max-w-sm bg-white dark:bg-[#1e1e1e] border border-gray-200 dark:border-gray-800 rounded-3xl shadow-2xl overflow-hidden max-h-[88vh] overflow-y-auto ${
              placement === 'top-right' ? 'mt-2' : ''
            }`}
          >
            {/* Profile Header */}
            <div className="p-5 bg-gray-50/80 dark:bg-[#161616] border-b border-gray-100 dark:border-gray-800">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-3.5 min-w-0 flex-1">
                  {user ? (
                    <div className="relative shrink-0">
                      <input
                        ref={googlePhotoInputRef}
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        className="hidden"
                        onChange={handleGooglePhotoSelected}
                      />
                      <button
                        type="button"
                        onClick={() => googlePhotoInputRef.current?.click()}
                        disabled={googlePhotoBusy}
                        title="Change Profile Photo"
                        aria-label="Change Profile Photo"
                        className="relative w-14 h-14 rounded-full overflow-hidden border-2 border-blue-500 p-0.5 group"
                      >
                        <img
                          src={resolvedGooglePhoto}
                          alt="Profile"
                          referrerPolicy="no-referrer"
                          className="w-full h-full rounded-full object-cover"
                        />
                        <span className="absolute inset-0 rounded-full bg-black/35 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center text-white">
                          <Camera size={16} />
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() => googlePhotoInputRef.current?.click()}
                        disabled={googlePhotoBusy}
                        title="Change Profile Photo"
                        aria-label="Change Profile Photo"
                        className="absolute -bottom-0.5 -right-0.5 w-6 h-6 rounded-full bg-blue-600 hover:bg-blue-700 text-white border-2 border-white dark:border-[#161616] flex items-center justify-center shadow"
                      >
                        <Camera size={11} />
                      </button>
                    </div>
                  ) : (
                    <div className="relative shrink-0">
                      <input
                        ref={guestPhotoInputRef}
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        className="hidden"
                        onChange={handleGuestPhotoSelected}
                      />
                      <button
                        type="button"
                        onClick={() => guestPhotoInputRef.current?.click()}
                        disabled={guestPhotoBusy}
                        title="Upload Guest Profile Photo"
                        aria-label="Upload Guest Profile Photo"
                        className="relative w-14 h-14 rounded-full overflow-hidden bg-blue-100 dark:bg-blue-900/40 text-blue-600 dark:text-blue-300 border-2 border-blue-400 dark:border-blue-600 flex items-center justify-center group"
                      >
                        {guestPhotoURL ? (
                          <img
                            src={guestPhotoURL}
                            alt={guestUsername}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <User size={26} />
                        )}
                        <span className="absolute inset-0 bg-black/35 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center text-white">
                          <Camera size={16} />
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() => guestPhotoInputRef.current?.click()}
                        disabled={guestPhotoBusy}
                        title="Change Photo"
                        aria-label="Change Photo"
                        className="absolute -bottom-0.5 -right-0.5 w-6 h-6 rounded-full bg-blue-600 hover:bg-blue-700 text-white border-2 border-white dark:border-[#161616] flex items-center justify-center shadow"
                      >
                        <Camera size={11} />
                      </button>
                    </div>
                  )}
                  <div className="min-w-0 flex-1">
                    <span className="inline-block text-[10px] font-black uppercase tracking-wider text-blue-600 dark:text-blue-400">
                      {user ? 'Google Account' : 'Guest Account'}
                    </span>
                    <div className="flex items-center gap-1.5 min-w-0">
                      <h3
                        data-no-translate="true"
                        translate="no"
                        className="font-black text-base text-gray-900 dark:text-white truncate notranslate"
                      >
                        {user ? resolvedGoogleName : guestUsername}
                      </h3>
                      {user && !editingGoogleName && (
                        <button
                          type="button"
                          onClick={handleOpenGoogleNameEditor}
                          title="Edit Account Name"
                          aria-label="Edit Account Name"
                          className="p-1 rounded-lg bg-blue-100/90 dark:bg-blue-900/40 text-blue-600 dark:text-blue-300 hover:bg-blue-200 dark:hover:bg-blue-800/60 transition-colors shrink-0"
                        >
                          <Pencil size={12} />
                        </button>
                      )}
                      {!user && !editingUsername && (
                        <button
                          type="button"
                          onClick={handleOpenUsernameEditor}
                          title="Edit Guest Username"
                          aria-label="Edit Guest Username"
                          className="p-1 rounded-lg bg-blue-100/90 dark:bg-blue-900/40 text-blue-600 dark:text-blue-300 hover:bg-blue-200 dark:hover:bg-blue-800/60 transition-colors shrink-0"
                        >
                          <Pencil size={12} />
                        </button>
                      )}
                    </div>
                    <p className="text-xs text-gray-500 dark:text-gray-400 truncate">
                      {user?.email || 'Guest Display Name · Permanent Device ID'}
                    </p>
                    {user && !editingGoogleName && (
                      <div className="mt-1.5 flex flex-wrap items-center gap-2.5">
                        <button
                          type="button"
                          onClick={handleOpenGoogleNameEditor}
                          className="inline-flex items-center gap-1 text-[11px] font-bold text-blue-600 dark:text-blue-400 hover:underline"
                        >
                          <Pencil size={11} />
                          <span>Edit Name</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => googlePhotoInputRef.current?.click()}
                          disabled={googlePhotoBusy}
                          className="inline-flex items-center gap-1 text-[11px] font-bold text-indigo-600 dark:text-indigo-400 hover:underline disabled:opacity-50"
                        >
                          <Camera size={11} />
                          <span>{googlePhotoBusy ? 'Uploading...' : 'Change Photo'}</span>
                        </button>
                        {hasCustomPhoto && (
                          <button
                            type="button"
                            onClick={() => void handleResetGooglePhoto()}
                            disabled={googlePhotoBusy}
                            className="inline-flex items-center gap-1 text-[11px] font-bold text-rose-500 hover:underline disabled:opacity-50"
                          >
                            <Trash2 size={11} />
                            <span>Reset</span>
                          </button>
                        )}
                      </div>
                    )}
                    {user && googlePhotoMsg && (
                      <p
                        className={`mt-1 text-[11px] font-semibold ${
                          googlePhotoMsg.type === 'ok'
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-rose-600 dark:text-rose-400'
                        }`}
                      >
                        {googlePhotoMsg.text}
                      </p>
                    )}
                    {!user && (
                      <>
                        <div className="mt-1.5 flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() => guestPhotoInputRef.current?.click()}
                            disabled={guestPhotoBusy}
                            className="inline-flex items-center gap-1 text-[11px] font-bold text-blue-600 dark:text-blue-400 hover:underline disabled:opacity-50"
                          >
                            <Camera size={11} />
                            <span>
                              {guestPhotoBusy
                                ? 'Uploading...'
                                : guestPhotoURL
                                  ? 'Change Photo'
                                  : 'Add Profile Photo'}
                            </span>
                          </button>
                          {guestPhotoURL && (
                            <button
                              type="button"
                              onClick={() => void handleRemoveGuestPhoto()}
                              disabled={guestPhotoBusy}
                              className="inline-flex items-center gap-1 text-[11px] font-bold text-rose-500 hover:underline disabled:opacity-50"
                            >
                              <Trash2 size={11} />
                              <span>Remove</span>
                            </button>
                          )}
                        </div>
                        {guestPhotoMsg && (
                          <p
                            className={`mt-1 text-[11px] font-semibold ${
                              guestPhotoMsg.type === 'ok'
                                ? 'text-emerald-600 dark:text-emerald-400'
                                : 'text-rose-600 dark:text-rose-400'
                            }`}
                          >
                            {guestPhotoMsg.text}
                          </p>
                        )}
                        <div className="mt-1 flex items-center gap-1 min-w-0">
                          <span className="text-[10px] font-mono text-gray-600 dark:text-gray-300 bg-gray-200/70 dark:bg-gray-800 px-1.5 py-0.5 rounded truncate">
                            ID: {guestId}
                          </span>
                          <button
                            type="button"
                            onClick={handleCopyPermanentId}
                            title="Copy Permanent Guest ID"
                            aria-label="Copy Permanent Guest ID"
                            className="p-0.5 text-gray-400 hover:text-blue-600 dark:hover:text-blue-400 shrink-0"
                          >
                            {copiedId ? <Check size={11} className="text-emerald-500" /> : <Copy size={11} />}
                          </button>
                        </div>
                      </>
                    )}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close profile menu"
                  className="p-1.5 text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 hover:bg-gray-200/70 dark:hover:bg-gray-800 rounded-xl transition-colors shrink-0"
                >
                  <X size={16} />
                </button>
              </div>

              {/* Inline Google Account Name Editor */}
              {user && editingGoogleName && (
                <div className="mt-4 p-3.5 rounded-2xl bg-white dark:bg-[#1e1e1e] border border-blue-200 dark:border-blue-800/70 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <label
                      htmlFor="google-displayname-input"
                      className="text-[11px] font-black uppercase tracking-wider text-blue-600 dark:text-blue-400"
                    >
                      Edit Account Name
                    </label>
                    <span className="text-[10px] text-gray-400 tabular-nums">
                      {draftGoogleName.trim().length}/50
                    </span>
                  </div>

                  <input
                    id="google-displayname-input"
                    type="text"
                    maxLength={50}
                    value={draftGoogleName}
                    onChange={(e) => {
                      setDraftGoogleName(e.target.value);
                      if (googleNameFeedback) setGoogleNameFeedback(null);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        void handleSaveGoogleName();
                      }
                    }}
                    placeholder="Apna naam likhein..."
                    className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-[#141414] text-sm font-semibold text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                    autoFocus
                  />
                  <p className="text-[10px] text-gray-500 dark:text-gray-400">
                    Yeh naam aapke Profile, Leaderboard aur Certificates par show hoga.
                  </p>

                  {googleNameFeedback && (
                    <div
                      className={`text-xs px-3 py-2 rounded-xl border font-semibold ${
                        googleNameFeedback.type === 'ok'
                          ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300'
                          : 'bg-amber-50 dark:bg-amber-950/40 border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-200'
                      }`}
                    >
                      {googleNameFeedback.text}
                    </div>
                  )}

                  <div className="flex items-center justify-end gap-2 pt-0.5">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingGoogleName(false);
                        setGoogleNameFeedback(null);
                      }}
                      disabled={googleNameBusy}
                      className="px-3 py-1.5 rounded-xl text-xs font-bold text-gray-500 hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleSaveGoogleName()}
                      disabled={googleNameBusy}
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold transition-colors disabled:opacity-60"
                    >
                      <Check size={13} />
                      {googleNameBusy ? 'Saving...' : 'Save Name'}
                    </button>
                  </div>
                </div>
              )}

              {/* Inline Guest Username Editor */}
              {!user && editingUsername && (
                <div className="mt-4 p-3.5 rounded-2xl bg-white dark:bg-[#1e1e1e] border border-blue-200 dark:border-blue-800/70 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <label
                      htmlFor="guest-username-input"
                      className="text-[11px] font-black uppercase tracking-wider text-blue-600 dark:text-blue-400"
                    >
                      Edit Guest Username
                    </label>
                    <button
                      type="button"
                      onClick={handleGenerateUsername}
                      disabled={generatingName || usernameBusy}
                      className="inline-flex items-center gap-1 text-[11px] font-bold text-indigo-600 dark:text-indigo-400 hover:underline disabled:opacity-50"
                    >
                      <Shuffle size={12} className={generatingName ? 'animate-spin' : ''} />
                      {generatingName ? 'Generating...' : 'Generate Unique'}
                    </button>
                  </div>

                  <input
                    id="guest-username-input"
                    type="text"
                    maxLength={32}
                    value={draftUsername}
                    onChange={(e) => {
                      setDraftUsername(e.target.value);
                      if (usernameFeedback) setUsernameFeedback(null);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleSaveUsername();
                      }
                    }}
                    placeholder="Apna unique name likhein..."
                    className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-[#141414] text-sm font-semibold text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                  <p className="text-[10px] font-mono text-gray-500 dark:text-gray-400 truncate">
                    Permanent Device Guest ID: <span className="font-bold text-gray-700 dark:text-gray-300">{guestId}</span>
                  </p>

                  {usernameFeedback && (
                    <div
                      className={`text-xs px-3 py-2 rounded-xl border ${
                        usernameFeedback.type === 'ok'
                          ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300'
                          : 'bg-amber-50 dark:bg-amber-950/40 border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-200'
                      }`}
                    >
                      <p className="font-semibold">{usernameFeedback.text}</p>
                      {usernameFeedback.suggestions && usernameFeedback.suggestions.length > 0 && (
                        <div className="mt-2 flex flex-wrap gap-1.5">
                          {usernameFeedback.suggestions.map((sug, idx) => (
                            <button
                              key={`${sug}-${idx}`}
                              type="button"
                              onClick={() => {
                                setDraftUsername(sug);
                                handleSaveUsername(sug);
                              }}
                              className="px-2 py-1 rounded-lg bg-white dark:bg-[#1e1e1e] border border-amber-300 dark:border-amber-700 text-[11px] font-bold text-gray-800 dark:text-gray-100 hover:border-blue-500 transition-colors"
                            >
                              {sug}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  )}

                  <div className="flex items-center justify-end gap-2 pt-0.5">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingUsername(false);
                        setUsernameFeedback(null);
                      }}
                      disabled={usernameBusy}
                      className="px-3 py-1.5 rounded-xl text-xs font-bold text-gray-500 hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSaveUsername()}
                      disabled={usernameBusy || generatingName}
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold transition-colors disabled:opacity-60"
                    >
                      <Check size={13} />
                      {usernameBusy ? 'Checking...' : 'Save Name'}
                    </button>
                  </div>
                </div>
              )}

              {/* Study Level & XP Quick Strip */}
              <button
                type="button"
                onClick={() => {
                  onClose();
                  openBadgesModal();
                }}
                className={`mt-4 w-full p-3 rounded-2xl border flex items-center justify-between gap-2 text-left transition-all hover:shadow-sm ${currentBadge.unlockedCardClass}`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-9 h-9 rounded-xl bg-white/95 dark:bg-gray-900/80 flex items-center justify-center shrink-0 shadow-xs">
                    <StudyBadgeEmblem level={currentBadge.level} size={30} />
                  </div>
                  <div className="min-w-0">
                    <p
                      className={`text-[10px] font-black uppercase tracking-wider truncate ${currentBadge.accentText}`}
                    >
                      Level {currentBadge.level} · {currentBadge.title}
                    </p>
                    <p className="text-xs font-bold text-gray-700 dark:text-gray-200 tabular-nums">
                      {studyXp.toLocaleString()} XP · {tierInfo.name} Tier
                    </p>
                  </div>
                </div>
                <ChevronRight size={15} className="text-gray-400 shrink-0" />
              </button>
            </div>

            {/* Account Actions */}
            <div className="p-4 space-y-2.5">
              {authError && (
                <p className="text-xs text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/60 px-3 py-2 rounded-xl">
                  {authError}
                </p>
              )}

              {user ? (
                <>
                  <button
                    type="button"
                    onClick={() => void handleGoogleSignIn()}
                    disabled={authBusy !== null}
                    className="w-full min-h-[44px] px-4 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-2xl font-bold text-xs flex items-center justify-center gap-2 transition-colors disabled:opacity-60"
                  >
                    <RefreshCw size={15} className={authBusy === 'google' ? 'animate-spin' : ''} />
                    {authBusy === 'google' ? 'Switching Account...' : 'Switch Google Account'}
                  </button>

                  {recentAccounts.filter((acc) => acc.email.toLowerCase() !== (user.email || '').toLowerCase()).length > 0 && (
                    <div className="pt-1 space-y-1.5">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-gray-400 px-1">
                        Saved Gmail Accounts
                      </p>
                      <div className="space-y-1.5">
                        {recentAccounts
                          .filter((acc) => acc.email.toLowerCase() !== (user.email || '').toLowerCase())
                          .map((acc) => (
                            <div
                              key={acc.email}
                              className="flex items-center gap-2 p-1.5 pr-2 rounded-xl bg-gray-50 dark:bg-[#161616] border border-gray-200/80 dark:border-gray-800"
                            >
                              <button
                                type="button"
                                disabled={authBusy !== null}
                                onClick={() => void handleGoogleSignIn(acc.email)}
                                className="flex-1 min-w-0 flex items-center gap-2 text-left hover:opacity-90 disabled:opacity-50"
                              >
                                <img
                                  src={
                                    acc.photoURL ||
                                    `https://ui-avatars.com/api/?name=${encodeURIComponent(acc.displayName)}`
                                  }
                                  alt={acc.displayName}
                                  referrerPolicy="no-referrer"
                                  className="w-7 h-7 rounded-full object-cover shrink-0 border border-gray-200 dark:border-gray-700"
                                />
                                <div className="min-w-0">
                                  <p
                                    data-no-translate="true"
                                    translate="no"
                                    className="text-[11px] font-bold text-gray-900 dark:text-white truncate notranslate"
                                  >
                                    {acc.displayName}
                                  </p>
                                  <p className="text-[10px] text-gray-500 dark:text-gray-400 truncate">
                                    {acc.email}
                                  </p>
                                </div>
                              </button>
                              <button
                                type="button"
                                aria-label={`Remove ${acc.email}`}
                                onClick={() => setRecentAccounts(removeRecentGoogleAccount(acc.email))}
                                className="p-1 text-gray-400 hover:text-red-500 rounded-lg transition-colors shrink-0"
                              >
                                <X size={12} />
                              </button>
                            </div>
                          ))}
                      </div>
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={handleSwitchToGuest}
                    disabled={authBusy !== null}
                    className="w-full min-h-[44px] px-4 py-2.5 bg-gray-100 dark:bg-gray-800 hover:bg-gray-200 dark:hover:bg-gray-700 text-gray-800 dark:text-gray-100 rounded-2xl font-bold text-xs flex items-center justify-center gap-2 transition-colors disabled:opacity-60"
                  >
                    <User size={15} />
                    {authBusy === 'guest' ? 'Switching...' : 'Use Guest Account'}
                  </button>

                  <button
                    type="button"
                    onClick={handleSignOut}
                    disabled={authBusy !== null}
                    className="w-full min-h-[44px] px-4 py-2.5 bg-red-50 dark:bg-red-950/35 hover:bg-red-100 dark:hover:bg-red-950/60 text-red-600 dark:text-red-400 rounded-2xl font-bold text-xs flex items-center justify-center gap-2 transition-colors disabled:opacity-60"
                  >
                    <LogOut size={15} />
                    {authBusy === 'signout' ? 'Signing Out...' : 'Sign Out'}
                  </button>
                </>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => void handleGoogleSignIn()}
                    disabled={authBusy !== null}
                    className="w-full min-h-[46px] px-4 py-3 bg-blue-600 hover:bg-blue-700 text-white rounded-2xl font-bold text-xs flex items-center justify-center gap-2.5 transition-colors disabled:opacity-60"
                  >
                    <LogIn size={16} />
                    {authBusy === 'google' ? 'Signing In...' : 'Sign In with Google'}
                  </button>

                  {recentAccounts.length > 0 && (
                    <div className="pt-1 space-y-1.5">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-gray-400 px-1">
                        Saved Gmail Accounts
                      </p>
                      <div className="space-y-1.5">
                        {recentAccounts.map((acc) => (
                          <div
                            key={acc.email}
                            className="flex items-center gap-2 p-1.5 pr-2 rounded-xl bg-gray-50 dark:bg-[#161616] border border-gray-200/80 dark:border-gray-800"
                          >
                            <button
                              type="button"
                              disabled={authBusy !== null}
                              onClick={() => void handleGoogleSignIn(acc.email)}
                              className="flex-1 min-w-0 flex items-center gap-2 text-left hover:opacity-90 disabled:opacity-50"
                            >
                              <img
                                src={
                                  acc.photoURL ||
                                  `https://ui-avatars.com/api/?name=${encodeURIComponent(acc.displayName)}`
                                }
                                alt={acc.displayName}
                                referrerPolicy="no-referrer"
                                className="w-7 h-7 rounded-full object-cover shrink-0 border border-gray-200 dark:border-gray-700"
                              />
                              <div className="min-w-0">
                                <p
                                  data-no-translate="true"
                                  translate="no"
                                  className="text-[11px] font-bold text-gray-900 dark:text-white truncate notranslate"
                                >
                                  {acc.displayName}
                                </p>
                                <p className="text-[10px] text-gray-500 dark:text-gray-400 truncate">
                                  {acc.email}
                                </p>
                              </div>
                            </button>
                            <button
                              type="button"
                              aria-label={`Remove ${acc.email}`}
                              onClick={() => setRecentAccounts(removeRecentGoogleAccount(acc.email))}
                              className="p-1 text-gray-400 hover:text-red-500 rounded-lg transition-colors shrink-0"
                            >
                              <X size={12} />
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      navigate('/login');
                    }}
                    disabled={authBusy !== null}
                    className="w-full min-h-[44px] px-4 py-2.5 bg-gray-100 dark:bg-gray-800 hover:bg-gray-200 dark:hover:bg-gray-700 text-gray-800 dark:text-gray-100 rounded-2xl font-bold text-xs flex items-center justify-center gap-2 transition-colors disabled:opacity-60"
                  >
                    <RefreshCw size={15} />
                    Switch Account
                  </button>

                  <button
                    type="button"
                    onClick={handleSignOut}
                    disabled={authBusy !== null}
                    className="w-full min-h-[44px] px-4 py-2.5 bg-red-50 dark:bg-red-950/35 hover:bg-red-100 dark:hover:bg-red-950/60 text-red-600 dark:text-red-400 rounded-2xl font-bold text-xs flex items-center justify-center gap-2 transition-colors disabled:opacity-60"
                  >
                    <LogOut size={15} />
                    {authBusy === 'signout' ? 'Signing Out...' : 'Sign Out'}
                  </button>
                </>
              )}

              {(user?.uid || guestId) && (
                <StudentProfileDetailsEditor
                  accountId={user?.uid || guestId}
                  accountType={user ? 'google' : 'guest'}
                  defaultFullName={user ? resolvedGoogleName : guestUsername}
                  onNameSaved={async (savedName) => {
                    if (user) {
                      await updateAccountDisplayName(savedName);
                      setDraftGoogleName(savedName);
                    } else {
                      await updateGuestUsername(savedName);
                      setDraftUsername(savedName);
                    }
                  }}
                />
              )}

              {showSettingsLink && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    navigate('/settings');
                  }}
                  className="w-full min-h-[40px] px-4 py-2 text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-xl font-bold text-xs flex items-center justify-center gap-2 transition-colors"
                >
                  <SettingsIcon size={14} />
                  {t('settings')}
                </button>
              )}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
