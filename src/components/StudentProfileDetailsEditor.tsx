import React, { useEffect, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Check,
  Loader2,
  MapPin,
  UserRound,
  Award,
} from 'lucide-react';
import {
  CLASS_LEVEL_OPTIONS,
  INDIAN_STATES_AND_UTS,
  fetchStudentProfileDetails,
  saveStudentProfileDetails,
} from '../lib/studentProfileDetails';

interface StudentProfileDetailsEditorProps {
  accountId: string;
  accountType: 'google' | 'guest';
  defaultFullName?: string;
  onNameSaved?: (name: string) => void | Promise<void>;
}

export const StudentProfileDetailsEditor: React.FC<StudentProfileDetailsEditorProps> = ({
  accountId,
  accountType,
  defaultFullName = '',
  onNameSaved,
}) => {
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  const [fullName, setFullName] = useState(defaultFullName);
  const [classLevel, setClassLevel] = useState('');
  const [dateOfBirth, setDateOfBirth] = useState('');
  const [country, setCountry] = useState('India');
  const [stateName, setStateName] = useState('');
  const [district, setDistrict] = useState('');
  const [bio, setBio] = useState('');
  const [achievements, setAchievements] = useState('');

  useEffect(() => {
    if (!accountId) return;
    let active = true;
    setLoading(true);
    void fetchStudentProfileDetails(accountId)
      .then((d) => {
        if (!active || !d) return;
        setFullName(defaultFullName || d.fullName || '');
        setClassLevel(d.classLevel || '');
        setDateOfBirth(d.dateOfBirth || '');
        setCountry(d.country || 'India');
        setStateName(d.state || '');
        setDistrict(d.district || '');
        setBio(d.bio || '');
        setAchievements(d.achievements || '');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [accountId, defaultFullName]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!accountId) return;
    setSaving(true);
    setSavedNotice(null);
    const cleanedName = fullName.replace(/\s+/g, ' ').trim();
    const res = await saveStudentProfileDetails({
      accountId,
      accountType,
      fullName: cleanedName,
      classLevel: classLevel.trim(),
      dateOfBirth: dateOfBirth.trim(),
      country: country.trim() || 'India',
      state: stateName.trim(),
      district: district.trim(),
      bio: bio.trim(),
      achievements: achievements.trim(),
    });
    if (cleanedName && onNameSaved) {
      try {
        await onNameSaved(cleanedName);
      } catch {
        // Keep profile save notice smooth
      }
    }
    setSaving(false);
    setSavedNotice(
      res.synced
        ? 'Profile name & details synced everywhere!'
        : 'Saved on device & synced locally.'
    );
    window.setTimeout(() => setSavedNotice(null), 3000);
  };

  const hasAnyInfo = Boolean(classLevel || stateName || district || dateOfBirth || bio || achievements);

  return (
    <div className="rounded-2xl border border-gray-200 dark:border-gray-800 bg-gray-50/70 dark:bg-[#161822] overflow-hidden">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="w-full px-3.5 py-2.5 flex items-center justify-between gap-2 text-left hover:bg-gray-100/70 dark:hover:bg-gray-800/40 transition-colors cursor-pointer"
      >
        <div className="flex items-center gap-2 min-w-0">
          <UserRound size={15} className="text-indigo-600 dark:text-indigo-400 shrink-0" />
          <div className="min-w-0">
            <p className="text-xs font-bold text-gray-900 dark:text-white truncate">
              My Profile Info <span className="font-normal text-gray-500">(Optional)</span>
            </p>
            <p className="text-[10px] text-gray-500 dark:text-gray-400 truncate">
              {hasAnyInfo
                ? [classLevel, district, stateName].filter(Boolean).join(' · ')
                : 'Add Class, DOB, State, District, Bio & Achievements'}
            </p>
          </div>
        </div>
        {open ? (
          <ChevronUp size={15} className="text-gray-400 shrink-0" />
        ) : (
          <ChevronDown size={15} className="text-gray-400 shrink-0" />
        )}
      </button>

      {open && (
        <form onSubmit={handleSave} className="px-3.5 pb-3.5 pt-2 space-y-2.5 border-t border-gray-200/80 dark:border-gray-800">
          <p className="text-[10px] text-gray-500 dark:text-gray-400">
            Optional — fill only what you like. Helps personalize study level for both Google &amp; Guest accounts.
          </p>

          {loading ? (
            <div className="flex items-center justify-center py-4 text-xs text-gray-500 gap-2">
              <Loader2 size={14} className="animate-spin" />
              Loading saved info...
            </div>
          ) : (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <div>
                  <label className="block text-[10px] font-bold text-gray-600 dark:text-gray-300 mb-0.5">
                    Full Name
                  </label>
                  <input
                    type="text"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Your name (optional)"
                    maxLength={100}
                    className="w-full px-2.5 py-1.5 rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-[#0f1117] text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-gray-600 dark:text-gray-300 mb-0.5">
                    Class / Exam
                  </label>
                  <select
                    value={classLevel}
                    onChange={(e) => setClassLevel(e.target.value)}
                    className="w-full px-2.5 py-1.5 rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-[#0f1117] text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  >
                    <option value="">Select (Optional)</option>
                    {CLASS_LEVEL_OPTIONS.map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <div>
                  <label className="block text-[10px] font-bold text-gray-600 dark:text-gray-300 mb-0.5">
                    Date of Birth
                  </label>
                  <input
                    type="date"
                    value={dateOfBirth}
                    onChange={(e) => setDateOfBirth(e.target.value)}
                    className="w-full px-2.5 py-1.5 rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-[#0f1117] text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-gray-600 dark:text-gray-300 mb-0.5">
                    Country
                  </label>
                  <input
                    type="text"
                    value={country}
                    onChange={(e) => setCountry(e.target.value)}
                    placeholder="India"
                    maxLength={60}
                    className="w-full px-2.5 py-1.5 rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-[#0f1117] text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <div>
                  <label className="block text-[10px] font-bold text-gray-600 dark:text-gray-300 mb-0.5 flex items-center gap-1">
                    <MapPin size={10} /> State / UT
                  </label>
                  {country.trim().toLowerCase() === 'india' || !country.trim() ? (
                    <select
                      value={stateName}
                      onChange={(e) => setStateName(e.target.value)}
                      className="w-full px-2.5 py-1.5 rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-[#0f1117] text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    >
                      <option value="">Select State (Optional)</option>
                      {INDIAN_STATES_AND_UTS.map((st) => (
                        <option key={st} value={st}>
                          {st}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <input
                      type="text"
                      value={stateName}
                      onChange={(e) => setStateName(e.target.value)}
                      placeholder="State / Province"
                      maxLength={80}
                      className="w-full px-2.5 py-1.5 rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-[#0f1117] text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                  )}
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-gray-600 dark:text-gray-300 mb-0.5">
                    District / City
                  </label>
                  <input
                    type="text"
                    value={district}
                    onChange={(e) => setDistrict(e.target.value)}
                    placeholder="e.g. Varanasi, Patna..."
                    maxLength={80}
                    className="w-full px-2.5 py-1.5 rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-[#0f1117] text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[10px] font-bold text-gray-600 dark:text-gray-300 mb-0.5">
                  About Me (Bio)
                </label>
                <textarea
                  rows={2}
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                  placeholder="Write a short line about your goals or interests..."
                  maxLength={400}
                  className="w-full px-2.5 py-1.5 rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-[#0f1117] text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500 resize-none"
                />
              </div>

              <div>
                <label className="block text-[10px] font-bold text-gray-600 dark:text-gray-300 mb-0.5 flex items-center gap-1">
                  <Award size={10} /> Achievements
                </label>
                <textarea
                  rows={2}
                  value={achievements}
                  onChange={(e) => setAchievements(e.target.value)}
                  placeholder="Awards, exam ranks, sports, medals..."
                  maxLength={400}
                  className="w-full px-2.5 py-1.5 rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-[#0f1117] text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500 resize-none"
                />
              </div>

              <div className="flex items-center justify-between gap-2 pt-1">
                {savedNotice ? (
                  <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-600 dark:text-emerald-400">
                    <Check size={13} />
                    {savedNotice}
                  </span>
                ) : (
                  <span />
                )}
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold disabled:opacity-60 cursor-pointer"
                >
                  {saving ? <Loader2 size={13} className="animate-spin" /> : <Check size={13} />}
                  {saving ? 'Saving...' : 'Save Info'}
                </button>
              </div>
            </>
          )}
        </form>
      )}
    </div>
  );
};
