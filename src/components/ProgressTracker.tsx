import React, { useState, useEffect } from 'react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell, AreaChart, Area, Radar, RadarChart, PolarGrid, PolarAngleAxis } from 'recharts';
import { TrendingUp, Award, Clock, BookOpen, Zap, BarChart2, ChevronRight, Target, Calendar, Sparkles, Heart, Check, RefreshCw, Activity, Brain, ArrowLeft, Timer, CheckCircle2, XCircle } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { collection, query, where, onSnapshot, limit, Timestamp } from 'firebase/firestore';
import { QuizResult } from '../types';
import { motion, AnimatePresence } from 'motion/react';

import { analyzePerformance } from '../lib/gemini';
import { useAuth } from '../lib/AuthContext';
import { syncStreakStatus, getRecentActivity, getGuestQuizResults, getGuestNotes, toMillis, toDateSafe, StudyActivity } from '../lib/studyUtils';

export const ProgressTracker: React.FC = () => {
  const navigate = useNavigate();
  const [quizResults, setQuizResults] = useState<QuizResult[]>([]);
  const [notesCount, setNotesCount] = useState(0);
  const [tasksStats, setTasksStats] = useState({ total: 0, completed: 0 });
  const [quizData, setQuizData] = useState<any[]>([]);
  const [subjectData, setSubjectData] = useState<any[]>([]);
  const [selectedQuiz, setSelectedQuiz] = useState<QuizResult | null>(null);
  const [aiAnalysis, setAiAnalysis] = useState<any>(null);
  const [streakHistory, setStreakHistory] = useState<any[]>([]);
  const [recentLiveActivity, setRecentLiveActivity] = useState<StudyActivity[]>([]);
  const [analyzing, setAnalyzing] = useState(false);
  const analysisAttemptedRef = React.useRef(false);
  const [stats, setStats] = useState({
    avgScore: 0,
    accuracy: 0,
    totalQuizzes: 0,
    bestSubject: 'N/A',
    studyStreak: 0,
    totalQuestions: 0,
    correctAnswers: 0,
    wrongAnswers: 0,
    totalTimeSec: 0,
    avgTimePerQuestion: 0,
    healthScore: 0,
    performancePoints: 0
  });
  const [loading, setLoading] = useState(true);
  const [historyView, setHistoryView] = useState<'list' | 'radar'>('list');
  const { user, authReady } = useAuth();
  const uid = user?.uid;

  const processQuizResults = (results: QuizResult[]) => {
    const sorted = [...results].sort(
      (a, b) => toMillis(b.timestamp || b.date) - toMillis(a.timestamp || a.date)
    );
    setQuizResults(sorted);

    const chartData = [...sorted].reverse().slice(-7).map((r) => {
      const date = toDateSafe(r.timestamp || r.date);
      return {
        name: r.subject.substring(0, 10),
        score: r.total > 0 ? Math.round((r.score / r.total) * 100) : 0,
        fullDate: date ? date.toLocaleDateString() : 'Recent',
      };
    });
    setQuizData(chartData);

    if (sorted.length > 0) {
      const totalScoreRatio = sorted.reduce((acc, r) => acc + (r.total > 0 ? r.score / r.total : 0), 0);
      const avg = totalScoreRatio / sorted.length;
      const totalQ = sorted.reduce((acc, r) => acc + (r.total || 0), 0);
      const totalC = sorted.reduce((acc, r) => acc + (r.score || 0), 0);
      const totalW = sorted.reduce(
        (acc, r) => acc + (typeof r.wrongCount === 'number' ? r.wrongCount : Math.max(0, (r.total || 0) - (r.score || 0))),
        0
      );
      const overallAcc = totalQ > 0 ? Math.round((totalC / totalQ) * 100) : 0;

      const timedQuizzes = sorted.filter((r) => typeof r.timeSpentSec === 'number' && r.timeSpentSec > 0);
      const totalTime = timedQuizzes.reduce((acc, r) => acc + (r.timeSpentSec || 0), 0);
      const timedQuestions = timedQuizzes.reduce((acc, r) => acc + (r.total || 0), 0);
      const avgTimePerQ =
        timedQuestions > 0 ? Number((totalTime / timedQuestions).toFixed(1)) : 0;

      const subjects: Record<string, { total: number; score: number; count: number }> = {};
      sorted.forEach((r) => {
        if (!subjects[r.subject]) subjects[r.subject] = { total: 0, score: 0, count: 0 };
        subjects[r.subject].total += r.total;
        subjects[r.subject].score += r.score;
        subjects[r.subject].count += 1;
      });

      const subChartData = Object.entries(subjects).map(([name, data]) => ({
        name,
        value: data.total > 0 ? Math.round((data.score / data.total) * 100) : 0,
      }));
      setSubjectData(subChartData);

      let bestSub = 'N/A';
      let maxAvg = -1;
      Object.entries(subjects).forEach(([sub, data]) => {
        const subAvg = data.total > 0 ? data.score / data.total : 0;
        if (subAvg > maxAvg) {
          maxAvg = subAvg;
          bestSub = sub;
        }
      });

      setStats((prev) => ({
        ...prev,
        avgScore: Math.round(avg * 100),
        accuracy: overallAcc,
        totalQuizzes: sorted.length,
        bestSubject: bestSub,
        totalQuestions: totalQ,
        correctAnswers: totalC,
        wrongAnswers: totalW,
        totalTimeSec: totalTime,
        avgTimePerQuestion: avgTimePerQ,
        performancePoints: sorted.reduce((acc, r) => acc + r.score * 10, 0),
      }));
    } else {
      setSubjectData([]);
      setStats((prev) => ({
        ...prev,
        avgScore: 0,
        accuracy: 0,
        totalQuizzes: 0,
        bestSubject: 'N/A',
        totalQuestions: 0,
        correctAnswers: 0,
        wrongAnswers: 0,
        totalTimeSec: 0,
        avgTimePerQuestion: 0,
        performancePoints: 0,
      }));
    }
    setLoading(false);
  };

  useEffect(() => {
    if (!authReady) return;

    let cancelled = false;
    // Load initial activity and streak
    const loadStreakData = async () => {
      try {
        const { streak, dates } = await syncStreakStatus(user);
        if (cancelled) return;
        
        const history = [];
        const today = new Date();
        today.setHours(0, 0, 0, 0);

        for (let i = 29; i >= 0; i--) {
          const date = new Date(today);
          date.setDate(today.getDate() - i);
          const dateStr = date.toDateString();
          history.push({
            date: date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' }),
            active: dates.has(dateStr) ? 1 : 0,
            fullDate: date.toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' })
          });
        }
        
        setStats(prev => ({ ...prev, studyStreak: streak }));
        setStreakHistory(history);

        if (uid) {
          const recent = await getRecentActivity(uid);
          if (!cancelled) {
            setRecentLiveActivity(recent);
          }
        }
      } catch (err) {
        console.error('Failed to load streak data:', err);
      }
    };

    loadStreakData();

    if (!uid) {
      const loadGuestProgress = () => {
        const localQuizzes = getGuestQuizResults();
        const localNotes = getGuestNotes();
        processQuizResults(localQuizzes);
        setNotesCount(localNotes.length);
        const guestActivities: StudyActivity[] = [
          ...localQuizzes.slice(0, 5).map((q) => ({
            id: q.id,
            type: 'quiz' as const,
            title: `Quiz: ${q.subject} (${q.score}/${q.total})`,
            date: toDateSafe(q.timestamp || q.date) || new Date(),
          })),
          ...localNotes.slice(0, 5).map((n) => ({
            id: n.id,
            type: 'note' as const,
            title: n.title,
            date: toDateSafe(n.createdAt) || new Date(),
          })),
        ].sort((a, b) => b.date.getTime() - a.date.getTime());
        setRecentLiveActivity(guestActivities.slice(0, 10));
      };

      loadGuestProgress();
      window.addEventListener('niraj-quiz-updated', loadGuestProgress);
      window.addEventListener('niraj-notes-updated', loadGuestProgress);
      return () => {
        cancelled = true;
        window.removeEventListener('niraj-quiz-updated', loadGuestProgress);
        window.removeEventListener('niraj-notes-updated', loadGuestProgress);
      };
    }

    // Quiz Results
    const q = query(
      collection(db, 'quizResults'), 
      where('userId', '==', uid),
      limit(100)
    );
    
    const unsubscribeQuizzes = onSnapshot(q, (snapshot) => {
      const results = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as QuizResult));
      processQuizResults(results);
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, 'quizResults');
    });

    // Notes Count
    const notesQ = query(collection(db, 'notes'), where('userId', '==', uid), limit(100));
    const unsubscribeNotes = onSnapshot(
      notesQ,
      (snapshot) => {
        setNotesCount(snapshot.size);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, 'notes');
      }
    );

    // Tasks Stats
    const tasksQ = query(collection(db, 'tasks'), where('userId', '==', uid), limit(100));
    const unsubscribeTasks = onSnapshot(
      tasksQ,
      (snapshot) => {
        const total = snapshot.size;
        const completedDocs = snapshot.docs.filter(doc => doc.data().completed);
        setTasksStats({ total, completed: completedDocs.length });
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, 'tasks');
      }
    );

    return () => {
      cancelled = true;
      unsubscribeQuizzes();
      unsubscribeNotes();
      unsubscribeTasks();
    };
  }, [authReady, uid]);

  // Calculate Health Score and trigger AI Analysis remains mostly same...

  // Calculate Health Score and trigger AI Analysis
  useEffect(() => {
    // Smarter Health Score Calculation
    // 1. Quiz Performance (40%)
    const quizScoreWeight = stats.avgScore * 0.4;
    
    // 2. Consistency/Streak (20%) - Max 20 points for 10+ day streak
    const streakWeight = Math.min(stats.studyStreak * 2, 20);
    
    // 3. Task Completion (20%)
    const taskWeight = tasksStats.total > 0 ? (tasksStats.completed / tasksStats.total) * 20 : 0;
    
    // 4. Learning Volume (20%) - Based on quizzes and notes
    const volumeWeight = Math.min((stats.totalQuizzes * 2) + (notesCount * 1), 20);
    
    const newHealth = Math.round(quizScoreWeight + streakWeight + taskWeight + volumeWeight);
    setStats(prev => ({
      ...prev,
      healthScore: Math.min(newHealth, 100)
    }));

    // Trigger AI Analysis once if data is sufficient
    const hasActivity = stats.totalQuizzes > 0 || notesCount > 0 || tasksStats.total > 0;
    if (hasActivity && !aiAnalysis && !analyzing && !analysisAttemptedRef.current) {
      analysisAttemptedRef.current = true;
      const runAnalysis = async () => {
        setAnalyzing(true);
        try {
          const res = await analyzePerformance(stats, quizResults, notesCount, tasksStats);
          setAiAnalysis(res);
        } catch (err) {
          console.error("Analysis failed", err);
        } finally {
          setAnalyzing(false);
        }
      };
      runAnalysis();
    }
  }, [stats.avgScore, tasksStats, notesCount, stats.totalQuizzes, stats.studyStreak]);

  const learningStages = [
    { id: 'start', label: 'Beginner', minScore: 0, icon: BookOpen },
    { id: 'active', label: 'Learner', minScore: 40, icon: Activity },
    { id: 'scholar', label: 'Scholar', minScore: 70, icon: Award },
    { id: 'elite', label: 'Master', minScore: 90, icon: Sparkles },
  ];

  const currentStageIndex = learningStages.reduce((acc, stage, idx) => 
    stats.healthScore >= stage.minScore ? idx : acc, 0
  );

  const COLORS = ['#3B82F6', '#8B5CF6', '#F59E0B', '#10B981', '#EC4899', '#06B6D4'];

  return (
    <div className="space-y-8 pb-10">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <button
            onClick={() => navigate('/')}
            className="p-2 mt-1 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-full transition-colors"
            title="Back to Dashboard"
          >
            <ArrowLeft size={22} />
          </button>
          <div>
            <div className="flex flex-wrap items-center gap-3">
              <h2 className="text-3xl font-black tracking-tight">Progress Report</h2>
              <motion.div 
                initial={{ scale: 0 }}
                animate={{ scale: 1 }}
                className={`px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-widest flex items-center gap-1.5 ${
                  stats.healthScore > 80 ? 'bg-yellow-100 text-yellow-700 border border-yellow-200' :
                  stats.healthScore > 50 ? 'bg-blue-100 text-blue-700 border border-blue-200' :
                  'bg-gray-100 text-gray-700 border border-gray-200'
                }`}
              >
                <Sparkles size={12} />
                {learningStages[currentStageIndex].label}
              </motion.div>
            </div>
            <p className="text-gray-500 dark:text-gray-400">Live accuracy, question speed &amp; study analytics</p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={() => navigate('/quiz')}
            className="px-4 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-2xl text-xs font-black uppercase tracking-wider shadow-lg shadow-blue-500/20 transition-all active:scale-95"
          >
            Take New Quiz
          </button>
        </div>
      </div>

      {/* Progress Roadmap */}
      <div className="bg-white dark:bg-[#1e1e1e] p-8 rounded-[2.5rem] border border-gray-200 dark:border-gray-800 shadow-sm overflow-x-auto custom-scrollbar">
        <div className="flex items-center justify-between min-w-[500px] relative px-4">
          {/* Progress Line */}
          <div className="absolute top-[20px] left-0 w-full h-1 bg-gray-100 dark:bg-gray-800 z-0" />
          <motion.div 
            initial={{ width: 0 }}
            animate={{ width: `${(currentStageIndex / (learningStages.length - 1)) * 100}%` }}
            className="absolute top-[20px] left-0 h-1 bg-blue-600 z-0 shadow-[0_0_10px_rgba(37,99,235,0.5)]"
          />
          
          {learningStages.map((stage, i) => (
            <div key={stage.id} className="relative z-10 flex flex-col items-center gap-3">
              <motion.div 
                initial={false}
                animate={i <= currentStageIndex ? { scale: 1.2, backgroundColor: '#2563EB' } : { scale: 1, backgroundColor: '#9CA3AF' }}
                className={`w-10 h-10 rounded-full flex items-center justify-center text-white shadow-lg transition-colors border-4 border-white dark:border-[#1e1e1e]`}
              >
                <stage.icon size={18} />
              </motion.div>
              <div className="text-center">
                <p className={`text-[10px] font-black uppercase tracking-widest ${i <= currentStageIndex ? 'text-blue-600' : 'text-gray-400'}`}>
                  {stage.label}
                </p>
                {i === currentStageIndex && (
                  <motion.p 
                    initial={{ opacity: 0, y: 5 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="text-[9px] font-bold text-blue-400"
                  >
                    Current Level
                  </motion.p>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Core Quiz Accuracy & Speed Report */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: 'Overall Accuracy', value: `${stats.accuracy}%`, sub: `Avg Quiz: ${stats.avgScore}%`, icon: Target, color: 'text-blue-600', bg: 'bg-blue-100 dark:bg-blue-900/20' },
          { label: 'Correct Answers', value: `${stats.correctAnswers}`, sub: `Out of ${stats.totalQuestions} Qs`, icon: CheckCircle2, color: 'text-green-600', bg: 'bg-green-100 dark:bg-green-900/20' },
          { label: 'Wrong Answers', value: `${stats.wrongAnswers}`, sub: `${stats.totalQuizzes} Quizzes Taken`, icon: XCircle, color: 'text-red-500', bg: 'bg-red-100 dark:bg-red-900/20' },
          { label: 'Avg Time / Q', value: stats.avgTimePerQuestion > 0 ? `${stats.avgTimePerQuestion}s` : '--', sub: stats.totalTimeSec > 0 ? `Total: ${stats.totalTimeSec}s` : 'Timed quizzes', icon: Timer, color: 'text-purple-600', bg: 'bg-purple-100 dark:bg-purple-900/20' },
        ].map((metric, i) => (
          <motion.div
            key={metric.label}
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.06 }}
            className="bg-white dark:bg-[#1e1e1e] p-5 rounded-3xl border border-gray-200 dark:border-gray-800 shadow-sm"
          >
            <div className={`w-10 h-10 ${metric.bg} ${metric.color} rounded-xl flex items-center justify-center mb-3`}>
              <metric.icon size={20} />
            </div>
            <p className="text-[10px] text-gray-400 font-black uppercase tracking-widest">{metric.label}</p>
            <p className="text-2xl font-black mt-0.5">{metric.value}</p>
            <p className="text-[11px] text-gray-500 dark:text-gray-400 font-semibold mt-1">{metric.sub}</p>
          </motion.div>
        ))}
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        {[
          { label: 'Study Health', value: `${stats.healthScore}%`, icon: Heart, color: 'text-red-600', bg: 'bg-red-100 dark:bg-red-900/20' },
          { label: 'Learning Pts', value: stats.performancePoints.toLocaleString(), icon: Zap, color: 'text-yellow-600', bg: 'bg-yellow-100 dark:bg-yellow-900/20' },
          { label: 'Day Streak', value: `${stats.studyStreak.toLocaleString()} Days`, icon: Activity, color: 'text-orange-600', bg: 'bg-orange-100 dark:bg-orange-900/20' },
          { label: 'Avg Score', value: `${stats.avgScore}%`, icon: TrendingUp, color: 'text-blue-600', bg: 'bg-blue-100 dark:bg-blue-900/20' },
          { label: 'Best Subject', value: stats.bestSubject, icon: Award, color: 'text-green-600', bg: 'bg-green-100 dark:bg-green-900/20' },
        ].map((stat, i) => (
          <motion.div 
            key={stat.label}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.08 }}
            className="bg-white dark:bg-[#1e1e1e] p-5 rounded-3xl border border-gray-200 dark:border-gray-800 shadow-sm hover:shadow-md transition-all relative overflow-hidden group"
          >
            <div className={`w-10 h-10 ${stat.bg} ${stat.color} rounded-xl flex items-center justify-center mb-3 group-hover:scale-110 transition-transform`}>
              <stat.icon size={20} />
            </div>
            <p className="text-[10px] text-gray-400 font-black uppercase tracking-widest">{stat.label}</p>
            <p className="text-2xl font-black truncate">{stat.value}</p>
            <div className="absolute -right-2 -bottom-2 opacity-5 group-hover:opacity-10 transition-opacity">
              <stat.icon size={60} />
            </div>
          </motion.div>
        ))}
      </div>

      {/* Deep Analysis Section */}
      <motion.div 
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        className="bg-gradient-to-br from-gray-900 to-blue-900 p-8 rounded-[2.5rem] text-white shadow-2xl relative overflow-hidden"
      >
        <div className="relative z-10 flex flex-col md:flex-row gap-8 items-center">
          <div className="w-40 h-40 relative flex items-center justify-center">
            <svg className="w-full h-full transform -rotate-90">
              <circle
                cx="80"
                cy="80"
                r="70"
                stroke="currentColor"
                strokeWidth="12"
                fill="transparent"
                className="text-white/10"
              />
              <motion.circle
                cx="80"
                cy="80"
                r="70"
                stroke="currentColor"
                strokeWidth="12"
                fill="transparent"
                strokeDasharray={440}
                initial={{ strokeDashoffset: 440 }}
                animate={{ strokeDashoffset: 440 - (440 * stats.healthScore) / 100 }}
                transition={{ duration: 2, ease: "easeOut" }}
                className="text-blue-400"
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span className="text-4xl font-black">{stats.healthScore}</span>
              <span className="text-[10px] font-bold uppercase tracking-widest opacity-60">Health Score</span>
            </div>
          </div>

          <div className="flex-1 space-y-4">
              <div className="flex items-center gap-2">
                <Sparkles className="text-yellow-400" size={24} />
                <h3 className="text-2xl font-black">Performance Report</h3>
                <button 
                  onClick={() => { analysisAttemptedRef.current = false; setAiAnalysis(null); }}
                  className="p-1.5 hover:bg-white/10 rounded-lg transition-colors"
                  title="Re-run Analysis"
                >
                  <RefreshCw size={16} className={analyzing ? "animate-spin text-blue-400" : "text-blue-400"} />
                </button>
              </div>
            
            {aiAnalysis ? (
              <div className="space-y-4">
                <p className="text-sm text-gray-300 leading-relaxed">
                  {aiAnalysis.summary}
                </p>
                <div className="grid sm:grid-cols-2 gap-4">
                  <div className="bg-white/5 backdrop-blur-md p-4 rounded-2xl border border-white/10">
                    <p className="text-xs font-bold text-blue-300 uppercase mb-2">Key Strengths</p>
                    <ul className="text-[10px] space-y-1">
                      {aiAnalysis.strengths.map((s: string, i: number) => (
                        <li key={i} className="flex items-center gap-2">
                          <div className="w-1 h-1 bg-blue-400 rounded-full" /> {s}
                        </li>
                      ))}
                    </ul>
                  </div>
                  <div className="bg-white/5 backdrop-blur-md p-4 rounded-2xl border border-white/10">
                    <p className="text-xs font-bold text-orange-300 uppercase mb-2">Focus Areas</p>
                    <ul className="text-[10px] space-y-1">
                      {aiAnalysis.weaknesses.map((w: string, i: number) => (
                        <li key={i} className="flex items-center gap-2">
                          <div className="w-1 h-1 bg-orange-400 rounded-full" /> {w}
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
                <div className="p-3 bg-blue-500/20 rounded-xl border border-blue-500/30">
                  <p className="text-xs font-bold text-blue-200 mb-1 flex items-center gap-2">
                    <Target size={14} /> Smart Recommendation
                  </p>
                  <p className="text-[11px] text-blue-100 italic">{aiAnalysis.recommendation}</p>
                </div>
              </div>
            ) : (
              <div className="grid sm:grid-cols-2 gap-4">
                <div className="bg-white/5 backdrop-blur-md p-4 rounded-2xl border border-white/10">
                  <p className="text-xs font-bold text-blue-300 uppercase mb-1">Consistency</p>
                  <p className="text-sm">
                    {tasksStats.total > 0 && (tasksStats.completed / tasksStats.total) > 0.7 
                      ? "Excellent! You are completing most of your tasks." 
                      : "Try to complete more daily tasks to maintain momentum."}
                  </p>
                </div>
                <div className="bg-white/5 backdrop-blur-md p-4 rounded-2xl border border-white/10">
                  <p className="text-xs font-bold text-purple-300 uppercase mb-1">Retention</p>
                  <p className="text-sm">
                    {stats.avgScore > 80 
                      ? "Your memory retention is high. Keep reviewing complex topics." 
                      : "Regular revision of notes will boost your score above 80%."}
                  </p>
                </div>
              </div>
            )}
            
            {!aiAnalysis && !analyzing && (
              <p className="text-sm text-gray-300 leading-relaxed italic">
                "Based on {stats.totalQuizzes} quizzes and {notesCount} notes, your learning speed is {stats.avgScore > 70 ? 'Fast' : 'Moderate'}. {stats.bestSubject} is your strongest area."
              </p>
            )}
          </div>
        </div>
        <div className="absolute -right-20 -top-20 w-64 h-64 bg-blue-500/20 rounded-full blur-3xl" />
        <div className="absolute -left-20 -bottom-20 w-64 h-64 bg-purple-500/20 rounded-full blur-3xl" />
      </motion.div>

      <div className="grid lg:grid-cols-3 gap-6">
        {/* Study Consistency Chart - NEW */}
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="lg:col-span-3 bg-white dark:bg-[#1e1e1e] p-6 rounded-3xl border border-gray-200 dark:border-gray-800 shadow-sm"
        >
          <div className="flex items-center justify-between mb-8">
            <h3 className="font-black flex items-center gap-2">
              <Zap size={22} className="text-yellow-500" />
              Consistency History
            </h3>
            <div className="flex items-center gap-4">
              <div className="flex items-center gap-1.5 text-[10px] font-bold text-gray-400">
                <div className="w-2.5 h-2.5 rounded-full bg-yellow-400" />
                Active Days
              </div>
              <div className="text-[10px] font-bold text-gray-400 px-2 py-1 bg-gray-50 dark:bg-gray-800 rounded-lg">
                Last 30 Days
              </div>
            </div>
          </div>
          <div className="h-48 w-full">
            {streakHistory.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={streakHistory}>
                  <defs>
                    <linearGradient id="colorStreak" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#FBBF24" stopOpacity={0.3}/>
                      <stop offset="95%" stopColor="#FBBF24" stopOpacity={0}/>
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#374151" opacity={0.05} />
                  <XAxis 
                    dataKey="date" 
                    axisLine={false} 
                    tickLine={false} 
                    tick={{ fontSize: 10, fill: '#6B7280', fontWeight: 'bold' }} 
                    interval={5}
                  />
                  <YAxis hide domain={[0, 1.2]} />
                  <Tooltip 
                    content={({ active, payload }) => {
                      if (active && payload && payload.length) {
                        return (
                          <div className="bg-gray-900 dark:bg-white text-white dark:text-gray-900 p-3 rounded-xl border border-white/10 dark:border-gray-200 text-xs shadow-2xl">
                            <p className="font-black mb-1">{payload[0].payload.fullDate}</p>
                            <p className={`flex items-center gap-1.5 font-bold ${payload[0].value ? "text-yellow-400 dark:text-yellow-600" : "text-gray-500"}`}>
                              <div className={`w-2 h-2 rounded-full ${payload[0].value ? "bg-yellow-400" : "bg-gray-500"}`} />
                              {payload[0].value ? "Active Learning Session" : "No Sessions Recorded"}
                            </p>
                          </div>
                        );
                      }
                      return null;
                    }}
                  />
                  <Area 
                    type="stepAfter" 
                    dataKey="active" 
                    stroke="#FBBF24" 
                    strokeWidth={3}
                    fillOpacity={1} 
                    fill="url(#colorStreak)" 
                  />
                </AreaChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full flex items-center justify-center text-gray-400 italic">
                Initializing streak data...
              </div>
            )}
          </div>
        </motion.div>

      <div className="grid lg:grid-cols-3 gap-6">
        {/* Performance Chart */}
        <div className="bg-white dark:bg-[#1e1e1e] p-6 rounded-3xl border border-gray-200 dark:border-gray-800 shadow-sm">
          <div className="flex items-center justify-between mb-8">
            <h3 className="font-black flex items-center gap-2">
              <BarChart2 size={22} className="text-blue-500" />
              Progress
            </h3>
            <div className="flex gap-2">
              <div className="flex items-center gap-1 text-[10px] font-bold text-gray-400">
                <div className="w-2 h-2 rounded-full bg-blue-500" /> Score %
              </div>
            </div>
          </div>
          <div className="h-64 w-full">
            {quizData.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={quizData}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#374151" opacity={0.1} />
                  <XAxis 
                    dataKey="name" 
                    axisLine={false} 
                    tickLine={false} 
                    tick={{ fontSize: 9, fill: '#9CA3AF', fontWeight: 'bold' }} 
                  />
                  <YAxis 
                    axisLine={false} 
                    tickLine={false} 
                    tick={{ fontSize: 9, fill: '#9CA3AF', fontWeight: 'bold' }} 
                    domain={[0, 100]}
                  />
                  <Tooltip 
                    contentStyle={{ 
                      backgroundColor: '#1F2937', 
                      border: 'none', 
                      borderRadius: '16px',
                      color: '#fff',
                      fontSize: '10px',
                      boxShadow: '0 10px 15px -3px rgba(0, 0, 0, 0.1)'
                    }}
                    cursor={{ fill: 'rgba(59, 130, 246, 0.05)' }}
                  />
                  <Bar dataKey="score" radius={[8, 8, 0, 0]} barSize={20}>
                    {quizData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full flex flex-col items-center justify-center text-gray-400 italic">
                <Clock size={40} className="mb-3 opacity-20" />
                <p className="text-xs">No data yet</p>
              </div>
            )}
          </div>
        </div>

        {/* Subject Strength Radar */}
        <div className="bg-white dark:bg-[#1e1e1e] p-6 rounded-3xl border border-gray-200 dark:border-gray-800 shadow-sm">
          <div className="flex items-center justify-between mb-8">
            <h3 className="font-black flex items-center gap-2">
              <Target size={22} className="text-purple-500" />
              Strength
            </h3>
            <span className="text-[10px] font-black bg-purple-50 dark:bg-purple-900/20 text-purple-600 px-2 py-1 rounded-lg">Radar</span>
          </div>

          <div className="h-64 w-full">
            {subjectData.length >= 3 ? (
              <ResponsiveContainer width="100%" height="100%">
                <RadarChart cx="50%" cy="50%" outerRadius="75%" data={subjectData}>
                  <PolarGrid stroke="#e5e7eb" strokeOpacity={0.2} />
                  <PolarAngleAxis 
                    dataKey="name" 
                    tick={{ fill: '#94a3b8', fontSize: 9, fontWeight: 'bold' }}
                  />
                  <Radar
                    name="Mastery"
                    dataKey="value"
                    stroke="#8b5cf6"
                    fill="#8b5cf6"
                    fillOpacity={0.5}
                  />
                  <Tooltip 
                    contentStyle={{ borderRadius: '16px', border: 'none', boxShadow: '0 20px 25px -5px rgb(0 0 0 / 0.1)', fontSize: '10px' }}
                  />
                </RadarChart>
              </ResponsiveContainer>
            ) : subjectData.length > 0 ? (
              <div className="space-y-4 pt-2">
                {subjectData.slice(0, 4).map((sub, idx) => (
                  <div key={`summary-${sub.name}-${idx}`} className="space-y-1.5">
                    <div className="flex justify-between text-[10px] font-black uppercase tracking-widest text-gray-400">
                      <span className="truncate pr-2">{sub.name}</span>
                      <span className="text-blue-600">{sub.value}%</span>
                    </div>
                    <div className="h-1.5 w-full bg-gray-100 dark:bg-gray-800 rounded-full overflow-hidden">
                      <motion.div 
                        initial={{ width: 0 }}
                        animate={{ width: `${sub.value}%` }}
                        className="h-full bg-blue-600 rounded-full"
                      />
                    </div>
                  </div>
                ))}
                <p className="text-[9px] text-gray-400 italic text-center pt-2">Take more quizzes for Radar Analysis</p>
              </div>
            ) : (
              <div className="h-full flex flex-col items-center justify-center text-gray-400 italic text-center">
                <Target size={40} className="mb-2 opacity-10" />
                <p className="text-xs">Start quizzes to unlock<br/>Radar Analysis</p>
              </div>
            )}
          </div>
        </div>

        {/* Live Activity Feed */}
        <div className="bg-white dark:bg-[#1e1e1e] p-6 rounded-3xl border border-gray-200 dark:border-gray-800 shadow-sm flex flex-col h-full">
          <div className="flex items-center justify-between mb-6">
            <h3 className="font-black flex items-center gap-2">
              <Activity size={22} className="text-red-500" />
              Live Feed
            </h3>
            <span className="flex h-2 w-2 rounded-full bg-red-500 animate-pulse" />
          </div>
          
          <div className="flex-1 space-y-4 overflow-y-auto pr-2 custom-scrollbar max-h-64">
            {recentLiveActivity.length > 0 ? (
              recentLiveActivity.map((act, i) => (
                <motion.div 
                  key={`${act.id || 'act'}-${i}`}
                  initial={{ opacity: 0, x: 20 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: i * 0.05 }}
                  className="flex gap-3 items-start"
                >
                  <div className={`mt-1 w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${
                    act.type === 'note' ? 'bg-blue-100 dark:bg-blue-900/30 text-blue-600' :
                    act.type === 'quiz' ? 'bg-green-100 dark:bg-green-900/30 text-green-600' :
                    'bg-purple-100 dark:bg-purple-900/30 text-purple-600'
                  }`}>
                    {act.type === 'note' ? <BookOpen size={12} /> : <Zap size={12} />}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-[10px] font-bold truncate">{act.title}</p>
                    <div className="flex items-center gap-2 mt-0.5">
                      <span className="text-[8px] text-gray-400 font-medium">
                        {new Date(act.date).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </span>
                    </div>
                  </div>
                </motion.div>
              ))
            ) : (
              <div className="h-full flex flex-col items-center justify-center text-gray-400 italic py-10">
                <RefreshCw size={24} className="mb-2 opacity-10 animate-spin-slow" />
                <p className="text-[9px]">No recent activity...</p>
              </div>
            )}
          </div>

          <div className="mt-4 p-3 bg-gray-50 dark:bg-gray-900/50 rounded-2xl border border-gray-100 dark:border-gray-800">
            <p className="text-[9px] text-gray-400 font-bold mb-0.5">Top Focus</p>
            <p className="text-[11px] font-black text-gray-700 dark:text-gray-300 truncate">
              {stats.bestSubject !== 'N/A' ? stats.bestSubject : 'Nirankar'}
            </p>
          </div>
        </div>
      </div>
      </div>

      {/* Quiz History & Rewards */}
      <div className="grid lg:grid-cols-2 gap-8">
        {/* Quiz History */}
        <div className="bg-white dark:bg-[#1e1e1e] rounded-[2.5rem] border border-gray-200 dark:border-gray-800 shadow-sm overflow-hidden flex flex-col">
          <div className="p-8 border-b border-gray-100 dark:border-gray-800 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <h3 className="font-black flex items-center gap-2 text-xl">
              <Clock size={24} className="text-orange-500" />
              Quiz Performance Hub
            </h3>
            <div className="flex items-center gap-2 p-1 bg-gray-50 dark:bg-gray-800 rounded-xl border border-gray-100 dark:border-gray-700">
              <button 
                onClick={() => setHistoryView('list')}
                className={`px-3 py-1.5 rounded-lg text-[10px] font-black uppercase tracking-widest transition-all ${historyView === 'list' ? 'bg-white dark:bg-gray-700 shadow-sm text-blue-600' : 'text-gray-400'}`}
              >
                List View
              </button>
              <button 
                onClick={() => setHistoryView('radar')}
                className={`px-3 py-1.5 rounded-lg text-[10px] font-black uppercase tracking-widest transition-all ${historyView === 'radar' ? 'bg-white dark:bg-gray-700 shadow-sm text-blue-600' : 'text-gray-400'}`}
              >
                Radar View
              </button>
            </div>
          </div>

          <div className="flex-1 max-h-[500px] overflow-y-auto custom-scrollbar">
            {historyView === 'list' ? (
              <div className="divide-y divide-gray-50 dark:divide-gray-800">
                {quizResults.length > 0 ? (
                  quizResults.map((quiz, i) => {
                    const date = quiz.date || (quiz.timestamp?.toDate ? quiz.timestamp.toDate() : quiz.timestamp);
                    const scorePercent = Math.round((quiz.score / quiz.total) * 100);
                    const points = quiz.score * 10;
                    
                    return (
                      <motion.button
                        key={`${quiz.id || 'quiz'}-${i}`}
                        initial={{ opacity: 0, x: -10 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ delay: i * 0.05 }}
                        whileHover={{ backgroundColor: 'rgba(59, 130, 246, 0.02)' }}
                        onClick={() => setSelectedQuiz(quiz)}
                        className="w-full p-6 flex items-center justify-between text-left transition-colors group"
                      >
                        <div className="flex items-center gap-5">
                          <div className={`w-14 h-14 rounded-2xl flex flex-col items-center justify-center font-black shadow-inner border border-gray-100 dark:border-gray-800 ${
                            scorePercent >= 80 ? 'bg-green-50 text-green-600' : 
                            scorePercent >= 50 ? 'bg-blue-50 text-blue-600' : 'bg-orange-50 text-orange-600'
                          }`}>
                            <span className="text-lg leading-none">{scorePercent}%</span>
                            <span className="text-[8px] uppercase tracking-tighter opacity-60">Score</span>
                          </div>
                          <div>
                            <div className="flex items-center gap-2 mb-1">
                              <h4 className="font-bold text-sm group-hover:text-blue-600 transition-colors uppercase tracking-tight">{quiz.subject}</h4>
                              <div className="px-1.5 py-0.5 bg-blue-100 dark:bg-blue-900/30 text-blue-600 rounded text-[8px] font-black uppercase tracking-widest">+{points} PTS</div>
                            </div>
                            <p className="text-[10px] text-gray-400 flex flex-wrap items-center gap-3">
                              <span className="flex items-center gap-1"><Calendar size={10} /> {date ? (typeof date === 'string' ? new Date(date).toLocaleDateString() : new Date(date).toLocaleDateString()) : 'Recent'}</span>
                              <span className="flex items-center gap-1 font-mono"><Target size={10} /> {quiz.score}/{quiz.total}</span>
                              {typeof quiz.avgTimeSec === 'number' && quiz.avgTimeSec > 0 && (
                                <span className="flex items-center gap-1 font-mono text-purple-500"><Timer size={10} /> {quiz.avgTimeSec}s/Q</span>
                              )}
                            </p>
                          </div>
                        </div>
                        <div className="w-8 h-8 rounded-full flex items-center justify-center bg-gray-50 dark:bg-gray-800 group-hover:bg-blue-500 group-hover:text-white transition-all shadow-sm">
                          <ChevronRight size={16} />
                        </div>
                      </motion.button>
                    );
                  })
                ) : (
                  <div className="p-20 text-center text-gray-400 italic flex flex-col items-center gap-4">
                    <Clock size={40} className="opacity-10" />
                    <p className="text-sm">No quiz history available yet.</p>
                  </div>
                )}
              </div>
            ) : (
              <div className="p-8 h-full min-h-[400px]">
                {subjectData.length >= 3 ? (
                  <div className="h-full flex flex-col">
                    <div className="flex-1 min-h-[300px]">
                      <ResponsiveContainer width="100%" height="100%">
                        <RadarChart cx="50%" cy="50%" outerRadius="80%" data={subjectData}>
                          <PolarGrid stroke="#e5e7eb" strokeOpacity={0.2} />
                          <PolarAngleAxis 
                            dataKey="name" 
                            tick={{ fill: '#94a3b8', fontSize: 10, fontWeight: 'bold' }}
                          />
                          <Radar
                            name="Mastery"
                            dataKey="value"
                            stroke="#8b5cf6"
                            fill="#8b5cf6"
                            fillOpacity={0.4}
                          />
                          <Tooltip 
                            contentStyle={{ borderRadius: '16px', border: 'none', boxShadow: '0 20px 25px -5px rgb(0 0 0 / 0.1)', fontSize: '11px' }}
                          />
                        </RadarChart>
                      </ResponsiveContainer>
                    </div>
                    <div className="mt-4 grid grid-cols-2 gap-4">
                      {subjectData.map((sub, idx) => (
                        <div key={`detail-${sub.name}-${idx}`} className="p-4 bg-gray-50 dark:bg-gray-900/30 rounded-2xl border border-gray-100 dark:border-gray-800">
                          <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-1">{sub.name}</p>
                          <div className="flex items-end justify-between">
                            <p className="text-xl font-black text-gray-900 dark:text-white">{sub.value}%</p>
                            <Sparkles size={14} className="text-yellow-400 mb-1" />
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                ) : (
                  <div className="h-full flex flex-col items-center justify-center text-center space-y-4">
                    <div className="w-20 h-20 bg-gray-50 dark:bg-gray-800 rounded-full flex items-center justify-center text-gray-200">
                      <Target size={40} />
                    </div>
                    <div>
                      <h4 className="font-black text-gray-900 dark:text-white">Collect More Data</h4>
                      <p className="text-xs text-gray-400 mt-1 max-w-[200px] mx-auto">
                        Radar analysis requires results from at least 3 different subjects. Keep learning!
                      </p>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Rewards Section */}
        <div className="bg-white dark:bg-[#1e1e1e] p-8 rounded-[2.5rem] border border-gray-200 dark:border-gray-800 shadow-sm flex flex-col">
          <div className="flex items-center justify-between mb-8">
            <h3 className="font-black flex items-center gap-2 text-xl">
              <Award size={24} className="text-yellow-500" />
              Streak Rewards
            </h3>
            <div className="px-3 py-1 bg-yellow-50 dark:bg-yellow-900/20 text-yellow-600 text-[10px] font-black rounded-full uppercase tracking-widest">
              Live Badges
            </div>
          </div>

          <div className="flex-1 space-y-6">
            {[
              { days: 7, label: 'Pioneer Badge', icon: Zap, color: 'text-orange-500', bg: 'bg-orange-50' },
              { days: 30, label: 'Devoted Scholar', icon: Heart, color: 'text-red-500', bg: 'bg-red-50' },
              { days: 100, label: 'Immortal Mind', icon: Sparkles, color: 'text-purple-500', bg: 'bg-purple-50' }
            ].map((reward) => (
              <div key={reward.days} className={`p-5 rounded-[2rem] border transition-all ${
                stats.studyStreak >= reward.days 
                  ? 'bg-white dark:bg-gray-900 border-yellow-200 dark:border-yellow-900/50 shadow-md scale-[1.02]' 
                  : 'bg-gray-50/50 dark:bg-gray-900/20 border-gray-100 dark:border-gray-800 opacity-60'
              }`}>
                <div className="flex items-center gap-4">
                  <div className={`w-14 h-14 rounded-2xl flex items-center justify-center relative ${
                    stats.studyStreak >= reward.days 
                      ? 'bg-yellow-100 dark:bg-yellow-900/30 text-yellow-600' 
                      : 'bg-gray-200 dark:bg-gray-800 text-gray-400'
                  }`}>
                    <reward.icon size={28} />
                    {stats.studyStreak >= reward.days && (
                      <motion.div 
                        initial={{ scale: 0 }}
                        animate={{ scale: 1 }}
                        className="absolute -top-1 -right-1 w-5 h-5 bg-green-500 rounded-full flex items-center justify-center text-white border-2 border-white dark:border-[#1e1e1e]"
                      >
                        <Check size={10} strokeWidth={4} />
                      </motion.div>
                    )}
                  </div>
                  <div className="flex-1">
                    <div className="flex items-center justify-between mb-1">
                      <h4 className={`font-bold text-sm ${stats.studyStreak >= reward.days ? 'text-gray-900 dark:text-white' : 'text-gray-400'}`}>{reward.label}</h4>
                      <span className="text-[10px] font-black text-gray-400">{reward.days} DAYS</span>
                    </div>
                    <div className="h-2 w-full bg-gray-100 dark:bg-gray-800 rounded-full overflow-hidden">
                      <motion.div 
                        initial={{ width: 0 }}
                        animate={{ width: `${Math.min(100, (stats.studyStreak / reward.days) * 100)}%` }}
                        className={`h-full rounded-full transition-all duration-1000 ${stats.studyStreak >= reward.days ? 'bg-yellow-500 shadow-[0_0_8px_rgba(234,179,8,0.5)]' : 'bg-gray-300'}`}
                      />
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>

          <div className="mt-8 p-5 bg-blue-50 dark:bg-blue-900/10 rounded-3xl border border-blue-100 dark:border-blue-800/30">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 bg-blue-600 rounded-2xl flex items-center justify-center text-white shadow-lg">
                <Brain size={24} />
              </div>
              <div>
                <p className="text-xs font-black text-blue-600 uppercase tracking-widest">Growth Note</p>
                <p className="text-[10px] text-gray-500 dark:text-gray-400 leading-tight font-medium">
                  Streaks build mastery. Unlock the 'Immortal Mind' badge by staying active for 100 days.
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>


      {/* Quiz Detail Modal */}
      <AnimatePresence>
        {selectedQuiz && (
          <div key={`quiz-modal-${selectedQuiz.id || 'detail'}`} className="fixed inset-0 z-[100] flex items-center justify-center p-4">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setSelectedQuiz(null)}
              className="absolute inset-0 bg-black/60 backdrop-blur-sm"
            />
            <motion.div 
              initial={{ scale: 0.9, opacity: 0, y: 20 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.9, opacity: 0, y: 20 }}
              className="relative w-full max-w-md bg-white dark:bg-[#1e1e1e] rounded-[2.5rem] shadow-2xl overflow-hidden"
            >
              <div className="p-8 text-center space-y-4">
                <div className={`w-24 h-24 mx-auto rounded-full flex items-center justify-center text-3xl font-black shadow-xl ${
                  (selectedQuiz.score / selectedQuiz.total) >= 0.8 ? 'bg-green-500 text-white shadow-green-500/20' : 
                  (selectedQuiz.score / selectedQuiz.total) >= 0.5 ? 'bg-blue-500 text-white shadow-blue-500/20' : 'bg-orange-500 text-white shadow-orange-500/20'
                }`}>
                  {Math.round((selectedQuiz.score / selectedQuiz.total) * 100)}%
                </div>
                <div>
                  <h3 className="text-2xl font-black">{selectedQuiz.subject}</h3>
                  <p className="text-gray-500 dark:text-gray-400 text-sm">Quiz Result Details</p>
                </div>
                
                <div className="grid grid-cols-2 gap-3 pt-4">
                  <div className="p-4 bg-gray-50 dark:bg-gray-900/50 rounded-2xl border border-gray-100 dark:border-gray-800">
                    <p className="text-[10px] text-gray-400 font-black uppercase tracking-widest mb-1">Correct</p>
                    <p className="text-xl font-black text-green-600">{selectedQuiz.score}</p>
                  </div>
                  <div className="p-4 bg-gray-50 dark:bg-gray-900/50 rounded-2xl border border-gray-100 dark:border-gray-800">
                    <p className="text-[10px] text-gray-400 font-black uppercase tracking-widest mb-1">Wrong</p>
                    <p className="text-xl font-black text-red-500">
                      {typeof selectedQuiz.wrongCount === 'number'
                        ? selectedQuiz.wrongCount
                        : Math.max(0, selectedQuiz.total - selectedQuiz.score)}
                    </p>
                  </div>
                  <div className="p-4 bg-gray-50 dark:bg-gray-900/50 rounded-2xl border border-gray-100 dark:border-gray-800">
                    <p className="text-[10px] text-gray-400 font-black uppercase tracking-widest mb-1">Total Time</p>
                    <p className="text-xl font-black text-purple-600">
                      {typeof selectedQuiz.timeSpentSec === 'number' ? `${selectedQuiz.timeSpentSec}s` : '--'}
                    </p>
                  </div>
                  <div className="p-4 bg-gray-50 dark:bg-gray-900/50 rounded-2xl border border-gray-100 dark:border-gray-800">
                    <p className="text-[10px] text-gray-400 font-black uppercase tracking-widest mb-1">Avg / Question</p>
                    <p className="text-xl font-black text-blue-600">
                      {typeof selectedQuiz.avgTimeSec === 'number' ? `${selectedQuiz.avgTimeSec}s` : '--'}
                    </p>
                  </div>
                </div>

                <div className="pt-6">
                  <button 
                    onClick={() => setSelectedQuiz(null)}
                    className="w-full py-4 bg-gray-900 dark:bg-white text-white dark:text-gray-900 rounded-2xl font-black shadow-xl transition-all active:scale-95"
                  >
                    Close Report
                  </button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};
