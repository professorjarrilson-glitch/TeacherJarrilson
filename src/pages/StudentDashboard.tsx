import React, { useEffect, useState } from 'react';
import { collection, query, where, onSnapshot, orderBy, getDocs } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { Activity, Progress, Message } from '../types';
import { useAuth } from '../context/AuthContext';
import { Link } from 'react-router-dom';
import { Play, CheckCircle, Clock, List, LayoutGrid, FileText, Gamepad2, GraduationCap, Trophy, Medal, Star, Timer, Target, Award, Users, Mail, MessageSquare, Send, Bell } from 'lucide-react';
import { format } from 'date-fns';
import { useBranding } from '../context/BrandingContext';
import { ArcadePlatform } from '../components/ArcadePlatform';

export function StudentDashboard() {
  const { appUser } = useAuth();
  const { theme } = useBranding();
  const [activeTab, setActiveTab] = useState<'activities' | 'arcade' | 'leaderboard' | 'messages'>('activities');
  const [activities, setActivities] = useState<Activity[]>([]);
  const [progress, setProgress] = useState<Record<string, Progress>>({});
  const [loading, setLoading] = useState(true);
  const [classInfo, setClassInfo] = useState<any>(null);

  // Class leaderboard state
  const [classmates, setClassmates] = useState<any[]>([]);
  const [classmatesProgress, setClassmatesProgress] = useState<Record<string, any>>({});
  const [classmatesLoading, setClassmatesLoading] = useState(false);
  const [rankingType, setRankingType] = useState<'overall' | 'activity'>('overall');
  const [selectedActivityId, setSelectedActivityId] = useState<string>('');

  // Student messaging states
  const [messages, setMessages] = useState<Message[]>([]);
  const [readMessageIds, setReadMessageIds] = useState<string[]>(() => {
    try {
      const stored = localStorage.getItem('read_message_ids');
      return stored ? JSON.parse(stored) : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem('read_message_ids', JSON.stringify(readMessageIds));
    } catch (err) {
      console.error(err);
    }
  }, [readMessageIds]);

  useEffect(() => {
    if (!appUser) return;
    const qMsg = query(collection(db, 'messages'), orderBy('createdAt', 'desc'));
    const unsubMsg = onSnapshot(qMsg, (snap) => {
      const data = snap.docs.map(doc => ({ id: doc.id, ...doc.data() } as Message));
      const userClassCode = appUser.classCode || '';
      const relevant = data.filter(msg => 
        (msg.type === 'individual' && msg.recipientId === appUser.id) ||
        (msg.type === 'class' && msg.recipientId === userClassCode)
      );
      setMessages(relevant);
    }, (err) => {
      console.error("Erro ao carregar mensagens:", err);
    });

    return unsubMsg;
  }, [appUser]);

  useEffect(() => {
    const code = appUser?.classCode || sessionStorage.getItem('sessionClassCode');
    if (!code) return;

    const q = query(collection(db, 'classes'), where('code', '==', code));
    const unsub = onSnapshot(q, (snap) => {
      if (!snap.empty) {
        setClassInfo(snap.docs[0].data());
      }
    });

    return unsub;
  }, [appUser]);

  useEffect(() => {
    if (!appUser) return;

    // Get all published activities
    const qAct = query(
      collection(db, 'activities'),
      where('status', '==', 'published') // Since we only show published to students
    );

    // Get user progress
    const qProg = query(
      collection(db, `users/${appUser.id}/progress`)
    );

    let unsubAct = () => {};
    let unsubProg = () => {};

    try {
      unsubAct = onSnapshot(qAct, (snap) => {
        // Unfortunately, if we sort by createdAt in firestore and filter by status, we need a composite index.
        // We will just fetch published and sort in memory for simplicity.
        const data = snap.docs.map(doc => ({ id: doc.id, ...doc.data() } as Activity));
        data.sort((a, b) => b.createdAt - a.createdAt);

        // Filter based on targeted classCodes
        const studentClassCode = appUser.classCode || sessionStorage.getItem('sessionClassCode') || '';
        const filtered = data.filter(act => {
          if (!act.classCodes || !Array.isArray(act.classCodes) || act.classCodes.length === 0) {
            return true;
          }
          return act.classCodes.includes(studentClassCode);
        });

        setActivities(filtered);
        setLoading(false);
      });

      unsubProg = onSnapshot(qProg, (snap) => {
        const progMap: Record<string, Progress> = {};
        snap.docs.forEach(doc => {
          const d = doc.data() as Progress;
          progMap[d.activityId] = d;
        });
        setProgress(progMap);
      });
    } catch (e) {
      console.error(e);
      setLoading(false);
    }
    
    return () => {
      unsubAct();
      unsubProg();
    };
  }, [appUser]);

  // Real-time classmates progress fetcher
  useEffect(() => {
    const code = appUser?.classCode || sessionStorage.getItem('sessionClassCode');
    if (!code) return;

    setClassmatesLoading(true);
    const qMates = query(collection(db, 'users'), where('classCode', '==', code), where('role', '==', 'student'));
    
    const unsubMates = onSnapshot(qMates, async (snap) => {
      const list = snap.docs.map(d => ({ id: d.id, ...d.data() }));
      setClassmates(list);
      
      const tempProg: Record<string, any> = {};
      const promises = list.map(async (mate) => {
        try {
          const pSnap = await getDocs(collection(db, `users/${mate.id}/progress`));
          pSnap.docs.forEach((d) => {
            tempProg[`${mate.id}_${d.id}`] = d.data();
          });
        } catch (err) {
          console.error("Error fetching classmate progress: ", err);
        }
      });
      
      await Promise.all(promises);
      setClassmatesProgress(tempProg);
      setClassmatesLoading(false);
    });

    return unsubMates;
  }, [appUser]);

  const formatTime = (seconds: number) => {
    if (!seconds) return '--';
    if (seconds < 60) return `${seconds}s`;
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return secs > 0 ? `${mins}m ${secs}s` : `${mins}m`;
  };

  const getOverallRanking = () => {
    return classmates.map(mate => {
      let completedCount = 0;
      let totalCorrect = 0;
      let totalTime = 0;
      let totalQuestions = 0;

      activities.forEach(act => {
        const key = `${mate.id}_${act.id}`;
        const p = classmatesProgress[key];
        if (p && p.status === 'completed') {
          completedCount += 1;
          const questionsCount = p.totalQuestionsCount !== undefined ? p.totalQuestionsCount : 10;
          const correctCount = p.correctAnswersCount !== undefined ? p.correctAnswersCount : (p.score ? Math.round((p.score * questionsCount) / 100) : 0);
          
          totalCorrect += correctCount;
          totalQuestions += questionsCount;
          totalTime += p.timeElapsed || 10;
        }
      });

      return {
        ...mate,
        completedCount,
        totalCorrect,
        totalQuestions,
        totalTime,
      };
    }).sort((a, b) => {
      if (b.totalCorrect !== a.totalCorrect) {
        return b.totalCorrect - a.totalCorrect;
      }
      const tA = a.totalTime || 999999;
      const tB = b.totalTime || 999999;
      if (tA !== tB) {
        return tA - tB;
      }
      return b.completedCount - a.completedCount;
    });
  };

  const getActivityRanking = (actId: string) => {
    if (!actId) return [];
    
    const mapped = classmates.map(mate => {
      const key = `${mate.id}_${actId}`;
      const p = classmatesProgress[key];
      if (p && p.status === 'completed') {
        const questionsCount = p.totalQuestionsCount !== undefined ? p.totalQuestionsCount : 10;
        const correctCount = p.correctAnswersCount !== undefined ? p.correctAnswersCount : (p.score ? Math.round((p.score * questionsCount) / 100) : 0);
        
        return {
          ...mate,
          completedAt: p.completedAt,
          correctAnswersCount: correctCount,
          totalQuestionsCount: questionsCount,
          timeElapsed: p.timeElapsed || 0,
          score: p.score !== undefined ? p.score : 0,
        };
      }
      return null;
    });

    const filtered: any[] = mapped.filter(Boolean);

    return filtered.sort((a, b) => {
      if (b.correctAnswersCount !== a.correctAnswersCount) {
        return b.correctAnswersCount - a.correctAnswersCount;
      }
      const tA = a.timeElapsed || 999999;
      const tB = b.timeElapsed || 999999;
      return tA - tB;
    });
  };

  useEffect(() => {
    if (activities.length > 0 && !selectedActivityId) {
      const firstGame = activities.find(a => a.type === 'game_quiz' || a.type === 'game_arcade' || a.type === 'game_match') || activities[0];
      if (firstGame && firstGame.id) {
        setSelectedActivityId(firstGame.id);
      }
    }
  }, [activities, selectedActivityId]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between w-full border-b border-slate-200 pb-5 gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Estúdio do Aluno</h1>
          <p className="text-slate-500 mt-1">Desenvolva suas habilidades lúdicas e resolva desafios de idiomas.</p>
        </div>
        {classInfo && (
          <div className="flex items-center gap-3 bg-indigo-50 border border-indigo-100 px-4 py-2 rounded-2xl w-fit">
            <div className="p-1.5 bg-indigo-600 text-white rounded-lg">
              <CheckCircle className="w-4 h-4" />
            </div>
            <div className="flex flex-col">
              <span className="text-xs text-indigo-500 font-bold tracking-wide uppercase font-sans">Turma Ativa</span>
              <span className="text-slate-800 font-bold text-sm font-sans">
                {classInfo.name} <span className="font-mono text-indigo-700 font-black">({classInfo.code})</span>
              </span>
            </div>
          </div>
        )}
      </div>

      {/* Modern Tab Control Switch for Gamified Platform */}
      <div className="flex border-b border-slate-200 gap-2">
        <button
          onClick={() => setActiveTab('activities')}
          className={`flex items-center gap-2 pb-4 px-4 text-sm font-bold transition-colors relative focus:outline-none cursor-pointer ${
            activeTab === 'activities' 
              ? `${theme.primaryText} border-b-2 ${theme.primaryBorder}` 
              : 'text-slate-400 hover:text-slate-600'
          }`}
        >
          <GraduationCap className="w-5 h-5" />
          <span>Minhas Atividades</span>
        </button>
        <button
          onClick={() => setActiveTab('arcade')}
          className={`flex items-center gap-2 pb-4 px-4 text-sm font-bold transition-colors relative focus:outline-none cursor-pointer ${
            activeTab === 'arcade' 
              ? `${theme.primaryText} border-b-2 ${theme.primaryBorder}` 
              : 'text-slate-400 hover:text-slate-600'
          }`}
        >
          <Gamepad2 className="w-5 h-5" />
          <span>Arcade de Inglês</span>
          <span className="bg-amber-400 text-slate-950 font-black text-[9px] px-1.5 py-0.5 rounded uppercase animate-pulse">NOVO</span>
        </button>
        <button
          onClick={() => setActiveTab('leaderboard')}
          className={`flex items-center gap-2 pb-4 px-4 text-sm font-bold transition-colors relative focus:outline-none cursor-pointer ${
            activeTab === 'leaderboard' 
              ? `${theme.primaryText} border-b-2 ${theme.primaryBorder}` 
              : 'text-slate-400 hover:text-slate-600'
          }`}
        >
          <Trophy className="w-5 h-5 text-amber-500" />
          <span>Ranking da Turma</span>
        </button>
        <button
          onClick={() => {
            setActiveTab('messages');
            // Mark all currently retrieved messages as read immediately
            const allIds = messages.map(m => m.id).filter(Boolean) as string[];
            setReadMessageIds(prev => Array.from(new Set([...prev, ...allIds])));
          }}
          className={`flex items-center gap-2 pb-4 px-4 text-sm font-bold transition-colors relative focus:outline-none cursor-pointer ${
            activeTab === 'messages' 
              ? `${theme.primaryText} border-b-2 ${theme.primaryBorder}` 
              : 'text-slate-400 hover:text-slate-600'
          }`}
        >
          <Mail className="w-5 h-5" />
          <span>Mensagens e Avisos</span>
          {messages.filter(m => !readMessageIds.includes(m.id || '')).length > 0 && (
            <span className="bg-red-500 text-white text-[10px] w-5 h-5 flex items-center justify-center rounded-full font-bold animate-bounce scale-90">
              {messages.filter(m => !readMessageIds.includes(m.id || '')).length}
            </span>
          )}
        </button>
      </div>

      {activeTab === 'arcade' ? (
        <ArcadePlatform />
      ) : activeTab === 'leaderboard' ? (
        <div className="space-y-6">
          <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-sm space-y-6 text-slate-900">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-slate-100 pb-6">
              <div>
                <h2 className="text-xl font-bold text-slate-800 flex items-center gap-2">
                  <Trophy className="w-6 h-6 text-amber-500 animate-bounce" />
                  <span>Leaderboard da Turma</span>
                </h2>
                <p className="text-sm text-slate-400">Classificação em tempo real baseada em acertos e velocidade.</p>
              </div>
              
              <div className="flex bg-slate-100 p-1.5 rounded-2xl border border-slate-200">
                <button
                  type="button"
                  onClick={() => setRankingType('overall')}
                  className={`flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                    rankingType === 'overall' 
                      ? `${theme.primaryBg} text-white shadow-sm` 
                      : 'text-slate-500 hover:text-slate-800'
                  }`}
                >
                  <Award className="w-4 h-4" />
                  <span>Pontuação Geral</span>
                </button>
                <button
                  type="button"
                  onClick={() => setRankingType('activity')}
                  className={`flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                    rankingType === 'activity' 
                      ? `${theme.primaryBg} text-white shadow-sm` 
                      : 'text-slate-500 hover:text-slate-800'
                  }`}
                >
                  <Target className="w-4 h-4" />
                  <span>Por Atividade</span>
                </button>
              </div>
            </div>

            {rankingType === 'activity' && (
              <div className="flex flex-col sm:flex-row gap-3 items-center bg-slate-50 p-4 rounded-2xl border border-slate-150">
                <label className="text-xs font-black uppercase text-slate-400 font-sans tracking-wide">Selecionar Atividade:</label>
                <select
                  value={selectedActivityId}
                  onChange={(e) => setSelectedActivityId(e.target.value)}
                  className="bg-white text-slate-800 font-bold text-sm border border-slate-200 p-2 px-4 rounded-xl outline-none focus:border-indigo-500 max-w-xs flex-1 cursor-pointer"
                >
                  <option value="">-- Escolha uma Atividade --</option>
                  {activities.map(act => (
                    <option key={act.id} value={act.id}>
                      {act.title}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {classmatesLoading ? (
              <div className="text-center py-12 text-slate-500 font-medium">Carregando classificações da turma...</div>
            ) : classmates.length === 0 ? (
              <div className="text-center py-12 bg-slate-50 rounded-2xl border border-slate-150 text-slate-500 font-medium">
                Nenhum colega de classe cadastrado nesta turma ainda.
              </div>
            ) : (
              (() => {
                const ranks = rankingType === 'overall' 
                  ? getOverallRanking() 
                  : getActivityRanking(selectedActivityId);

                if (ranks.length === 0) {
                  return (
                    <div className="text-center py-12 bg-slate-50 rounded-2xl border border-slate-200">
                      <Users className="w-12 h-12 text-slate-300 mx-auto mb-3" />
                      <p className="text-slate-500 font-bold">Nenhum aluno concluiu esta atividade ainda.</p>
                      <p className="text-sm text-slate-400 mt-1">Seja o primeiro a jogar e garanta o topo do ranking!</p>
                    </div>
                  );
                }

                // Split podium (top 3) and remainders
                const podium = ranks.slice(0, 3);
                const list = ranks.slice(3);

                return (
                  <div className="space-y-8">
                    {/* Podium Visualization Section */}
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-6 pt-4 items-end">
                      
                      {/* 2nd Place */}
                      {podium[1] ? (
                        <div className="bg-slate-50 border-2 border-slate-200/60 rounded-3xl p-6 text-center order-2 md:order-1 relative shadow-sm hover:translate-y-[-4px] transition-transform">
                          <span className="absolute -top-4 left-1/2 -translate-x-1/2 bg-slate-200 text-slate-700 w-8 h-8 rounded-full font-black flex items-center justify-center border-2 border-white shadow-md">
                            2
                          </span>
                          <Medal className="w-10 h-10 text-slate-400 mx-auto mb-2" />
                          <div className="font-sans font-bold text-slate-800 text-lg flex items-center justify-center gap-1.5">
                            {podium[1].name}
                            {podium[1].id === appUser?.id && (
                              <span className="bg-indigo-150 text-indigo-700 text-[10px] px-1.5 py-0.5 rounded-full font-black uppercase tracking-wide">Você</span>
                            )}
                          </div>
                          
                          {rankingType === 'overall' ? (
                            <div className="mt-3 space-y-1 bg-white p-3 rounded-2xl border border-slate-100">
                              <p className="text-xs text-slate-400 font-bold">Acertos Totais</p>
                              <p className="text-sm font-black text-slate-700 flex items-center justify-center gap-1">
                                <Star className="w-4 h-4 text-slate-400 fill-slate-400" />
                                <span>{podium[1].totalCorrect} acertos</span>
                              </p>
                              <p className="text-[10px] font-bold text-slate-400 flex items-center justify-center gap-1">
                                <Timer className="w-3 h-3" />
                                <span>Tempo: {formatTime(podium[1].totalTime)}</span>
                              </p>
                            </div>
                          ) : (
                            <div className="mt-3 space-y-1 bg-white p-3 rounded-2xl border border-slate-100">
                              <p className="text-xs text-slate-400 font-bold">Respostas Corretas</p>
                              <p className="text-sm font-black text-green-600 flex items-center justify-center gap-1">
                                <CheckCircle className="w-4 h-4" />
                                <span>{podium[1].correctAnswersCount} / {podium[1].totalQuestionsCount}</span>
                              </p>
                              <p className="text-[10px] font-bold text-slate-450 flex items-center justify-center gap-1">
                                <Timer className="w-3 h-3 text-slate-400" />
                                <span>Tempo: {formatTime(podium[1].timeElapsed)}</span>
                              </p>
                            </div>
                          )}
                        </div>
                      ) : (
                        <div className="hidden md:block order-1" />
                      )}

                      {/* 1st Place */}
                      {podium[0] && (
                        <div className="bg-amber-50/50 border-4 border-amber-400/80 rounded-3xl p-8 text-center order-1 md:order-2 relative shadow-md hover:translate-y-[-6px] transition-transform">
                          <span className="absolute -top-5 left-1/2 -translate-x-1/2 bg-amber-400 text-amber-950 w-10 h-10 rounded-full font-black flex items-center justify-center border-4 border-white shadow-lg animate-pulse">
                            1
                          </span>
                          <Trophy className="w-14 h-14 text-amber-500 fill-amber-300 mx-auto mb-3" />
                          <div className="font-sans font-black text-amber-900 text-xl flex items-center justify-center gap-1.5 font-sans">
                            {podium[0].name}
                            {podium[0].id === appUser?.id && (
                              <span className="bg-amber-200 text-amber-950 text-[10px] px-1.5 py-0.5 rounded-full font-black uppercase tracking-wide">Você</span>
                            )}
                          </div>
                          
                          {rankingType === 'overall' ? (
                            <div className="mt-4 space-y-1 bg-white p-3 rounded-2xl border-2 border-amber-200">
                              <p className="text-xs text-amber-600 font-black tracking-wide uppercase">Rei da Turma</p>
                              <p className="text-lg font-black text-amber-850 flex items-center justify-center gap-1">
                                <Star className="w-5 h-5 text-amber-500 fill-amber-500" />
                                <span>{podium[0].totalCorrect} acertos</span>
                              </p>
                              <p className="text-xs font-bold text-slate-500 flex items-center justify-center gap-1 border-t border-amber-100 pt-1.5 mt-1.5">
                                <Timer className="w-3.5 h-3.5 text-amber-500" />
                                <span>Tempo: {formatTime(podium[0].totalTime)}</span>
                              </p>
                            </div>
                          ) : (
                            <div className="mt-4 space-y-1 bg-white p-3 rounded-2xl border-2 border-amber-200">
                              <p className="text-xs text-amber-600 font-black tracking-wide uppercase font-sans">Recordista</p>
                              <p className="text-lg font-black text-amber-850 flex items-center justify-center gap-1">
                                <CheckCircle className="w-5 h-5 text-amber-500" />
                                <span>{podium[0].correctAnswersCount} / {podium[0].totalQuestionsCount}</span>
                              </p>
                              <p className="text-xs font-bold text-slate-500 flex items-center justify-center gap-1 border-t border-amber-100 pt-1.5 mt-1.5">
                                <Timer className="w-3.5 h-3.5 text-amber-500" />
                                <span>Tempo: {formatTime(podium[0].timeElapsed)}</span>
                              </p>
                            </div>
                          )}
                        </div>
                      )}

                      {/* 3rd Place */}
                      {podium[2] ? (
                        <div className="bg-slate-50 border-2 border-amber-600/30 rounded-3xl p-6 text-center order-3 relative shadow-sm hover:translate-y-[-4px] transition-transform">
                          <span className="absolute -top-4 left-1/2 -translate-x-1/2 bg-amber-600 text-white w-8 h-8 rounded-full font-black flex items-center justify-center border-2 border-white shadow-md">
                            3
                          </span>
                          <Medal className="w-10 h-10 text-amber-650 mx-auto mb-2" />
                          <div className="font-sans font-bold text-slate-800 text-lg flex items-center justify-center gap-1.5 font-sans">
                            {podium[2].name}
                            {podium[2].id === appUser?.id && (
                              <span className="bg-indigo-150 text-indigo-700 text-[10px] px-1.5 py-0.5 rounded-full font-black uppercase tracking-wide">Você</span>
                            )}
                          </div>
                          
                          {rankingType === 'overall' ? (
                            <div className="mt-3 space-y-1 bg-white p-3 rounded-2xl border border-slate-100">
                              <p className="text-xs text-slate-400 font-bold">Acertos Totais</p>
                              <p className="text-sm font-black text-slate-700 flex items-center justify-center gap-1">
                                <Star className="w-4 h-4 text-amber-650 fill-amber-550" />
                                <span>{podium[2].totalCorrect} acertos</span>
                              </p>
                              <p className="text-[10px] font-bold text-slate-400 flex items-center justify-center gap-1">
                                <Timer className="w-3 h-3" />
                                <span>Tempo: {formatTime(podium[2].totalTime)}</span>
                              </p>
                            </div>
                          ) : (
                            <div className="mt-3 space-y-1 bg-white p-3 rounded-2xl border border-slate-100">
                              <p className="text-xs text-slate-400 font-bold font-sans">Respostas Corretas</p>
                              <p className="text-sm font-black text-green-600 flex items-center justify-center gap-1">
                                <CheckCircle className="w-4 h-4" />
                                <span>{podium[2].correctAnswersCount} / {podium[2].totalQuestionsCount}</span>
                              </p>
                              <p className="text-[10px] font-bold text-slate-450 flex items-center justify-center gap-1">
                                <Timer className="w-3 h-3 text-slate-400" />
                                <span>Tempo: {formatTime(podium[2].timeElapsed)}</span>
                              </p>
                            </div>
                          )}
                        </div>
                      ) : (
                        <div className="hidden md:block order-3" />
                      )}

                    </div>

                    {/* Remainder Ranks Listing Table */}
                    {list.length > 0 && (
                      <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden mt-6">
                        <table className="w-full text-left text-sm text-slate-600">
                          <thead className="bg-slate-50 border-b border-slate-200 text-slate-800 font-bold">
                            <tr>
                              <th className="px-6 py-4 text-center w-16">Posição</th>
                              <th className="px-6 py-4">Aluno</th>
                              <th className="px-6 py-4 text-center">Acertos</th>
                              {rankingType === 'overall' && <th className="px-6 py-4 text-center">Desafios Concluidos</th>}
                              <th className="px-6 py-4 text-center">Tempo de Resposta</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100 text-slate-700">
                            {list.map((mate, index) => {
                              const rankPos = index + 4;
                              const isSelf = mate.id === appUser?.id;
                              return (
                                <tr key={mate.id} className={`hover:bg-slate-50 transition-colors ${isSelf ? 'bg-indigo-50/40 font-bold' : ''}`}>
                                  <td className="px-6 py-4 text-center font-bold text-slate-500">
                                    #{rankPos}
                                  </td>
                                  <td className="px-6 py-4 font-semibold text-slate-900 flex items-center gap-2">
                                    <span>{mate.name}</span>
                                    {isSelf && (
                                      <span className="bg-indigo-650 text-white text-[10px] font-black px-2 py-0.5 rounded-full uppercase">VOCÊ</span>
                                    )}
                                  </td>
                                  <td className="px-6 py-4 text-center text-slate-950">
                                    {rankingType === 'overall' ? (
                                      <span className="inline-flex items-center gap-1 font-bold text-slate-800">
                                        <Star className="w-4 h-4 text-amber-500 fill-amber-400" />
                                        {mate.totalCorrect} acertos
                                      </span>
                                    ) : (
                                      <span className="inline-flex items-center gap-1 font-bold text-green-700">
                                        <CheckCircle className="w-4 h-4" />
                                        {mate.correctAnswersCount} / {mate.totalQuestionsCount}
                                      </span>
                                    )}
                                  </td>
                                  {rankingType === 'overall' && (
                                    <td className="px-6 py-4 text-center font-medium">
                                      {mate.completedCount} concluídos
                                    </td>
                                  )}
                                  <td className="px-6 py-4 text-center font-bold font-mono text-slate-600">
                                    {formatTime(rankingType === 'overall' ? mate.totalTime : mate.timeElapsed)}
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                );
              })()
            )}
          </div>
        </div>
      ) : activeTab === 'messages' ? (
        <div className="space-y-6">
          <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-sm space-y-3">
            <h2 className="text-xl font-bold text-slate-800 flex items-center gap-2">
              <Mail className={`w-6 h-6 ${theme.primaryText}`} />
              <span>Avisos e Comunicados da Escola</span>
            </h2>
            <p className="text-sm text-slate-500">
              Acompanhe as instruções, avisos importantes e comunicados enviados diretamente pelos seus professores.
            </p>
          </div>

          {messages.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-3xl p-16 text-center text-slate-400 font-medium shadow-sm">
              <Bell className="w-12 h-12 mx-auto text-slate-200 mb-3 animate-pulse" />
              <p className="text-sm">Nenhum recado ou aviso de professor por enquanto!</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4">
              {messages.map((msg) => {
                const isNew = !readMessageIds.includes(msg.id || '');
                return (
                  <div 
                    key={msg.id} 
                    className={`bg-white border rounded-3xl p-6 shadow-sm transition-all relative overflow-hidden ${
                      isNew ? 'border-indigo-200 bg-indigo-50/20' : 'border-slate-200'
                    }`}
                  >
                    {isNew && (
                      <div className="absolute top-0 right-0 bg-indigo-505 text-white font-black text-[9px] px-3.5 py-1 rounded-bl-xl tracking-wider uppercase animate-pulse">
                        Novo
                      </div>
                    )}
                    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 border-b border-slate-100 pb-3 mb-4 font-sans">
                      <div>
                        <span className="font-bold text-slate-850 text-base block">{msg.title}</span>
                        <div className="flex items-center gap-1.5 mt-1 text-xs text-slate-400">
                          <Users className="w-3.5 h-3.5" />
                          <span>Professor: <span className="font-semibold text-slate-605">{msg.senderName}</span></span>
                          <span className="text-slate-300">•</span>
                          <span className={`px-2 py-0.5 rounded text-[10px] font-black uppercase ${
                            msg.type === 'class' ? 'bg-indigo-55 text-indigo-700' : 'bg-emerald-55 text-emerald-700'
                          }`}>
                            {msg.type === 'class' ? 'Geral de Turma' : 'Mensagem Particular'}
                          </span>
                        </div>
                      </div>
                      <span className="text-xs text-slate-450 font-mono mt-0.5 sm:mt-0">
                        {format(new Date(msg.createdAt), 'dd/MM/yyyy HH:mm')}
                      </span>
                    </div>

                    <p className="text-sm text-slate-600 leading-relaxed whitespace-pre-line font-sans">{msg.text}</p>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
          {loading ? (
            <div className="col-span-full text-center text-slate-500 py-12">Loading activities...</div>
          ) : activities.length === 0 ? (
            <div className="col-span-full bg-white rounded-2xl shadow-sm border border-slate-200 p-12 text-center text-slate-500">
              No activities available yet. Check back later!
            </div>
          ) : (
            activities.map(act => {
              const prog = act.id ? progress[act.id] : null;
              const isCompleted = prog?.status === 'completed';
              const isPending = !!act.dueDate && act.dueDate < Date.now() && !isCompleted;

              return (
                <div key={act.id} className="bg-white border text-slate-900 border-slate-200 rounded-2xl flex flex-col shadow-sm transition-transform hover:scale-[1.02] overflow-hidden">
                  <div className="p-6 flex-1 flex flex-col justify-between">
                    <div className="flex justify-between items-start mb-4">
                      <div className={`p-3 rounded-xl ${
                        isCompleted ? 'bg-green-50 text-green-600' : 
                        act.type === 'game_quiz' ? 'bg-indigo-50 text-indigo-600' :
                        act.type === 'game_match' ? 'bg-purple-50 text-purple-600' :
                        act.type === 'test' ? 'bg-rose-50 text-rose-600 font-sans' :
                        act.type === 'video' ? 'bg-red-50 text-red-600' :
                        act.type === 'audio' ? 'bg-amber-50 text-amber-600' :
                        'bg-emerald-50 text-emerald-600'
                      }`}>
                        {act.type === 'game_quiz' && <List className="w-6 h-6" />}
                        {act.type === 'game_match' && <LayoutGrid className="w-6 h-6" />}
                        {act.type === 'test' && <GraduationCap className="w-6 h-6" />}
                        {act.type === 'video' && <Play className="w-6 h-6" />}
                        {(act.type === 'audio' || act.type === 'exercise') && <FileText className="w-6 h-6" />}
                      </div>
                      
                      {isCompleted ? (
                        <span className="inline-flex items-center space-x-1 text-green-700 bg-green-100 px-3 py-1 rounded-full text-xs font-bold tracking-wide">
                          <CheckCircle className="w-3.5 h-3.5" />
                          <span>DONE</span>
                        </span>
                      ) : isPending ? (
                        <span className="inline-flex items-center space-x-1 text-red-700 bg-red-100 px-3 py-1 rounded-full text-xs font-bold tracking-wide uppercase">
                          <Clock className="w-3.5 h-3.5" />
                          <span>OVERDUE</span>
                        </span>
                      ) : act.dueDate ? (
                        <span className="inline-flex items-center space-x-1 text-slate-500 bg-slate-100 px-3 py-1 rounded-full text-xs font-bold tracking-wide uppercase">
                          <span>DUE LATER</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center space-x-1 text-indigo-700 bg-indigo-100 px-3 py-1 rounded-full text-xs font-bold tracking-wide uppercase">
                          <span>ACTIVE</span>
                        </span>
                      )}
                    </div>
                    
                    <div>
                      <h3 className="font-bold text-lg text-slate-800 mb-2">{act.title}</h3>
                      <p className="text-sm text-slate-500 line-clamp-2 mb-4">{act.description}</p>
                      
                      {act.dueDate && (
                        <div className={`text-xs font-bold flex items-center gap-1.5 ${isPending ? 'text-red-500' : 'text-slate-400'}`}>
                          <CalendarIcon className="w-4 h-4" />
                          Due: {format(new Date(act.dueDate), 'MMM d, yyyy')}
                        </div>
                      )}
                    </div>
                  </div>
                  
                  <div className="p-4 border-t border-slate-100 bg-slate-50 mt-auto">
                    <Link
                      to={`/activity/${act.id}`}
                      className={`w-full flex items-center justify-center space-x-2 py-3 px-4 rounded-xl font-bold transition-all ${
                        isCompleted 
                          ? 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-100' 
                          : 'bg-indigo-600 text-white hover:bg-indigo-700 hover:shadow-md'
                      }`}
                    >
                      {isCompleted ? (
                        <>
                          <span>Review Again</span>
                        </>
                      ) : (
                        <>
                          <Play className="w-4 h-4 fill-current" />
                          <span>Start</span>
                        </>
                      )}
                    </Link>
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}
    </div>
  );
}

function CalendarIcon(props: any) {
  return (
    <svg {...props} xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect width="18" height="18" x="3" y="4" rx="2" ry="2"/>
      <line x1="16" x2="16" y1="2" y2="6"/>
      <line x1="8" x2="8" y1="2" y2="6"/>
      <line x1="3" x2="21" y1="10" y2="10"/>
    </svg>
  );
}
