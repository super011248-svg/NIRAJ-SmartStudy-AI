import React from 'react';
import { ArrowLeft } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { GamificationHubCard } from './GamificationHubCard';

export const AchievementsPage: React.FC = () => {
  const navigate = useNavigate();

  return (
    <div className="space-y-5 pb-6">
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={() => navigate(-1)}
          aria-label="Go back"
          className="p-2 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
        >
          <ArrowLeft size={20} />
        </button>
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Achievements &amp; Daily Goals
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Track your study points, unlockable levels, daily goals, and earned badges
          </p>
        </div>
      </div>

      <GamificationHubCard />
    </div>
  );
};
