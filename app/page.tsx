'use client';

import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { CloudUpload, ChevronLeft, ChevronRight, Sparkles, Save, User, CloudOff, Cloud, LogOut } from 'lucide-react';
import { getEntries, saveEntry, MoodEntry, Mood, Energy, loginWithGoogle, logout, auth, hasFirebaseConfig, syncLocalToCloud } from '@/lib/db';
import type { User as FirebaseUser } from 'firebase/auth';

const MOODS: { id: Mood; emoji: string; label: string; colorClass: string; glowClass: string }[] = [
  { id: 'horrible', emoji: '😢', label: 'Horrible', colorClass: 'text-tertiary', glowClass: 'mood-glow-tertiary' },
  { id: 'mal', emoji: '😞', label: 'Mal', colorClass: 'text-tertiary', glowClass: 'mood-glow-tertiary' },
  { id: 'normal', emoji: '😐', label: 'Normal', colorClass: 'text-secondary', glowClass: 'mood-glow-secondary' },
  { id: 'bien', emoji: '😊', label: 'Bien', colorClass: 'text-primary', glowClass: 'mood-glow-primary' },
  { id: 'increible', emoji: '😄', label: 'Increíble', colorClass: 'text-primary', glowClass: 'mood-glow-primary' },
];

const ENERGIES: { id: Energy; label: string }[] = [
  { id: 'baja', label: 'Baja' },
  { id: 'media', label: 'Media' },
  { id: 'alta', label: 'Alta' },
];

const MONTHS = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];
const DAYS = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];

export default function Home() {
  const [currentDate, setCurrentDate] = useState(new Date());
  const [selectedDateStr, setSelectedDateStr] = useState('');
  const [entries, setEntries] = useState<Record<string, MoodEntry>>({});
  
  // Form state
  const [selectedMood, setSelectedMood] = useState<Mood | null>(null);
  const [note, setNote] = useState('');
  const [energy, setEnergy] = useState<Energy>('');
  const [word, setWord] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [showCelebration, setShowCelebration] = useState<Mood | null>(null);

  const [user, setUser] = useState<FirebaseUser | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [syncError, setSyncError] = useState<string | null>(null);

  // Auth Listener
  useEffect(() => {
    if (!auth) {
      setAuthLoading(false);
      return;
    }
    const unsubscribe = auth.onAuthStateChanged((u) => {
      setUser(u);
      setAuthLoading(false);
      if (u) {
        // When logged in, fetch cloud entries
        getEntries(u).then(setEntries);
      } else {
        // When offline or logged out, fetch local entries
        getEntries(null).then(setEntries);
      }
    });
    return () => unsubscribe();
  }, []);

  const handleLogin = async () => {
    try {
      setSyncError(null);
      const res = await loginWithGoogle();
      if (res.user) {
        await syncLocalToCloud(res.user.uid);
        const latestEntries = await getEntries(res.user);
        setEntries(latestEntries);
      }
    } catch (e: any) {
      console.error(e);
      setSyncError(e.message || 'Error al iniciar sesión');
    }
  };

  const handleLogout = async () => {
    await logout();
    const local = await getEntries(null);
    setEntries(local);
  };

  // Initialize selected date to today
  useEffect(() => {
    const today = new Date();
    const todayStr = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
    setSelectedDateStr(todayStr);
    setCurrentDate(new Date(today.getFullYear(), today.getMonth(), 1));
    
    // Load entries on mount for local case (if auth isn't fast enough or configured)
    getEntries(null).then(setEntries);
  }, []);

  // Update form when selected date changes
  useEffect(() => {
    if (!selectedDateStr) return;
    
    const entry = entries[selectedDateStr];
    if (entry) {
      setSelectedMood(entry.emoji);
      setNote(entry.note || '');
      setEnergy(entry.energia || '');
      setWord(entry.palabra || '');
    } else {
      setSelectedMood(null);
      setNote('');
      setEnergy('');
      setWord('');
    }
  }, [selectedDateStr, entries]);

  const handleSave = async () => {
    if (!selectedMood || !selectedDateStr) return;
    
    setIsSaving(true);
    setSyncError(null);
    const savedMood = selectedMood; // Capture for celebration overlay
    const newEntry: MoodEntry = {
      date: selectedDateStr,
      emoji: selectedMood,
      note,
      energia: energy,
      palabra: word,
    };
    
    try {
      await saveEntry(newEntry, user);
      setEntries(prev => ({ ...prev, [selectedDateStr]: newEntry }));
      
      setShowCelebration(savedMood);
      setTimeout(() => setShowCelebration(null), 2500);
    } catch (e) {
      setSyncError('No se pudo guardar en la nube. Se ha guardado en local.');
    } finally {
      setTimeout(() => setIsSaving(false), 500);
    }
  };

  const changeMonth = (delta: number) => {
    setCurrentDate(prev => new Date(prev.getFullYear(), prev.getMonth() + delta, 1));
  };

  // Calendar logic
  const daysInMonth = new Date(currentDate.getFullYear(), currentDate.getMonth() + 1, 0).getDate();
  const firstDayOfMonth = new Date(currentDate.getFullYear(), currentDate.getMonth(), 1).getDay();
  const startOffset = firstDayOfMonth === 0 ? 6 : firstDayOfMonth - 1; // Make Monday = 0
  
  const calendarDays = Array.from({ length: 42 }, (_, i) => {
    const dayNumber = i - startOffset + 1;
    if (dayNumber > 0 && dayNumber <= daysInMonth) {
      const dateStr = `${currentDate.getFullYear()}-${String(currentDate.getMonth() + 1).padStart(2, '0')}-${String(dayNumber).padStart(2, '0')}`;
      return { dayNumber, dateStr };
    }
    return null;
  });

  const todayStr = new Date().toISOString().split('T')[0];
  const entriesCount = Object.keys(entries).filter(k => k.startsWith(`${currentDate.getFullYear()}-${String(currentDate.getMonth() + 1).padStart(2, '0')}`)).length;

  const getMotivationalQuote = () => {
    if (!selectedMood) return "Selecciona cómo te sientes para empezar a reflexionar.";
    if (selectedMood === 'increible' || selectedMood === 'bien') return "¡Tu energía hoy está por las nubes. Aprovecha este impulso!";
    if (selectedMood === 'normal') return "Un día tranquilo también es un buen día. Tómate tu tiempo.";
    return "Recuerda que está bien no estar bien. Mañana será otro día.";
  };

  return (
    <div className="flex flex-col min-h-screen">
      {/* Banner */}
      {!user && (
        <div className="bg-surface-low px-8 py-3 flex flex-col sm:flex-row items-center justify-between gap-2">
          <div className="flex items-center gap-3">
            <CloudUpload className="text-secondary w-5 h-5 flex-shrink-0" />
            <p className="text-sm font-medium text-on-surface-variant flex-1 text-center sm:text-left">
              Actualmente estás guardando tus datos en <strong className="text-on-surface">modo local</strong>.
            </p>
          </div>
          <button 
            onClick={handleLogin}
            disabled={authLoading}
            className="text-primary text-sm font-bold hover:underline whitespace-nowrap bg-primary/10 px-4 py-1.5 rounded-full"
          >
            Inicia sesión con Google para usar Firestore
          </button>
        </div>
      )}

      {/* Sync Error Toast */}
      <AnimatePresence>
        {syncError && (
          <motion.div 
            initial={{ opacity: 0, y: -20 }} 
            animate={{ opacity: 1, y: 0 }} 
            exit={{ opacity: 0, y: -20 }}
            className="bg-error/10 border border-error/20 text-error px-4 py-2 m-4 rounded-xl text-center text-sm font-bold absolute top-0 left-0 right-0 z-[60] shadow-xl"
          >
            {syncError}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Header */}
      <header className="sticky top-0 z-50 flex items-center justify-between px-10 py-5 bg-background/80 backdrop-blur-xl border-b border-outline-variant/15">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 text-primary">
            <svg fill="none" viewBox="0 0 48 48" xmlns="http://www.w3.org/2000/svg">
              <path clipRule="evenodd" d="M12.0799 24L4 19.2479L9.95537 8.75216L18.04 13.4961L18.0446 4H29.9554L29.96 13.4961L38.0446 8.75216L44 19.2479L35.92 24L44 28.7521L38.0446 39.2479L29.96 34.5039L29.9554 44H18.0446L18.04 34.5039L9.95537 39.2479L4 28.7521L12.0799 24Z" fill="currentColor" fillRule="evenodd"></path>
            </svg>
          </div>
          <h2 className="text-2xl font-extrabold tracking-tight font-headline">MoodHAMOOD</h2>
        </div>
        <div className="flex items-center gap-8">
          <nav className="hidden md:flex items-center gap-6">
            <a className="text-on-surface font-semibold text-sm" href="#">Calendario</a>
            <a className="text-on-surface-variant hover:text-on-surface font-medium text-sm transition-colors" href="#">Estadísticas</a>
            <a className="text-on-surface-variant hover:text-on-surface font-medium text-sm transition-colors" href="#">Ajustes</a>
          </nav>
          <div className="flex items-center gap-4 border-l border-outline-variant/30 pl-8">
            {user ? (
              <div className="flex items-center gap-3">
                <div className="flex flex-col items-end hidden md:flex">
                  <span className="text-sm font-bold text-on-surface">{user.displayName || 'Usuario'}</span>
                  <div className="flex items-center gap-1 text-xs text-primary font-bold">
                    <Cloud className="w-3 h-3" />
                    <span>Guardado en la Nube</span>
                  </div>
                </div>
                {user.photoURL ? (
                  <img src={user.photoURL} alt="Avatar" className="w-10 h-10 rounded-full border border-primary overflow-hidden object-cover" />
                ) : (
                  <div className="w-10 h-10 rounded-full bg-surface-highest border border-primary/50 flex items-center justify-center">
                    <User className="w-5 h-5 text-primary" />
                  </div>
                )}
                <button onClick={handleLogout} className="ml-2 w-8 h-8 flex items-center justify-center rounded-full hover:bg-surface-highest text-on-surface-variant transition-colors" title="Cerrar sesión">
                  <LogOut className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-3">
                <div className="flex items-center gap-1.5 text-xs text-on-surface-variant font-bold bg-surface-highest px-3 py-1.5 rounded-full">
                  <CloudOff className="w-3.5 h-3.5" />
                  <span>Modo Local</span>
                </div>
                <div className="w-10 h-10 rounded-full bg-surface-highest border border-outline-variant/50 overflow-hidden flex items-center justify-center">
                  <User className="w-5 h-5 text-on-surface-variant" />
                </div>
              </div>
            )}
          </div>
        </div>
      </header>

      <main className="flex-1 flex flex-col lg:flex-row gap-8 p-8 max-w-[1600px] mx-auto w-full">
        {/* LEFT SECTION: CALENDAR */}
        <section className="lg:w-2/3 flex flex-col gap-6">
          <div className="flex items-center justify-between mb-2">
            <div className="flex flex-col">
              <h1 className="text-4xl font-headline font-extrabold tracking-tight">
                {MONTHS[currentDate.getMonth()]} {currentDate.getFullYear()}
              </h1>
              <p className="text-on-surface-variant font-medium">
                Has registrado {entriesCount} de {daysInMonth} días. {entriesCount > 15 ? '¡Vas muy bien!' : '¡Sigue así!'}
              </p>
            </div>
            <div className="flex gap-2">
              <button onClick={() => changeMonth(-1)} className="w-12 h-12 flex items-center justify-center rounded-full bg-surface-high border border-outline-variant/20 hover:bg-surface-highest transition-all">
                <ChevronLeft className="w-6 h-6" />
              </button>
              <button onClick={() => changeMonth(1)} className="w-12 h-12 flex items-center justify-center rounded-full bg-surface-high border border-outline-variant/20 hover:bg-surface-highest transition-all">
                <ChevronRight className="w-6 h-6" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-7 gap-4">
            {/* Weekdays */}
            {DAYS.map(day => (
              <div key={day} className="text-center text-xs font-bold text-on-surface-variant uppercase tracking-widest pb-2">
                {day}
              </div>
            ))}

            {/* Calendar Grid */}
            {calendarDays.map((day, i) => {
              if (!day) return <div key={`empty-${i}`} className="aspect-square"></div>;
              
              const isSelected = day.dateStr === selectedDateStr;
              const isToday = day.dateStr === todayStr;
              const entry = entries[day.dateStr];
              const moodData = entry ? MOODS.find(m => m.id === entry.emoji) : null;

              return (
                <button
                  key={day.dateStr}
                  onClick={() => setSelectedDateStr(day.dateStr)}
                  className={`aspect-square rounded-2xl flex flex-col items-center justify-center gap-2 group transition-all duration-300 relative
                    ${isSelected ? 'ring-2 ring-primary bg-surface-highest scale-105 z-10' : 'bg-surface-low border border-outline-variant/5 hover:bg-surface-high'}
                    ${moodData ? moodData.glowClass : ''}
                    ${moodData && !isSelected ? 'bg-surface-high border-outline-variant/10' : ''}
                  `}
                >
                  <span className={`text-xs font-bold ${isSelected ? 'text-primary' : moodData ? 'text-on-surface-variant' : 'text-on-surface-variant/40'}`}>
                    {day.dayNumber}
                  </span>
                  
                  {moodData ? (
                    <>
                      <span className="text-2xl">{moodData.emoji}</span>
                      <div className={`w-1.5 h-1.5 rounded-full ${moodData.id === 'increible' || moodData.id === 'bien' ? 'bg-primary' : moodData.id === 'normal' ? 'bg-secondary' : 'bg-tertiary'}`}></div>
                    </>
                  ) : isToday ? (
                    <>
                      <span className="text-xl text-on-surface-variant/30">+</span>
                      <span className="text-[10px] uppercase font-bold text-on-surface-variant/50">Hoy</span>
                    </>
                  ) : null}
                </button>
              );
            })}
          </div>
        </section>

        {/* RIGHT SECTION: EDITOR */}
        <aside className="lg:w-1/3">
          <div className="sticky top-28 bg-surface border border-outline-variant/20 rounded-3xl p-8 flex flex-col gap-8 shadow-2xl overflow-hidden relative">
            
            {/* Background Mood Decoration */}
            <AnimatePresence>
              {selectedMood && (
                <motion.div
                  key={selectedMood}
                  initial={{ opacity: 0, scale: 0.8, rotate: -15 }}
                  animate={{ opacity: 0.04, scale: 1, rotate: 10 }}
                  exit={{ opacity: 0, scale: 0.8, rotate: -15 }}
                  transition={{ duration: 0.5 }}
                  className="absolute -right-8 -top-8 text-[15rem] leading-none pointer-events-none select-none"
                >
                  {MOODS.find(m => m.id === selectedMood)?.emoji}
                </motion.div>
              )}
            </AnimatePresence>

            <header className="flex flex-col gap-1 relative z-10">
              <div className="flex justify-between items-start">
                <h2 className="text-2xl font-headline font-bold">Registro Diario</h2>
                {selectedDateStr && (
                  <span className="text-xs font-bold text-on-surface-variant bg-surface-high px-3 py-1 rounded-full uppercase tracking-widest">
                    {new Date(selectedDateStr).getDate()} {MONTHS[new Date(selectedDateStr).getMonth()].substring(0, 3)}
                  </span>
                )}
              </div>
              <p className="text-on-surface-variant text-sm">Tómate un momento para reflexionar.</p>
            </header>

            {/* Mood Selector */}
            <div className="flex flex-col gap-4">
              <label className="text-sm font-bold text-on-surface uppercase tracking-wider">¿Cómo te sientes hoy?</label>
              <div className="grid grid-cols-5 gap-2">
                {MOODS.map((mood) => {
                  const isSelected = selectedMood === mood.id;
                  return (
                    <motion.button
                      key={mood.id}
                      onClick={() => setSelectedMood(mood.id)}
                      whileHover={{ scale: 1.05 }}
                      whileTap={{ scale: 0.95 }}
                      className={`flex flex-col items-center gap-2 p-3 rounded-2xl border transition-all duration-300
                        ${isSelected 
                          ? `border-${mood.id === 'increible' || mood.id === 'bien' ? 'primary' : mood.id === 'normal' ? 'secondary' : 'tertiary'} ring-1 ring-current bg-current/10 scale-105` 
                          : 'border-outline-variant/20 hover:bg-surface-highest'
                        }
                      `}
                    >
                      <span className="text-3xl">{mood.emoji}</span>
                      <span className={`text-[10px] font-bold uppercase ${isSelected ? mood.colorClass : 'text-on-surface-variant'}`}>
                        {mood.label}
                      </span>
                    </motion.button>
                  );
                })}
              </div>
            </div>

            {/* Motivational Quote */}
            <AnimatePresence mode="wait">
              <motion.div 
                key={selectedMood || 'empty'}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className="bg-primary/5 border border-primary/20 p-4 rounded-2xl flex items-center gap-4"
              >
                <div className="w-10 h-10 flex-shrink-0 bg-primary/10 rounded-full flex items-center justify-center text-primary">
                  <Sparkles className="w-5 h-5" />
                </div>
                <p className="text-xs italic text-on-surface-variant font-medium">
                  "{getMotivationalQuote()}"
                </p>
              </motion.div>
            </AnimatePresence>

            {/* Text Area */}
            <div className="flex flex-col gap-2">
              <label className="text-sm font-bold text-on-surface uppercase tracking-wider">¿Qué ha pasado hoy?</label>
              <textarea 
                value={note}
                onChange={(e) => setNote(e.target.value)}
                className="w-full bg-surface-low border-b border-outline-variant focus:border-primary focus:ring-0 text-sm py-3 px-3 rounded-t-lg resize-none transition-colors placeholder:text-on-surface-variant/30 outline-none" 
                maxLength={150} 
                rows={3}
                placeholder="Escribe aquí tu pensamiento..."
              ></textarea>
              <span className="text-[10px] text-right text-on-surface-variant font-bold">{note.length} / 150</span>
            </div>

            {/* Energy Selector */}
            <div className="flex flex-col gap-3">
              <label className="text-sm font-bold text-on-surface uppercase tracking-wider">Nivel de Energía</label>
              <div className="flex gap-2">
                {ENERGIES.map((e) => (
                  <button
                    key={e.id}
                    onClick={() => setEnergy(e.id)}
                    className={`flex-1 py-2 rounded-full border text-xs font-bold uppercase transition-colors
                      ${energy === e.id 
                        ? 'border-primary/40 bg-primary/10 text-primary' 
                        : 'border-outline-variant/20 text-on-surface-variant hover:bg-surface-high'
                      }
                    `}
                  >
                    {e.label}
                  </button>
                ))}
              </div>
            </div>

            {/* One Word */}
            <div className="flex flex-col gap-2">
              <label className="text-sm font-bold text-on-surface uppercase tracking-wider">Una palabra para hoy</label>
              <input 
                type="text"
                value={word}
                onChange={(e) => setWord(e.target.value)}
                className="w-full bg-transparent border-b border-outline-variant focus:border-primary focus:ring-0 text-sm py-2 px-0 transition-colors placeholder:text-on-surface-variant/30 font-bold italic outline-none" 
                maxLength={30} 
                placeholder="Ej: Gratitud" 
              />
            </div>

            {/* Save Button */}
            <motion.button 
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.95 }}
              onClick={handleSave}
              disabled={!selectedMood || isSaving}
              className={`w-full py-4 rounded-2xl font-extrabold text-lg shadow-xl transition-all flex items-center justify-center gap-3
                ${!selectedMood 
                  ? 'bg-surface-highest text-on-surface-variant cursor-not-allowed' 
                  : isSaving
                    ? 'bg-primary text-on-primary-fixed scale-95'
                    : 'bg-gradient-to-br from-primary to-primary-container text-on-primary-fixed shadow-primary/20 hover:brightness-110'
                }
              `}
            >
              <Save className="w-5 h-5" />
              {isSaving ? 'Guardando...' : 'Guardar Entrada'}
            </motion.button>
          </div>
        </aside>
      </main>

      {/* Footer */}
      <footer className="p-10 text-center border-t border-outline-variant/10 mt-12 bg-surface-lowest">
        <div className="flex flex-col items-center gap-4">
          <div className="w-6 h-6 text-on-surface-variant/50">
            <svg fill="none" viewBox="0 0 48 48" xmlns="http://www.w3.org/2000/svg">
              <path clipRule="evenodd" d="M12.0799 24L4 19.2479L9.95537 8.75216L18.04 13.4961L18.0446 4H29.9554L29.96 13.4961L38.0446 8.75216L44 19.2479L35.92 24L44 28.7521L38.0446 39.2479L29.96 34.5039L29.9554 44H18.0446L18.04 34.5039L9.95537 39.2479L4 28.7521L12.0799 24Z" fill="currentColor" fillRule="evenodd"></path>
            </svg>
          </div>
          <p className="text-xs text-on-surface-variant font-medium tracking-wide">MoodHAMOOD — Tu rincón de reflexión personal.</p>
        </div>
      </footer>

      {/* Save Celebration Effect */}
      <AnimatePresence>
        {showCelebration && (
          <div className="fixed inset-0 pointer-events-none z-[100] flex items-center justify-center overflow-hidden">
            {Array.from({ length: 30 }).map((_, i) => {
              const moodData = MOODS.find(m => m.id === showCelebration);
              if (!moodData) return null;
              
              const randomX = (Math.random() - 0.5) * 100;
              const randomDelay = Math.random() * 0.4;
              const randomDuration = 1.2 + Math.random() * 1.5;
              
              return (
                <motion.div
                  key={i}
                  initial={{ 
                    opacity: 0, 
                    y: '100vh', 
                    x: `${randomX}vw`, 
                    scale: 0.5,
                    rotate: 0 
                  }}
                  animate={{ 
                    opacity: [0, 1, 1, 0], 
                    y: '-10vh', 
                    x: `${randomX + (Math.random() - 0.5) * 20}vw`,
                    rotate: (Math.random() - 0.5) * 360,
                    scale: Math.random() * 1.5 + 0.5
                  }}
                  transition={{ 
                    duration: randomDuration, 
                    ease: "easeOut",
                    delay: randomDelay,
                  }}
                  className="absolute text-5xl md:text-7xl drop-shadow-2xl"
                  style={{ bottom: 0 }}
                >
                  {moodData.emoji}
                </motion.div>
              );
            })}
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
