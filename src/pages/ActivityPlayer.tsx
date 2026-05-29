import React, { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { doc, getDoc, setDoc } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { useAuth } from '../context/AuthContext';
import { Activity, Progress } from '../types';
import { ArrowLeft, CheckCircle, PlayCircle } from 'lucide-react';
import { handleFirestoreError, OperationType } from '../lib/utils';
import Confetti from 'react-confetti';
import { useBranding } from '../context/BrandingContext';

export function ActivityPlayer() {
  const { theme } = useBranding();
  const { id } = useParams();
  const navigate = useNavigate();
  const { appUser } = useAuth();
  
  const [activity, setActivity] = useState<Activity | null>(null);
  const [loading, setLoading] = useState(true);
  const [completed, setCompleted] = useState(false);
  const [showConfetti, setShowConfetti] = useState(false);
  const [startTime] = useState<number>(Date.now());

  // Quiz game state
  const [quizQuestions, setQuizQuestions] = useState<{q: string, a: string, options?: string[]}[]>([]);
  const [currentQ, setCurrentQ] = useState(0);
  const [answerInput, setAnswerInput] = useState('');
  const [feedback, setFeedback] = useState<string | null>(null);
  const [studentAnswers, setStudentAnswers] = useState<{q: string, given: string, correct: boolean}[]>([]);

  // Arcade game state
  const [arcadeConfig, setArcadeConfig] = useState<{template: string, levels: {q: string, a: string, location: string, options?: string[]}[]}>({template: 'pacman', levels: []});
  const [arcadeLevel, setArcadeLevel] = useState(0);

  // Test states
  const [testQuestions, setTestQuestions] = useState<{ type: 'words_order' | 'multiple_choice' | 'text_input'; question: string; points: number; options?: string[]; correctAnswer: string }[]>([]);
  const [currentTestQ, setCurrentTestQ] = useState(0);
  const [testAnswerInput, setTestAnswerInput] = useState('');
  const [selectedWords, setSelectedWords] = useState<string[]>([]);
  const [shuffledWords, setShuffledWords] = useState<{ id: number; text: string; used: boolean }[]>([]);
  const [testStudentAnswers, setTestStudentAnswers] = useState<{ q: string; given: string; correct: boolean; pointsEarned: number; pointsPossible: number }[]>([]);

  useEffect(() => {
    if (!id || !appUser) return;

    const fetchAct = async () => {
      try {
        if (id === 'preview') {
          const data = sessionStorage.getItem('preview_activity');
          if (data) {
            const act = JSON.parse(data) as Activity;
            setActivity({ id, ...act });
            if (act.type === 'game_quiz' && act.contentData) {
              try { setQuizQuestions(JSON.parse(act.contentData)); } catch(e){}
            } else if (act.type === 'game_arcade' && act.contentData) {
              try { setArcadeConfig(JSON.parse(act.contentData)); } catch(e){}
            } else if (act.type === 'test' && act.contentData) {
              try { setTestQuestions(JSON.parse(act.contentData)); } catch(e){}
            }
          }
          setLoading(false);
          return;
        }

        const snap = await getDoc(doc(db, 'activities', id));
        if (snap.exists()) {
          const act = snap.data() as Activity;
          
          if (appUser.role === 'student' && act.classCodes && Array.isArray(act.classCodes) && act.classCodes.length > 0) {
            const studentClassCode = appUser.classCode || sessionStorage.getItem('sessionClassCode') || '';
            if (!act.classCodes.includes(studentClassCode)) {
              alert('Você não tem permissão para acessar esta atividade!');
              navigate('/');
              return;
            }
          }

          setActivity({ id, ...act });
          
          if (act.type === 'game_quiz' && act.contentData) {
            try {
              setQuizQuestions(JSON.parse(act.contentData));
            } catch (e) {}
          } else if (act.type === 'game_arcade' && act.contentData) {
            try {
              setArcadeConfig(JSON.parse(act.contentData));
            } catch (e) {}
          } else if (act.type === 'test' && act.contentData) {
            try {
              setTestQuestions(JSON.parse(act.contentData));
            } catch (e) {}
          }
        }
        
        if (appUser.role === 'student') {
          const progSnap = await getDoc(doc(db, `users/${appUser.id}/progress/${id}`));
          let currentProg: Partial<Progress> = { status: 'pending' };
          
          if (progSnap.exists()) {
            currentProg = progSnap.data() as Progress;
            if (currentProg.status === 'completed') {
              setCompleted(true);
              if (currentProg.answers) {
                try {
                  const parsed = JSON.parse(currentProg.answers);
                  setTestStudentAnswers(parsed);
                } catch (e) {}
              }
            }
          } else {
            // init progress
            await setDoc(doc(db, `users/${appUser.id}/progress/${id}`), {
              studentId: appUser.id,
              activityId: id,
              status: 'pending',
              lastAccessed: Date.now()
            });
          }
        }
        setLoading(false);
      } catch (err) {
        console.error(err);
        setLoading(false);
      }
    };
    fetchAct();
  }, [id, appUser]);

  const markCompleted = async (finalAnswers?: any[]) => {
    if (!completed) {
      if (id !== 'preview' && appUser?.role === 'student' && id) {
        try {
          const timeElapsed = Math.max(1, Math.floor((Date.now() - startTime) / 1000));
          const payload: any = {
            studentId: appUser.id,
            activityId: id,
            status: 'completed',
            completedAt: Date.now(),
            lastAccessed: Date.now(),
            timeElapsed: timeElapsed,
          };
          if (finalAnswers && finalAnswers.length > 0) {
            payload.answers = JSON.stringify(finalAnswers);
            const correctCount = finalAnswers.filter(ans => ans.correct).length;
            payload.correctAnswersCount = correctCount;
            payload.totalQuestionsCount = finalAnswers.length;
            
            const totalPointsEarned = finalAnswers.reduce((sum, ans) => sum + (ans.pointsEarned !== undefined ? ans.pointsEarned : (ans.correct ? 1 : 0)), 0);
            const totalPointsPossible = finalAnswers.reduce((sum, ans) => sum + (ans.pointsPossible !== undefined ? ans.pointsPossible : 1), 0);
            payload.score = totalPointsPossible > 0 ? Math.round((totalPointsEarned / totalPointsPossible) * 100) : Math.round((correctCount / finalAnswers.length) * 100);
          } else {
            payload.correctAnswersCount = 1;
            payload.totalQuestionsCount = 1;
            payload.score = 100;
          }
          await setDoc(doc(db, `users/${appUser.id}/progress/${id}`), payload, { merge: true });
        } catch (err) {
          console.error(err);
        }
      }
      // Update local state for both teachers and students so they can see the end screen
      setCompleted(true);
      setShowConfetti(true);
      setTimeout(() => setShowConfetti(false), 5000);
    }
  };

  const handleArcadeSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const correct = arcadeConfig.levels[arcadeLevel].a.toLowerCase().trim();
    const given = answerInput.toLowerCase().trim();
    const isCorrect = given === correct;
    
    const newAnswer = { q: arcadeConfig.levels[arcadeLevel].q, given: answerInput, correct: isCorrect };
    const nextAnswers = [...studentAnswers, newAnswer];
    setStudentAnswers(nextAnswers);

    if (isCorrect) {
      setFeedback('correct');
      setTimeout(() => {
        setFeedback(null);
        setAnswerInput('');
        if (arcadeLevel + 1 < arcadeConfig.levels.length) {
          setArcadeLevel(arcadeLevel + 1);
        } else {
          markCompleted(nextAnswers);
        }
      }, 1000);
    } else {
      setFeedback('incorrect');
      setTimeout(() => setFeedback(null), 1500);
    }
  };
  const handleQuizSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const correct = quizQuestions[currentQ].a.toLowerCase().trim();
    const given = answerInput.toLowerCase().trim();
    const isCorrect = given === correct;
    
    // We record the current attempt
    const newAnswer = { q: quizQuestions[currentQ].q, given: answerInput, correct: isCorrect };
    const nextAnswers = [...studentAnswers, newAnswer];
    setStudentAnswers(nextAnswers);

    if (isCorrect) {
      setFeedback('correct');
      setTimeout(() => {
        setFeedback(null);
        setAnswerInput('');
        if (currentQ + 1 < quizQuestions.length) {
          setCurrentQ(currentQ + 1);
        } else {
          markCompleted(nextAnswers);
        }
      }, 1000);
    } else {
      setFeedback('incorrect');
      setTimeout(() => setFeedback(null), 1500);
    }
  };

  // Helper effects for formatting shuffled words for Option 1: "Put words in order"
  useEffect(() => {
    if (activity?.type === 'test' && testQuestions.length > 0) {
      const q = testQuestions[currentTestQ];
      if (q && q.type === 'words_order') {
        const words = (q.correctAnswer || '').trim().split(/\s+/).filter(Boolean);
        // Shuffle words dynamically
        const items = words.map((w, idx) => ({ id: idx, text: w, used: false }));
        for (let i = items.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1));
          [items[i], items[j]] = [items[j], items[i]];
        }
        setShuffledWords(items);
        setSelectedWords([]);
        setTestAnswerInput('');
      } else {
        setSelectedWords([]);
        setShuffledWords([]);
        setTestAnswerInput('');
      }
    }
  }, [activity, testQuestions, currentTestQ]);

  // Push actual combined string answer for words order
  useEffect(() => {
    if (activity?.type === 'test' && testQuestions[currentTestQ]?.type === 'words_order') {
      setTestAnswerInput(selectedWords.join(' '));
    }
  }, [selectedWords, activity, testQuestions, currentTestQ]);

  const handleSelectWord = (wordObj: { id: number; text: string; used: boolean }) => {
    if (feedback) return;
    setShuffledWords(shuffledWords.map(w => w.id === wordObj.id ? { ...w, used: true } : w));
    setSelectedWords([...selectedWords, wordObj.text]);
  };

  const handleRemoveWord = (wordText: string, indexInSelection: number) => {
    if (feedback) return;
    const newSelected = selectedWords.filter((_, idx) => idx !== indexInSelection);
    setSelectedWords(newSelected);
    let found = false;
    const nextShuffled = shuffledWords.map(w => {
      if (!found && w.text === wordText && w.used) {
        found = true;
        return { ...w, used: false };
      }
      return w;
    });
    setShuffledWords(nextShuffled);
  };

  const handleTestSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activity) return;

    const currQ = testQuestions[currentTestQ];
    if (!currQ) return;

    let isCorrect = false;
    const given = testAnswerInput.trim();
    const correct = (currQ.correctAnswer || '').trim();

    if (currQ.type === 'words_order' || currQ.type === 'text_input') {
      const cleanWord = (s: string) => s.toLowerCase().replace(/[.,\/#!$%\^&\*;:{}=\-_`~()?]/g, "").replace(/\s+/g, " ").trim();
      isCorrect = cleanWord(given) === cleanWord(correct);
    } else {
      isCorrect = given.toLowerCase() === correct.toLowerCase();
    }

    const pointsEarned = isCorrect ? currQ.points : 0;
    const pointsPossible = currQ.points;

    const newAnswer = {
      q: currQ.question,
      given: given,
      correct: isCorrect,
      pointsEarned,
      pointsPossible
    };

    const nextAnswers = [...testStudentAnswers, newAnswer];
    setTestStudentAnswers(nextAnswers);

    if (isCorrect) {
      setFeedback('correct');
    } else {
      setFeedback('incorrect');
    }

    setTimeout(() => {
      setFeedback(null);
      setTestAnswerInput('');
      if (currentTestQ + 1 < testQuestions.length) {
        setCurrentTestQ(currentTestQ + 1);
      } else {
        markCompleted(nextAnswers);
      }
    }, 2000);
  };

  if (loading) return <div className="text-center p-12 text-slate-500">Loading activity...</div>;
  if (!activity) return <div className="text-center p-12 text-slate-500">Activity not found.</div>;

  return (
    <div className="max-w-5xl mx-auto space-y-6 font-sans">
      {showConfetti && <Confetti recycle={false} numberOfPieces={500} />}
      <div className="flex items-center space-x-4 mb-8">
        <button onClick={() => navigate(-1)} className="p-3 bg-white rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-500 shadow-sm transition-colors">
          <ArrowLeft className="w-5 h-5" />
        </button>
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-3xl font-bold text-slate-900 tracking-tight">{activity.title}</h1>
            {appUser?.role === 'teacher' && (
              <span className="bg-indigo-100 text-indigo-700 text-xs font-bold px-3 py-1 rounded-full uppercase tracking-wider">Preview Mode</span>
            )}
          </div>
          <p className="text-slate-500 mt-1 font-medium">{activity.description}</p>
        </div>
      </div>

      <div className="bg-white text-slate-900 rounded-3xl shadow-sm border border-slate-200 overflow-hidden min-h-[500px] flex flex-col">
        {activity.type === 'video' && activity.contentUrl && (
          <div className="flex-1 p-8 flex flex-col">
             <div className="relative w-full pb-[56.25%] bg-slate-900 rounded-2xl overflow-hidden mb-8 shadow-inner">
               <iframe 
                 className="absolute top-0 left-0 w-full h-full"
                 src={activity.contentUrl.replace('watch?v=', 'embed/')} 
                 title="Video Player"
                 allowFullScreen
               ></iframe>
             </div>
             {!completed && appUser?.role === 'student' && (
               <button onClick={markCompleted} className="mx-auto bg-indigo-600 text-white px-8 py-3.5 rounded-xl font-bold text-lg hover:bg-indigo-700 transition-transform hover:scale-[1.02] shadow-md">
                 Mark as Watched
               </button>
             )}
          </div>
        )}

        {activity.type === 'game_quiz' && (
          <div className="flex-1 p-8 flex flex-col items-center justify-center bg-slate-50/50">
            {completed ? (
              <div className="text-center space-y-4 max-w-sm">
                <div className="inline-flex items-center justify-center w-24 h-24 bg-green-100 rounded-3xl text-green-600 mb-4 shadow-sm">
                  <CheckCircle className="w-12 h-12" />
                </div>
                <h2 className="text-3xl font-black text-slate-900 tracking-tight">Quiz Completed!</h2>
                <p className="text-slate-500 font-medium text-lg">Great job finishing this activity. Keep up the good work!</p>
              </div>
            ) : (
              <div className="w-full max-w-lg bg-white p-10 rounded-3xl shadow-xl border border-slate-100 relative overflow-hidden">
                <div className="absolute top-0 left-0 w-full h-2 bg-slate-100">
                  <div className="h-full bg-indigo-600 transition-all duration-300 rounded-r-full" style={{ width: `${(currentQ / quizQuestions.length) * 100}%` }}></div>
                </div>
                
                <div className="text-xs font-bold text-indigo-600 mb-6 uppercase tracking-widest bg-indigo-50 inline-block px-3 py-1 rounded-lg">
                  Question {currentQ + 1} of {quizQuestions.length}
                </div>
                
                <h3 className="text-2xl font-bold text-slate-900 mb-8 leading-snug">{quizQuestions[currentQ]?.q}</h3>
                
                {quizQuestions[currentQ]?.options && quizQuestions[currentQ].options!.length > 0 ? (
                  // Multiple choice selection
                  <div className="space-y-6 w-full mb-6">
                    <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2 font-sans">Selecione uma alternativa:</p>
                    <div className="grid grid-cols-1 gap-3 w-full font-sans text-slate-900">
                      {quizQuestions[currentQ].options!.map((option, idx) => {
                        const isSelected = answerInput === option;
                        const isCorrect = option === quizQuestions[currentQ].a;
                        
                        let btnStyle = "border-slate-200 bg-white text-slate-800 hover:border-slate-300 hover:bg-slate-50";
                        let labelStyle = "bg-slate-100 text-slate-600";
                        
                        if (feedback) {
                          if (isCorrect) {
                            btnStyle = "border-green-500 bg-green-50 text-green-800 font-bold";
                            labelStyle = "bg-green-500 text-white";
                          } else if (isSelected && !isCorrect) {
                            btnStyle = "border-red-500 bg-red-50 text-red-800";
                            labelStyle = "bg-red-500 text-white";
                          } else {
                            btnStyle = "border-slate-200 bg-white text-slate-400 opacity-60";
                            labelStyle = "bg-slate-100 text-slate-400";
                          }
                        } else if (isSelected) {
                          btnStyle = "border-2 text-slate-950 bg-slate-50/50";
                          labelStyle = "text-white";
                        }
                        
                        return (
                          <button
                            key={idx}
                            type="button"
                            disabled={!!feedback}
                            onClick={() => setAnswerInput(option)}
                            className={`flex items-center gap-4 p-4 rounded-2xl border transition-all text-left font-medium cursor-pointer shadow-sm relative overflow-hidden ${btnStyle}`}
                            style={!feedback && isSelected ? {
                              borderColor: `var(--color-${theme?.activeColorName || 'indigo'}-600)`,
                              borderWidth: '2px',
                              backgroundColor: `var(--color-${theme?.activeColorName || 'indigo'}-50)`
                            } : {}}
                          >
                            <span 
                              className={`w-8 h-8 rounded-xl font-bold flex items-center justify-center flex-shrink-0 transition-colors ${labelStyle}`}
                              style={!feedback && isSelected ? {
                                backgroundColor: `var(--color-${theme?.activeColorName || 'indigo'}-600)`,
                              } : {}}
                            >
                              {String.fromCharCode(65 + idx)}
                            </span>
                            <span className="text-base flex-1">{option}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ) : (
                  // Open-ended input
                  <input
                    type="text"
                    value={answerInput}
                    onChange={e => setAnswerInput(e.target.value)}
                    className={`w-full text-center text-xl p-4 border-2 rounded-xl outline-none transition-colors font-medium shadow-sm mb-6 ${
                      feedback === 'correct' ? 'border-green-500 bg-green-50 text-green-700' :
                      feedback === 'incorrect' ? 'border-red-500 bg-red-50 text-red-700' :
                      'border-slate-200 focus:border-indigo-500 bg-slate-50 focus:bg-white'
                    }`}
                    placeholder="Escreva sua resposta..."
                    disabled={!!feedback}
                    autoFocus
                  />
                )}

                <form onSubmit={handleQuizSubmit} className="w-full">
                  <button 
                    type="submit" 
                    disabled={!answerInput.trim() || !!feedback}
                    className={`w-full text-white font-black text-lg py-4 rounded-xl transition shadow-md hover:-translate-y-0.5 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${theme.primaryBg} ${theme.primaryHoverBg}`}
                  >
                    Check Answer
                  </button>
                </form>
              </div>
            )}
          </div>
        )}

        {activity.type === 'game_arcade' && (
          <div className="flex-1 p-8 flex flex-col items-center justify-center bg-slate-900 border-[8px] border-slate-800 rounded-2xl relative overflow-hidden">
            {completed ? (
              <div className="text-center space-y-4 max-w-sm relative z-10 p-8 bg-slate-800/80 rounded-3xl border border-slate-700 backdrop-blur">
                <div className="inline-flex items-center justify-center w-24 h-24 bg-yellow-400 rounded-3xl text-yellow-900 mb-4 shadow-sm">
                  <CheckCircle className="w-12 h-12" />
                </div>
                <h2 className="text-3xl font-black text-white tracking-tight uppercase">Game Beaten!</h2>
                <p className="text-slate-300 font-medium text-lg">You cleared all levels successfully!</p>
              </div>
            ) : (
              <div className="w-full max-w-2xl bg-slate-800 p-8 rounded-3xl shadow-2xl border-4 border-slate-700 relative overflow-hidden z-10 text-white">
                <div className="absolute top-0 left-0 w-full h-3 bg-slate-900">
                  <div className="h-full bg-yellow-400 transition-all duration-300" style={{ width: `${(arcadeLevel / (arcadeConfig.levels.length || 1)) * 100}%` }}></div>
                </div>
                
                <div className="flex justify-between items-center mb-8">
                  <div className="text-sm font-bold text-yellow-400 uppercase tracking-widest bg-yellow-400/10 px-4 py-2 rounded-xl border border-yellow-400/20">
                    {arcadeConfig.template.toUpperCase()} MODE
                  </div>
                  <div className="text-sm font-bold text-slate-300 uppercase tracking-widest bg-slate-900 px-4 py-2 rounded-xl border border-slate-700">
                    {arcadeConfig.levels[arcadeLevel]?.location}
                  </div>
                </div>
                
                <div className="bg-slate-900 p-8 rounded-2xl border-2 border-slate-700 mb-8 min-h-[120px] flex items-center justify-center text-center">
                  <h3 className="text-2xl font-bold text-white leading-snug">{arcadeConfig.levels[arcadeLevel]?.q}</h3>
                </div>
                
                {arcadeConfig.levels[arcadeLevel]?.options && arcadeConfig.levels[arcadeLevel].options!.length > 0 ? (
                  // Arcade Multiple Choice options
                  <div className="space-y-4 w-full mb-6 text-left">
                    <p className="text-xs font-bold text-yellow-400 uppercase tracking-widest mb-2 font-mono">CHOOSE THE RIGHT OPTION:</p>
                    <div className="grid grid-cols-1 gap-3 w-full font-sans">
                      {arcadeConfig.levels[arcadeLevel].options!.map((option, idx) => {
                        const isSelected = answerInput === option;
                        const isCorrect = option === arcadeConfig.levels[arcadeLevel].a;
                        
                        let btnStyle = "border-slate-700 bg-slate-900 text-slate-300 hover:border-slate-600 hover:bg-slate-800/80";
                        let labelStyle = "bg-slate-800 text-slate-400 font-mono";
                        
                        if (feedback) {
                          if (isCorrect) {
                            btnStyle = "border-green-500 bg-green-950/40 text-green-400 font-bold";
                            labelStyle = "bg-green-500 text-slate-950";
                          } else if (isSelected && !isCorrect) {
                            btnStyle = "border-red-500 bg-red-950/40 text-red-400";
                            labelStyle = "bg-red-500 text-white";
                          } else {
                            btnStyle = "border-slate-800 bg-slate-900/60 text-slate-600 opacity-50";
                            labelStyle = "bg-slate-900 text-slate-700";
                          }
                        } else if (isSelected) {
                          btnStyle = "border-yellow-400 bg-yellow-400/10 text-yellow-300 font-bold";
                          labelStyle = "bg-yellow-400 text-slate-950";
                        }
                        
                        return (
                          <button
                            key={idx}
                            type="button"
                            disabled={!!feedback}
                            onClick={() => setAnswerInput(option)}
                            className={`flex items-center gap-4 p-4 rounded-2xl border-2 transition-all text-left font-semibold cursor-pointer shadow-lg outline-none ${btnStyle}`}
                          >
                            <span className={`w-8 h-8 rounded-xl font-bold flex items-center justify-center flex-shrink-0 transition-all ${labelStyle}`}>
                              {String.fromCharCode(65 + idx)}
                            </span>
                            <span className="text-lg flex-1">{option}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ) : (
                  // Arcade text answers field
                  <input
                    type="text"
                    value={answerInput}
                    onChange={e => setAnswerInput(e.target.value)}
                    className={`w-full text-center text-2xl p-5 border-4 rounded-2xl outline-none transition-colors font-bold shadow-inner mb-6 ${
                      feedback === 'correct' ? 'border-green-500 bg-green-500/20 text-green-400' :
                      feedback === 'incorrect' ? 'border-red-500 bg-red-500/20 text-red-400' :
                      'border-slate-600 focus:border-yellow-400 bg-slate-900 text-white'
                    }`}
                    placeholder="ENTER ANSWER"
                    disabled={!!feedback}
                    autoFocus
                  />
                )}

                <form onSubmit={handleArcadeSubmit} className="w-full">
                  <button 
                    type="submit" 
                    disabled={!answerInput.trim() || !!feedback}
                    className="w-full bg-yellow-400 text-slate-900 font-black text-xl py-5 rounded-2xl hover:bg-yellow-300 transition shadow-lg hover:-translate-y-1 uppercase tracking-widest border-b-4 border-yellow-600 active:translate-y-0 active:border-b-0 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                  >
                    Attack Level
                  </button>
                </form>
              </div>
            )}
            
            {/* Background elements for arcade feel */}
            <div className="absolute inset-0 opacity-10 pointer-events-none" style={{ backgroundImage: 'radial-gradient(#475569 2px, transparent 2px)', backgroundSize: '30px 30px' }}></div>
          </div>
        )}

        {activity.type === 'test' && (
          <div className="flex-1 p-8 flex flex-col items-center justify-center bg-slate-50/50 font-sans">
            {completed ? (
              <div className="text-center space-y-6 w-full max-w-lg bg-white p-8 rounded-3xl shadow-xl border border-slate-100 font-sans">
                <div className="inline-flex items-center justify-center w-24 h-24 bg-green-100 rounded-3xl text-green-600 mb-4 shadow-sm">
                  <CheckCircle className="w-12 h-12" />
                </div>
                <h2 className="text-3xl font-black text-slate-900 tracking-tight">Teste Concluído!</h2>
                <p className="text-slate-500 font-medium text-lg">Parabéns por responder a todas as perguntas do teste avaliativo!</p>
                
                {(() => {
                  const finalAnswersToDisplay = testStudentAnswers.length > 0 
                    ? testStudentAnswers 
                    : [];
                  
                  const totalEarned = finalAnswersToDisplay.reduce((sum, a) => sum + a.pointsEarned, 0);
                  const totalMax = finalAnswersToDisplay.reduce((sum, a) => sum + a.pointsPossible, 0);
                  const percentage = totalMax > 0 ? Math.round((totalEarned / totalMax) * 100) : 0;

                  return (
                    <div className="space-y-4 border-t border-slate-100 pt-6 text-left w-full font-sans">
                      <div className="flex justify-between items-center bg-slate-50 p-4 rounded-xl border border-slate-100">
                        <span className="text-slate-600 font-bold text-sm">Sua Nota Geral:</span>
                        <span className="text-xl font-extrabold text-indigo-600">{percentage}% ({totalEarned} / {totalMax} pts)</span>
                      </div>

                      {finalAnswersToDisplay.length > 0 && (
                        <div className="space-y-2.5">
                          <h4 className="text-xs font-black text-slate-400 uppercase tracking-wider">Histórico de Questões</h4>
                          <div className="max-h-48 overflow-y-auto space-y-2 pr-1">
                            {finalAnswersToDisplay.map((a, idx) => (
                              <div key={idx} className="flex items-start gap-2.5 p-3 rounded-xl border text-xs bg-slate-50/30">
                                {a.correct ? (
                                  <span className="px-2 py-0.5 rounded-lg bg-green-100 text-green-800 font-bold flex-shrink-0 font-sans">Correta</span>
                                ) : (
                                  <span className="px-2 py-0.5 rounded-lg bg-red-100 text-red-800 font-bold flex-shrink-0 font-sans">Incorreta</span>
                                )}
                                <div className="flex-1 font-sans">
                                  <p className="font-bold text-slate-800">{a.q}</p>
                                  <p className="text-slate-400 mt-0.5">Sua resposta: <span className="text-slate-600 font-semibold italic">"{a.given || '--'}"</span> ({a.pointsEarned} / {a.pointsPossible} pts)</p>
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })()}

                <button 
                  onClick={() => navigate('/student')} 
                  className={`w-full text-white font-black text-sm py-3.5 rounded-xl transition shadow-md hover:-translate-y-0.5 cursor-pointer ${theme?.primaryBg || 'bg-indigo-600'} ${theme?.primaryHoverBg || 'bg-indigo-700'}`}
                >
                  Voltar para Painel de Estudante
                </button>
              </div>
            ) : (
              <div className="w-full max-w-xl bg-white p-8 sm:p-10 rounded-3xl shadow-xl border border-slate-100 relative overflow-hidden font-sans">
                <div className="absolute top-0 left-0 w-full h-2 bg-slate-100">
                  <div className="h-full bg-indigo-600 transition-all duration-300 rounded-r-full" style={{ width: `${(currentTestQ / testQuestions.length) * 100}%` }}></div>
                </div>
                
                <div className="flex justify-between items-center mb-6">
                  <div className="text-xs font-bold text-indigo-600 uppercase tracking-widest bg-indigo-50 inline-block px-3 py-1 rounded-lg">
                    Questão {currentTestQ + 1} de {testQuestions.length}
                  </div>
                  <div className="text-xs font-bold text-amber-600 uppercase tracking-widest bg-amber-50 inline-block px-3 py-1 rounded-lg">
                    ★ {testQuestions[currentTestQ]?.points} Pontos
                  </div>
                </div>
                
                <h3 className="text-xl sm:text-2xl font-black text-slate-900 mb-6 leading-snug">
                  {testQuestions[currentTestQ]?.question || 'Questão sem enunciado'}
                </h3>
                
                {testQuestions[currentTestQ]?.type === 'words_order' && (
                  <div className="space-y-6 w-full mb-6 text-slate-900 font-sans">
                    <div className="space-y-2">
                      <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Sua Resposta Ordenada:</p>
                      <div className="min-h-[70px] w-full p-4 border-2 border-dashed border-slate-200 rounded-2xl flex flex-wrap gap-2.5 items-center bg-slate-50/50">
                        {selectedWords.length === 0 ? (
                          <span className="text-xs text-slate-400 italic font-sans animate-pulse">Clique nas palavras transparentes abaixo para colocá-las em ordem...</span>
                        ) : (
                          selectedWords.map((word, idx) => (
                            <button
                              key={idx}
                              type="button"
                              disabled={!!feedback}
                              onClick={() => handleRemoveWord(word, idx)}
                              className="px-3.5 py-2 font-black text-sm text-indigo-700 rounded-xl transition-all cursor-pointer shadow-sm hover:scale-[1.03] outline-none"
                              style={{ backgroundColor: 'rgba(99, 102, 241, 0.15)', border: '1px solid rgba(99, 102, 241, 0.25)' }}
                            >
                              {word}
                            </button>
                          ))
                        )}
                      </div>
                    </div>

                    <div className="space-y-2">
                      <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Palavras Disponíveis:</p>
                      <div className="flex flex-wrap gap-2.5 p-4 bg-slate-105/50 rounded-2xl border border-slate-105" style={{ backgroundColor: '#f8fafc', borderColor: '#e2e8f0' }}>
                        {shuffledWords.map((wordObj) => {
                          return (
                            <button
                              key={wordObj.id}
                              type="button"
                              disabled={wordObj.used || !!feedback}
                              onClick={() => handleSelectWord(wordObj)}
                              className={`px-3.5 py-2 font-black text-sm rounded-xl transition-all shadow-sm outline-none`}
                              style={wordObj.used 
                                ? { backgroundColor: '#f1f5f9', color: '#94a3b8', border: '1px solid #e2e8f0', cursor: 'not-allowed', opacity: 0.4 }
                                : { backgroundColor: 'rgba(16, 185, 129, 0.12)', border: '1px solid rgba(16, 185, 129, 0.25)', color: '#065f46', cursor: 'pointer' }
                              }
                            >
                              {wordObj.text}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {feedback && (
                      <div className="mt-4 text-center font-sans">
                        {feedback === 'correct' ? (
                          <span className="inline-block text-sm font-bold text-green-600 bg-green-50 px-4 py-2 rounded-xl border border-green-200">✨ Resposta correta! (+{testQuestions[currentTestQ]?.points} pts)</span>
                        ) : (
                          <div className="space-y-1">
                            <span className="inline-block text-sm font-bold text-red-600 bg-red-50 px-4 py-2 rounded-xl border border-red-200">❌ Resposta incorreta</span>
                            <p className="text-xs text-slate-400">Resposta esperada: <span className="font-bold text-indigo-600">"{testQuestions[currentTestQ]?.correctAnswer}"</span></p>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )}

                {testQuestions[currentTestQ]?.type === 'multiple_choice' && (
                  <div className="space-y-4 w-full mb-6 font-sans">
                    <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Selecione uma alternativa:</p>
                    <div className="grid grid-cols-1 gap-3 w-full text-slate-900 font-sans">
                      {testQuestions[currentTestQ].options!.map((option, idx) => {
                        const isSelected = testAnswerInput === option;
                        const isCorrect = option === testQuestions[currentTestQ].correctAnswer;
                        
                        let btnStyle = "border-slate-200 bg-white text-slate-800 hover:border-slate-300 hover:bg-slate-50";
                        let labelStyle = "bg-slate-100 text-slate-600";
                        
                        if (feedback) {
                          if (isCorrect) {
                            btnStyle = "border-green-500 bg-green-50 text-green-800 font-bold";
                            labelStyle = "bg-green-500 text-white";
                          } else if (isSelected && !isCorrect) {
                            btnStyle = "border-red-500 bg-red-50 text-red-800";
                            labelStyle = "bg-red-500 text-white";
                          } else {
                            btnStyle = "border-slate-200 bg-white text-slate-400 opacity-60";
                            labelStyle = "bg-slate-100 text-slate-400";
                          }
                        } else if (isSelected) {
                          btnStyle = "border-2 text-slate-950 bg-slate-50/50";
                          labelStyle = "text-white";
                        }
                        
                        return (
                          <button
                            key={idx}
                            type="button"
                            disabled={!!feedback}
                            onClick={() => setTestAnswerInput(option)}
                            className={`flex items-center gap-4 p-4 rounded-2xl border transition-all text-left font-medium cursor-pointer shadow-sm relative overflow-hidden ${btnStyle}`}
                            style={!feedback && isSelected ? {
                              borderColor: `var(--color-${theme?.activeColorName || 'indigo'}-600)`,
                              borderWidth: '2px',
                              backgroundColor: `var(--color-${theme?.activeColorName || 'indigo'}-50)`
                            } : {}}
                          >
                            <span 
                              className={`w-8 h-8 rounded-xl font-bold flex items-center justify-center flex-shrink-0 transition-colors ${labelStyle}`}
                              style={!feedback && isSelected ? {
                                backgroundColor: `var(--color-${theme?.activeColorName || 'indigo'}-600)`,
                              } : {}}
                            >
                              {String.fromCharCode(65 + idx)}
                            </span>
                            <span className="text-base flex-1">{option}</span>
                          </button>
                        );
                      })}
                    </div>

                    {feedback && (
                      <div className="mt-4 text-center font-sans">
                        {feedback === 'correct' ? (
                          <span className="inline-block text-sm font-bold text-green-600 bg-green-50 px-4 py-2 rounded-xl border border-green-200">✨ Correto! (+{testQuestions[currentTestQ]?.points} pts)</span>
                        ) : (
                          <div className="space-y-1">
                            <span className="inline-block text-sm font-bold text-red-600 bg-red-50 px-4 py-2 rounded-xl border border-red-200">❌ Incorreto</span>
                            <p className="text-xs text-slate-400">Gabarito: <span className="font-bold text-green-600">"{testQuestions[currentTestQ]?.correctAnswer}"</span></p>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )}

                {testQuestions[currentTestQ]?.type === 'text_input' && (
                  <div className="space-y-4 w-full mb-6 font-sans">
                    <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-1">Escreva sua resposta na caixa de texto abaixo:</p>
                    <input
                      type="text"
                      value={testAnswerInput}
                      onChange={e => setTestAnswerInput(e.target.value)}
                      className={`w-full text-center text-xl p-4 border-2 rounded-2xl outline-none transition-all font-bold shadow-sm ${
                        feedback === 'correct' ? 'border-green-500 bg-green-50 text-green-700' :
                        feedback === 'incorrect' ? 'border-red-500 bg-red-50 text-red-700' :
                        'border-slate-200 focus:border-indigo-500 bg-slate-50 focus:bg-white text-slate-900'
                      }`}
                      placeholder="Digite sua resposta..."
                      disabled={!!feedback}
                      autoFocus
                    />

                    {feedback && (
                      <div className="mt-4 text-center font-sans">
                        {feedback === 'correct' ? (
                          <span className="inline-block text-sm font-bold text-green-600 bg-green-50 px-4 py-2 rounded-xl border border-green-200">✨ Resposta correta! (+{testQuestions[currentTestQ]?.points} pts)</span>
                        ) : (
                          <div className="space-y-1">
                            <span className="inline-block text-sm font-bold text-red-600 bg-red-50 px-4 py-2 rounded-xl border border-red-200">❌ Resposta incorreta</span>
                            <p className="text-xs text-slate-400">A resposta correta era: <span className="font-bold text-green-600">"{testQuestions[currentTestQ]?.correctAnswer}"</span></p>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )}

                <form onSubmit={handleTestSubmit} className="w-full">
                  <button 
                    type="submit" 
                    disabled={!testAnswerInput.trim() || !!feedback}
                    className={`w-full text-white font-black text-lg py-4 rounded-xl transition shadow-md hover:-translate-y-0.5 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${theme?.primaryBg || 'bg-indigo-600'} ${theme?.primaryHoverBg || 'bg-indigo-700'}`}
                  >
                    Confirmar Resposta
                  </button>
                </form>
              </div>
            )}
          </div>
        )}
      </div>

      {completed && appUser?.role === 'student' && activity.type !== 'game_quiz' && activity.type !== 'game_arcade' && activity.type !== 'test' && (
        <div className="bg-green-50 text-green-800 p-5 rounded-2xl flex items-center justify-center space-x-3 border border-green-200 font-medium">
          <CheckCircle className="w-6 h-6 text-green-600" />
          <span>You have completed this activity!</span>
        </div>
      )}
    </div>
  );
}
