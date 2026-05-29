import React, { useState, useEffect, useRef } from 'react';
import { 
  Gamepad2, Trophy, Heart, Star, Sparkles, Coins, Zap, 
  RefreshCw, ArrowLeft, CheckCircle2, XCircle, Play, 
  HelpCircle, Shuffle, ChevronLeft, ChevronRight, Award, Trash2
} from 'lucide-react';
import { useBranding } from '../context/BrandingContext';

// Question arrays and pairings
interface Question {
  id: number;
  q: string;
  a: string;
  options: string[];
}

interface MatchPair {
  id: string;
  left: string;
  right: string;
}

interface ContentTopic {
  id: string;
  title: string;
  desc: string;
  color: string;
  icon: string;
  rules: string[];
  quiz: Question[];
  match: MatchPair[];
  runner: Question[];
}

const TOPICS: Record<string, ContentTopic> = {
  'verbo-to-be': {
    id: 'verbo-to-be',
    title: 'Verbo To Be',
    desc: 'O verbo essencial para falar de estados, identidades e sentimentos (am, is, are).',
    color: 'from-blue-500 to-indigo-600',
    icon: '💡',
    rules: [
      'I + am (Sou / Estou)',
      'He / She / It + is (Ele/Ela é / Ele/Ela está)',
      'You / We / They + are (Você/Nós/Eles são / estão)',
      'Negativa: add "not" (I am not, she is not, they are not)',
      'Pergunta: inverte a ordem (Are you? Is she? Am I?)'
    ],
    quiz: [
      { id: 1, q: 'She ___ a very smart developer who loves coding.', a: 'is', options: ['am', 'is', 'are'] },
      { id: 2, q: 'They ___ study buddies preparing for the big exam.', a: 'are', options: ['is', 'are', 'am'] },
      { id: 3, q: 'I ___ super excited to play this educational arcade game!', a: 'am', options: ['am', 'is', 'are'] },
      { id: 4, q: 'You ___ an excellent student at our English Academy.', a: 'are', options: ['is', 'am', 'are'] },
      { id: 5, q: 'The school library ___ a very quiet and peaceful place.', a: 'is', options: ['is', 'are', 'am'] },
      { id: 6, q: 'We ___ ready to conquer the next gaming level!', a: 'are', options: ['am', 'is', 'are'] },
    ],
    match: [
      { id: 'b1', left: 'I', right: 'am a student' },
      { id: 'b2', left: 'She / He / It', right: 'is happy' },
      { id: 'b3', left: 'We / They / You', right: 'are friends' },
      { id: 'b4', left: 'I + not', right: 'am not sick' },
      { id: 'b5', left: 'Is she...?', right: 'Yes, she is' },
      { id: 'b6', left: 'Are they...?', right: 'No, they are not' },
    ],
    runner: [
      { id: 11, q: 'She ___ playing video games now.', a: 'is', options: ['am', 'is', 'are'] },
      { id: 12, q: 'I ___ going to the cinema alone.', a: 'am', options: ['am', 'are', 'is'] },
      { id: 13, q: 'They ___ building a cool React app.', a: 'are', options: ['is', 'are', 'am'] },
      { id: 14, q: 'It ___ a beautiful sunny afternoon.', a: 'is', options: ['is', 'am', 'are'] },
      { id: 15, q: 'You ___ solving the grammar challenges!', a: 'are', options: ['am', 'is', 'are'] },
      { id: 16, q: 'Our school ___ the winner of the cup.', a: 'is', options: ['is', 'are', 'am'] }
    ]
  },
  'present-simple': {
    id: 'present-simple',
    title: 'Present Simple',
    desc: 'Hábitos, rotinas e verdades universais em inglês. Cuidado com a regra do "-s" no He/She/It!',
    color: 'from-purple-500 to-pink-600',
    icon: '☀️',
    rules: [
      'Geralmente: sujeito + verbo no infinitivo (sem "to"). Ex: I study.',
      'He / She / It + Verbo com S / ES / IES. Ex: She studies, He likes, It works.',
      'Perguntas: "Do" para I/You/We/They e "Does" para He/She/It.',
      'Negativas: "don\'t" ou "doesn\'t". Ex: They don\'t like, He doesn\'t write.'
    ],
    quiz: [
      { id: 21, q: 'He ___ (like) to speak English during the lessons.', a: 'likes', options: ['like', 'likes', 'liking'] },
      { id: 22, q: 'They ___ (not understand) the tricky spelling rules.', a: 'don\'t understand', options: ['doesn\'t understand', 'don\'t understand', 'no understand'] },
      { id: 23, q: 'What time ___ you usually wake up in the morning?', a: 'do', options: ['do', 'does', 'are'] },
      { id: 24, q: 'She ___ (study) hard every night to get good grades.', a: 'studies', options: ['study', 'studies', 'studys'] },
      { id: 25, q: 'Does your older brother ___ soccer on weekends?', a: 'play', options: ['play', 'plays', 'playing'] },
      { id: 26, q: 'My father ___ (work) at a global technology company.', a: 'works', options: ['work', 'workes', 'works'] },
    ],
    match: [
      { id: 'ps1', left: 'I / We / They', right: 'read everyday' },
      { id: 'ps2', left: 'He / She / It', right: 'reads novels' },
      { id: 'ps3', left: 'He negation', right: 'doesn\'t play' },
      { id: 'ps4', left: 'We negation', right: 'don\'t play' },
      { id: 'ps5', left: 'Question (You)', right: 'Do you work?' },
      { id: 'ps6', left: 'Question (She)', right: 'Does she work?' },
    ],
    runner: [
      { id: 31, q: 'He ___ his classroom homework.', a: 'writes', options: ['write', 'writes', 'writing'] },
      { id: 32, q: 'We ___ drink soda for breakfast.', a: 'don\'t', options: ['doesn\'t', 'don\'t', 'not'] },
      { id: 33, q: 'She ___ have any red pens.', a: 'doesn\'t', options: ['doesn\'t', 'don\'t', 'isn\'t'] },
      { id: 34, q: '___ you live in a big city?', a: 'Do', options: ['Do', 'Does', 'Are'] },
      { id: 35, q: 'A dentist ___ people\'s teeth.', a: 'checks', options: ['check', 'checks', 'checking'] },
      { id: 36, q: 'My dogs ___ very loud when happy.', a: 'bark', options: ['bark', 'barks', 'barking'] }
    ]
  },
  'present-continuous': {
    id: 'present-continuous',
    title: 'Present Continuous',
    desc: 'Ações que estão acontecendo exatamente agora! (Be + Verbo-ING).',
    color: 'from-amber-500 to-orange-600',
    icon: '⚡',
    rules: [
      'Estrutura: Verbo To Be (am/is/are) + Verbo principal com "-ing".',
      'Ex: I am talking, they are dancing, she is playing.',
      'Negativa: add "not" pós verbo to be: We are not working.',
      'Perguntas: To Be na frente. Ex: Are you studying?'
    ],
    quiz: [
      { id: 41, q: 'Listen! The kids ___ (sing) your favorite pop song in the yard.', a: 'are singing', options: ['is singing', 'are singing', 'am singing'] },
      { id: 42, q: 'Right now, I am ___ (read) a fascinating science fiction book.', a: 'reading', options: ['read', 'reads', 'reading'] },
      { id: 43, q: 'Look at him! He is ___ (run) fast to catch the school bus.', a: 'running', options: ['runing', 'running', 'runs'] },
      { id: 44, q: 'Why ___ you crying? Is there something wrong?', a: 'are', options: ['is', 'are', 'am'] },
      { id: 45, q: 'Shh! Do not make noise, the baby ___ (sleep) in his cradle.', a: 'is sleeping', options: ['is sleeping', 'are sleeping', 'sleeping'] },
      { id: 46, q: 'They are ___ (prepare) a speech for the graduation day.', a: 'preparing', options: ['preparing', 'prepares', 'prepare'] },
    ],
    match: [
      { id: 'pc1', left: 'I am', right: 'playing piano' },
      { id: 'pc2', left: 'She is', right: 'cooking dinner' },
      { id: 'pc3', left: 'They are', right: 'watching television' },
      { id: 'pc4', left: 'Is he...?', right: 'swimming?' },
      { id: 'pc5', left: 'Are we...?', right: 'learning English?' },
      { id: 'pc6', left: 'You are', right: 'not sleeping' },
    ],
    runner: [
      { id: 51, q: 'We are ___ English right now.', a: 'studying', options: ['study', 'studies', 'studying'] },
      { id: 52, q: 'They are ___ in the garden.', a: 'playing', options: ['play', 'playing', 'plays'] },
      { id: 53, q: 'She is ___ a yellow jacket today.', a: 'wearing', options: ['wearing', 'wear', 'wears'] },
      { id: 54, q: 'Wait, what are you ___?', a: 'doing', options: ['doing', 'do', 'does'] },
      { id: 55, q: 'Listen! Someone is ___ at the door.', a: 'knocking', options: ['knock', 'knocks', 'knocking'] },
      { id: 56, q: 'I am ___ with my best friend.', a: 'chatting', options: ['chating', 'chatting', 'chats'] }
    ]
  }
};

// WAV generation helper definitions to build 8-bit retro arcade sounds completely offline
function writeASCIIString(view: DataView, offset: number, string: string) {
  for (let i = 0; i < string.length; i++) {
    view.setUint8(offset + i, string.charCodeAt(i));
  }
}

function generateWavUrl(type: 'correct' | 'incorrect' | 'click' | 'explosion' | 'victory'): string {
  const sampleRate = 8000;
  let durationSec = 0.35;
  if (type === 'click') durationSec = 0.05;
  if (type === 'correct') durationSec = 0.35;
  if (type === 'incorrect') durationSec = 0.45;
  if (type === 'explosion') durationSec = 0.6;
  if (type === 'victory') durationSec = 0.95;

  const numSamples = Math.floor(sampleRate * durationSec);
  const buffer = new ArrayBuffer(44 + numSamples);
  const view = new DataView(buffer);

  // RIFF header
  writeASCIIString(view, 0, 'RIFF');
  view.setUint32(4, 36 + numSamples, true);
  writeASCIIString(view, 8, 'WAVE');

  // "fmt " subchunk
  writeASCIIString(view, 12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); // PCM Format (1)
  view.setUint16(22, 1, true); // Mono Channel (1)
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate, true); // byteRate = sampleRate * bitsPerSample / 8
  view.setUint16(32, 1, true); // blockAlign
  view.setUint16(34, 8, true); // 8-bit depth

  // "data" subchunk
  writeASCIIString(view, 36, 'data');
  view.setUint32(40, numSamples, true);

  // Synthesize digital sounds using sine/square formulas and decay envelopes
  for (let i = 0; i < numSamples; i++) {
    const t = i / sampleRate;
    let sample = 128;

    if (type === 'click') {
      const freq = 1600;
      const decay = Math.exp(-t * 80);
      sample = 128 + Math.floor(45 * Math.sin(2 * Math.PI * freq * t) * decay);
    } else if (type === 'correct') {
      // Arpeggio starting at 523Hz (C5), jumps to 784Hz (G5) after 0.12 seconds
      const freq = t < 0.12 ? 523 : 784;
      const decay = Math.min(1, (durationSec - t) / 0.1);
      sample = 128 + Math.floor(50 * Math.sin(2 * Math.PI * freq * t) * decay);
    } else if (type === 'incorrect') {
      // Descending buzzer low frequency using square wave approximation
      const freq = 140 - Math.floor(t * 80);
      const decay = Math.min(1, (durationSec - t) / 0.08);
      const isHigh = Math.sin(2 * Math.PI * freq * t) >= 0;
      sample = 128 + Math.floor(40 * (isHigh ? 1 : -1) * decay);
    } else if (type === 'explosion') {
      // Noise component with fast exponential volume decay for a solid impact
      const decay = Math.max(0, 1 - (t / durationSec));
      const r = Math.random() * 2 - 1;
      sample = 128 + Math.floor(55 * r * decay);
    } else if (type === 'victory') {
      // Cute retro celebratory melody segment: C5, E5, G5, C6 in sequence
      let freq = 523;
      if (t > 0.15 && t < 0.3) freq = 659;
      else if (t >= 0.3 && t < 0.45) freq = 784;
      else if (t >= 0.45) freq = 1046;
      const decay = Math.min(1, (durationSec - t) / 0.15);
      sample = 128 + Math.floor(48 * Math.sin(2 * Math.PI * freq * t) * decay);
    }

    sample = Math.max(0, Math.min(255, sample));
    view.setUint8(44 + i, sample);
  }

  const blob = new Blob([buffer], { type: 'audio/wav' });
  return URL.createObjectURL(blob);
}

export function ArcadePlatform() {
  const { theme } = useBranding();
  
  // High scores tracking inside localStorage
  const [sessionTotalScore, setSessionTotalScore] = useState(0);
  const [highScores, setHighScores] = useState<Record<string, number>>(() => {
    try {
      const saved = localStorage.getItem('arcade_english_scores');
      return saved ? JSON.parse(saved) : { quiz: 0, match: 0, runner: 0 };
    } catch {
      return { quiz: 0, match: 0, runner: 0 };
    }
  });

  const [currentScreen, setCurrentScreen] = useState<'menu' | 'topic-select' | 'game-select' | 'game-quiz' | 'game-match' | 'game-runner' | 'victory-summary'>('menu');
  const [selectedTopic, setSelectedTopic] = useState<ContentTopic>(TOPICS['verbo-to-be']);
  
  // General feedback scores
  const [currentGameScore, setCurrentGameScore] = useState(0);
  const [scorePop, setScorePop] = useState(false);

  useEffect(() => {
    if (currentGameScore > 0) {
      setScorePop(true);
      const timer = setTimeout(() => setScorePop(false), 350);
      return () => clearTimeout(timer);
    }
  }, [currentGameScore]);

  const [currentGameStatus, setCurrentGameStatus] = useState<'playing' | 'gameover' | 'completed'>('playing');

  // --- GAME 1: QUIZ STATE ---
  const [quizIndex, setQuizIndex] = useState(0);
  const [quizSelected, setQuizSelected] = useState<string | null>(null);
  const [quizTimeLeft, setQuizTimeLeft] = useState(15);
  const [quizFeedback, setQuizFeedback] = useState<'correct' | 'incorrect' | null>(null);

  // --- GAME 2: MEMORY MATCH STATE ---
  interface Card {
    id: string; // e.g., 'ps1-l' or 'ps1-r'
    pairId: string; // matches id from MatchPair
    text: string;
    type: 'left' | 'right';
    isFlipped: boolean;
    isMatched: boolean;
  }
  const [matchCards, setMatchCards] = useState<Card[]>([]);
  const [selectedCardId, setSelectedCardId] = useState<string | null>(null);
  const [matchClicks, setMatchClicks] = useState(0);

  // --- GAME 3: LANE RUNNER STATE ---
  const [runnerIndex, setRunnerIndex] = useState(0);
  const [playerLane, setPlayerLane] = useState(1); // 0 = Left, 1 = Middle, 2 = Right
  const [lives, setLives] = useState(3);
  const [runnerStatusText, setRunnerStatusText] = useState<'info' | 'correct' | 'incorrect'>('info');
  
  // Game Loop settings for falling barrier
  const [obstacleY, setObstacleY] = useState(0); // 0% to 100% (or pixels)
  const [fallingSpeed, setFallingSpeed] = useState(1.4); // how much Y percentage value increases per frames (ticks)
  const [runnerMultiplier, setRunnerMultiplier] = useState(1);
  const [showBlastEffect, setShowBlastEffect] = useState<number | null>(null); // indicates flash animation inside lanes

  // Persists scores
  const saveHighScore = (game: 'quiz' | 'match' | 'runner', score: number) => {
    const updated = { ...highScores, [game]: Math.max(highScores[game], score) };
    setHighScores(updated);
    setSessionTotalScore(prev => prev + score);
    try {
      localStorage.setItem('arcade_english_scores', JSON.stringify(updated));
    } catch (e) {
      console.error("Local storage permission error:", e);
    }
  };

  // Dynamic audio caching system using HTML5 Audio objects loaded with Blob URL waveforms
  const audioCacheRef = useRef<Record<string, string>>({});

  useEffect(() => {
    try {
      audioCacheRef.current = {
        correct: generateWavUrl('correct'),
        incorrect: generateWavUrl('incorrect'),
        click: generateWavUrl('click'),
        explosion: generateWavUrl('explosion'),
        victory: generateWavUrl('victory'),
      };
    } catch (err) {
      console.error("Failed to pre-cache Web Audio WAV blobs:", err);
    }

    return () => {
      // Clear all generated Object URLs to avoid leaking browser memory
      (Object.values(audioCacheRef.current) as string[]).forEach(url => {
        try {
          URL.revokeObjectURL(url);
        } catch (_) {}
      });
    };
  }, []);

  const triggerAudioVibe = (type: 'correct' | 'incorrect' | 'click' | 'explosion' | 'victory') => {
    console.log(`[SFX PLAYED]: ${type.toUpperCase()}`);
    try {
      const url = audioCacheRef.current[type];
      if (url) {
        const audio = new Audio(url);
        // Balance volume coefficients based on sound intensity
        audio.volume = type === 'click' ? 0.08 : type === 'victory' ? 0.14 : 0.18;
        audio.play().catch(playingError => {
          // Autoplay protection or browser environment restrictions might block playback; catch safely
          console.debug("Audio play postponed until user interaction:", playingError.message);
        });
      }
    } catch (err) {
      console.warn("Could not play synthesized sound effect:", err);
    }
  };

  const getTopicStyle = (topicId: string) => {
    if (topicId === 'verbo-to-be') return 'text-blue-500 bg-blue-50 border-blue-100 dark:border-blue-900/30 dark:bg-blue-950/20';
    if (topicId === 'present-simple') return 'text-purple-500 bg-purple-50 border-purple-100 dark:border-purple-900/30 dark:bg-purple-950/20';
    return 'text-amber-500 bg-amber-50 border-amber-100 dark:border-amber-900/30 dark:bg-amber-950/20';
  };

  // --- LEAVE ACTIVE GAME TO MENU CONTEXT ---
  const handleExitToMenu = () => {
    setCurrentScreen('menu');
  };

  // --- TOPIC / GAME ROUTER SHUFFLERS ---
  const startTopicSelect = () => {
    setCurrentScreen('topic-select');
    triggerAudioVibe('click');
  };

  const chooseTopic = (topic: ContentTopic) => {
    setSelectedTopic(topic);
    setCurrentScreen('game-select');
    triggerAudioVibe('click');
  };

  const startQuizGame = () => {
    setQuizIndex(0);
    setQuizSelected(null);
    setQuizTimeLeft(15);
    setQuizFeedback(null);
    setCurrentGameScore(0);
    setCurrentGameStatus('playing');
    setCurrentScreen('game-quiz');
    triggerAudioVibe('click');
  };

  const startMatchGame = () => {
    // Generate randomized deck of cards
    const deck: Card[] = [];
    selectedTopic.match.forEach(pair => {
      deck.push({
        id: `${pair.id}-l`,
        pairId: pair.id,
        text: pair.left,
        type: 'left',
        isFlipped: false,
        isMatched: false
      });
      deck.push({
        id: `${pair.id}-r`,
        pairId: pair.id,
        text: pair.right,
        type: 'right',
        isFlipped: false,
        isMatched: false
      });
    });

    // Shuffle implementation
    const shuffled = deck.sort(() => Math.random() - 0.5);
    setMatchCards(shuffled);
    setSelectedCardId(null);
    setMatchClicks(0);
    setCurrentGameScore(0);
    setCurrentGameStatus('playing');
    setCurrentScreen('game-match');
    triggerAudioVibe('click');
  };

  const startRunnerGame = () => {
    setRunnerIndex(0);
    setPlayerLane(1);
    setLives(3);
    setObstacleY(0);
    setFallingSpeed(1.4);
    setRunnerMultiplier(1);
    setCurrentGameScore(0);
    setCurrentGameStatus('playing');
    setCurrentScreen('game-runner');
    setRunnerStatusText('info');
    triggerAudioVibe('click');
  };


  // --- GAME 1: QUIZ LOGIC (EFFECTS) ---
  useEffect(() => {
    if (currentScreen !== 'game-quiz' || currentGameStatus !== 'playing') return;

    if (quizTimeLeft <= 0) {
      handleQuizAnswer(null); // Time out counts as incorrect
      return;
    }

    const timer = setTimeout(() => {
      setQuizTimeLeft(prev => prev - 1);
    }, 1000);

    return () => clearTimeout(timer);
  }, [quizTimeLeft, currentScreen, currentGameStatus]);

  const handleQuizAnswer = (optionSelected: string | null) => {
    if (quizFeedback !== null) return; // Prevent multiple clicks

    setQuizSelected(optionSelected);
    const correctAns = selectedTopic.quiz[quizIndex].a;
    const isCorrect = optionSelected === correctAns;

    if (isCorrect) {
      setQuizFeedback('correct');
      triggerAudioVibe('correct');
      const timeBonus = Math.max(0, quizTimeLeft * 2);
      setCurrentGameScore(prev => prev + 100 + timeBonus);
    } else {
      setQuizFeedback('incorrect');
      triggerAudioVibe('incorrect');
    }

    setTimeout(() => {
      // Advance to next question or complete game
      if (quizIndex + 1 < selectedTopic.quiz.length) {
        setQuizIndex(prev => prev + 1);
        setQuizSelected(null);
        setQuizFeedback(null);
        setQuizTimeLeft(15);
      } else {
        // Completed
        setCurrentGameStatus('completed');
        saveHighScore('quiz', currentGameScore + (isCorrect ? 100 : 0));
        setCurrentScreen('victory-summary');
        triggerAudioVibe('victory');
      }
    }, 1500);
  };


  // --- GAME 2: MEMORY MATCH CARD CLICKS ---
  const handleCardClick = (card: Card) => {
    if (card.isMatched || card.isFlipped || selectedCardId === card.id || currentGameStatus !== 'playing') return;

    triggerAudioVibe('click');
    setMatchClicks(prev => prev + 1);

    // Flip card
    setMatchCards(prev => prev.map(c => c.id === card.id ? { ...c, isFlipped: true } : c));

    if (!selectedCardId) {
      // First card clicked
      setSelectedCardId(card.id);
    } else {
      // Second card clicked
      const firstCard = matchCards.find(c => c.id === selectedCardId);
      if (!firstCard) return;

      const matches = firstCard.pairId === card.pairId && firstCard.type !== card.type;

      if (matches) {
        // Pairs match!
        setTimeout(() => {
          setMatchCards(prev => prev.map(c => 
            c.id === firstCard.id || c.id === card.id 
              ? { ...c, isMatched: true, isFlipped: true } 
              : c
          ));
          setCurrentGameScore(prev => prev + 150);
          triggerAudioVibe('correct');
          setSelectedCardId(null);

          // Check win condition
          const allMatched = matchCards.every(c => 
            c.id === firstCard.id || c.id === card.id ? true : c.isMatched
          );
          if (allMatched) {
            setCurrentGameStatus('completed');
            // Score bonus based on click count: optimal attempts is 12 clicks (6 pairs)
            const clickBonus = Math.max(0, 1000 - (matchClicks + 1) * 20);
            const finalScore = currentGameScore + 150 + clickBonus;
            setCurrentGameScore(finalScore);
            saveHighScore('match', finalScore);
            setCurrentScreen('victory-summary');
            triggerAudioVibe('victory');
          }
        }, 600);
      } else {
        // Cards do not match, flip them back
        setTimeout(() => {
          setMatchCards(prev => prev.map(c => 
            c.id === firstCard.id || c.id === card.id 
              ? { ...c, isFlipped: false } 
              : c
          ));
          setSelectedCardId(null);
          triggerAudioVibe('incorrect');
        }, 1200);
      }
    }
  };


  // --- GAME 3: SPEEDY LANE RUNNER GAME LOOP ---
  // A question is displayed. A barrier option drops from obstacleY: 0.
  // There are 3 options placed in Left (0), Middle (1), Right (2) lanes.
  // Player moves to collision with correct option.
  useEffect(() => {
    if (currentScreen !== 'game-runner' || currentGameStatus !== 'playing') return;

    let animFrameId: number;

    const gameTick = () => {
      setObstacleY(prev => {
        const nextY = prev + fallingSpeed;
        if (nextY >= 88) {
          // Collision Check!
          // Find correct answer option on the active question
          const q = selectedTopic.runner[runnerIndex];
          const correctIdx = q.options.indexOf(q.a);

          if (playerLane === correctIdx) {
            // Success answer!
            triggerAudioVibe('correct');
            setShowBlastEffect(playerLane);
            setRunnerStatusText('correct');
            setCurrentGameScore(score => score + 100 * runnerMultiplier);
            setRunnerMultiplier(m => m + 1);
            
            // Advance question
            setTimeout(() => {
              setShowBlastEffect(null);
              setRunnerStatusText('info');
              if (runnerIndex + 1 < selectedTopic.runner.length) {
                setRunnerIndex(index => index + 1);
                setObstacleY(0);
                setFallingSpeed(speed => speed + 0.15); // Accelerates slightly
              } else {
                setCurrentGameStatus('completed');
                const bonusScore = lives * 200;
                setCurrentGameScore(gs => gs + bonusScore);
                saveHighScore('runner', currentGameScore + 100 * runnerMultiplier + bonusScore);
                setCurrentScreen('victory-summary');
                triggerAudioVibe('victory');
              }
            }, 1000);
          } else {
            // Crashed onto WRONG lane option!
            triggerAudioVibe('explosion');
            setShowBlastEffect(playerLane);
            setRunnerStatusText('incorrect');
            setLives(l => {
              const nextL = l - 1;
              if (nextL <= 0) {
                setCurrentGameStatus('gameover');
                saveHighScore('runner', currentGameScore);
                setTimeout(() => {
                  setCurrentScreen('victory-summary');
                }, 1000);
              }
              return nextL;
            });
            setRunnerMultiplier(1);

            // Re-throw same question, reset Y
            setTimeout(() => {
              setShowBlastEffect(null);
              setRunnerStatusText('info');
              setObstacleY(0);
            }, 1000);
          }
          return 0; // lock falling till timeout transitions
        }
        return nextY;
      });

      animFrameId = requestAnimationFrame(gameTick);
    };

    animFrameId = requestAnimationFrame(gameTick);

    return () => cancelAnimationFrame(animFrameId);
  }, [obstacleY, playerLane, runnerIndex, currentScreen, currentGameStatus, fallingSpeed, runnerMultiplier]);

  // Keyboard controls for the runner
  useEffect(() => {
    if (currentScreen !== 'game-runner' || currentGameStatus !== 'playing') return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
        setPlayerLane(prev => Math.max(0, prev - 1));
        triggerAudioVibe('click');
      } else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
        setPlayerLane(prev => Math.min(2, prev + 1));
        triggerAudioVibe('click');
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [currentScreen, currentGameStatus]);


  // Reset all High Scores helper
  const resetHighScores = () => {
    if (window.confirm("Deseja realmente zerar todos os recordes do arcade?")) {
      const reset = { quiz: 0, match: 0, runner: 0 };
      setHighScores(reset);
      setSessionTotalScore(0);
      localStorage.setItem('arcade_english_scores', JSON.stringify(reset));
    }
  };

  return (
    <div id="arcade-platform-root" className="w-full bg-slate-900 border border-slate-700/80 rounded-3xl p-4 sm:p-6 lg:p-8 relative overflow-hidden text-slate-100 shadow-2xl font-sans my-4 select-none">
      
      {/* Background Cyberpunk grid vector */}
      <div className="absolute inset-0 bg-[linear-gradient(to_right,#33415510_1px,transparent_1px),linear-gradient(to_bottom,#33415510_1px,transparent_1px)] bg-[size:24px_24px] pointer-events-none opacity-40"></div>
      
      {/* Radiant Glowing Arcades Heading */}
      <div className="flex items-center justify-between border-b border-slate-700 pb-5 mb-6 relative z-10">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 bg-yellow-400 rounded-2xl flex items-center justify-center font-bold text-slate-950 text-2xl shadow-[0_0_15px_rgba(250,204,21,0.4)] animate-bounce animate-duration-[2000ms]">
            🎮
          </div>
          <div>
            <h1 className="text-xl sm:text-2xl font-black text-white italic tracking-wider flex items-center gap-2">
              ENGLISH ARCADE <span className="text-xs bg-yellow-400 text-slate-950 px-2 py-0.5 rounded font-black not-italic tracking-normal">EDU</span>
            </h1>
            <p className="text-xs text-slate-400 font-medium font-mono">Aprenda gramática jogando minijogos retrô!</p>
          </div>
        </div>
        
        {/* Dynamic score dashboard */}
        <div className="flex items-center gap-4 bg-slate-800/80 px-4 py-2 rounded-2xl border border-slate-700 font-mono">
          <div className="flex items-center gap-1.5" title="Moedas coletadas nesta sessão">
            <Coins className="w-4.5 h-4.5 text-yellow-500" />
            <span className="text-sm font-bold text-yellow-400">{highScores.quiz + highScores.match + highScores.runner} pts</span>
          </div>
          {currentScreen !== 'menu' && (
            <button 
              onClick={handleExitToMenu}
              className="text-xs text-slate-400 hover:text-white transition flex items-center gap-1 bg-slate-700/60 hover:bg-slate-700 px-2.5 py-1 rounded-xl border border-slate-600/50 cursor-pointer"
            >
              <ArrowLeft className="w-3 h-3" />
              <span>Sair</span>
            </button>
          )}
        </div>
      </div>

      {/* ========================================== */}
      {/* 🖥️ MENU PRINCIPAL SCREEN                    */}
      {/* ========================================== */}
      {currentScreen === 'menu' && (
        <div className="space-y-8 relative z-10 animate-fade-in py-4">
          
          {/* Cover Header Banner */}
          <div className="text-center bg-gradient-to-br from-indigo-950/80 via-slate-900 to-indigo-950/60 p-8 rounded-3xl border border-slate-800 flex flex-col items-center justify-center space-y-4 max-w-4xl mx-auto shadow-xl relative overflow-hidden">
            <div className="absolute top-2 right-2 bg-slate-800 hover:bg-slate-700/60 p-1.5 rounded-lg text-slate-400 hover:text-slate-200 cursor-pointer text-xs" onClick={resetHighScores} title="Resetar Pontuações">
              <Trash2 className="w-4 h-4" />
            </div>
            
            <div className="inline-flex items-center gap-1 bg-indigo-500/10 border border-indigo-500/30 text-indigo-400 px-3 py-1 rounded-full text-[10px] font-bold tracking-widest uppercase font-mono">
              <Sparkles className="w-3.5 h-3.5" /> Gamification Educacional de Idiomas
            </div>
            <h2 className="text-3xl sm:text-4xl font-extrabold text-white text-center leading-tight tracking-tight pl-2">
              Selecione um Conteúdo de <span className="text-transparent bg-clip-text bg-gradient-to-r from-yellow-300 via-amber-400 to-orange-400 font-black">Inglês</span> para Jogar
            </h2>
            <p className="text-slate-400 text-sm max-w-xl mx-auto">
              Aprenda de forma divertida resolvendo o quiz, encontrando correspondências nas cartas de memória ou desviando de meteoros no corredor espacial!
            </p>

            <button 
              onClick={startTopicSelect}
              className="px-8 py-4 bg-yellow-400 text-slate-950 rounded-2xl text-base font-black tracking-widest hover:bg-yellow-300 transition-all shadow-[0_0_20px_rgba(250,204,21,0.3)] hover:scale-[1.03] cursor-pointer flex items-center gap-2 border-b-4 border-yellow-600 font-sans"
            >
              <Play className="w-5 h-5 fill-current" /> JOGAR AGORA
            </button>
          </div>

          {/* Quick Metrics of High Scores */}
          <div className="max-w-4xl mx-auto">
            <h3 className="text-xs font-bold text-slate-400 uppercase tracking-widest pl-2 mb-3 flex items-center gap-1.5 font-mono">
              <Trophy className="w-4 h-4 text-yellow-400" /> SEUS RECORDES DE ARCADE
            </h3>
            
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="bg-slate-800/60 border border-slate-700/60 p-4 rounded-2xl flex items-center gap-4 hover:border-slate-600 transition-colors">
                <div className="p-3 bg-indigo-500/10 border border-indigo-500/20 text-indigo-400 rounded-xl">
                  <Star className="w-5 h-5 text-indigo-400 fill-indigo-400" />
                </div>
                <div>
                  <p className="text-xs text-slate-400 font-bold font-mono">1. QUIZ MASTER</p>
                  <h4 className="text-lg font-black text-white mt-0.5">{highScores.quiz} xp</h4>
                </div>
              </div>

              <div className="bg-slate-800/60 border border-slate-700/60 p-4 rounded-2xl flex items-center gap-4 hover:border-slate-600 transition-colors">
                <div className="p-3 bg-pink-500/10 border border-pink-500/20 text-pink-400 rounded-xl">
                  <Star className="w-5 h-5 text-pink-400 fill-pink-400" />
                </div>
                <div>
                  <p className="text-xs text-slate-400 font-bold font-mono">2. MEMORY MATCH</p>
                  <h4 className="text-lg font-black text-white mt-0.5">{highScores.match} xp</h4>
                </div>
              </div>

              <div className="bg-slate-800/60 border border-slate-700/60 p-4 rounded-2xl flex items-center gap-4 hover:border-slate-600 transition-colors">
                <div className="p-3 bg-amber-500/10 border border-amber-500/20 text-amber-500 rounded-xl">
                  <Star className="w-5 h-5 text-amber-400 fill-amber-400" />
                </div>
                <div>
                  <p className="text-xs text-slate-400 font-bold font-mono">3. DODGE RUNNER</p>
                  <h4 className="text-lg font-black text-white mt-0.5">{highScores.runner} xp</h4>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ========================================== */}
      {/* 🗺️ SELECTING TOPICS SCREEN                 */}
      {/* ========================================== */}
      {currentScreen === 'topic-select' && (
        <div className="space-y-6 relative z-10 animate-fade-in pl-2 pr-2">
          <div className="flex items-center gap-2">
            <button 
              onClick={() => setCurrentScreen('menu')} 
              className="text-slate-400 hover:text-white bg-slate-800 p-2 rounded-xl border border-slate-700 cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <div>
              <h2 className="text-xl font-bold text-white font-sans">Escolha o Tema do Desafio</h2>
              <p className="text-xs text-slate-400 font-medium">Você treinará estruturas e regras de gramática jogando.</p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {Object.values(TOPICS).map(topic => (
              <div 
                key={topic.id}
                className="bg-slate-800/80 border border-slate-700/80 hover:border-slate-500 rounded-3xl p-6 flex flex-col justify-between hover:scale-[1.02] hover:bg-slate-800 transition-all group overflow-hidden relative shadow-lg"
              >
                {/* Visual Accent bubble */}
                <div className={`absolute top-0 right-0 w-24 h-24 bg-gradient-to-br ${topic.color} rounded-full filter blur-xl opacity-[0.12] group-hover:opacity-20 transition-opacity`}></div>
                
                <div>
                  <div className="flex justify-between items-start mb-4">
                    <span className="text-4xl text-white select-none">{topic.icon}</span>
                    <span className="text-[10px] font-bold font-mono bg-slate-900 border border-slate-700 text-slate-300 px-2.5 py-1 rounded-full uppercase tracking-wider">Inglês</span>
                  </div>

                  <h3 className="text-lg font-bold text-white group-hover:text-yellow-300 transition-colors uppercase tracking-tight">{topic.title}</h3>
                  <p className="text-xs text-slate-400 mt-2 font-medium leading-relaxed mb-4">{topic.desc}</p>
                  
                  {/* Grammar Rules Box */}
                  <div className="bg-slate-900/60 border border-slate-700/50 p-4 rounded-2xl mb-6 space-y-1.5">
                    <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest font-mono">DICAS DA MATÉRIA:</p>
                    {topic.rules.slice(0, 3).map((rule, idx) => (
                      <div key={idx} className="flex items-start gap-1 text-slate-300 text-xs">
                        <span className="text-indigo-400 font-bold">•</span>
                        <span>{rule}</span>
                      </div>
                    ))}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => chooseTopic(topic)}
                  className={`w-full py-3 text-slate-950 bg-gradient-to-r ${topic.color} hover:brightness-110 font-bold text-sm rounded-xl transition cursor-pointer flex items-center justify-center gap-2`}
                >
                  <span>Entrar neste Deck</span>
                  <Sparkles className="w-4 h-4 fill-current text-white" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ========================================== */}
      {/* 🕹️ MINIGAME SELECTOR                       */}
      {/* ========================================== */}
      {currentScreen === 'game-select' && (
        <div className="space-y-6 relative z-10 animate-fade-in pl-2 pr-2">
          <div className="flex items-center gap-3 border-b border-slate-800 pb-4">
            <button 
              onClick={() => setCurrentScreen('topic-select')} 
              className="text-slate-400 hover:text-white bg-slate-800 p-2.5 rounded-xl border border-slate-700 cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <div>
              <div className="flex items-center gap-1.5">
                <span className="text-sm bg-indigo-500/10 text-indigo-400 px-2 py-0.5 rounded font-bold font-mono uppercase text-xs">Tema: {selectedTopic.title}</span>
              </div>
              <h2 className="text-xl font-bold text-white mt-1">Selecione o Mini-Game Arcade</h2>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            
            {/* GAME 1: QUIZ SELECTOR */}
            <div className="bg-slate-800/80 border border-slate-700 rounded-3xl p-6 flex flex-col justify-between hover:border-indigo-500 transition shadow-lg">
              <div>
                <div className="w-12 h-12 bg-indigo-500/10 border border-indigo-500/20 text-indigo-400 rounded-2xl flex items-center justify-center text-xl mb-4 font-bold">
                  📝
                </div>
                <h3 className="text-lg font-bold text-white leading-snug">QUIZ MASTER</h3>
                <p className="text-xs text-slate-400 mt-2 font-medium leading-relaxed mb-4">
                  Responda perguntas de múltipla escolha com temporizador regressivo e bônus por velocidade.
                </p>
                <div className="grid grid-cols-2 gap-2 text-[10px] uppercase font-mono font-bold text-slate-400 mb-6 bg-slate-900 border border-slate-700/60 p-3 rounded-xl">
                  <div>🏅 Recorde: <span className="text-white">{highScores.quiz} xp</span></div>
                  <div>⚡ Perguntas: <span className="text-white">{selectedTopic.quiz.length}</span></div>
                </div>
              </div>
              <button
                onClick={startQuizGame}
                className="w-full py-3.5 bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-sm rounded-xl transition cursor-pointer flex items-center justify-center gap-1.5"
              >
                <Play className="w-4 h-4 fill-current" /> Começar Quiz
              </button>
            </div>

            {/* GAME 2: MATCH CARDS SELECTOR */}
            <div className="bg-slate-800/80 border border-slate-700 rounded-3xl p-6 flex flex-col justify-between hover:border-pink-500 transition shadow-lg">
              <div>
                <div className="w-12 h-12 bg-pink-500/10 border border-pink-500/20 text-pink-400 rounded-2xl flex items-center justify-center text-xl mb-4 font-bold">
                  🧩
                </div>
                <h3 className="text-lg font-bold text-white leading-snug">MEMORY MATCH</h3>
                <p className="text-xs text-slate-400 mt-2 font-medium leading-relaxed mb-4">
                  Combine o pronome, verbo auxiliar e termos adequados abrindo cartas em uma área de memória.
                </p>
                <div className="grid grid-cols-2 gap-2 text-[10px] uppercase font-mono font-bold text-slate-400 mb-6 bg-slate-900 border border-slate-700/60 p-3 rounded-xl">
                  <div>🏅 Recorde: <span className="text-white">{highScores.match} xp</span></div>
                  <div>🃏 Cartas: <span className="text-white">{selectedTopic.match.length * 2}</span></div>
                </div>
              </div>
              <button
                onClick={startMatchGame}
                className="w-full py-3.5 bg-pink-600 hover:bg-pink-500 text-white font-bold text-sm rounded-xl transition cursor-pointer flex items-center justify-center gap-1.5"
              >
                <Play className="w-4 h-4 fill-current" /> Começar Memória
              </button>
            </div>

            {/* GAME 3: SPEEDY RUNNER */}
            <div className="bg-slate-800/80 border border-slate-700 rounded-3xl p-6 flex flex-col justify-between hover:border-amber-500 transition shadow-lg">
              <div>
                <div className="w-12 h-12 bg-amber-500/10 border border-amber-500/20 text-amber-500 rounded-2xl flex items-center justify-center text-xl mb-4 font-bold">
                  🚀
                </div>
                <h3 className="text-lg font-bold text-white leading-snug">DODGE RUNNER</h3>
                <p className="text-xs text-slate-400 mt-2 font-medium leading-relaxed mb-4">
                  Mova sua nave para desviar de barreiras espaciais e atravessar aquelas que exibem a resposta correta!
                </p>
                <div className="grid grid-cols-2 gap-2 text-[10px] uppercase font-mono font-bold text-slate-400 mb-6 bg-slate-900 border border-slate-700/60 p-3 rounded-xl">
                  <div>🏅 Recorde: <span className="text-white">{highScores.runner} xp</span></div>
                  <div>👾 Vidas: <span className="text-white">3 corações</span></div>
                </div>
              </div>
              <button
                onClick={startRunnerGame}
                className="w-full py-3.5 bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-sm rounded-xl transition cursor-pointer flex items-center justify-center gap-1.5"
              >
                <Play className="w-4 h-4 fill-current text-slate-950" /> Começar Runner
              </button>
            </div>

          </div>
        </div>
      )}

      {/* ========================================== */}
      {/* 📝 MINI-GAME 1: QUIZ GAMEPLAY             */}
      {/* ========================================== */}
      {currentScreen === 'game-quiz' && (
        <div className="max-w-xl mx-auto space-y-6 relative z-10 animate-fade-in pl-1 pr-1 py-4">
          <div className="flex justify-between items-center bg-slate-800 border border-slate-700 px-5 py-3 rounded-2xl">
            <span className="text-xs font-mono font-bold uppercase tracking-wider text-slate-400">Pergunta {quizIndex + 1} de {selectedTopic.quiz.length}</span>
            <span className={`text-xs font-mono font-bold text-yellow-400 bg-yellow-400/10 px-3 py-1 rounded border border-yellow-500/30 inline-block transition-transform ${scorePop ? 'animate-score-pop scale-110' : ''}`}>Total: {currentGameScore} pts</span>
          </div>

          {/* Gamified timer progress bar */}
          <div className="space-y-1">
            <div className="flex justify-between text-xs font-mono text-slate-400 px-1">
              <span>TEMPO: {quizTimeLeft}s</span>
              <span>{quizTimeLeft <= 5 ? "⚠️ RÁPIDO!" : "⏱️ Corrida contra o tempo"}</span>
            </div>
            <div className="h-2 w-full bg-slate-800 rounded-full overflow-hidden border border-slate-700/50">
              <div 
                className={`h-full transition-all duration-300 ${quizTimeLeft <= 5 ? 'bg-red-500 animate-pulse' : 'bg-indigo-500'}`} 
                style={{ width: `${(quizTimeLeft / 15) * 100}%` }}
              ></div>
            </div>
          </div>

          <div className="bg-slate-800 border border-slate-700/80 rounded-3xl p-6 shadow-xl space-y-6">
            <p className="text-[10px] font-bold text-indigo-400 uppercase tracking-widest pl-1 font-mono">COMPLETE A SENTENÇA:</p>
            <h3 className="text-xl font-bold text-white pl-1 leading-snug">{selectedTopic.quiz[quizIndex]?.q}</h3>

            <div className="space-y-3 pt-4">
              {selectedTopic.quiz[quizIndex]?.options.map((option, idx) => {
                const isSelected = quizSelected === option;
                const isCorrect = option === selectedTopic.quiz[quizIndex].a;
                
                let btnStyle = "border-slate-700 bg-slate-900 text-slate-300 hover:border-slate-600 hover:bg-slate-850";
                let labelStyle = "bg-slate-800 text-slate-400";
                
                if (quizFeedback) {
                  if (isCorrect) {
                     btnStyle = "border-emerald-500 bg-emerald-950/20 text-emerald-400 font-bold scale-[1.01]";
                     labelStyle = "bg-emerald-500 text-slate-950";
                  } else if (isSelected && !isCorrect) {
                     btnStyle = "border-red-500 bg-red-950/20 text-red-400";
                     labelStyle = "bg-red-500 text-white";
                  } else {
                     btnStyle = "border-slate-800 bg-slate-900/40 text-slate-600 opacity-60";
                     labelStyle = "bg-slate-900 text-slate-700";
                  }
                } else if (isSelected) {
                   btnStyle = "border-indigo-400 bg-indigo-500/10 text-indigo-300 font-bold";
                   labelStyle = "bg-indigo-400 text-slate-950 font-black";
                }

                return (
                  <button
                    key={idx}
                    type="button"
                    disabled={quizFeedback !== null}
                    onClick={() => handleQuizAnswer(option)}
                    className={`w-full flex items-center gap-4 p-4 rounded-2xl border-2 transition-all text-left font-semibold cursor-pointer outline-none ${btnStyle}`}
                  >
                    <span className={`w-8 h-8 rounded-xl font-bold flex items-center justify-center flex-shrink-0 transition-colors ${labelStyle}`}>
                      {String.fromCharCode(65 + idx)}
                    </span>
                    <span className="text-base flex-1">{option}</span>
                    {quizFeedback && isCorrect && <span className="text-emerald-500 font-bold">✓ Correto</span>}
                    {quizFeedback && isSelected && !isCorrect && <span className="text-red-500 font-bold">✗ Incorreto</span>}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}


      {/* ========================================== */}
      {/* 🃏 MINI-GAME 2: MEMORY MATCH               */}
      {/* ========================================== */}
      {currentScreen === 'game-match' && (
        <div className="space-y-6 relative z-10 animate-fade-in py-2">
          <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-3 bg-slate-800 border border-slate-700 px-5 py-3 rounded-2xl">
            <div>
              <span className="text-xs font-mono font-bold uppercase tracking-wider text-slate-400 block">JOGO DE COMBINAÇÃO DE PARES</span>
              <span className="text-xs text-slate-300">Combine o termo da Esquerda com as associações corretas na Direita!</span>
            </div>
            <div className="flex gap-4 font-mono text-xs">
              <span className={`text-yellow-400 bg-yellow-400/10 px-3 py-1.5 rounded border border-yellow-500/30 inline-block transition-transform ${scorePop ? 'animate-score-pop scale-110' : ''}`}>SCORE: {currentGameScore} pts</span>
              <span className="text-slate-300 bg-slate-700 px-3 py-1.5 rounded border border-slate-600">CLICKS: {matchClicks}</span>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4 max-w-4xl mx-auto pt-2">
            {matchCards.map((card) => {
              const isSelected = selectedCardId === card.id;
              
              let cardStyle = "bg-slate-800 border-slate-700 text-slate-300 hover:border-slate-500 hover:bg-slate-800/90";
              
              if (card.isMatched) {
                cardStyle = "bg-emerald-950/20 border-emerald-500/40 text-emerald-400 opacity-60";
              } else if (card.isFlipped) {
                cardStyle = "bg-indigo-950/50 border-indigo-500 text-indigo-300 shadow-[0_0_10px_rgba(99,102,241,0.2)]";
              }

              return (
                <button
                  key={card.id}
                  disabled={card.isMatched || card.isFlipped || selectedCardId === card.id || currentGameStatus !== 'playing'}
                  onClick={() => handleCardClick(card)}
                  className={`h-28 rounded-2xl border-2 p-3 text-center flex flex-col items-center justify-center font-bold text-xs sm:text-sm tracking-tight transition-all cursor-pointer select-none outline-none overflow-hidden relative shadow-md ${cardStyle}`}
                >
                  {/* Decorative tag for type */}
                  <span className={`absolute top-1.5 right-1.5 text-[8px] font-mono px-1.5 py-0.5 rounded font-bold tracking-widest ${card.type === 'left' ? 'bg-indigo-500/25 text-indigo-400' : 'bg-pink-500/25 text-pink-400'}`}>
                    {card.type === 'left' ? 'PRON' : 'VERB'}
                  </span>
                  
                  {card.isFlipped || card.isMatched ? (
                    <span className="leading-snug break-words max-w-full text-center px-1 font-sans text-white">{card.text}</span>
                  ) : (
                    <div className="flex flex-col items-center justify-center gap-1">
                      <span className="text-xl">⭐️</span>
                      <span className="text-[10px] text-slate-500 uppercase tracking-widest font-mono">Revelar</span>
                    </div>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}


      {/* ========================================== */}
      {/* 🚀 MINI-GAME 3: SPEEDY LANE RUNNER        */}
      {/* ========================================== */}
      {currentScreen === 'game-runner' && (
        <div className="space-y-4 relative z-10 animate-fade-in pl-1 pr-1">
          
          {/* Header statistics of runner */}
          <div className="flex items-center justify-between bg-slate-800 border border-slate-700 px-5 py-3 rounded-2xl">
            <div className="flex items-center gap-4">
              <span className="text-xs font-mono font-bold text-slate-400 block uppercase">DODGE RUNNER ({runnerIndex+1}/{selectedTopic.runner.length})</span>
              <div className="flex gap-1">
                {Array.from({ length: 3 }).map((_, i) => (
                  <Heart 
                    key={i} 
                    className={`w-4 h-4 ${i < lives ? 'text-red-500 fill-red-500 animate-pulse' : 'text-slate-600'}`} 
                  />
                ))}
              </div>
            </div>
            <div className="flex items-center gap-3">
              <span className="text-xs font-mono bg-indigo-500/15 border border-indigo-500/20 text-indigo-400 px-2.5 py-1 rounded">Combo: x{runnerMultiplier}</span>
              <span className={`text-xs font-mono bg-yellow-400/10 border border-yellow-500/30 text-yellow-400 px-2.5 py-1 rounded inline-block transition-transform ${scorePop ? 'animate-score-pop scale-110' : ''}`}>Score: {currentGameScore} pts</span>
            </div>
          </div>

          {/* Grammar target text box */}
          <div className="bg-slate-800/90 border-2 border-slate-700 p-5 rounded-2xl max-w-3xl mx-auto shadow-lg text-center space-y-1.5/50">
            <span className="text-[9px] font-bold text-yellow-400 uppercase tracking-wider font-mono bg-yellow-400/10 px-2 py-0.5 rounded">Complete a Lacuna</span>
            <h3 className="text-xl sm:text-2xl font-black text-white py-1">{selectedTopic.runner[runnerIndex]?.q}</h3>
            <p className="text-[10px] text-slate-400 leading-relaxed max-w-md mx-auto">
              Use as teclas <kbd className="bg-slate-700 px-1 py-0.5 rounded font-mono text-[9px] border border-slate-600 text-white">Left/A</kbd> e <kbd className="bg-slate-700 px-1 py-0.5 rounded font-mono text-[9px] border border-slate-600 text-white">Right/D</kbd> do teclado, ou os botões para alinhar sua nave com o asteroide correto!
            </p>
          </div>

          {/* Core Interactive 2D Runner Arena */}
          <div className="relative h-96 w-full max-w-3xl mx-auto bg-slate-950 border-4 border-slate-800 rounded-3xl overflow-hidden shadow-2xl flex">
            
            {/* Visual speed dust / vertical streaks animation */}
            <div className="absolute inset-0 bg-[linear-gradient(rgba(255,255,255,0.03)_1px,transparent_1px)] bg-[size:100%_48px] animate-[pulse_1s_infinite] pointer-events-none"></div>

            {/* Three Vertical Lanes dividers */}
            <div className="absolute inset-0 flex">
              <div className={`flex-1 border-r border-slate-800/40 relative ${showBlastEffect === 0 ? (runnerStatusText === 'correct' ? 'bg-emerald-950/30' : 'bg-red-950/30') : ''} transition-colors duration-200`}></div>
              <div className={`flex-1 border-r border-slate-800/40 relative ${showBlastEffect === 1 ? (runnerStatusText === 'correct' ? 'bg-emerald-950/30' : 'bg-red-950/30') : ''} transition-colors duration-200`}></div>
              <div className={`flex-1 relative ${showBlastEffect === 2 ? (runnerStatusText === 'correct' ? 'bg-emerald-950/30' : 'bg-red-950/30') : ''} transition-colors duration-200`}></div>
            </div>

            {/* Falling Answer Obstacles Block */}
            {selectedTopic.runner[runnerIndex] && (
              <div 
                className="absolute left-0 right-0 z-20 flex transition-all duration-75"
                style={{ top: `${obstacleY}%` }}
              >
                {selectedTopic.runner[runnerIndex].options.map((option, idx) => (
                  <div key={idx} className="flex-1 px-4 flex justify-center items-center">
                    <div className="w-full max-w-[140px] bg-indigo-950/90 hover:bg-slate-900 border-2 border-indigo-500 rounded-2xl p-2 sm:p-3 text-center shadow-lg relative select-none scale-95 flex flex-col items-center justify-center">
                      <span className="text-[9px] text-indigo-400 font-mono font-bold select-none uppercase tracking-widest bg-indigo-900/30 px-1.5 py-0.5 rounded mb-1">ASTEROIDE {idx+1}</span>
                      <strong className="text-white text-xs sm:text-sm font-sans tracking-tight break-all font-black select-none">{option}</strong>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Ship Indicator (Player) placed at the bottom */}
            <div className="absolute bottom-5 left-0 right-0 z-30 flex">
              {Array.from({ length: 3 }).map((_, idx) => {
                const isActive = playerLane === idx;
                return (
                  <div key={idx} className="flex-1 flex justify-center items-center h-16 relative">
                    {isActive && (
                      <div className="flex flex-col items-center text-center animate-duration-500 scale-105">
                        <span className="text-3xl select-none select-none filter drop-shadow-[0_0_15px_rgba(250,204,21,0.5)] animate-bounce select-none">🛸</span>
                        <div className="w-3.5 h-1.5 hover:bg-yellow-400 rounded-full bg-yellow-400/80 animate-pulse blur-[1px]"></div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Mobile responsive on-screen steering controllers */}
          <div className="max-w-3xl mx-auto flex justify-between gap-6 pt-2">
            <button
              onClick={() => {
                setPlayerLane(prev => Math.max(0, prev - 1));
                triggerAudioVibe('click');
              }}
              className="flex-1 py-4 bg-slate-800 hover:bg-slate-700 active:bg-slate-600 border border-slate-700 text-white rounded-2xl flex items-center justify-center gap-2 cursor-pointer outline-none transition select-none pr-4 font-bold text-sm"
            >
              <ChevronLeft className="w-5 h-5 bg-slate-700 rounded-lg p-0.5" />
              <span>Esquerda (A)</span>
            </button>
            <button
              onClick={() => {
                setPlayerLane(prev => Math.min(2, prev + 1));
                triggerAudioVibe('click');
              }}
              className="flex-1 py-4 bg-slate-800 hover:bg-slate-700 active:bg-slate-600 border border-slate-700 text-white rounded-2xl flex items-center justify-center gap-2 cursor-pointer outline-none transition select-none pl-4 font-bold text-sm"
            >
              <span>Direita (D)</span>
              <ChevronRight className="w-5 h-5 bg-slate-700 rounded-lg p-0.5" />
            </button>
          </div>
        </div>
      )}


      {/* ========================================== */}
      {/* 🏆 VICTORY & SUMMARY SCREEN                */}
      {/* ========================================== */}
      {currentScreen === 'victory-summary' && (
        <div className="space-y-6 max-w-xl mx-auto text-center relative z-10 animate-fade-in py-8">
          <div className="bg-slate-800 border border-slate-700 rounded-3xl p-8 shadow-xl space-y-6 relative overflow-hidden">
            
            {/* Crown decoration icon */}
            <div className="absolute -top-3 left-1/2 -translate-x-1/2 bg-yellow-400 text-slate-950 p-2.5 rounded-full shadow-[0_0_15px_rgba(250,204,21,0.5)]">
              {currentGameStatus === 'completed' ? (
                <Award className="w-8 h-8 text-slate-950" />
              ) : (
                <HelpCircle className="w-8 h-8 text-slate-950" />
              )}
            </div>

            <div className="pt-6 space-y-2">
              <span className="text-[10px] font-bold text-yellow-400 tracking-widest uppercase font-mono bg-yellow-400/10 px-3 py-1 rounded">Resultado da Partida</span>
              <h2 className="text-2xl font-black text-white pl-1">
                {currentGameStatus === 'completed' ? '🎉 DESAFIO CONCLUÍDO!' : '💀 FIM DE JOGO!'}
              </h2>
              <p className="text-slate-400 text-xs pl-1">Métricas de rendimento educacional e ganho de pontuação.</p>
            </div>

            {/* Scorecard block */}
            <div className="bg-slate-900 border border-slate-750 p-5 rounded-2xl tracking-normal flex justify-around">
              <div>
                <p className="text-[9px] font-bold text-slate-400 uppercase font-mono tracking-widest">Sua Pontuação</p>
                <h3 className={`text-2xl font-black text-yellow-400 mt-1 inline-block transition-transform ${scorePop ? 'animate-score-pop scale-110' : ''}`}>{currentGameScore}</h3>
              </div>
              <div className="border-r border-slate-850 shrink-0 h-10自 aligns-center my-auto"></div>
              <div>
                <p className="text-[9px] font-bold text-slate-400 uppercase font-mono tracking-widest">Tema Treinado</p>
                <h3 className="text-sm font-bold text-slate-200 mt-1">{selectedTopic.title}</h3>
              </div>
            </div>

            {/* Performance pedagogical report details card */}
            <div className="text-left bg-slate-900/60 border border-slate-750/50 p-5 rounded-2xl space-y-3">
              <span className="text-[9px] font-mono font-bold text-indigo-400 uppercase tracking-widest">Análise pedagógica da atividade</span>
              <p className="text-xs text-slate-300 leading-relaxed">
                {currentGameStatus === 'completed' ? (
                  "Parabéns! Você demonstrou excelente compreensão das regras do idioma inglês de forma lúdica. Revise as demais regras de tempos verbais no carrossel de opções do arcade educacional e continue quebrando novos recordes!"
                ) : (
                  "Não desanime! O aprendizado de um novo idioma é construído com perseverança e prática diária. Tente jogar novamente ou escolha outro tema de treinamento no carrossel de regras."
                )}
              </p>
            </div>

            <div className="flex flex-col sm:flex-row gap-4 pt-2">
              <button
                onClick={handleExitToMenu}
                className="flex-1 py-3.5 bg-slate-700 hover:bg-slate-600 border border-slate-650 text-white rounded-xl text-xs font-bold transition flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Voltar ao Menu</span>
              </button>
              <button
                onClick={() => {
                  if (currentScreen === 'game-runner' || currentScreen === 'victory-summary') {
                    // Start last played game
                    // We can determine which game score was modified or simply let them click choose game selector
                    setCurrentScreen('game-select');
                  }
                }}
                className="flex-1 py-3.5 bg-yellow-400 text-slate-900 rounded-xl text-xs font-bold hover:bg-yellow-300 transition flex items-center justify-center gap-1.5 shadow-md cursor-pointer border-b-2 border-yellow-600"
              >
                <RefreshCw className="w-4 h-4 text-slate-900" />
                <span>Tentar de Novo</span>
              </button>
            </div>

          </div>
        </div>
      )}

    </div>
  );
}
