import React, { useEffect, useState } from 'react';
import { collection, query, where, onSnapshot, orderBy, doc, setDoc, deleteDoc, getDocs, updateDoc } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { Activity, Class, User, Message } from '../types';
import { useAuth } from '../context/AuthContext';
import { useBranding } from '../context/BrandingContext';
import { Link } from 'react-router-dom';
import { Plus, Play, Edit, Trash2, Calendar, LayoutGrid, List, FileText, Users, Gamepad2, GraduationCap, Copy, Check, Palette, Upload, Link as LinkIcon, Image as ImageIcon, BookOpen, BarChart3, TrendingUp, Award, Trophy, Star, CheckCircle, ShieldAlert, ShieldCheck, Mail, Send } from 'lucide-react';
import { format } from 'date-fns';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, PieChart, Pie, Cell } from 'recharts';

export function TeacherDashboard() {
  const { appUser } = useAuth();
  const { branding, theme, updateBranding } = useBranding();
  
  const [activities, setActivities] = useState<Activity[]>([]);
  const [loading, setLoading] = useState(true);
  
  // Class management state
  const [activeTab, setActiveTab] = useState<'activities' | 'classes' | 'branding' | 'reports' | 'users'>('activities');
  const [classes, setClasses] = useState<Class[]>([]);
  const [newClassName, setNewClassName] = useState('');
  const [isCreatingClass, setIsCreatingClass] = useState(false);
  const [students, setStudents] = useState<User[]>([]);
  const [classesLoading, setClassesLoading] = useState(true);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  // Reports management state
  const [progresses, setProgresses] = useState<{ [key: string]: any }>({});
  const [progressesLoading, setProgressesLoading] = useState(false);
  const [showDemoData, setShowDemoData] = useState<boolean>(true);
  const [selectedClassId, setSelectedClassId] = useState<string>('all');
  const [selectedActivityId, setSelectedActivityId] = useState<string>('overall');

  // Appearance editor local states
  const [editorAppName, setEditorAppName] = useState(branding.appName);
  const [editorLogoUrl, setEditorLogoUrl] = useState(branding.logoUrl || '');
  const [editorPrimaryColor, setEditorPrimaryColor] = useState(branding.primaryColor || 'indigo');
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [isSavingBranding, setIsSavingBranding] = useState(false);

  // Message system state
  const [userSubTab, setUserSubTab] = useState<'list' | 'send' | 'history'>('list');
  const [messages, setMessages] = useState<Message[]>([]);
  const [msgType, setMsgType] = useState<'individual' | 'class'>('class');
  const [msgRecipientId, setMsgRecipientId] = useState<string>('');
  const [msgTitle, setMsgTitle] = useState<string>('');
  const [msgText, setMsgText] = useState<string>('');
  const [msgSaving, setMsgSaving] = useState<boolean>(false);

  // Modern non-blocking iframe-friendly Confirmation Modal States
  const [confirmModal, setConfirmModal] = useState<{
    isOpen: boolean;
    title: string;
    message: string;
    onConfirm: () => Promise<void> | void;
    isDestructive?: boolean;
  } | null>(null);
  const [confirmLoading, setConfirmLoading] = useState(false);

  useEffect(() => {
    if (branding) {
      setEditorAppName(branding.appName);
      setEditorLogoUrl(branding.logoUrl || '');
      setEditorPrimaryColor(branding.primaryColor || 'indigo');
    }
  }, [branding]);

  useEffect(() => {
    if (!appUser) return;
    
    // We only need published or draft from this teacher
    const q = query(
      collection(db, 'activities'),
      where('teacherId', '==', appUser.id)
    );

    const unsub = onSnapshot(q, (snap) => {
      const data = snap.docs.map(doc => ({ id: doc.id, ...doc.data() } as Activity));
      data.sort((a, b) => b.createdAt - a.createdAt);
      setActivities(data);
      setLoading(false);
    }, (err) => {
      console.error(err);
      setLoading(false);
    });

    // Fetch classes for this teacher
    const qClasses = query(
      collection(db, 'classes'),
      where('teacherId', '==', appUser.id)
    );

    const unsubClasses = onSnapshot(qClasses, (snap) => {
      const data = snap.docs.map(doc => ({ id: doc.id, ...doc.data() } as Class));
      data.sort((a, b) => b.createdAt - a.createdAt);
      setClasses(data);
      setClassesLoading(false);
    }, (err) => {
      console.error(err);
      setClassesLoading(false);
    });

    // Fetch student users to show enrollment
    const qStudents = query(
      collection(db, 'users'),
      where('role', '==', 'student')
    );

    const unsubStudents = onSnapshot(qStudents, (snap) => {
      const data = snap.docs.map(doc => ({ id: doc.id, ...doc.data() } as User));
      setStudents(data);
    }, (err) => {
      console.error(err);
    });

    const qMessages = query(
      collection(db, 'messages'),
      orderBy('createdAt', 'desc')
    );

    const unsubMessages = onSnapshot(qMessages, (snap) => {
      const data = snap.docs.map(doc => ({ id: doc.id, ...doc.data() } as Message));
      setMessages(data);
    }, (err) => {
      console.error("Erro ao escutar mensagens:", err);
    });

    return () => {
      unsub();
      unsubClasses();
      unsubStudents();
      unsubMessages();
    };
  }, [appUser]);

  useEffect(() => {
    if (students.length === 0) return;

    let active = true;
    const fetchProgressOfAllStudents = async () => {
      setProgressesLoading(true);
      const tempProgresses: { [key: string]: any } = {};
      try {
        const promises = students.map(async (student) => {
          const progressCollectionRef = collection(db, 'users', student.id, 'progress');
          const snap = await getDocs(progressCollectionRef);
          if (active) {
            snap.docs.forEach((doc) => {
              tempProgresses[`${student.id}_${doc.id}`] = {
                id: doc.id,
                ...doc.data()
              };
            });
          }
        });
        await Promise.all(promises);
        if (active) {
          setProgresses(tempProgresses);
          if (Object.keys(tempProgresses).length > 0) {
            setShowDemoData(false);
          } else {
            setShowDemoData(true);
          }
        }
      } catch (err) {
        console.error("Erro ao buscar progresso dos alunos:", err);
      } finally {
        if (active) {
          setProgressesLoading(false);
        }
      }
    };

    fetchProgressOfAllStudents();

    return () => {
      active = false;
    };
  }, [students]);

  const generateClassCode = (): string => {
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
    let code = '';
    for (let i = 0; i < 6; i++) {
      code += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return code;
  };

  const handleCreateClass = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newClassName.trim() || !appUser) return;
    try {
      setIsCreatingClass(true);
      const code = generateClassCode();
      const classId = doc(collection(db, 'classes')).id;
      const payload = {
        name: newClassName.trim(),
        code,
        teacherId: appUser.id,
        createdAt: Date.now()
      };
      await setDoc(doc(db, 'classes', classId), payload);
      setNewClassName('');
    } catch (err) {
      console.error(err);
    } finally {
      setIsCreatingClass(false);
    }
  };

  const handleDeleteClass = (classId: string) => {
    if (!classId) return;
    setConfirmModal({
      isOpen: true,
      title: 'Excluir Turma',
      message: 'Tem certeza de que deseja excluir esta turma? Os alunos não estarão mais associados a ela e ela será removida do painel.',
      onConfirm: async () => {
        try {
          await deleteDoc(doc(db, 'classes', classId));
        } catch (err) {
          console.error(err);
          alert('Erro ao excluir turma.');
        }
      }
    });
  };

  const handleDeleteActivity = (activityId: string) => {
    if (!activityId) return;
    setConfirmModal({
      isOpen: true,
      title: 'Excluir Atividade',
      message: 'Tem certeza de que deseja excluir esta atividade? Todo o progresso dos alunos relacionado a ela será perdido permanentemente de forma irreversível.',
      onConfirm: async () => {
        try {
          await deleteDoc(doc(db, 'activities', activityId));
        } catch (err) {
          console.error(err);
          alert('Erro ao excluir atividade.');
        }
      }
    });
  };

  const handleToggleBlockUser = (userId: string, currentBlocked: boolean) => {
    if (!userId) return;
    const actionText = currentBlocked ? 'desbloquear' : 'bloquear';
    setConfirmModal({
      isOpen: true,
      title: `${currentBlocked ? 'Desbloquear' : 'Bloquear'} Aluno`,
      message: `Tem certeza de que deseja ${actionText} este aluno?`,
      isDestructive: !currentBlocked,
      onConfirm: async () => {
        try {
          await updateDoc(doc(db, 'users', userId), {
            blocked: !currentBlocked
          });
        } catch (err) {
          console.error(err);
          alert('Erro ao alterar status do usuário.');
        }
      }
    });
  };

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!appUser) return;
    if (!msgRecipientId) {
      alert('Por favor, selecione um destinatário (aluno ou turma).');
      return;
    }
    if (!msgTitle.trim() || !msgText.trim()) {
      alert('Por favor, preencha o assunto e o corpo da mensagem.');
      return;
    }

    setMsgSaving(true);
    try {
      const messageId = `msg_${Date.now()}`;
      
      let recipientName = '';
      if (msgType === 'individual') {
        const student = students.find(s => s.id === msgRecipientId);
        recipientName = student ? student.name : 'Aluno';
      } else {
        const cls = classes.find(c => c.code === msgRecipientId);
        recipientName = cls ? cls.name : 'Turma';
      }

      const newMessage: Message = {
        senderId: appUser.id,
        senderName: appUser.name,
        type: msgType,
        recipientId: msgRecipientId,
        recipientName,
        title: msgTitle.trim(),
        text: msgText.trim(),
        createdAt: Date.now()
      };

      await setDoc(doc(db, 'messages', messageId), newMessage);
      
      // Reset form variables
      setMsgTitle('');
      setMsgText('');
      setMsgRecipientId('');
      setUserSubTab('history');
      alert('Mensagem enviada com sucesso!');
    } catch (err) {
      console.error('Erro ao enviar mensagem:', err);
      alert('Ocorreu um erro ao enviar a mensagem. Verifique se tem permissão.');
    } finally {
      setMsgSaving(false);
    }
  };

  const handleDeleteMessage = (msgId: string) => {
    if (!msgId) return;
    setConfirmModal({
      isOpen: true,
      title: 'Excluir Comunicado',
      message: 'Tem certeza de que deseja excluir esta mensagem? Ela deixará de aparecer para os destinatários.',
      onConfirm: async () => {
        try {
          await deleteDoc(doc(db, 'messages', msgId));
        } catch (err) {
          console.error(err);
          alert('Erro ao excluir mensagem.');
        }
      }
    });
  };

  const handleCopyCode = (code: string) => {
    navigator.clipboard.writeText(code);
    setCopiedCode(code);
    setTimeout(() => {
      setCopiedCode(null);
    }, 2000);
  };

  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 200 * 1024) {
      alert('Por favor, envie um arquivo de imagem menor que 200KB.');
      return;
    }

    const reader = new FileReader();
    reader.onloadend = () => {
      if (typeof reader.result === 'string') {
        setEditorLogoUrl(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleRemoveLogo = () => {
    setEditorLogoUrl('');
  };

  const handleSaveBranding = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editorAppName.trim()) return;
    try {
      setIsSavingBranding(true);
      await updateBranding({
        appName: editorAppName.trim(),
        logoUrl: editorLogoUrl,
        primaryColor: editorPrimaryColor
      });
      setSaveSuccess(true);
      setTimeout(() => setSaveSuccess(false), 3000);
    } catch (err) {
      console.error(err);
      alert('Erro ao salvar as configurações de aparência.');
    } finally {
      setIsSavingBranding(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Teacher Dashboard</h1>
          <p className="text-slate-500 mt-1">Manage your educational activities and games.</p>
        </div>
        <Link 
          to="/admin/activity/new"
          className={`inline-flex items-center space-x-2 text-white font-bold px-4 py-2 rounded-xl transition-colors shadow-sm ${theme.primaryBg} ${theme.primaryHoverBg}`}
        >
          <Plus className="w-5 h-5" />
          <span>Nova Atividade</span>
        </Link>
      </div>

      {/* Tab Switcher */}
      <div className="flex border-b border-slate-200 gap-2 mb-6">
        <button
          onClick={() => setActiveTab('activities')}
          className={`flex items-center gap-2 pb-4 px-4 text-sm font-bold transition-colors relative focus:outline-none cursor-pointer ${
            activeTab === 'activities' 
              ? `${theme.primaryText} border-b-2 ${theme.primaryBorder}` 
              : 'text-slate-400 hover:text-slate-600'
          }`}
        >
          <LayoutGrid className="w-5 h-5" />
          <span>Atividades / Jogos</span>
        </button>
        <button
          onClick={() => setActiveTab('classes')}
          className={`flex items-center gap-2 pb-4 px-4 text-sm font-bold transition-colors relative focus:outline-none cursor-pointer ${
            activeTab === 'classes' 
              ? `${theme.primaryText} border-b-2 ${theme.primaryBorder}` 
              : 'text-slate-400 hover:text-slate-600'
          }`}
        >
          <GraduationCap className="w-5 h-5" />
          <span>Gestão de Turmas</span>
        </button>
        <button
          onClick={() => setActiveTab('branding')}
          className={`flex items-center gap-2 pb-4 px-4 text-sm font-bold transition-colors relative focus:outline-none cursor-pointer ${
            activeTab === 'branding' 
              ? `${theme.primaryText} border-b-2 ${theme.primaryBorder}` 
              : 'text-slate-400 hover:text-slate-600'
          }`}
        >
          <Palette className="w-5 h-5" />
          <span>Aparência e Nome</span>
        </button>
        <button
          onClick={() => setActiveTab('reports')}
          className={`flex items-center gap-2 pb-4 px-4 text-sm font-bold transition-colors relative focus:outline-none cursor-pointer ${
            activeTab === 'reports' 
              ? `${theme.primaryText} border-b-2 ${theme.primaryBorder}` 
              : 'text-slate-400 hover:text-slate-600'
          }`}
        >
          <BarChart3 className="w-5 h-5" />
          <span>Desempenho e Engajamento</span>
        </button>
        <button
          onClick={() => setActiveTab('users')}
          className={`flex items-center gap-2 pb-4 px-4 text-sm font-bold transition-colors relative focus:outline-none cursor-pointer ${
            activeTab === 'users' 
              ? `${theme.primaryText} border-b-2 ${theme.primaryBorder}` 
              : 'text-slate-400 hover:text-slate-600'
          }`}
        >
          <Users className="w-5 h-5" />
          <span>Gestão de Alunos</span>
        </button>
      </div>

      {activeTab === 'activities' && (
        <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-sm">
          <div className="p-4 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
            <h2 className="font-bold flex items-center gap-2 text-slate-800">
              <LayoutGrid className={`w-5 h-5 ${theme.primaryText}`} /> Minhas Atividades
            </h2>
          </div>
          {loading ? (
            <div className="p-8 text-center text-slate-500">Buscando atividades...</div>
          ) : activities.length === 0 ? (
            <div className="p-12 text-center">
              <div className={`inline-flex p-4 rounded-2xl ${theme.primaryBgLight} ${theme.primaryText} mb-4`}>
                <FileText className="w-8 h-8" />
              </div>
              <h3 className="text-lg font-bold text-slate-800 mb-1">Nenhuma atividade criada</h3>
              <p className="text-slate-500 mb-6">Crie seu primeiro jogo, quiz ou lição em vídeo.</p>
              <Link 
                to="/admin/activity/new"
                className="inline-flex bg-white items-center space-x-2 border border-slate-200 text-slate-700 font-bold px-5 py-2.5 rounded-xl hover:bg-slate-50 transition shadow-sm"
              >
                <Plus className="w-5 h-5" />
                <span>Criar Atividade</span>
              </Link>
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {activities.map((act) => (
                <div key={act.id} className="p-5 hover:bg-slate-50 transition-colors flex flex-col sm:flex-row items-center justify-between gap-4 group">
                  <div className="flex items-center gap-4 w-full sm:w-auto overflow-hidden">
                    <div className={`p-3 rounded-xl flex-shrink-0 ${act.status === 'published' ? `${theme.primaryBgLight} ${theme.primaryText}` : 'bg-slate-100 text-slate-500'}`}>
                      {act.type === 'game_quiz' && <List className="w-6 h-6" />}
                      {act.type === 'game_arcade' && <Gamepad2 className="w-6 h-6" />}
                      {act.type === 'game_match' && <LayoutGrid className="w-6 h-6" />}
                      {act.type === 'test' && <GraduationCap className="w-6 h-6" />}
                      {act.type === 'video' && <Play className="w-6 h-6" />}
                      {(act.type === 'audio' || act.type === 'exercise') && <FileText className="w-6 h-6" />}
                    </div>
                    <div>
                      <h3 className="font-bold text-lg text-slate-800 truncate mb-1">{act.title}</h3>
                      <div className="flex flex-wrap items-center gap-3 text-sm text-slate-500 font-medium tracking-tight">
                        <span className="capitalize">{act.type.replace('_', ' ')}</span>
                        <span className="text-slate-300">•</span>
                        <span className={`px-2.5 py-0.5 rounded-md text-xs font-bold uppercase tracking-wider ${
                          act.status === 'published' ? 'bg-green-100 text-green-700' : 'bg-amber-100 text-amber-700'
                        }`}>
                          {act.status}
                        </span>
                        {act.dueDate && (
                           <>
                             <span className="text-slate-300">•</span>
                             <span className="flex items-center gap-1.5 min-w-0">
                               <Calendar className="w-4 h-4 flex-shrink-0" /> Prazo: {format(new Date(act.dueDate), 'dd/MM/yyyy')}
                             </span>
                           </>
                        )}
                      </div>
                    </div>
                  </div>
                  
                  <div className="flex items-center space-x-2 w-full sm:w-auto justify-end opacity-100 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity">
                    <Link
                      to={`/admin/activity/${act.id}/submissions`}
                      className={`p-2.5 text-slate-400 bg-white border border-slate-200 rounded-xl hover:bg-slate-50 transition shadow-sm hover:${theme.primaryText}`}
                      title="Visualizar Respostas"
                    >
                      <Users className="w-4 h-4" />
                    </Link>
                    <Link
                      to={`/activity/${act.id}`}
                      className={`p-2.5 text-slate-400 bg-white border border-slate-200 rounded-xl hover:bg-slate-50 transition shadow-sm hover:${theme.primaryText}`}
                      title="Preview"
                    >
                      <Play className="w-4 h-4" />
                    </Link>
                    <Link
                      to={`/admin/activity/${act.id}/edit`}
                      className={`p-2.5 text-slate-400 bg-white border border-slate-200 rounded-xl hover:bg-slate-50 transition shadow-sm hover:${theme.primaryText}`}
                      title="Edit"
                    >
                      <Edit className="w-4 h-4" />
                    </Link>
                    <button
                      onClick={() => handleDeleteActivity(act.id || '')}
                      className="p-2.5 text-slate-400 bg-white border border-slate-200 rounded-xl hover:bg-red-50 hover:text-red-700 transition shadow-sm cursor-pointer"
                      title="Excluir Atividade"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {activeTab === 'classes' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Create Class Column */}
          <div className="lg:col-span-1 bg-white border border-slate-200 p-6 rounded-2xl shadow-sm h-fit">
            <h2 className="text-lg font-bold text-slate-900 mb-1">Criar Nova Turma</h2>
            <p className="text-slate-500 text-sm mb-5">Crie uma turma e gere um código exclusivo para seus alunos.</p>
            
            <form onSubmit={handleCreateClass} className="space-y-4">
              <div>
                <label className="block text-sm font-bold text-slate-700 mb-1.5 font-sans">Nome da Turma</label>
                <input
                  type="text"
                  required
                  value={newClassName}
                  onChange={(e) => setNewClassName(e.target.value)}
                  className={`w-full text-slate-950 px-4 py-3 border border-slate-200 rounded-xl outline-none focus:ring-2 ${theme.primaryFocusRing} bg-slate-50 focus:bg-white transition-colors placeholder-slate-400 font-sans`}
                  placeholder="Ex: 5° Ano - Inglês"
                />
              </div>
              <button
                type="submit"
                disabled={isCreatingClass}
                className={`w-full cursor-pointer text-white font-bold py-3 px-4 rounded-xl transition disabled:opacity-50 shadow-sm ${theme.primaryBg} ${theme.primaryHoverBg}`}
              >
                {isCreatingClass ? 'Gerando...' : 'Criar Turma & Gerar Código'}
              </button>
            </form>
          </div>

          {/* Class List Column */}
          <div className="lg:col-span-2 bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-sm">
            <div className="p-4 border-b border-slate-200 bg-slate-50">
              <h2 className="font-bold flex items-center gap-2 text-slate-800">
                <GraduationCap className={`w-5 h-5 ${theme.primaryText}`} /> Turmas Ativas ({classes.length})
              </h2>
            </div>

            {classesLoading ? (
              <div className="p-8 text-center text-slate-500 font-sans">Buscando turmas...</div>
            ) : classes.length === 0 ? (
              <div className="p-12 text-center">
                <div className={`inline-flex p-4 rounded-2xl ${theme.primaryBgLight} ${theme.primaryText} mb-3`}>
                  <GraduationCap className="w-8 h-8" />
                </div>
                <h3 className="text-lg font-bold text-slate-800 font-sans">Nenhuma turma cadastrada</h3>
                <p className="text-slate-500 text-sm max-w-sm mx-auto mt-1 font-sans">Crie sua primeira turma ao lado para receber alunos e visualizar suas produções.</p>
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {classes.map((cls) => {
                  const enrolledStudents = students.filter(s => s.classCode === cls.code);
                  return (
                    <div key={cls.id} className="p-5 hover:bg-slate-50 transition-colors space-y-3">
                      <div className="flex items-start justify-between gap-4">
                        <div>
                          <h3 className="font-bold text-lg text-slate-900 font-sans">{cls.name}</h3>
                          <div className="flex items-center gap-2 text-slate-500 text-xs mt-1 font-medium font-sans">
                            <Calendar className="w-3.5 h-3.5" />
                            Criada em: {format(new Date(cls.createdAt), 'dd/MM/yyyy')}
                          </div>
                        </div>

                        <div className="flex items-center gap-2">
                          <button
                            onClick={() => handleDeleteClass(cls.id || '')}
                            className="p-2 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-xl transition cursor-pointer"
                            title="Excluir Turma"
                          >
                            <Trash2 className="w-5 h-5" />
                          </button>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-4 pt-2 border-t border-slate-100">
                        {/* Class Code Display Box */}
                        <div className="flex items-center gap-2 bg-slate-100 border border-slate-200 px-3 py-1.5 rounded-xl">
                          <span className="text-xs font-bold text-slate-500 uppercase tracking-wider font-sans">CÓDIGO:</span>
                          <span className={`font-mono font-black tracking-widest text-base ${theme.primaryText}`}>{cls.code}</span>
                          <button
                            onClick={() => handleCopyCode(cls.code)}
                            className="p-1 text-slate-400 hover:text-slate-600 hover:bg-slate-200 rounded transition cursor-pointer"
                            title="Copiar Código"
                          >
                            {copiedCode === cls.code ? <Check className="w-4 h-4 text-green-600" /> : <Copy className="w-4 h-4" />}
                          </button>
                        </div>

                        {/* Enrolled Students Counter and Roster */}
                        <div className="text-sm font-medium text-slate-600 font-sans">
                          {enrolledStudents.length === 1 ? '1 aluno cadastrado' : `${enrolledStudents.length} alunos cadastrados`}
                        </div>
                      </div>

                      {enrolledStudents.length > 0 && (
                        <div className="bg-slate-50 p-3 rounded-xl border border-slate-100 text-xs text-slate-600 space-y-1">
                          <div className="font-bold text-slate-700 pb-1 border-b border-slate-100 font-sans">Alunos na Turma:</div>
                          <div className="flex flex-wrap gap-2 pt-1">
                            {enrolledStudents.map((student) => (
                              <span key={student.id} className="bg-white border border-slate-200 px-2.5 py-1 rounded-lg font-medium text-slate-700 inline-flex items-center gap-1 font-sans">
                                <span className="w-1.5 h-1.5 bg-green-500 rounded-full"></span>
                                {student.name}
                              </span>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {activeTab === 'branding' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Editor Column */}
          <div className="lg:col-span-2 bg-white border border-slate-200 p-6 rounded-2xl shadow-sm space-y-6">
            <div>
              <h2 className="text-xl font-bold text-slate-900 tracking-tight">Personalizar Identidade Visual</h2>
              <p className="text-slate-500 text-sm mt-1 font-medium">Altere o nome da ferramenta, logotipo e o esquema de cores aplicados a alunos e professores.</p>
            </div>

            <form onSubmit={handleSaveBranding} className="space-y-6">
              {/* Tool Name */}
              <div className="space-y-2">
                <label className="block text-sm font-bold text-slate-700">Nome da Ferramenta</label>
                <input
                  type="text"
                  required
                  maxLength={50}
                  value={editorAppName}
                  onChange={(e) => setEditorAppName(e.target.value)}
                  className={`w-full text-slate-950 px-4 py-3 border border-slate-200 rounded-xl outline-none focus:ring-2 ${theme.primaryFocusRing} bg-slate-50 focus:bg-white transition-colors`}
                  placeholder="Ex: LinguaFlow"
                />
              </div>

              {/* Color Themes Preset (Circles Selection) */}
              <div className="space-y-2">
                <label className="block text-sm font-bold text-slate-700">Cor Principal (Tema)</label>
                <div className="flex flex-wrap gap-3">
                  {[
                    { id: 'indigo', name: 'Índigo (Padrão)', bg: 'bg-indigo-600' },
                    { id: 'blue', name: 'Azul', bg: 'bg-blue-600' },
                    { id: 'emerald', name: 'Esmeralda', bg: 'bg-emerald-600' },
                    { id: 'violet', name: 'Violeta', bg: 'bg-violet-600' },
                    { id: 'rose', name: 'Rosa Chiclete', bg: 'bg-rose-600' },
                    { id: 'amber', name: 'Âmbar', bg: 'bg-amber-500' }
                  ].map((colorPreset) => (
                    <button
                      key={colorPreset.id}
                      type="button"
                      onClick={() => setEditorPrimaryColor(colorPreset.id)}
                      className={`flex items-center gap-2 px-3 py-2 border rounded-xl transition cursor-pointer text-xs font-bold ${
                        editorPrimaryColor === colorPreset.id
                          ? 'border-slate-400 bg-slate-50 text-slate-900'
                          : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      <span className={`w-4 h-4 rounded-full ${colorPreset.bg} flex items-center justify-center text-white`}>
                        {editorPrimaryColor === colorPreset.id && <Check className="w-2.5 h-2.5" />}
                      </span>
                      <span>{colorPreset.name}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Logo Settings */}
              <div className="space-y-4">
                <label className="block text-sm font-bold text-slate-700">Logotipo da Ferramenta</label>
                
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {/* Option 1: URL */}
                  <div className="border border-slate-200 p-4 rounded-xl bg-slate-50 space-y-2.5">
                    <span className="flex items-center gap-1.5 text-xs font-bold text-slate-500 uppercase tracking-wider">
                      <LinkIcon className="w-4 h-4 text-slate-400" /> Via URL de Imagem
                    </span>
                    <input
                      type="url"
                      value={editorLogoUrl && editorLogoUrl.startsWith('data:') ? '' : editorLogoUrl}
                      onChange={(e) => setEditorLogoUrl(e.target.value)}
                      className={`w-full text-slate-950 px-3 py-2 border border-slate-200 rounded-lg text-sm bg-white outline-none focus:ring-2 ${theme.primaryFocusRing}`}
                      placeholder="https://exemplo.com/logo.png"
                      disabled={editorLogoUrl && editorLogoUrl.startsWith('data:')}
                    />
                    {editorLogoUrl && editorLogoUrl.startsWith('data:') && (
                      <p className="text-[10px] text-amber-600 font-medium">Limpando o upload abaixo você poderá preencher a URL.</p>
                    )}
                  </div>

                  {/* Option 2: Upload */}
                  <div className="border border-slate-200 p-4 rounded-xl bg-slate-50 space-y-2.5">
                    <span className="flex items-center gap-1.5 text-xs font-bold text-slate-500 uppercase tracking-wider">
                      <Upload className="w-4 h-4 text-slate-400" /> Upload de Arquivo
                    </span>
                    <div className="relative">
                      <input
                        type="file"
                        accept="image/png, image/jpeg, image/jpg, image/svg+xml, image/webp"
                        onChange={handleLogoUpload}
                        className="hidden"
                        id="logo-upload-input"
                      />
                      <label
                        htmlFor="logo-upload-input"
                        className={`w-full flex items-center justify-center gap-2 border border-dashed border-slate-300 rounded-lg bg-white px-4 py-2 hover:bg-slate-50 transition cursor-pointer text-xs font-bold ${theme.primaryText}`}
                      >
                        <ImageIcon className="w-4 h-4" />
                        <span>Selecionar Imagem</span>
                      </label>
                    </div>
                    <p className="text-[10px] text-slate-400">PNG, JPG, SVG ou WEBP (Máx. 200KB)</p>
                  </div>
                </div>

                {/* Logo Preview box */}
                {editorLogoUrl && (
                  <div className="flex items-center gap-4 bg-slate-50 p-4 rounded-xl border border-slate-200">
                    <div className="w-14 h-14 rounded-xl flex items-center justify-center border border-slate-200 bg-white overflow-hidden p-1.5">
                      <img src={editorLogoUrl} alt="Logo Preview" className="w-full h-full object-contain" referrerPolicy="no-referrer" />
                    </div>
                    <div className="flex-1 overflow-hidden">
                      <p className="text-xs font-bold text-slate-700">Preview do Logotipo</p>
                      <p className="text-[10px] text-slate-400 truncate max-w-full">{editorLogoUrl.startsWith('data:') ? 'Arquivo carregado localmente' : editorLogoUrl}</p>
                    </div>
                    <button
                      type="button"
                      onClick={handleRemoveLogo}
                      className="text-xs font-bold text-red-500 hover:text-red-700 hover:bg-red-50 px-2.5 py-1.5 rounded-lg border border-red-100 bg-white transition cursor-pointer"
                    >
                      Remover
                    </button>
                  </div>
                )}
              </div>

              {/* Action buttons */}
              <div className="pt-4 border-t border-slate-100 flex items-center justify-between gap-4">
                <div>
                  {saveSuccess && (
                    <span className="text-xs font-bold text-green-600 bg-green-50 px-4 py-2 border border-green-100 rounded-xl inline-flex items-center gap-1.5">
                      <Check className="w-4 h-4" /> Identidade salva com sucesso!
                    </span>
                  )}
                </div>
                <button
                  type="submit"
                  disabled={isSavingBranding}
                  className={`cursor-pointer text-white font-bold px-6 py-2.5 rounded-xl transition shadow-sm ${theme.primaryBg} ${theme.primaryHoverBg} disabled:opacity-50`}
                >
                  {isSavingBranding ? 'Salvando...' : 'Salvar Alterações'}
                </button>
              </div>
            </form>
          </div>

          {/* Interactive Preview Mockup Column */}
          <div className="lg:col-span-1 space-y-4">
            <h3 className="text-xs font-bold text-slate-500 uppercase tracking-wider pl-1 font-sans">Visualização em Tempo Real</h3>
            
            <div className="bg-slate-900 text-slate-100 rounded-2xl shadow-lg border border-slate-800 overflow-hidden text-xs">
              {/* Fake Chrome window heading */}
              <div className="bg-slate-950 px-4 py-2 flex items-center justify-between border-b border-slate-800">
                <div className="flex gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-red-400"></span>
                  <span className="w-2.5 h-2.5 rounded-full bg-yellow-400"></span>
                  <span className="w-2.5 h-2.5 rounded-full bg-green-400"></span>
                </div>
                <span className="text-[10px] text-slate-500 font-mono select-none">{editorAppName.replace(/\s+/g, '').toLowerCase()}.edu</span>
                <span className="w-8"></span>
              </div>

              {/* Mock App Header */}
              <div className="bg-white text-slate-800 border-b border-slate-200 p-3 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className={`w-6 h-6 rounded-md flex items-center justify-center p-0.5 text-white ${
                    editorPrimaryColor === 'indigo' ? 'bg-indigo-600' :
                    editorPrimaryColor === 'blue' ? 'bg-blue-600' :
                    editorPrimaryColor === 'emerald' ? 'bg-emerald-600' :
                    editorPrimaryColor === 'violet' ? 'bg-violet-600' :
                    editorPrimaryColor === 'rose' ? 'bg-rose-600' : 'bg-amber-500'
                  }`}>
                    {editorLogoUrl ? (
                      <img src={editorLogoUrl} alt="Logo" className="w-full h-full object-contain" referrerPolicy="no-referrer" />
                    ) : (
                      <BookOpen className="w-3.5 h-3.5" />
                    )}
                  </div>
                  <span className="font-bold text-xs">{editorAppName || 'LinguaFlow'}</span>
                </div>
                <div className="flex items-center gap-2 text-[9px] text-slate-400 font-bold">
                  <span className={
                    editorPrimaryColor === 'indigo' ? 'text-indigo-600' :
                    editorPrimaryColor === 'blue' ? 'text-blue-600' :
                    editorPrimaryColor === 'emerald' ? 'text-emerald-600' :
                    editorPrimaryColor === 'violet' ? 'text-violet-600' :
                    editorPrimaryColor === 'rose' ? 'text-rose-600' : 'text-amber-500'
                  }>Aluno</span>
                  <span className="h-2 w-[1.5px] bg-slate-200"></span>
                  <span>Sair</span>
                </div>
              </div>

              {/* Mock App Body */}
              <div className="bg-slate-50 p-4 text-slate-800 space-y-3 min-h-[170px]">
                <div className="space-y-0.5">
                  <h4 className="font-bold text-xs">Meus Jogos de Inglês</h4>
                  <p className="text-[10px] text-slate-400">Código da turma: <strong>ABC123</strong></p>
                </div>

                <div className="bg-white p-3 border border-slate-200 rounded-xl shadow-sm space-y-2">
                  <div className="flex justify-between items-center">
                    <span className="font-bold text-xs">Desafio de Vocabulário</span>
                    <span className={`px-2 py-0.5 rounded text-[8px] font-bold text-white uppercase ${
                      editorPrimaryColor === 'indigo' ? 'bg-indigo-600' :
                      editorPrimaryColor === 'blue' ? 'bg-blue-600' :
                      editorPrimaryColor === 'emerald' ? 'bg-emerald-600' :
                      editorPrimaryColor === 'violet' ? 'bg-violet-600' :
                      editorPrimaryColor === 'rose' ? 'bg-rose-600' : 'bg-amber-500'
                    }`}>Quiz</span>
                  </div>
                  <p className="text-[9px] text-slate-400 line-clamp-1">Aprenda novos termos e adjetivos de forma divertida.</p>
                  
                  <div className="flex gap-2 pt-1">
                    <button type="button" className={`px-3 py-1 text-[9px] font-bold text-white rounded-lg cursor-default shadow-sm ${
                      editorPrimaryColor === 'indigo' ? 'bg-indigo-600' :
                      editorPrimaryColor === 'blue' ? 'bg-blue-600' :
                      editorPrimaryColor === 'emerald' ? 'bg-emerald-600' :
                      editorPrimaryColor === 'violet' ? 'bg-violet-600' :
                      editorPrimaryColor === 'rose' ? 'bg-rose-600' : 'bg-amber-500'
                    }`}>Jogar Agora</button>
                    <button type="button" className="px-3 py-1 text-[9px] font-bold text-slate-500 bg-slate-100 rounded-lg cursor-default">Status: Pendente</button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'reports' && (() => {
        const formatTime = (seconds: number) => {
          if (!seconds) return '--';
          if (seconds < 60) return `${seconds}s`;
          const mins = Math.floor(seconds / 60);
          const secs = seconds % 60;
          return secs > 0 ? `${mins}m ${secs}s` : `${mins}m`;
        };

        // Analytics computation engine
        const getRealAnalyticsData = () => {
          // 1. Class average and participation comparison
          const classAvgData = classes.map(cls => {
            const classStudents = students.filter(s => s.classCode === cls.code);
            const activeActs = activities.filter(a => a.status === 'published');
            const totalPossibleSubmissions = classStudents.length * activeActs.length;
            
            let completedCount = 0;
            let scoreSum = 0;
            let scoredCount = 0;

            classStudents.forEach(student => {
              activeActs.forEach(act => {
                const key = `${student.id}_${act.id}`;
                const prog = progresses[key];
                if (prog) {
                  if (prog.status === 'completed') {
                    completedCount++;
                  }
                  if (prog.score !== undefined) {
                    scoreSum += prog.score;
                    scoredCount++;
                  }
                }
              });
            });

            const averageScore = scoredCount > 0 ? Math.round(scoreSum / scoredCount) : 0;
            const participationRate = totalPossibleSubmissions > 0 ? Math.round((completedCount / totalPossibleSubmissions) * 100) : 0;

            return {
              id: cls.id,
              code: cls.code,
              name: cls.name,
              media: averageScore,
              participacao: participationRate,
              studentCount: classStudents.length
            };
          });

          // 2. Engagement status per activity list
          const engagementByActivity = activities.map(act => {
            let completed = 0;
            let pending = 0;
            let notStarted = 0;

            students.forEach(student => {
              const key = `${student.id}_${act.id}`;
              const prog = progresses[key];
              if (prog) {
                if (prog.status === 'completed') {
                  completed++;
                } else if (prog.status === 'pending') {
                  pending++;
                } else {
                  notStarted++;
                }
              } else {
                notStarted++;
              }
            });

            return {
              name: act.title,
              id: act.id,
              completed,
              pending,
              notStarted
            };
          });

          // 3. Class grade distribution buckets helper
          const getScoreDistributionForClass = (classCode: string) => {
            const classStudents = students.filter(s => s.classCode === classCode);
            const scoreRanges = [
              { range: '0-50% (Atenção)', value: 0 },
              { range: '51-70% (Regular)', value: 0 },
              { range: '71-90% (Bom)', value: 0 },
              { range: '91-100% (Excelente)', value: 0 }
            ];

            classStudents.forEach(student => {
              activities.forEach(act => {
                const key = `${student.id}_${act.id}`;
                const prog = progresses[key];
                if (prog && prog.score !== undefined) {
                  const score = prog.score;
                  if (score <= 50) scoreRanges[0].value++;
                  else if (score <= 70) scoreRanges[1].value++;
                  else if (score <= 90) scoreRanges[2].value++;
                  else scoreRanges[3].value++;
                }
              });
            });

            return scoreRanges;
          };

          return {
            classAvgData,
            engagementByActivity,
            getScoreDistributionForClass
          };
        };

        const getHEXColor = (colorName: string) => {
          switch (colorName) {
            case 'blue': return '#2563eb';
            case 'emerald': return '#10b981';
            case 'violet': return '#7c3aed';
            case 'rose': return '#e11d48';
            case 'amber': return '#f59e0b';
            default: return '#6366f1'; // Indigo
          }
        };

        const primaryHex = getHEXColor(branding.primaryColor || 'indigo');
        const realAnalytics = getRealAnalyticsData();

        // Quantities & metric scopes
        const totalClassesCount = showDemoData ? 3 : classes.length;
        const totalStudentsCount = showDemoData ? 32 : students.length;
        
        const activeSubmCount = Object.values(progresses).filter((p: any) => p && p.status === 'completed').length;
        const scoredEntries = Object.values(progresses).filter((p: any) => p && p.score !== undefined);
        let totalScoreSum = 0;
        scoredEntries.forEach((p: any) => {
          totalScoreSum += Number(p.score || 0);
        });
        const realGlobalAvg = scoredEntries.length > 0
          ? Math.round(totalScoreSum / scoredEntries.length)
          : 0;

        const displayGlobalAvg = showDemoData ? 82 : realGlobalAvg;
        const displayCompletions = showDemoData ? 65 : activeSubmCount;

        // Structured chart datasets
        const engagementData = showDemoData 
          ? [
              { name: 'Quiz de Verbos', completed: 18, pending: 4, notStarted: 3 },
              { name: 'Arcade de Vocabulário', completed: 15, pending: 6, notStarted: 4 },
              { name: 'Listening Dialogue', completed: 22, pending: 1, notStarted: 2 },
              { name: 'Pretérito Contínuo Video', completed: 10, pending: 12, notStarted: 3 }
            ]
          : realAnalytics.engagementByActivity.slice(0, 10).map((item) => ({
              name: item.name.length > 20 ? item.name.substring(0, 20) + '...' : item.name,
              completed: item.completed,
              pending: item.pending,
              notStarted: item.notStarted
            }));

        const classPerformanceData = showDemoData
          ? [
              { name: '9º Ano - A', media: 85, participacao: 92 },
              { name: '8º Ano - B', media: 74, participacao: 84 },
              { name: 'Ensino Médio - 1A', media: 89, participacao: 96 }
            ]
          : realAnalytics.classAvgData.map((item) => ({
              name: item.name,
              media: item.media,
              participacao: item.participacao
            }));

        const classOptions = showDemoData 
          ? [
              { code: 'N9A123', name: '9º Ano - A' },
              { code: 'M8B456', name: '8º Ano - B' },
              { code: 'EM1A78', name: 'Ensino Médio - 1A' }
            ]
          : classes.map(cls => ({ code: cls.code, name: cls.name }));

        const distributionClassCode = selectedClassId === 'all' 
          ? (classOptions[0]?.code || '') 
          : selectedClassId;

        const distributionData = showDemoData
          ? (distributionClassCode === 'M8B456'
              ? [
                  { range: '0-50% (Atenção)', value: 5 },
                  { range: '51-70% (Regular)', value: 8 },
                  { range: '71-90% (Bom)', value: 9 },
                  { range: '91-100% (Excelente)', value: 3 }
                ]
              : distributionClassCode === 'EM1A78'
              ? [
                  { range: '0-50% (Atenção)', value: 1 },
                  { range: '51-70% (Regular)', value: 2 },
                  { range: '71-90% (Bom)', value: 11 },
                  { range: '91-100% (Excelente)', value: 11 }
                ]
              : [
                  { range: '0-50% (Atenção)', value: 2 },
                  { range: '51-70% (Regular)', value: 4 },
                  { range: '71-90% (Bom)', value: 12 },
                  { range: '91-100% (Excelente)', value: 7 }
                ]
            )
          : realAnalytics.getScoreDistributionForClass(distributionClassCode);

        return (
          <div className="space-y-6">
            {/* Simulation/Real Mode Toggle */}
            <div className="flex flex-col sm:flex-row items-center justify-between gap-4 p-4 border border-indigo-100 bg-indigo-50/50 rounded-2xl">
              <div className="flex gap-3 items-center">
                <div className={`p-2.5 rounded-xl text-white ${theme.primaryBg}`}>
                  <TrendingUp className="w-5.5 h-5.5" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-800">Visualização de Painel Executivo</h3>
                  <p className="text-xs text-slate-500 font-medium">
                    {showDemoData 
                      ? "Exibindo dados de simulação integrados. Crie atividades e colete respostas das turmas para ver métricas em tempo real."
                      : "Exibindo dados em tempo real extraídos das atividades da sua sala."}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowDemoData(!showDemoData)}
                className={`px-4 py-2 border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 rounded-xl text-xs font-bold transition flex items-center gap-1.5 shadow-sm cursor-pointer hover:border-slate-300`}
              >
                <span className="w-2 h-2 rounded-full bg-green-500 animate-pulse"></span>
                <span>Mudar para {showDemoData ? "Dados Reais" : "Dados Demo"}</span>
              </button>
            </div>

            {/* Metrics Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm flex items-center gap-4 hover:shadow-md transition-shadow">
                <div className={`p-3 rounded-xl ${theme.primaryBgLight} ${theme.primaryText}`}>
                  <GraduationCap className="w-6 h-6" />
                </div>
                <div>
                  <p className="text-xs font-bold text-slate-400 uppercase tracking-widest font-sans">Total de Turmas</p>
                  <h4 className="text-2xl font-black text-slate-800 tracking-tight mt-0.5">{totalClassesCount}</h4>
                </div>
              </div>

              <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm flex items-center gap-4 hover:shadow-md transition-shadow">
                <div className="p-3 rounded-xl bg-blue-50 text-blue-600">
                  <Users className="w-6 h-6" />
                </div>
                <div>
                  <p className="text-xs font-bold text-slate-400 uppercase tracking-widest font-sans">Alunos Ativos</p>
                  <h4 className="text-2xl font-black text-slate-800 tracking-tight mt-0.5">{totalStudentsCount}</h4>
                </div>
              </div>

              <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm flex items-center gap-4 hover:shadow-md transition-shadow">
                <div className="p-3 rounded-xl bg-emerald-50 text-emerald-600">
                  <Award className="w-6 h-6" />
                </div>
                <div>
                  <p className="text-xs font-bold text-slate-400 uppercase tracking-widest font-sans">Nota Média</p>
                  <h4 className="text-2xl font-black text-slate-800 tracking-tight mt-0.5">{displayGlobalAvg}%</h4>
                </div>
              </div>

              <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm flex items-center gap-4 hover:shadow-md transition-shadow">
                <div className="p-3 rounded-xl bg-violet-50 text-violet-600">
                  <Check className="w-6 h-6" />
                </div>
                <div>
                  <p className="text-xs font-bold text-slate-400 uppercase tracking-widest font-sans">Atividades Entregues</p>
                  <h4 className="text-2xl font-black text-slate-800 tracking-tight mt-0.5">{displayCompletions}</h4>
                </div>
              </div>
            </div>

            {/* Dashboard Graphs Section */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Stacked Chart for Student Engagement */}
              <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-4">
                <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2">
                  <div>
                    <h3 className="text-base font-bold text-slate-800 flex items-center gap-1.5 font-sans">
                      <TrendingUp className={`w-5 h-5 ${theme.primaryText}`} /> Engajamento por Atividade
                    </h3>
                    <p className="text-xs text-slate-400 font-medium">Entregas de jogos e lições feitas pelos alunos</p>
                  </div>
                  <div className="flex items-center gap-3 text-[10px] font-bold text-slate-500 font-sans">
                    <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded bg-emerald-500"></span> Concluídos</span>
                    <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded bg-amber-400"></span> Pendentes</span>
                    <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded bg-slate-200"></span> Não Iniciados</span>
                  </div>
                </div>

                <div className="h-72 w-full font-sans text-xs">
                  {engagementData.length === 0 ? (
                    <div className="h-full flex items-center justify-center text-slate-400">Nenhuma atividade ativa cadastrada</div>
                  ) : (
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={engagementData} margin={{ top: 10, right: 10, left: -22, bottom: 0 }}>
                        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                        <XAxis dataKey="name" stroke="#94a3b8" fontSize={10} tickLine={false} />
                        <YAxis stroke="#94a3b8" fontSize={10} tickLine={false} />
                        <Tooltip 
                          contentStyle={{ backgroundColor: 'white', borderRadius: '12px', border: '1.5px solid #e2e8f0', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }}
                          labelClassName="font-bold text-slate-700 text-xs font-sans mb-1"
                        />
                        <Bar name="Concluídos" dataKey="completed" stackId="engagement" fill="#10b981" />
                        <Bar name="Pendentes" dataKey="pending" stackId="engagement" fill="#fbbf24" />
                        <Bar name="Não Iniciados" dataKey="notStarted" stackId="engagement" fill="#e2e8f0" radius={[4, 4, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  )}
                </div>
              </div>

              {/* Class Performance Chart */}
              <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-4">
                <div>
                  <h3 className="text-base font-bold text-slate-800 flex items-center gap-1.5 font-sans">
                    <Award className="w-5 h-5 text-blue-500" /> Desempenho Médio das Turmas
                  </h3>
                  <p className="text-xs text-slate-400 font-medium">Pontuação média e taxa de participação por turma</p>
                </div>

                <div className="h-72 w-full font-sans text-xs">
                  {classPerformanceData.length === 0 ? (
                    <div className="h-full flex items-center justify-center text-slate-400">Nenhuma turma registrada</div>
                  ) : (
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={classPerformanceData} margin={{ top: 10, right: 10, left: -22, bottom: 0 }}>
                        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                        <XAxis dataKey="name" stroke="#94a3b8" fontSize={10} tickLine={false} />
                        <YAxis stroke="#94a3b8" fontSize={10} tickLine={false} domain={[0, 100]} />
                        <Tooltip 
                          contentStyle={{ backgroundColor: 'white', borderRadius: '12px', border: '1.5px solid #e2e8f0', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }}
                          labelClassName="font-bold text-slate-700 text-xs font-sans mb-1"
                        />
                        <Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: '11px', fontWeight: 'bold' }} />
                        <Bar name="Nota Média (%)" dataKey="media" fill={primaryHex} radius={[4, 4, 0, 0]} />
                        <Bar name="Participação (%)" dataKey="participacao" fill="#3b82f6" radius={[4, 4, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  )}
                </div>
              </div>
            </div>

            {/* Score distribution by Class */}
            <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h3 className="text-base font-bold text-slate-800 font-sans">Distribuição de Notas por Turma</h3>
                  <p className="text-xs text-slate-400 font-medium">Histograma detalhado de frequência de notas da turma</p>
                </div>

                {classOptions.length > 0 && (
                  <div className="flex items-center gap-2">
                    <label className="text-xs font-bold text-slate-500 font-sans">Selecione uma turma:</label>
                    <select
                      value={distributionClassCode}
                      onChange={(e) => setSelectedClassId(e.target.value)}
                      className="border border-slate-200 font-sans text-xs font-bold text-slate-700 bg-slate-50 hover:bg-white rounded-xl py-2 px-3 outline-none focus:ring-2 focus:ring-indigo-200 transition"
                    >
                      {classOptions.map((opt) => (
                        <option key={opt.code} value={opt.code}>{opt.name}</option>
                      ))}
                    </select>
                  </div>
                )}
              </div>

              {distributionData && (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-center">
                  <div className="md:col-span-2 h-64 w-full font-sans text-xs">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={distributionData} layout="vertical" margin={{ top: 0, right: 10, left: 10, bottom: 0 }}>
                        <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#f1f5f9" />
                        <XAxis type="number" stroke="#94a3b8" fontSize={10} tickLine={false} />
                        <YAxis dataKey="range" type="category" stroke="#94a3b8" fontSize={10} tickLine={false} width={120} />
                        <Tooltip 
                          contentStyle={{ backgroundColor: 'white', borderRadius: '12px', border: '1.5px solid #e2e8f0' }}
                        />
                        <Bar name="Alunos" dataKey="value" fill="#8b5cf6" radius={[0, 4, 4, 0]} barSize={24}>
                          {distributionData.map((entry, index) => {
                            let barColor = "#ef4444"; 
                            if (entry.range.includes("51-70%")) barColor = "#fb923c"; 
                            if (entry.range.includes("71-90%")) barColor = "#3b82f6"; 
                            if (entry.range.includes("91-100%")) barColor = "#10b981"; 
                            return <Cell key={`cell-${index}`} fill={barColor} />;
                          })}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  </div>

                  <div className="md:col-span-1 bg-slate-50 p-5 rounded-2xl border border-slate-100 h-full flex flex-col justify-between">
                    <div>
                      <span className="text-[10px] font-bold text-indigo-500 uppercase tracking-widest font-sans">Análise Pedagógica</span>
                      <h4 className="text-sm font-bold text-slate-800 mt-1 font-sans">Resumo de Aproveitamento</h4>
                      <p className="text-xs text-slate-500 font-medium mt-2 leading-relaxed">
                        Dica: Concentre seus esforços nos estudantes classificados na faixa de <strong className="text-red-500 font-bold">Atenção (0-50%)</strong> reforçando conteúdos ou habilitando jogos temáticos extras de fixação.
                      </p>
                    </div>
                    <div className="pt-4 mt-4 border-t border-slate-200">
                      <span className="text-[10px] text-slate-400 font-medium">Turma selecionada: <strong>{classOptions.find(o => o.code === distributionClassCode)?.name || "Turma"}</strong></span>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Class Ranking Section for Teachers */}
            <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 pb-4">
                <div>
                  <h3 className="text-base font-bold text-slate-800 flex items-center gap-1.5 font-sans">
                    <Trophy className="w-5 h-5 text-amber-500 animate-pulse" /> Rankings por Turma (Métricas de Engajamento)
                  </h3>
                  <p className="text-xs text-slate-400 font-medium font-sans">Classificação automática calculada por acertos e velocidade de resolução</p>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  {/* Select class */}
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs font-bold text-slate-500 font-sans">Turma:</span>
                    <select
                      value={distributionClassCode}
                      onChange={(e) => setSelectedClassId(e.target.value)}
                      className="border border-slate-200 font-sans text-xs font-bold text-slate-750 bg-slate-50 rounded-xl py-1.5 px-3 outline-none focus:ring-1 focus:ring-indigo-200 cursor-pointer text-slate-800"
                    >
                      {classOptions.map((opt) => (
                        <option key={opt.code} value={opt.code}>{opt.name}</option>
                      ))}
                    </select>
                  </div>

                  {/* Select activity */}
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs font-bold text-slate-500 font-sans">Atividade:</span>
                    <select
                      value={selectedActivityId}
                      onChange={(e) => setSelectedActivityId(e.target.value)}
                      className="border border-slate-200 font-sans text-xs font-bold text-slate-750 bg-slate-50 rounded-xl py-1.5 px-3 outline-none focus:ring-1 focus:ring-indigo-200 cursor-pointer max-w-[200px] text-slate-805"
                    >
                      <option value="overall">-- Pontuação Geral --</option>
                      {activities.map(act => (
                        <option key={act.id} value={act.id}>{act.title}</option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>

              {(() => {
                const targetCode = distributionClassCode;
                const displayMates = showDemoData 
                  ? [
                      { id: 'sim_1', name: 'Ana Silva', totalCorrect: 38, totalQuestions: 40, totalTime: 120, completedCount: 4, correctAnswersCount: 9, totalQuestionsCount: 10, timeElapsed: 28 },
                      { id: 'sim_2', name: 'Bruno Mendes', totalCorrect: 35, totalQuestions: 40, totalTime: 145, completedCount: 4, correctAnswersCount: 8, totalQuestionsCount: 10, timeElapsed: 34 },
                      { id: 'sim_3', name: 'Camila Santos', totalCorrect: 32, totalQuestions: 40, totalTime: 155, completedCount: 4, correctAnswersCount: 8, totalQuestionsCount: 10, timeElapsed: 42 },
                      { id: 'sim_4', name: 'Daniel Oliveira', totalCorrect: 28, totalQuestions: 40, totalTime: 180, completedCount: 3, correctAnswersCount: 7, totalQuestionsCount: 10, timeElapsed: 55 },
                      { id: 'sim_5', name: 'Eduarda Pereira', totalCorrect: 22, totalQuestions: 40, totalTime: 210, completedCount: 3, correctAnswersCount: 6, totalQuestionsCount: 10, timeElapsed: 68 },
                      { id: 'sim_6', name: 'Felipe Costa', totalCorrect: 15, totalQuestions: 40, totalTime: 240, completedCount: 2, correctAnswersCount: 5, totalQuestionsCount: 10, timeElapsed: 75 }
                    ]
                  : students.filter(s => s.classCode === targetCode);
                
                if (!showDemoData && displayMates.length === 0) {
                  return (
                    <div className="text-center py-8 text-slate-400 text-xs font-medium bg-slate-50 border border-dashed border-slate-200 rounded-xl">
                      Nenhum aluno matriculado nesta turma para classificar.
                    </div>
                  );
                }

                // Compute ranks
                let computedRanks: any[] = [];
                const actId = selectedActivityId || 'overall';

                if (showDemoData) {
                  computedRanks = displayMates;
                } else {
                  if (actId === 'overall') {
                    computedRanks = displayMates.map(student => {
                      let completedCount = 0;
                      let totalCorrect = 0;
                      let totalTime = 0;
                      let totalQuestions = 0;

                      activities.forEach(act => {
                        const key = `${student.id}_${act.id}`;
                        const p = progresses[key];
                        if (p && p.status === 'completed') {
                          completedCount += 1;
                          const qCount = p.totalQuestionsCount !== undefined ? p.totalQuestionsCount : 10;
                          const cCount = p.correctAnswersCount !== undefined ? p.correctAnswersCount : (p.score ? Math.round((p.score * qCount) / 100) : 0);
                          
                          totalCorrect += cCount;
                          totalQuestions += qCount;
                          totalTime += p.timeElapsed || 10;
                        }
                      });

                      return {
                        ...student,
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
                  } else {
                    computedRanks = displayMates.map(student => {
                      const key = `${student.id}_${actId}`;
                      const p = progresses[key];
                      if (p && p.status === 'completed') {
                        const qCount = p.totalQuestionsCount !== undefined ? p.totalQuestionsCount : 10;
                        const cCount = p.correctAnswersCount !== undefined ? p.correctAnswersCount : (p.score ? Math.round((p.score * qCount) / 100) : 0);
                        
                        return {
                          ...student,
                          correctAnswersCount: cCount,
                          totalQuestionsCount: qCount,
                          timeElapsed: p.timeElapsed || 0,
                          score: p.score !== undefined ? p.score : 0,
                        };
                      }
                      return null;
                    })
                    .filter(Boolean) as any[];

                    computedRanks.sort((a, b) => {
                      if (b.correctAnswersCount !== a.correctAnswersCount) {
                        return b.correctAnswersCount - a.correctAnswersCount;
                      }
                      const tA = a.timeElapsed || 999999;
                      const tB = b.timeElapsed || 999999;
                      return tA - tB;
                    });
                  }
                }

                if (computedRanks.length === 0) {
                  return (
                    <div className="text-center py-10 bg-slate-50 border border-slate-200 rounded-xl space-y-2">
                      <Users className="w-10 h-10 text-slate-350 mx-auto" />
                      <p className="text-slate-500 font-bold text-sm">Nenhum aluno concluiu o desafio selecionado ainda.</p>
                      <p className="text-xs text-slate-400">As classificações serão computadas assim que responderem às questões.</p>
                    </div>
                  );
                }

                return (
                  <div className="border border-slate-155 rounded-xl overflow-hidden font-sans">
                    <table className="w-full text-left text-xs text-slate-600">
                      <thead className="bg-slate-50 border-b border-slate-150 text-slate-800 font-bold">
                        <tr>
                          <th className="px-5 py-3.5 text-center w-16">Rank</th>
                          <th className="px-5 py-3.5">Aluno</th>
                          <th className="px-5 py-3.5 text-center">Acertos</th>
                          {actId === 'overall' && <th className="px-5 py-3.5 text-center">Desafios Concluidos</th>}
                          <th className="px-5 py-3.5 text-center">Tempo de Resposta</th>
                          <th className="px-5 py-3.5 text-center">Classificação</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 bg-white">
                        {computedRanks.map((student, idx) => {
                          const rating = idx + 1;
                          return (
                            <tr key={student.id} className="hover:bg-slate-50 transition-colors">
                              <td className="px-5 py-3.5 text-center">
                                {rating === 1 ? (
                                  <span className="inline-flex items-center justify-center bg-amber-400 text-amber-950 font-black w-6 h-6 rounded-full text-xs">1</span>
                                ) : rating === 2 ? (
                                  <span className="inline-flex items-center justify-center bg-slate-200 text-slate-800 font-black w-6 h-6 rounded-full text-xs">2</span>
                                ) : rating === 3 ? (
                                  <span className="inline-flex items-center justify-center bg-amber-600/35 text-amber-900 font-black w-6 h-6 rounded-full text-xs">3</span>
                                ) : (
                                  <span className="font-bold text-slate-500">#{rating}</span>
                                )}
                              </td>
                              <td className="px-5 py-3.5 font-bold text-slate-800">
                                {student.name}
                              </td>
                              <td className="px-5 py-3.5 text-center text-slate-900 font-medium">
                                {actId === 'overall' ? (
                                  <span className="inline-flex items-center gap-1 font-bold">
                                    <Star className="w-3.5 h-3.5 text-amber-500 fill-amber-450" />
                                    {student.totalCorrect} acertos
                                  </span>
                                ) : (
                                  <span className="inline-flex items-center gap-1 font-bold text-green-600">
                                    <CheckCircle className="w-3.5 h-3.5" />
                                    {student.correctAnswersCount} / {student.totalQuestionsCount}
                                  </span>
                                )}
                              </td>
                              {actId === 'overall' && (
                                <td className="px-5 py-3.5 text-center">
                                  {student.completedCount} concluídos
                                </td>
                              )}
                              <td className="px-5 py-3.5 text-center font-mono font-bold text-slate-650">
                                {actId === 'overall' ? formatTime(student.totalTime) : formatTime(student.timeElapsed)}
                              </td>
                              <td className="px-5 py-3.5 text-center font-sans font-bold">
                                {rating === 1 ? (
                                  <span className="bg-amber-100 text-amber-800 px-2.5 py-1 rounded-full text-[10px]">👑 Ouro</span>
                                ) : rating === 2 ? (
                                  <span className="bg-slate-100 text-slate-700 px-2.5 py-1 rounded-full text-[10px]">🥈 Prata</span>
                                ) : rating === 3 ? (
                                  <span className="bg-orange-50 text-orange-850 px-2.5 py-1 rounded-full text-[10px]">🥉 Bronze</span>
                                ) : (
                                  <span className="text-slate-400 font-normal">Participante</span>
                                )}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                );
              })()}
            </div>
          </div>
        );
      })()}

      {activeTab === 'users' && (
        <div className="space-y-6">
          {/* Sub Tab Controls */}
          <div className="flex border-b border-slate-200 gap-2 mb-6">
            <button
              onClick={() => setUserSubTab('list')}
              className={`flex items-center gap-2 pb-3 px-4 text-xs font-bold transition-all relative focus:outline-none cursor-pointer ${
                userSubTab === 'list'
                  ? `${theme.primaryText} border-b-2 ${theme.primaryBorder}`
                  : 'text-slate-400 hover:text-slate-650'
              }`}
            >
              <Users className="w-4 h-4" />
              <span>Lista de Alunos & Bloqueio</span>
            </button>
            <button
              onClick={() => {
                setUserSubTab('send');
                setMsgType('class');
                setMsgRecipientId('');
                setMsgTitle('');
                setMsgText('');
              }}
              className={`flex items-center gap-2 pb-3 px-4 text-xs font-bold transition-all relative focus:outline-none cursor-pointer ${
                userSubTab === 'send'
                  ? `${theme.primaryText} border-b-2 ${theme.primaryBorder}`
                  : 'text-slate-400 hover:text-slate-650'
              }`}
            >
              <Mail className="w-4 h-4" />
              <span>Enviar Comunicado / Mensagem</span>
            </button>
            <button
              onClick={() => setUserSubTab('history')}
              className={`flex items-center gap-2 pb-3 px-4 text-xs font-bold transition-all relative focus:outline-none cursor-pointer ${
                userSubTab === 'history'
                  ? `${theme.primaryText} border-b-2 ${theme.primaryBorder}`
                  : 'text-slate-400 hover:text-slate-650'
              }`}
            >
              <CheckCircle className="w-4 h-4" />
              <span>Mensagens Enviadas</span>
            </button>
          </div>

          {userSubTab === 'list' && (
            <div className="space-y-6">
              {/* Statistics Grid */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <div className="bg-white border border-slate-200 p-6 rounded-2xl shadow-sm flex items-center gap-4">
                  <div className={`p-3.5 rounded-xl ${theme.primaryBgLight} ${theme.primaryText}`}>
                    <Users className="w-6 h-6" />
                  </div>
                  <div>
                    <span className="text-xs font-bold text-slate-400 uppercase tracking-wider block">Total de Alunos</span>
                    <span className="text-2xl font-black text-slate-800">{students.length}</span>
                  </div>
                </div>

                <div className="bg-white border border-slate-200 p-6 rounded-2xl shadow-sm flex items-center gap-4">
                  <div className="p-3.5 rounded-xl bg-green-50 text-green-600">
                    <ShieldCheck className="w-6 h-6" />
                  </div>
                  <div>
                    <span className="text-xs font-bold text-slate-400 uppercase tracking-wider block font-sans">Alunos Ativos</span>
                    <span className="text-2xl font-black text-slate-800">
                      {students.filter(s => !s.blocked).length}
                    </span>
                  </div>
                </div>

                <div className="bg-white border border-slate-200 p-6 rounded-2xl shadow-sm flex items-center gap-4">
                  <div className="p-3.5 rounded-xl bg-rose-50 text-rose-600">
                    <ShieldAlert className="w-6 h-6" />
                  </div>
                  <div>
                    <span className="text-xs font-bold text-slate-400 uppercase tracking-wider block font-sans">Alunos Bloqueados</span>
                    <span className="text-2xl font-black text-slate-800">
                      {students.filter(s => s.blocked).length}
                    </span>
                  </div>
                </div>
              </div>

              {/* Users List Container */}
              <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-sm">
                <div className="p-5 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
                  <div>
                    <h2 className="font-bold flex items-center gap-2 text-slate-800">
                      <ShieldAlert className={`w-5 h-5 ${theme.primaryText}`} /> Controle de Acesso e Alunos
                    </h2>
                    <p className="text-xs text-slate-500 mt-1">Gerencie as permissões de acesso dos alunos cadastrados no sistema.</p>
                  </div>
                </div>

                {students.length === 0 ? (
                  <div className="p-12 text-center text-slate-500">
                    Nenhum aluno cadastrado no sistema ainda.
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse font-sans">
                      <thead>
                        <tr className="bg-slate-100 border-b border-slate-200 text-xs font-bold uppercase tracking-wider text-slate-500">
                          <th className="px-6 py-4">Nome do Aluno</th>
                          <th className="px-6 py-4">E-mail</th>
                          <th className="px-6 py-4">Turma Associada</th>
                          <th className="px-6 py-4 text-center">Data de Cadastro</th>
                          <th className="px-6 py-4 text-center">Status</th>
                          <th className="px-6 py-4 text-right">Ação de Segurança</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 text-sm text-slate-700">
                        {students.map((student) => {
                          const associatedClass = classes.find(c => c.code === student.classCode);
                          return (
                            <tr key={student.id} className="hover:bg-slate-50/60 transition-colors">
                              <td className="px-6 py-4 font-bold text-slate-900">
                                <div className="flex items-center gap-3">
                                  <div className="w-9 h-9 rounded-full flex items-center justify-center font-black text-sm text-white bg-slate-400 capitalize">
                                    {student.name[0]}
                                  </div>
                                  <span>{student.name}</span>
                                </div>
                              </td>
                              <td className="px-6 py-4 text-slate-500 font-medium">
                                {student.email}
                              </td>
                              <td className="px-6 py-4">
                                {associatedClass ? (
                                  <span className="px-2.5 py-1 rounded-lg text-xs font-bold bg-indigo-50 text-indigo-600 border border-indigo-100">
                                    {associatedClass.name} ({student.classCode})
                                  </span>
                                ) : student.classCode ? (
                                  <span className="px-2.5 py-1 rounded-lg text-xs font-bold bg-slate-100 text-slate-500 border border-slate-200">
                                    Turma {student.classCode}
                                  </span>
                                ) : (
                                  <span className="text-slate-400 italic text-xs">Nenhuma turma</span>
                                )}
                              </td>
                              <td className="px-6 py-4 text-center text-slate-500 font-medium">
                                {format(new Date(student.createdAt), 'dd/MM/yyyy')}
                              </td>
                              <td className="px-6 py-4 text-center">
                                {student.blocked ? (
                                  <span className="inline-flex items-center gap-1 bg-red-100 text-red-800 px-3 py-1 rounded-full text-xs font-bold border border-red-200">
                                    <ShieldAlert className="w-3.5 h-3.5" /> Bloqueado
                                  </span>
                                ) : (
                                  <span className="inline-flex items-center gap-1 bg-green-100 text-green-800 px-3 py-1 rounded-full text-xs font-bold border border-green-200">
                                    <ShieldCheck className="w-3.5 h-3.5" /> Ativo
                                  </span>
                                )}
                              </td>
                              <td className="px-6 py-4 text-right">
                                <div className="flex items-center justify-end gap-2">
                                  <button
                                    onClick={() => {
                                      setMsgType('individual');
                                      setMsgRecipientId(student.id);
                                      setMsgTitle(`Aviso para ${student.name}`);
                                      setMsgText('');
                                      setUserSubTab('send');
                                    }}
                                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-bold transition shadow-sm cursor-pointer border bg-indigo-50 hover:bg-indigo-150 border-indigo-200 text-indigo-705"
                                    title="Enviar mensagem para este aluno"
                                  >
                                    <Mail className="w-3.5 h-3.5" />
                                    <span>Escrever</span>
                                  </button>
                                  <button
                                    onClick={() => handleToggleBlockUser(student.id, !!student.blocked)}
                                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-black transition shadow-sm cursor-pointer border ${
                                      student.blocked
                                        ? 'bg-green-50 hover:bg-green-100 border-green-200 text-green-700'
                                        : 'bg-red-50 hover:bg-red-100 border-red-200 text-red-700'
                                    }`}
                                  >
                                    {student.blocked ? (
                                      <>
                                        <ShieldCheck className="w-4 h-4" /> Desbloquear
                                      </>
                                    ) : (
                                      <>
                                        <ShieldAlert className="w-4 h-4" /> Bloquear
                                      </>
                                    )}
                                  </button>
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          )}

          {userSubTab === 'send' && (
            <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm max-w-2xl">
              <div className="mb-6 border-b border-slate-150 pb-4">
                <h2 className="text-xl font-bold text-slate-800 flex items-center gap-2">
                  <Mail className={`w-5 h-5 ${theme.primaryText}`} /> Enviar Nova Mensagem
                </h2>
                <p className="text-xs text-slate-500 mt-1">Crie comunicados coletivos ou envie mensagens direcionadas a um aluno específico.</p>
              </div>

              <form onSubmit={handleSendMessage} className="space-y-5">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-2 uppercase tracking-wide">Tipo de Destinatário</label>
                  <div className="flex gap-6">
                    <label className="flex items-center gap-2 text-sm font-semibold cursor-pointer">
                      <input
                        type="radio"
                        checked={msgType === 'class'}
                        onChange={() => {
                          setMsgType('class');
                          setMsgRecipientId('');
                        }}
                        className="text-indigo-600 focus:ring-indigo-500 w-4 h-4"
                      />
                      <span>Turma de Alunos</span>
                    </label>
                    <label className="flex items-center gap-2 text-sm font-semibold cursor-pointer">
                      <input
                        type="radio"
                        checked={msgType === 'individual'}
                        onChange={() => {
                          setMsgType('individual');
                          setMsgRecipientId('');
                        }}
                        className="text-indigo-600 focus:ring-indigo-500 w-4 h-4"
                      />
                      <span>Aluno Individual</span>
                    </label>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5 uppercase tracking-wide">Destinatário</label>
                  {msgType === 'class' ? (
                    <select
                      value={msgRecipientId}
                      onChange={(e) => setMsgRecipientId(e.target.value)}
                      required
                      className="w-full bg-white border border-slate-250 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-505"
                    >
                      <option value="">Selecione a turma...</option>
                      {classes.map((c) => (
                        <option key={c.id} value={c.code}>
                          {c.name} ({c.code})
                        </option>
                      ))}
                    </select>
                  ) : (
                    <select
                      value={msgRecipientId}
                      onChange={(e) => setMsgRecipientId(e.target.value)}
                      required
                      className="w-full bg-white border border-slate-250 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-505"
                    >
                      <option value="">Selecione o aluno...</option>
                      {students.map((student) => (
                        <option key={student.id} value={student.id}>
                          {student.name} ({student.email})
                        </option>
                      ))}
                    </select>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5 uppercase tracking-wide">Assunto / Título</label>
                  <input
                    type="text"
                    value={msgTitle}
                    onChange={(e) => setMsgTitle(e.target.value)}
                    placeholder="Ex: Tarefa pendente ou Recado sobre as notas"
                    required
                    className="w-full bg-white border border-slate-250 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-505"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5 uppercase tracking-wide">Mensagem</label>
                  <textarea
                    value={msgText}
                    onChange={(e) => setMsgText(e.target.value)}
                    rows={6}
                    placeholder="Digite a mensagem completa..."
                    required
                    className="w-full bg-white border border-slate-250 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-505"
                  />
                </div>

                <div className="pt-2 flex justify-end gap-3 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => setUserSubTab('list')}
                    className="px-5 py-2.5 border border-slate-200 hover:bg-slate-50 text-slate-700 rounded-xl font-bold transition text-xs cursor-pointer uppercase tracking-wider"
                  >
                    Voltar
                  </button>
                  <button
                    type="submit"
                    disabled={msgSaving}
                    className={`inline-flex items-center gap-2 text-white px-6 py-2.5 rounded-xl font-bold transition text-xs cursor-pointer uppercase tracking-wider ${theme.primaryBg} ${theme.primaryBgHover}`}
                  >
                    <Send className="w-4 h-4" />
                    <span>{msgSaving ? 'Enviando...' : 'Enviar Mensagem'}</span>
                  </button>
                </div>
              </form>
            </div>
          )}

          {userSubTab === 'history' && (
            <div className="space-y-4">
              <div className="bg-slate-50 border border-slate-200 rounded-2xl p-5">
                <h2 className="font-bold text-slate-800 flex items-center gap-2">
                  <Mail className={`w-5 h-5 ${theme.primaryText}`} /> Histórico de Mensagens Enviadas
                </h2>
                <p className="text-xs text-slate-500 mt-1">Gerencie as mensagens e avisos disparados para as turmas ou alunos individualmente.</p>
              </div>

              {messages.length === 0 ? (
                <div className="bg-white border border-slate-200 p-12 text-center rounded-2xl text-slate-400 font-medium font-sans">
                  Nenhuma mensagem disparada até o momento.
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-4">
                  {messages.map((msg) => (
                    <div key={msg.id} className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm relative hover:border-slate-300 transition-all font-sans">
                      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 border-b border-slate-100 pb-3 mb-3">
                        <div>
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-black text-slate-800 text-base">{msg.title}</span>
                            <span className={`text-[10px] font-black uppercase px-2 py-0.5 rounded-md ${
                              msg.type === 'class'
                                ? 'bg-indigo-50 text-indigo-700'
                                : 'bg-emerald-50 text-emerald-700'
                            }`}>
                              {msg.type === 'class' ? 'Turma' : 'Individual'}
                            </span>
                          </div>
                          <span className="text-xs text-slate-400 mt-1 block">
                            Enviado para: <span className="font-bold text-slate-650">{msg.recipientName}</span> (ID: {msg.recipientId})
                          </span>
                        </div>
                        <div className="text-right">
                          <span className="text-xs text-slate-400 font-mono block">
                            {format(new Date(msg.createdAt), 'dd/MM/yyyy HH:mm')}
                          </span>
                        </div>
                      </div>

                      <p className="text-sm text-slate-600 leading-relaxed whitespace-pre-line">{msg.text}</p>

                      <div className="mt-4 pt-4 border-t border-slate-100 flex justify-end">
                        <button
                          onClick={() => handleDeleteMessage(msg.id || '')}
                          className="inline-flex items-center gap-1.5 py-1.5 px-3 rounded-xl text-xs font-black text-red-600 hover:bg-red-50 transition border border-transparent hover:border-red-100 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" /> Excluir Comunicado
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Dynamic Modern Iframe-Friendly Confirmation Modal Dialog */}
      {confirmModal && confirmModal.isOpen && (
        <div className="fixed inset-0 z-[999] flex items-center justify-center p-4">
          {/* Backdrop Blur Overlay with click listener to safely cancel */}
          <div 
            className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm transition-opacity"
            onClick={() => !confirmLoading && setConfirmModal(null)}
          />
          
          {/* Central Modal panel with zoom and spring feedback animations */}
          <div className="bg-white rounded-3xl border border-slate-100 shadow-2xl max-w-md w-full overflow-hidden relative z-10 p-6 animate-in fade-in zoom-in-95 duration-200">
            <h3 className="text-lg font-black text-slate-950 font-sans mb-2 flex items-center gap-2">
              <ShieldAlert className="w-5 h-5 text-red-500 shrink-0" />
              {confirmModal.title}
            </h3>
            <p className="text-sm font-medium text-slate-500 mb-6 font-sans leading-relaxed">
              {confirmModal.message}
            </p>
            
            <div className="flex items-center justify-end gap-3 font-sans">
              <button
                disabled={confirmLoading}
                onClick={() => setConfirmModal(null)}
                className="px-4 py-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold transition disabled:opacity-50 cursor-pointer"
              >
                Cancelar
              </button>
              <button
                disabled={confirmLoading}
                onClick={async () => {
                  setConfirmLoading(true);
                  try {
                    await confirmModal.onConfirm();
                  } catch (e) {
                    console.error("Task failed:", e);
                  } finally {
                    setConfirmLoading(false);
                    setConfirmModal(null);
                  }
                }}
                className={`px-5 py-2.5 rounded-xl text-white text-xs font-bold transition flex items-center gap-2 disabled:opacity-50 cursor-pointer ${
                  confirmModal.isDestructive !== false 
                    ? 'bg-red-650 bg-red-600 hover:bg-red-700 shadow-sm shadow-red-500/10' 
                    : `${theme.primaryBg} ${theme.primaryHoverBg}`
                }`}
              >
                {confirmLoading ? (
                  <>
                    <div className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                    <span>Processando...</span>
                  </>
                ) : (
                  <span>Confirmar</span>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
