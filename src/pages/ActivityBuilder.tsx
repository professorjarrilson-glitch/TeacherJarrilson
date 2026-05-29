import React, { useState, useEffect } from 'react';
import { useNavigate, useParams, Link } from 'react-router-dom';
import { doc, getDoc, setDoc, updateDoc, collection, query, getDocs } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { useAuth } from '../context/AuthContext';
import { useBranding } from '../context/BrandingContext';
import { Activity, ActivityType, ActivityStatus, Class } from '../types';
import { Save, ArrowLeft, Play, Eye, Trash2 } from 'lucide-react';
import { handleFirestoreError, OperationType } from '../lib/utils';

export function ActivityBuilder() {
  const { theme } = useBranding();
  const { id } = useParams();
  const navigate = useNavigate();
  const { appUser } = useAuth();
  const isEditing = !!id;

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [type, setType] = useState<ActivityType>('game_quiz');
  const [status, setStatus] = useState<ActivityStatus>('draft');
  const [contentUrl, setContentUrl] = useState('');
  const [contentData, setContentData] = useState(''); // Stores JSON of quiz or match
  
  // Minimal quiz builder state (supports optional options for multiple choice alternatives)
  const [questions, setQuestions] = useState<{ q: string; a: string; options?: string[] }[]>([{ q: '', a: '' }]);
  const [testQuestions, setTestQuestions] = useState<{
    type: 'words_order' | 'multiple_choice' | 'text_input';
    question: string;
    points: number;
    options?: string[];
    correctAnswer: string;
  }[]>([
    { type: 'multiple_choice', question: '', points: 10, options: ['', ''], correctAnswer: '' }
  ]);
  const [arcadeConfig, setArcadeConfig] = useState<{
    template: string;
    levels: { q: string; a: string; location: string; options?: string[] }[];
  }>({
    template: 'pacman',
    levels: [{ q: '', a: '', location: 'Fase 1' }],
  });

  const [classes, setClasses] = useState<Class[]>([]);
  const [selectedClassCodes, setSelectedClassCodes] = useState<string[]>([]);

  useEffect(() => {
    if (!appUser) return;
    const fetchClasses = async () => {
      try {
        const snap = await getDocs(query(collection(db, 'classes')));
        const all = snap.docs.map(doc => ({ id: doc.id, ...doc.data() } as Class));
        // Filter classes of this teacher/admin for selecting target
        const filtered = all.filter(c => c.teacherId === appUser.id);
        setClasses(filtered);
      } catch (e) {
        console.error("Erro ao carregar as turmas:", e);
      }
    };
    fetchClasses();
  }, [appUser]);

  useEffect(() => {
    if (isEditing && id) {
      const fetchAct = async () => {
        try {
          const snap = await getDoc(doc(db, 'activities', id));
          if (snap.exists()) {
            const data = snap.data() as Activity;
            setTitle(data.title);
            setDescription(data.description);
            setType(data.type);
            setStatus(data.status);
            setContentUrl(data.contentUrl || '');
            setContentData(data.contentData || '');
            setSelectedClassCodes(data.classCodes || []);
            if (data.type === 'game_quiz' && data.contentData) {
              try {
                const parsed = JSON.parse(data.contentData);
                const normalized = parsed.map((item: any) => ({
                  q: item.q || '',
                  a: item.a || '',
                  options: Array.isArray(item.options) ? item.options : undefined
                }));
                setQuestions(normalized);
              } catch (e) {}
            } else if (data.type === 'game_arcade' && data.contentData) {
              try {
                const parsed = JSON.parse(data.contentData);
                const normalizedLevels = (parsed.levels || []).map((lvl: any) => ({
                  q: lvl.q || '',
                  a: lvl.a || '',
                  location: lvl.location || '',
                  options: Array.isArray(lvl.options) ? lvl.options : undefined
                }));
                setArcadeConfig({
                  template: parsed.template || 'pacman',
                  levels: normalizedLevels
                });
              } catch (e) {}
            } else if (data.type === 'test' && data.contentData) {
              try {
                const parsed = JSON.parse(data.contentData);
                const normalized = parsed.map((item: any) => ({
                  type: item.type || 'multiple_choice',
                  question: item.question || '',
                  points: typeof item.points === 'number' ? item.points : 10,
                  options: Array.isArray(item.options) ? item.options : undefined,
                  correctAnswer: item.correctAnswer || ''
                }));
                setTestQuestions(normalized);
              } catch (e) {}
            }
          }
        } catch (error) {
          console.error(error);
        }
      };
      fetchAct();
    }
  }, [id, isEditing]);

  const handlePreview = () => {
    let finalContentData = contentData;
    if (type === 'game_quiz') {
      finalContentData = JSON.stringify(questions);
    } else if (type === 'game_arcade') {
      finalContentData = JSON.stringify(arcadeConfig);
    } else if (type === 'test') {
      finalContentData = JSON.stringify(testQuestions);
    }

    const activityData: Partial<Activity> = {
      id: 'preview',
      title: title || 'Untitled Activity',
      description,
      type,
      status,
      contentUrl,
      contentData: finalContentData,
      updatedAt: Date.now(),
    };
    
    sessionStorage.setItem('preview_activity', JSON.stringify(activityData));
    window.open('/activity/preview', '_blank');
  };

  const handleSave = async () => {
    if (!title.trim()) return alert('Title is required');
    if (!appUser) return;

    let finalContentData = contentData;
    if (type === 'game_quiz') {
      finalContentData = JSON.stringify(questions);
    } else if (type === 'game_arcade') {
      finalContentData = JSON.stringify(arcadeConfig);
    } else if (type === 'test') {
      finalContentData = JSON.stringify(testQuestions);
    }

    const activityData: Partial<Activity> = {
      title,
      description,
      type,
      status,
      contentUrl,
      contentData: finalContentData,
      updatedAt: Date.now(),
      classCodes: selectedClassCodes,
    };

    try {
      if (isEditing && id) {
        await updateDoc(doc(db, 'activities', id), activityData);
      } else {
        const newId = doc(collection(db, 'activities')).id;
        await setDoc(doc(db, 'activities', newId), {
          ...activityData,
          teacherId: appUser.id,
          createdAt: Date.now()
        });
      }
      navigate('/admin');
    } catch (e) {
      handleFirestoreError(e, isEditing ? OperationType.UPDATE : OperationType.CREATE, 'activities');
    }
  };

  return (
    <div className="max-w-3xl mx-auto space-y-6 font-sans">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div className="flex items-center space-x-4">
          <button onClick={() => navigate('/admin')} className="p-2 bg-white rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-500 shadow-sm transition-colors">
            <ArrowLeft className="w-5 h-5" />
          </button>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">{isEditing ? 'Edit Activity' : 'New Activity'}</h1>
        </div>
        <div className="flex items-center space-x-3">
          <button onClick={handlePreview} className="flex items-center space-x-2 bg-amber-50 text-amber-700 border border-amber-200 px-4 py-2.5 rounded-xl font-bold hover:bg-amber-100 transition shadow-sm">
            <Eye className="w-5 h-5" />
            <span className="hidden sm:inline">Preview</span>
          </button>
          <button onClick={handleSave} className={`flex items-center space-x-2 text-white px-5 py-2.5 rounded-xl font-bold transition shadow-sm ${theme.primaryBg} ${theme.primaryHoverBg}`}>
            <Save className="w-4 h-4" />
            <span>Save Changes</span>
          </button>
        </div>
      </div>

      <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6 space-y-6">
        <div className="space-y-5">
            <div>
              <label className="block text-sm font-bold text-slate-700 mb-1.5">Title</label>
              <input type="text" value={title} onChange={e => setTitle(e.target.value)} className={`w-full text-slate-900 px-4 py-3 border border-slate-200 rounded-xl focus:ring-2 ${theme.primaryFocusRing} outline-none bg-slate-50 focus:bg-white transition-colors`} placeholder="e.g., Simple Present Check" />
            </div>
            <div>
              <label className="block text-sm font-bold text-slate-700 mb-1.5">Description</label>
              <textarea value={description} onChange={e => setDescription(e.target.value)} className={`w-full text-slate-900 px-4 py-3 border border-slate-200 rounded-xl focus:ring-2 ${theme.primaryFocusRing} outline-none h-28 bg-slate-50 focus:bg-white transition-colors resizenone`} placeholder="Instructions or intro details..."></textarea>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
              <div>
                <label className="block text-sm font-bold text-slate-700 mb-1.5">Activity Type</label>
                <select value={type} onChange={e => setType(e.target.value as ActivityType)} className={`w-full text-slate-900 px-4 py-3 border border-slate-200 rounded-xl focus:ring-2 ${theme.primaryFocusRing} outline-none bg-slate-50 focus:bg-white transition-colors cursor-pointer appearance-none`}>
                  <option value="game_quiz">Quiz Game (Like Wordwall)</option>
                  <option value="game_arcade">Arcade Game (Pacman, Angry Birds)</option>
                  <option value="test">Teste Avaliativo (Perguntas, Pontos e Respostas)</option>
                  <option value="video">Video Lesson</option>
                  <option value="audio">Audio Resource</option>
                </select>
              </div>
              <div>
                <label className="block text-sm font-bold text-slate-700 mb-1.5">Status</label>
                <select value={status} onChange={e => setStatus(e.target.value as ActivityStatus)} className={`w-full text-slate-900 px-4 py-3 border border-slate-200 rounded-xl focus:ring-2 ${theme.primaryFocusRing} outline-none bg-slate-50 focus:bg-white transition-colors cursor-pointer appearance-none`}>
                  <option value="draft">Draft</option>
                  <option value="published">Published</option>
                </select>
              </div>
            </div>

            {/* Target Classes Section */}
            <div className="border-t border-slate-100 pt-5">
              <label className="block text-sm font-bold text-slate-700 mb-2">
                Direcionar para Turmas Específicas
              </label>
              <p className="text-xs text-slate-400 mb-3">
                Selecione as turmas que terão acesso a esta atividade. Se nenhuma for selecionada, ela estará visível para todas as turmas cadastrados no sistema (padrão).
              </p>
              {classes.length === 0 ? (
                <div className="p-4 rounded-xl border border-dashed border-slate-200 bg-slate-50 text-xs text-center text-slate-500">
                  Nenhuma turma criada ainda. Crie turmas no Painel para poder direcionar atividades.
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                  {classes.map((cls) => {
                    const isChecked = selectedClassCodes.includes(cls.code);
                    return (
                      <label
                        key={cls.id}
                        className={`flex items-start gap-2.5 p-3 rounded-xl border transition-all cursor-pointer select-none text-xs font-semibold ${
                          isChecked
                            ? 'bg-indigo-50/45 border-indigo-200 text-indigo-905 font-bold'
                            : 'bg-white border-slate-200 hover:bg-slate-50 text-slate-600'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={(e) => {
                            if (e.target.checked) {
                              setSelectedClassCodes([...selectedClassCodes, cls.code]);
                            } else {
                              setSelectedClassCodes(selectedClassCodes.filter(c => c !== cls.code));
                            }
                          }}
                          className="mt-0.5 rounded text-indigo-600 focus:ring-indigo-500"
                        />
                        <div className="flex-1 min-w-0">
                          <span className="font-bold block truncate text-slate-800">{cls.name}</span>
                          <span className="text-[10px] text-slate-400 font-mono block mt-0.5">Código: {cls.code}</span>
                        </div>
                      </label>
                    );
                  })}
                </div>
              )}
            </div>
        </div>
      </div>

      <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6 space-y-6">
        <h2 className="text-xl font-bold text-slate-900 tracking-tight border-b border-slate-100 pb-4">Content Configuration</h2>
        
        {/* Floating Preview Button */}
        <button 
          onClick={handlePreview}
          className="fixed bottom-8 right-8 z-50 flex items-center justify-center space-x-2 bg-amber-500 text-white px-5 py-3 rounded-full font-bold hover:bg-amber-600 transition shadow-lg hover:-translate-y-1 hover:shadow-xl"
          title="Preview Activity"
        >
          <Eye className="w-6 h-6" />
          <span>Preview Game</span>
        </button>
        
        {type === 'video' || type === 'audio' ? (
          <div>
            <label className="block text-sm font-bold text-slate-700 mb-1.5">Media URL (YouTube, Vimeo, MP3 Link)</label>
            <input type="text" value={contentUrl} onChange={e => setContentUrl(e.target.value)} className={`w-full text-slate-900 px-4 py-3 border border-slate-200 rounded-xl focus:ring-2 ${theme.primaryFocusRing} outline-none bg-slate-50 focus:bg-white transition-colors`} placeholder="https://..." />
          </div>
        ) : type === 'game_quiz' ? (
          <div className="space-y-6">
            <p className="text-sm font-medium text-slate-500 mb-2">Configure as perguntas e respostas do seu quiz. Você pode definir se cada questão é de resposta aberta ou de múltipla escolha.</p>
            {questions.map((q, i) => (
              <div key={i} className="space-y-4 p-5 bg-slate-50 rounded-2xl border border-slate-200 shadow-sm">
                <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                  <span className={`inline-flex items-center justify-center px-3 py-1 text-xs font-bold rounded-xl ${theme.primaryBgLight} ${theme.primaryText}`}>
                    Questão {i + 1}
                  </span>
                  <button 
                    onClick={() => setQuestions(questions.filter((_, idx) => idx !== i))} 
                    className="p-2 text-rose-500 hover:bg-rose-50 rounded-xl transition-colors cursor-pointer" 
                    title="Excluir questão"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>

                <div className="space-y-3">
                  <label className="block text-xs font-bold text-slate-600">Pergunta / Enunciado</label>
                  <input 
                    type="text" 
                    value={q.q} 
                    onChange={e => { const n = [...questions]; n[i].q = e.target.value; setQuestions(n); }} 
                    className={`w-full text-slate-900 px-4 py-2 border border-slate-200 rounded-xl outline-none focus:ring-2 ${theme.primaryFocusRing} bg-white text-sm font-medium`} 
                    placeholder="Ex: Como se diz 'livro' em inglês?" 
                  />
                </div>

                {/* Question Type Selector */}
                <div className="space-y-2">
                  <label className="block text-xs font-bold text-slate-600">Tipo de Resposta</label>
                  <div className="flex bg-slate-200/60 p-1 rounded-xl w-fit">
                    <button
                      type="button"
                      onClick={() => {
                        const n = [...questions];
                        n[i].options = undefined;
                        setQuestions(n);
                      }}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                        !q.options || q.options.length === 0
                          ? 'bg-white shadow-sm text-slate-800'
                          : 'text-slate-500 hover:text-slate-800'
                      }`}
                    >
                      Aberta (Texto livre)
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const n = [...questions];
                        if (!n[i].options || n[i].options!.length === 0) {
                          n[i].options = ['', '']; // Initialize with 2 empty alternatives
                          n[i].a = ''; // Reset correct answer so they can choose
                        }
                        setQuestions(n);
                      }}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                        q.options && q.options.length > 0
                          ? 'bg-white shadow-sm text-slate-800'
                          : 'text-slate-500 hover:text-slate-800'
                      }`}
                    >
                      Múltipla Escolha (Alternativas)
                    </button>
                  </div>
                </div>

                {/* Open Ended Answer Field */}
                {(!q.options || q.options.length === 0) ? (
                  <div className="space-y-1.5">
                    <label className="block text-xs font-bold text-slate-600">Resposta Correta Esperada</label>
                    <input 
                      type="text" 
                      value={q.a} 
                      onChange={e => { const n = [...questions]; n[i].a = e.target.value; setQuestions(n); }} 
                      className={`w-full text-slate-900 px-4 py-2 border border-slate-200 rounded-xl outline-none focus:ring-2 ${theme.primaryFocusRing} bg-white text-sm font-medium`} 
                      placeholder="Ex: book" 
                    />
                    <p className="text-[10px] text-slate-400">O estudante precisará digitar exatamente essa resposta para ganhar pontos.</p>
                  </div>
                ) : (
                  /* Multiple Choices Editor */
                  <div className="space-y-3 pt-3 border-t border-slate-100">
                    <label className="block text-xs font-bold text-slate-600 font-sans">Alternativas de Escolha</label>
                    <p className="text-[10px] text-slate-400 font-sans">Escreva as alternativas abaixo. Para indicar qual é a correta, selecione o botão circular ao lado dela.</p>
                    
                    <div className="space-y-2">
                      {q.options.map((option, optIdx) => {
                        const isCorrectOption = q.a !== '' && q.a === option;
                        return (
                          <div key={optIdx} className="flex items-center gap-3">
                            <button
                              type="button"
                              onClick={() => {
                                const n = [...questions];
                                n[i].a = option; // correct text answer matches option text
                                setQuestions(n);
                              }}
                              className="w-6 h-6 rounded-full border-2 flex items-center justify-center cursor-pointer transition-all"
                              style={{
                                borderColor: isCorrectOption ? `var(--color-${theme.activeColorName}-600)` : '#cbd5e1',
                                backgroundColor: isCorrectOption ? `var(--color-${theme.activeColorName}-50)` : '#ffffff',
                              }}
                              title="Marcar como alternativa correta"
                            >
                              {isCorrectOption && (
                                <div 
                                  className="w-2.5 h-2.5 rounded-full" 
                                  style={{ backgroundColor: `var(--color-${theme.activeColorName}-600)` }}
                                />
                              )}
                            </button>
                            
                            <input
                              type="text"
                              value={option}
                              onChange={(e) => {
                                const n = [...questions];
                                const newVal = e.target.value;
                                const prevVal = n[i].options![optIdx];
                                n[i].options![optIdx] = newVal;
                                
                                // Keep correctness pointer active if they change correct option text
                                if (n[i].a === prevVal) {
                                  n[i].a = newVal;
                                }
                                setQuestions(n);
                              }}
                              className={`flex-1 text-slate-950 px-3 py-2 border border-slate-200 rounded-xl outline-none focus:ring-2 ${theme.primaryFocusRing} bg-white text-sm font-medium`}
                              placeholder={`Alternativa ${String.fromCharCode(65 + optIdx)}`}
                            />
                            
                            {q.options!.length > 2 && (
                              <button
                                type="button"
                                onClick={() => {
                                  const n = [...questions];
                                  const removedOpt = n[i].options![optIdx];
                                  n[i].options = n[i].options!.filter((_, idx) => idx !== optIdx);
                                  if (n[i].a === removedOpt) {
                                    n[i].a = ''; // reset correct answer if was deleted
                                  }
                                  setQuestions(n);
                                }}
                                className="p-2 text-red-500 hover:bg-red-50 rounded-lg transition-colors text-xs font-bold cursor-pointer"
                                title="Excluir alternativa"
                              >
                                Excluir
                              </button>
                            )}
                          </div>
                        );
                      })}
                    </div>

                    <div className="flex items-center justify-between pt-1">
                      <button
                        type="button"
                        onClick={() => {
                          const n = [...questions];
                          n[i].options = [...(n[i].options || []), ''];
                          setQuestions(n);
                        }}
                        className={`text-xs font-black flex items-center gap-1 cursor-pointer hover:underline ${theme.primaryText}`}
                      >
                        + Adicionar alternativa
                      </button>
                      
                      {!q.options.includes(q.a) && (
                        <span className="text-xs font-bold text-rose-500">
                          ⚠️ Falta selecionar a alternativa correta!
                        </span>
                      )}
                    </div>
                  </div>
                )}
              </div>
            ))}
            <button 
              type="button"
              onClick={() => setQuestions([...questions, { q: '', a: '' }])} 
              className={`font-black hover:opacity-90 text-sm flex items-center gap-1 mt-2 cursor-pointer ${theme.primaryText}`}
            >
              + Adicionar Pergunta ao Quiz
            </button>
          </div>
        ) : type === 'game_arcade' ? (
          <div className="space-y-6">
            <div>
              <label className="block text-sm font-bold text-slate-700 mb-1.5">Game Template</label>
              <select 
                value={arcadeConfig.template} 
                onChange={e => setArcadeConfig({ ...arcadeConfig, template: e.target.value })} 
                className={`w-full sm:w-1/2 text-slate-900 px-4 py-3 border border-slate-200 rounded-xl focus:ring-2 ${theme.primaryFocusRing} outline-none bg-slate-50 focus:bg-white transition-colors cursor-pointer appearance-none`}
              >
                <option value="pacman">Pac-Man Style (Maze)</option>
                <option value="angrybirds">Angry Birds Style (Physics)</option>
                <option value="mario">Platformer Style (Mario)</option>
              </select>
            </div>
            
            <div className="space-y-4">
              <p className="text-sm font-medium text-slate-500">Adicione as fases/perguntas para o seu jogo. Alunos precisarão responder corretamente para passar de fase.</p>
              {arcadeConfig.levels.map((lvl, i) => (
                <div key={i} className="space-y-4 p-5 bg-slate-50 rounded-2xl border border-slate-200 shadow-sm">
                  <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                    <span className="inline-flex items-center justify-center px-3 py-1 text-xs font-bold rounded-xl bg-orange-100 text-orange-700">
                      Nível / Fase {i + 1}
                    </span>
                    <button 
                      onClick={() => setArcadeConfig({ ...arcadeConfig, levels: arcadeConfig.levels.filter((_, idx) => idx !== i) })} 
                      className="p-2 text-rose-500 hover:bg-rose-50 rounded-xl transition-colors cursor-pointer" 
                      title="Excluir fase"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <label className="block text-xs font-bold text-slate-600">Localização / Nome do Nível</label>
                      <input 
                        type="text" 
                        value={lvl.location} 
                        onChange={e => { const n = [...arcadeConfig.levels]; n[i].location = e.target.value; setArcadeConfig({ ...arcadeConfig, levels: n }); }} 
                        className={`w-full text-slate-900 px-4 py-2.5 border border-slate-200 rounded-xl outline-none focus:ring-2 ${theme.primaryFocusRing} bg-white text-sm font-medium`} 
                        placeholder="Ex: Labirinto das Palavras" 
                      />
                    </div>
                    <div className="space-y-1.5">
                      <label className="block text-xs font-bold text-slate-600">Pergunta a ser Resolvida</label>
                      <input 
                        type="text" 
                        value={lvl.q} 
                        onChange={e => { const n = [...arcadeConfig.levels]; n[i].q = e.target.value; setArcadeConfig({ ...arcadeConfig, levels: n }); }} 
                        className={`w-full text-slate-900 px-4 py-2.5 border border-slate-200 rounded-xl outline-none focus:ring-2 ${theme.primaryFocusRing} bg-white text-sm font-medium`} 
                        placeholder="Ex: Qual o passado de 'Go'?" 
                      />
                    </div>
                  </div>

                  {/* Question Type Selector for Arcade Level too */}
                  <div className="space-y-2">
                    <label className="block text-xs font-bold text-slate-600">Tipo de Resposta da Fase</label>
                    <div className="flex bg-slate-200/60 p-1 rounded-xl w-fit">
                      <button
                        type="button"
                        onClick={() => {
                          const n = [...arcadeConfig.levels];
                          n[i].options = undefined;
                          setArcadeConfig({ ...arcadeConfig, levels: n });
                        }}
                        className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                          !lvl.options || lvl.options.length === 0
                            ? 'bg-white shadow-sm text-slate-800'
                            : 'text-slate-500 hover:text-slate-800'
                        }`}
                      >
                        Aberta (Texto livre)
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const n = [...arcadeConfig.levels];
                          if (!n[i].options || n[i].options!.length === 0) {
                            n[i].options = ['', ''];
                            n[i].a = '';
                          }
                          setArcadeConfig({ ...arcadeConfig, levels: n });
                        }}
                        className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                          lvl.options && lvl.options.length > 0
                            ? 'bg-white shadow-sm text-slate-800'
                            : 'text-slate-500 hover:text-slate-800'
                        }`}
                      >
                        Múltipla Escolha (Alternativas)
                      </button>
                    </div>
                  </div>

                  {/* Open Ended Answer Field for Arcade */}
                  {(!lvl.options || lvl.options.length === 0) ? (
                    <div className="space-y-1.5">
                      <label className="block text-xs font-bold text-slate-600">Resposta Correta Esperada</label>
                      <input 
                        type="text" 
                        value={lvl.a} 
                        onChange={e => { const n = [...arcadeConfig.levels]; n[i].a = e.target.value; setArcadeConfig({ ...arcadeConfig, levels: n }); }} 
                        className={`w-full text-slate-900 px-4 py-2 border border-slate-200 rounded-xl outline-none focus:ring-2 ${theme.primaryFocusRing} bg-white text-sm font-medium`} 
                        placeholder="Ex: went" 
                      />
                    </div>
                  ) : (
                    /* Multiple Choices Editor for Arcade Level */
                    <div className="space-y-3 pt-3 border-t border-slate-200/55">
                      <label className="block text-xs font-bold text-slate-600">Alternativas para o Desafio da Fase</label>
                      
                      <div className="space-y-2">
                        {lvl.options.map((option, optIdx) => {
                          const isCorrectOption = lvl.a !== '' && lvl.a === option;
                          return (
                            <div key={optIdx} className="flex items-center gap-3">
                              <button
                                type="button"
                                onClick={() => {
                                  const n = [...arcadeConfig.levels];
                                  n[i].a = option;
                                  setArcadeConfig({ ...arcadeConfig, levels: n });
                                }}
                                className="w-6 h-6 rounded-full border-2 flex items-center justify-center cursor-pointer transition-all"
                                style={{
                                  borderColor: isCorrectOption ? `var(--color-${theme.activeColorName}-600)` : '#cbd5e1',
                                  backgroundColor: isCorrectOption ? `var(--color-${theme.activeColorName}-50)` : '#ffffff',
                                }}
                              >
                                {isCorrectOption && (
                                  <div 
                                    className="w-2.5 h-2.5 rounded-full" 
                                    style={{ backgroundColor: `var(--color-${theme.activeColorName}-600)` }}
                                  />
                                )}
                              </button>
                              
                              <input
                                type="text"
                                value={option}
                                onChange={(e) => {
                                  const n = [...arcadeConfig.levels];
                                  const newVal = e.target.value;
                                  const prevVal = n[i].options![optIdx];
                                  n[i].options![optIdx] = newVal;
                                  
                                  if (n[i].a === prevVal) {
                                    n[i].a = newVal;
                                  }
                                  setArcadeConfig({ ...arcadeConfig, levels: n });
                                }}
                                className={`flex-1 text-slate-950 px-3 py-2 border border-slate-200 rounded-xl outline-none focus:ring-2 ${theme.primaryFocusRing} bg-white text-sm font-medium`}
                                placeholder={`Alternativa ${String.fromCharCode(65 + optIdx)}`}
                              />
                              
                              {lvl.options!.length > 2 && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    const n = [...arcadeConfig.levels];
                                    const removedOpt = n[i].options![optIdx];
                                    n[i].options = n[i].options!.filter((_, idx) => idx !== optIdx);
                                    if (n[i].a === removedOpt) {
                                      n[i].a = '';
                                    }
                                    setArcadeConfig({ ...arcadeConfig, levels: n });
                                  }}
                                  className="p-2 text-red-500 hover:bg-red-50 rounded-lg transition-colors text-xs font-bold cursor-pointer"
                                >
                                  Excluir
                                </button>
                              )}
                            </div>
                          );
                        })}
                      </div>

                      <div className="flex items-center justify-between pt-1">
                        <button
                          type="button"
                          onClick={() => {
                            const n = [...arcadeConfig.levels];
                            n[i].options = [...(n[i].options || []), ''];
                            setArcadeConfig({ ...arcadeConfig, levels: n });
                          }}
                          className={`text-xs font-black flex items-center gap-1 cursor-pointer hover:underline ${theme.primaryText}`}
                        >
                          + Adicionar alternativa
                        </button>
                        
                        {!lvl.options.includes(lvl.a) && (
                          <span className="text-xs font-bold text-rose-500">
                            Falta selecionar a alternativa correta!
                          </span>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              ))}
              <button 
                type="button"
                onClick={() => setArcadeConfig({ ...arcadeConfig, levels: [...arcadeConfig.levels, { q: '', a: '', location: `Fase ${arcadeConfig.levels.length + 1}` }] })} 
                className={`font-black hover:opacity-90 text-sm flex items-center gap-1 mt-2 cursor-pointer ${theme.primaryText}`}
              >
                + Adicionar Nova Fase
              </button>
            </div>
          </div>
        ) : type === 'test' ? (
          <div className="space-y-6">
            <p className="text-sm font-medium text-slate-500 mb-2 font-sans">
              Configure as questões para o Teste Avaliativo de Inglês. Você pode misturar questões de ordenar frases, múltipla escolha e resposta escrita livre, definindo pontuação de forma independente para cada uma.
            </p>
            {testQuestions.map((q, i) => (
              <div key={i} className="space-y-4 p-5 bg-slate-50 rounded-2xl border border-slate-200 shadow-sm font-sans">
                <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                  <span className={`inline-flex items-center justify-center px-3 py-1 text-xs font-bold rounded-xl ${theme.primaryBgLight} ${theme.primaryText}`}>
                    Questão {i + 1}
                  </span>
                  <button 
                    type="button"
                    onClick={() => {
                      if (testQuestions.length > 1) {
                        setTestQuestions(testQuestions.filter((_, idx) => idx !== i));
                      } else {
                        alert("O teste precisa de pelo menos uma questão!");
                      }
                    }} 
                    className="p-2 text-rose-500 hover:bg-rose-50 rounded-xl transition-colors cursor-pointer" 
                    title="Excluir questão"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {/* Question Prompt */}
                  <div className="space-y-1.5 md:col-span-2">
                    <label className="block text-xs font-bold text-slate-600">Pergunta / Enunciado</label>
                    <input 
                      type="text" 
                      value={q.question} 
                      onChange={e => { 
                        const n = [...testQuestions]; 
                        n[i].question = e.target.value; 
                        setTestQuestions(n); 
                      }} 
                      className={`w-full text-slate-900 px-4 py-2 border border-slate-200 rounded-xl outline-none focus:ring-2 ${theme.primaryFocusRing} bg-white text-sm font-medium`} 
                      placeholder="Ex: Qual palavra completa her ...?" 
                    />
                  </div>

                  {/* Points / Weight */}
                  <div className="space-y-1.5">
                    <label className="block text-xs font-bold text-slate-600">Pontuação (Valor)</label>
                    <input 
                      type="number" 
                      min="1"
                      max="100"
                      value={q.points} 
                      onChange={e => { 
                        const n = [...testQuestions]; 
                        n[i].points = Math.max(1, parseInt(e.target.value) || 1); 
                        setTestQuestions(n); 
                      }} 
                      className={`w-full text-slate-900 px-4 py-2 border border-slate-200 rounded-xl outline-none focus:ring-2 ${theme.primaryFocusRing} bg-white text-sm font-bold`} 
                    />
                  </div>
                </div>

                {/* Question Type Selector */}
                <div className="space-y-2">
                  <label className="block text-xs font-bold text-slate-600">Formato da Pergunta</label>
                  <div className="flex flex-wrap gap-2 p-1 bg-slate-250 rounded-xl w-fit" style={{ backgroundColor: '#e2e8f0' }}>
                    <button
                      type="button"
                      onClick={() => {
                        const n = [...testQuestions];
                        n[i].type = 'words_order';
                        n[i].options = undefined;
                        n[i].correctAnswer = '';
                        setTestQuestions(n);
                      }}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                        q.type === 'words_order'
                          ? 'bg-white shadow-sm text-slate-800'
                          : 'text-slate-500 hover:text-slate-800'
                      }`}
                    >
                      🗣️ Ordenar Palavras
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const n = [...testQuestions];
                        n[i].type = 'multiple_choice';
                        if (!n[i].options || n[i].options!.length === 0) {
                          n[i].options = ['', ''];
                        }
                        n[i].correctAnswer = '';
                        setTestQuestions(n);
                      }}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                        q.type === 'multiple_choice'
                          ? 'bg-white shadow-sm text-slate-800'
                          : 'text-slate-500 hover:text-slate-800'
                      }`}
                    >
                      ✅ Múltipla Escolha
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const n = [...testQuestions];
                        n[i].type = 'text_input';
                        n[i].options = undefined;
                        n[i].correctAnswer = '';
                        setTestQuestions(n);
                      }}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                        q.type === 'text_input'
                          ? 'bg-white shadow-sm text-slate-800'
                          : 'text-slate-500 hover:text-slate-800'
                      }`}
                    >
                      ✍️ Escrever Resposta
                    </button>
                  </div>
                </div>

                {/* Sub-panels based on formats */}
                {q.type === 'words_order' && (
                  <div className="space-y-1.5 bg-indigo-50/55 p-4 border border-indigo-100 rounded-xl">
                    <label className="block text-xs font-bold text-slate-600">Frase Correta em Ordem</label>
                    <input 
                      type="text" 
                      value={q.correctAnswer} 
                      onChange={e => { 
                        const n = [...testQuestions]; 
                        n[i].correctAnswer = e.target.value; 
                        setTestQuestions(n); 
                      }} 
                      className={`w-full text-slate-900 px-4 py-2 border border-slate-200 rounded-xl outline-none focus:ring-2 ${theme.primaryFocusRing} bg-white text-sm font-medium`} 
                      placeholder="Ex: I study English every day" 
                    />
                    <p className="text-[10px] text-slate-400 leading-relaxed">
                      Nós iremos separar essa frase utilizando espaços. Os estudantes verão blocos coloridos transparentes com cada palavra embaralhada para colocarem de volta na ordem exata.
                    </p>
                  </div>
                )}

                {q.type === 'text_input' && (
                  <div className="space-y-1.5 bg-indigo-50/55 p-4 border border-indigo-100 rounded-xl">
                    <label className="block text-xs font-bold text-slate-600">Gabarito da Resposta Escrita</label>
                    <input 
                      type="text" 
                      value={q.correctAnswer} 
                      onChange={e => { 
                        const n = [...testQuestions]; 
                        n[i].correctAnswer = e.target.value; 
                        setTestQuestions(n); 
                      }} 
                      className={`w-full text-slate-900 px-4 py-2 border border-slate-200 rounded-xl outline-none focus:ring-2 ${theme.primaryFocusRing} bg-white text-sm font-medium`} 
                      placeholder="Ex: book" 
                    />
                    <p className="text-[10px] text-slate-400 leading-relaxed">
                      Escreva a palavra ou frase que o aluno deve digitar. A validação perdoará diferenças pequenas de espaços e maiúsculas/minúsculas.
                    </p>
                  </div>
                )}

                {q.type === 'multiple_choice' && q.options && (
                  <div className="space-y-3 pt-3 border-t border-slate-100">
                    <label className="block text-xs font-bold text-slate-600 font-sans">Alternativas e Alternativa Correta</label>
                    <p className="text-[10px] text-slate-400 font-sans">Defina as opções de resposta abaixo. Use o botão redondo à esquerda para selecionar a opção que é a correta.</p>
                    
                    <div className="space-y-2">
                      {q.options.map((option, optIdx) => {
                        const isCorrectOption = q.correctAnswer !== '' && q.correctAnswer === option;
                        return (
                          <div key={optIdx} className="flex items-center gap-3">
                            <button
                              type="button"
                              onClick={() => {
                                const n = [...testQuestions];
                                n[i].correctAnswer = option;
                                setTestQuestions(n);
                              }}
                              className="w-6 h-6 rounded-full border-2 flex items-center justify-center cursor-pointer transition-all flex-shrink-0"
                              style={{
                                borderColor: isCorrectOption ? `var(--color-${theme.activeColorName}-600)` : '#cbd5e1',
                                backgroundColor: isCorrectOption ? `var(--color-${theme.activeColorName}-50)` : '#ffffff',
                              }}
                              title="Marcar como alternativa correta"
                            >
                              {isCorrectOption && (
                                <div 
                                  className="w-2.5 h-2.5 rounded-full" 
                                  style={{ backgroundColor: `var(--color-${theme.activeColorName}-600)` }}
                                />
                              )}
                            </button>
                            
                            <input
                              type="text"
                              value={option}
                              onChange={(e) => {
                                const n = [...testQuestions];
                                const newVal = e.target.value;
                                const prevVal = n[i].options![optIdx];
                                n[i].options![optIdx] = newVal;
                                
                                if (n[i].correctAnswer === prevVal) {
                                  n[i].correctAnswer = newVal;
                                }
                                setTestQuestions(n);
                              }}
                              className={`flex-1 text-slate-950 px-3 py-2 border border-slate-200 rounded-xl outline-none focus:ring-2 ${theme.primaryFocusRing} bg-white text-sm font-medium`}
                              placeholder={`Alternativa ${String.fromCharCode(65 + optIdx)}`}
                            />
                            
                            {q.options!.length > 2 && (
                              <button
                                type="button"
                                onClick={() => {
                                  const n = [...testQuestions];
                                  const removedOpt = n[i].options![optIdx];
                                  n[i].options = n[i].options!.filter((_, idx) => idx !== optIdx);
                                  if (n[i].correctAnswer === removedOpt) {
                                    n[i].correctAnswer = '';
                                  }
                                  setTestQuestions(n);
                                }}
                                className="p-2 text-rose-500 hover:bg-rose-50 rounded-lg transition-colors text-xs font-bold cursor-pointer font-sans"
                                title="Excluir alternativa"
                              >
                                Excluir
                              </button>
                            )}
                          </div>
                        );
                      })}
                    </div>

                    <div className="flex items-center justify-between pt-1">
                      <button
                        type="button"
                        onClick={() => {
                          const n = [...testQuestions];
                          n[i].options = [...(n[i].options || []), ''];
                          setTestQuestions(n);
                        }}
                        className={`text-xs font-black flex items-center gap-1 cursor-pointer hover:underline ${theme.primaryText}`}
                      >
                        + Adicionar alternativa
                      </button>
                      
                      {!q.options.includes(q.correctAnswer) && (
                        <span className="text-xs font-bold text-rose-500">
                          ⚠️ Falta selecionar a alternativa correta!
                        </span>
                      )}
                    </div>
                  </div>
                )}
              </div>
            ))}
            <div className="pt-4 border-t border-slate-100">
              <button 
                type="button"
                onClick={() => setTestQuestions([...testQuestions, { type: 'multiple_choice', question: '', points: 10, options: ['', ''], correctAnswer: '' }])} 
                className={`font-black hover:opacity-90 text-sm flex items-center gap-1 cursor-pointer ${theme.primaryText}`}
              >
                + Adicionar Nova Questão de Teste
              </button>
            </div>
          </div>
        ) : null}

      </div>
    </div>
  );
}


