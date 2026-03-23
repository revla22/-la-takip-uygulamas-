/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { 
  ArrowLeft, 
  Menu, 
  Plus, 
  User as UserIcon, 
  Pill, 
  Droplet, 
  Syringe,
  ChevronDown,
  X,
  Clock,
  Info,
  Bell,
  BellOff,
  Sun,
  SunDim,
  Sunset,
  Moon,
  LogIn,
  LogOut,
  Check,
  History,
  Calendar,
  Trash2,
  Camera,
  Timer,
  Search,
  Image as ImageIcon,
  HelpCircle,
  ChevronRight,
  Settings,
  ExternalLink,
  Music,
  Volume2,
  FileText,
  Upload,
  Download,
  Layers,
  Activity,
  CheckCircle2,
  Sparkles,
  Loader2,
  Wind,
  Paintbrush,
  FlaskConical,
  Circle
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { GoogleGenAI } from "@google/genai";
import { 
  BarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer, 
  LineChart, 
  Line,
  Cell
} from 'recharts';
import { 
  format, 
  subDays, 
  isSameDay, 
  startOfDay, 
  eachDayOfInterval,
  parseISO,
  startOfMonth,
  endOfMonth,
  subMonths
} from 'date-fns';
import { jsPDF } from 'jspdf';
import 'jspdf-autotable';
import { tr } from 'date-fns/locale';
import { 
  auth, 
  db, 
  googleProvider, 
  signInWithPopup, 
  signOut, 
  onAuthStateChanged, 
  collection, 
  doc, 
  setDoc, 
  query, 
  where, 
  onSnapshot, 
  addDoc, 
  updateDoc,
  deleteDoc,
  getDocs,
  OperationType, 
  handleFirestoreError,
  Timestamp,
  User,
  orderBy,
  limit
} from './firebase';

interface Medicine {
  id: string;
  time: string; // HH:mm format
  name: string;
  dosage: string;
  instruction: string;
  instructionColor: string;
  icon: 'pill' | 'tablet' | 'capsule' | 'drop' | 'syringe' | 'inhaler' | 'cream' | 'syrup';
  isActive?: boolean;
  notes?: string;
  imageUrl?: string;
  lastNotified?: string; // Date string to prevent duplicate notifications
  lastWarned?: string;   // Date string to prevent duplicate warnings
  snoozedUntil?: string; // ISO string for snooze time
  days: number[];        // [0-6] for Sun-Sat
  userId: string;
  createdAt: any;
  notificationSound?: string; // URL or Base64
  times: string[];            // Array of HH:mm for multiple doses
  reminderType: 'specific' | 'interval' | 'doses';
  intervalHours?: number;
  startTime?: string;
  dosesPerDay?: number;
  lastNotifiedTimes?: string[]; // Array of HH:mm already notified today
}

interface MedicineLog {
  id: string;
  medicineId: string;
  userId: string;
  takenAt: any; // Timestamp
  status: 'taken' | 'skipped';
}

class ErrorBoundary extends React.Component<any, any> {
  state = { hasError: false, error: null };

  static getDerivedStateFromError(error: any) {
    return { hasError: true, error };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center p-6 bg-red-50">
          <div className="max-w-md w-full bg-white p-8 rounded-[40px] shadow-xl text-center">
            <div className="w-16 h-16 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-4">
              <Info className="w-8 h-8 text-red-600" />
            </div>
            <h2 className="text-xl font-bold text-gray-900 mb-2">Bir Hata Oluştu</h2>
            <p className="text-gray-600 text-sm mb-6">
              Uygulama yüklenirken bir sorunla karşılaştık. Lütfen sayfayı yenilemeyi deneyin.
            </p>
            <pre className="text-[10px] bg-gray-50 p-4 rounded-xl overflow-auto text-left mb-6 max-h-40">
              {JSON.stringify(this.state.error, null, 2)}
            </pre>
            <button 
              onClick={() => window.location.reload()}
              className="w-full bg-gray-900 text-white py-4 rounded-2xl font-bold"
            >
              YENİLE
            </button>
          </div>
        </div>
      );
    }
    return (this as any).props.children;
  }
}

const NotificationGuideModal = ({ onClose }: { onClose: () => void }) => {
  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
      <motion.div 
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={onClose}
        className="absolute inset-0 bg-black/60 backdrop-blur-md"
      />
      <motion.div 
        initial={{ scale: 0.9, opacity: 0, y: 20 }}
        animate={{ scale: 1, opacity: 1, y: 0 }}
        exit={{ scale: 0.9, opacity: 0, y: 20 }}
        className="relative w-full max-w-sm bg-white rounded-[40px] p-8 shadow-2xl overflow-hidden"
      >
        <div className="flex flex-col items-center text-center">
          <div className="w-20 h-20 rounded-[32px] bg-red-50 flex items-center justify-center mb-6 shadow-inner">
            <BellOff className="w-10 h-10 text-red-500" />
          </div>
          
          <h3 className="text-2xl font-bold text-gray-900 mb-3">
            Bildirimler Kapalı
          </h3>
          
          <p className="text-gray-500 text-sm leading-relaxed mb-8 px-4">
            İlaç hatırlatıcılarını alabilmek için tarayıcı ayarlarından bildirimlere izin vermeniz gerekiyor.
          </p>

          <div className="w-full space-y-4 text-left bg-gray-50 p-6 rounded-3xl mb-8">
            <div className="flex gap-3">
              <div className="w-6 h-6 rounded-full bg-[#EAB308] text-white flex items-center justify-center text-[10px] font-bold shrink-0">1</div>
              <p className="text-xs text-gray-600">Adres çubuğundaki <b>kilit</b> veya <b>ayarlar</b> simgesine tıklayın.</p>
            </div>
            <div className="flex gap-3">
              <div className="w-6 h-6 rounded-full bg-[#EAB308] text-white flex items-center justify-center text-[10px] font-bold shrink-0">2</div>
              <p className="text-xs text-gray-600"><b>Bildirimler</b> seçeneğini bulun ve <b>İzin Ver</b> olarak değiştirin.</p>
            </div>
            <div className="flex gap-3">
              <div className="w-6 h-6 rounded-full bg-[#EAB308] text-white flex items-center justify-center text-[10px] font-bold shrink-0">3</div>
              <p className="text-xs text-gray-600">Sayfayı yenileyerek değişiklikleri uygulayın.</p>
            </div>
          </div>

          <button 
            onClick={onClose}
            className="w-full bg-[#EAB308] text-white py-4 rounded-2xl font-bold shadow-lg hover:bg-yellow-600 transition-all flex items-center justify-center gap-2"
          >
            ANLADIM
          </button>
        </div>
      </motion.div>
    </div>
  );
};

const OnboardingModal = ({ onClose }: { onClose: () => void }) => {
  const [step, setStep] = useState(0);
  const steps = [
    {
      title: "Hoş Geldiniz!",
      description: "İlaç Takip uygulaması ile ilaçlarınızı vaktinde almayı asla unutmayacaksınız.",
      icon: <Pill className="w-12 h-12 text-[#EAB308]" />,
      color: "bg-yellow-50"
    },
    {
      title: "İlaç Ekleme",
      description: "Sağ alttaki '+' butonuna basarak yeni bir ilaç ekleyebilirsiniz. İlacın adını, dozunu ve talimatlarını belirleyin.",
      icon: <Plus className="w-12 h-12 text-[#4B6B5F]" />,
      color: "bg-emerald-50"
    },
    {
      title: "Esnek Hatırlatıcılar",
      description: "İlacınızı ister belirli saatlerde, ister belirli aralıklarla (örn: 6 saatte bir) kurun. Sistem sizin için tüm dozları hesaplar.",
      icon: <Clock className="w-12 h-12 text-[#EAB308]" />,
      color: "bg-yellow-50"
    },
    {
      title: "Takip ve İstatistik",
      description: "İlacınızı aldığınızda 'Alındı' olarak işaretleyin. Geçmişinizi ve kullanım istatistiklerinizi detay sayfasından görebilirsiniz.",
      icon: <BarChart className="w-12 h-12 text-[#4B6B5F]" />,
      color: "bg-emerald-50"
    },
    {
      title: "Bildirim İzinleri",
      description: "Hatırlatıcıların çalışması için bildirimlere izin vermeniz çok önemlidir. Üstteki zil simgesinden durumu kontrol edebilirsiniz.",
      icon: <Bell className="w-12 h-12 text-[#EAB308]" />,
      color: "bg-yellow-50"
    }
  ];

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
      <motion.div 
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="absolute inset-0 bg-black/60 backdrop-blur-md"
      />
      <motion.div 
        initial={{ scale: 0.9, opacity: 0, y: 20 }}
        animate={{ scale: 1, opacity: 1, y: 0 }}
        exit={{ scale: 0.9, opacity: 0, y: 20 }}
        className="relative w-full max-w-sm bg-white rounded-[40px] p-8 shadow-2xl overflow-hidden"
      >
        <div className="absolute top-0 left-0 w-full h-2 bg-gray-100">
          <motion.div 
            className="h-full bg-[#EAB308]"
            initial={{ width: 0 }}
            animate={{ width: `${((step + 1) / steps.length) * 100}%` }}
          />
        </div>

        <div className="flex flex-col items-center text-center py-6">
          <motion.div 
            key={step}
            initial={{ scale: 0.5, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            className={`w-24 h-24 rounded-[32px] ${steps[step].color} flex items-center justify-center mb-6 shadow-inner`}
          >
            {steps[step].icon}
          </motion.div>
          
          <motion.h3 
            key={`title-${step}`}
            initial={{ y: 10, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            className="text-2xl font-bold text-gray-900 mb-3"
          >
            {steps[step].title}
          </motion.h3>
          
          <motion.p 
            key={`desc-${step}`}
            initial={{ y: 10, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            className="text-gray-500 text-sm leading-relaxed mb-8 px-4"
          >
            {steps[step].description}
          </motion.p>
        </div>

        <div className="flex gap-3">
          {step > 0 && (
            <button 
              onClick={() => setStep(s => s - 1)}
              className="flex-1 py-4 rounded-2xl font-bold text-gray-400 bg-gray-50 hover:bg-gray-100 transition-colors"
            >
              GERİ
            </button>
          )}
          <button 
            onClick={() => {
              if (step < steps.length - 1) {
                setStep(s => s + 1);
              } else {
                onClose();
              }
            }}
            className="flex-[2] bg-[#EAB308] text-white py-4 rounded-2xl font-bold shadow-lg hover:bg-yellow-600 transition-all flex items-center justify-center gap-2"
          >
            {step === steps.length - 1 ? 'BAŞLA' : 'İLERLE'}
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>

        <div className="flex justify-center gap-1.5 mt-6">
          {steps.map((_, i) => (
            <div 
              key={i} 
              className={`h-1.5 rounded-full transition-all duration-300 ${i === step ? 'w-6 bg-[#EAB308]' : 'w-1.5 bg-gray-200'}`} 
            />
          ))}
        </div>
      </motion.div>
    </div>
  );
};

const MedicineStats = ({ logs }: { logs: MedicineLog[] }) => {
  // Process daily data (last 7 days)
  const dailyData = React.useMemo(() => {
    const last7Days = eachDayOfInterval({
      start: subDays(new Date(), 6),
      end: new Date(),
    });

    return last7Days.map(day => {
      const count = logs.filter(log => {
        const logDate = log.takenAt?.toDate();
        return logDate && isSameDay(logDate, day);
      }).length;

      return {
        name: format(day, 'EEE', { locale: tr }),
        count,
        fullDate: format(day, 'dd MMM', { locale: tr }),
      };
    });
  }, [logs]);

  // Process weekly trend (last 4 weeks)
  const weeklyData = React.useMemo(() => {
    const data = [];
    for (let i = 3; i >= 0; i--) {
      const start = startOfDay(subDays(new Date(), (i + 1) * 7));
      const end = startOfDay(subDays(new Date(), i * 7));
      
      const count = logs.filter(log => {
        const logDate = log.takenAt?.toDate();
        return logDate && logDate >= start && logDate < end;
      }).length;

      data.push({
        name: `${4-i}. Hafta`,
        count,
      });
    }
    return data;
  }, [logs]);

  return (
    <div className="space-y-6 mt-8">
      <div>
        <div className="flex items-center gap-2 mb-3">
          <div className="w-1 h-4 bg-[#EAB308] rounded-full" />
          <h4 className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">Günlük Kullanım (Son 7 Gün)</h4>
        </div>
        <div className="h-40 w-full bg-gray-50/50 rounded-2xl p-2">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={dailyData}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f0f0f0" />
              <XAxis 
                dataKey="name" 
                axisLine={false} 
                tickLine={false} 
                tick={{ fontSize: 10, fill: '#9ca3af' }} 
              />
              <YAxis hide />
              <Tooltip 
                contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 4px 12px rgba(0,0,0,0.1)', fontSize: '10px' }}
                cursor={{ fill: '#f9fafb' }}
              />
              <Bar dataKey="count" radius={[4, 4, 0, 0]}>
                {dailyData.map((entry, index) => (
                  <Cell key={`cell-${index}`} fill={entry.count > 0 ? '#EAB308' : '#e5e7eb'} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div>
        <div className="flex items-center gap-2 mb-3">
          <div className="w-1 h-4 bg-[#4B6B5F] rounded-full" />
          <h4 className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">Haftalık Eğilim</h4>
        </div>
        <div className="h-40 w-full bg-gray-50/50 rounded-2xl p-2">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={weeklyData}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f0f0f0" />
              <XAxis 
                dataKey="name" 
                axisLine={false} 
                tickLine={false} 
                tick={{ fontSize: 10, fill: '#9ca3af' }} 
              />
              <YAxis hide />
              <Tooltip 
                contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 4px 12px rgba(0,0,0,0.1)', fontSize: '10px' }}
              />
              <Line 
                type="monotone" 
                dataKey="count" 
                stroke="#4B6B5F" 
                strokeWidth={3} 
                dot={{ r: 4, fill: '#4B6B5F', strokeWidth: 2, stroke: '#fff' }}
                activeDot={{ r: 6, strokeWidth: 0 }}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
};

const INITIAL_MEDICINES: Medicine[] = [];

const MONTHS = [
  'Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 
  'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'
];

const DAYS_TR = ['Paz', 'Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt'];

const GALLERY_IMAGES = [
  { id: 'red-pill', url: 'https://picsum.photos/seed/medicine-pill-red/200/200', label: 'Kırmızı Hap' },
  { id: 'blue-pill', url: 'https://picsum.photos/seed/medicine-pill-blue/200/200', label: 'Mavi Hap' },
  { id: 'white-pill', url: 'https://picsum.photos/seed/medicine-pill-white/200/200', label: 'Beyaz Hap' },
  { id: 'syrup', url: 'https://picsum.photos/seed/medicine-syrup/200/200', label: 'Şurup' },
  { id: 'injection', url: 'https://picsum.photos/seed/medicine-injection/200/200', label: 'İğne' }
];

const NOTIFICATION_SOUNDS = [
  { id: 'bell', name: 'Zil Sesi', url: 'https://assets.mixkit.co/active_storage/sfx/2869/2869-preview.mp3' },
  { id: 'digital', name: 'Dijital Bip', url: 'https://assets.mixkit.co/active_storage/sfx/2571/2571-preview.mp3' },
  { id: 'soft', name: 'Yumuşak Çan', url: 'https://assets.mixkit.co/active_storage/sfx/2358/2358-preview.mp3' },
];

const MEDICINE_TEMPLATES = [
  {
    id: 'cold-pack',
    name: 'Grip Paketi',
    description: 'Soğuk algınlığı ve grip için temel ilaçlar.',
    medicines: [
      { name: 'Parasetamol', dosage: '500mg', time: '08:00', times: ['08:00', '20:00'], instruction: 'Tok Karnına', icon: 'pill' },
      { name: 'C Vitamini', dosage: '1000mg', time: '09:00', times: ['09:00'], instruction: 'Kahvaltıdan Sonra', icon: 'pill' },
      { name: 'Boğaz Spreyi', dosage: '2 Püskürtme', time: '10:00', times: ['10:00', '14:00', '18:00', '22:00'], instruction: 'Yemekten Sonra', icon: 'drop' },
    ]
  },
  {
    id: 'vitamin-pack',
    name: 'Vitamin Paketi',
    description: 'Günlük enerji ve bağışıklık için vitaminler.',
    medicines: [
      { name: 'D3 Vitamini', dosage: '1000 IU', time: '08:30', times: ['08:30'], instruction: 'Kahvaltıyla Birlikte', icon: 'drop' },
      { name: 'B12 Vitamini', dosage: '1000mcg', time: '08:30', times: ['08:30'], instruction: 'Aç Karnına', icon: 'pill' },
      { name: 'Magnezyum', dosage: '250mg', time: '22:00', times: ['22:00'], instruction: 'Yatmadan Önce', icon: 'pill' },
    ]
  }
];

export default function App() {
  return (
    <ErrorBoundary>
      <MedicineApp />
    </ErrorBoundary>
  );
}

function MedicineApp() {
  const [user, setUser] = useState<User | null>(null);
  const [isAuthReady, setIsAuthReady] = useState(false);
  const [medicines, setMedicines] = useState<Medicine[]>([]);
  const [selectedMonth, setSelectedMonth] = useState(new Date().getMonth());
  const [selectedDay, setSelectedDay] = useState(new Date().getDate());
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isBulkModalOpen, setIsBulkModalOpen] = useState(false);
  const [isReportsModalOpen, setIsReportsModalOpen] = useState(false);
  const [selectedMedicine, setSelectedMedicine] = useState<Medicine | null>(null);
  const [medicineLogs, setMedicineLogs] = useState<MedicineLog[]>([]);
  const [weeklyLogs, setWeeklyLogs] = useState<MedicineLog[]>([]);
  const [notificationPermission, setNotificationPermission] = useState<NotificationPermission>('default');

  // Form State
  const [newName, setNewName] = useState('');
  const [newTime, setNewTime] = useState('08:00');
  const [newDosage, setNewDosage] = useState('');
  const [newInstruction, setNewInstruction] = useState('Kahvaltıdan Sonra');
  const [newIcon, setNewIcon] = useState<'pill' | 'tablet' | 'capsule' | 'drop' | 'syringe' | 'inhaler' | 'cream' | 'syrup'>('pill');
  const [isDaily, setIsDaily] = useState(true);
  const [newDays, setNewDays] = useState<number[]>([0, 1, 2, 3, 4, 5, 6]);
  const [newNotes, setNewNotes] = useState('');
  const [newImageUrl, setNewImageUrl] = useState<string | undefined>(undefined);
  const [newNotificationSound, setNewNotificationSound] = useState<string>('https://assets.mixkit.co/active_storage/sfx/2869/2869-preview.mp3');
  const [searchTerm, setSearchTerm] = useState('');
  const [showOnboarding, setShowOnboarding] = useState(false);
  const [showNotificationGuide, setShowNotificationGuide] = useState(false);
  const [isGeneratingImage, setIsGeneratingImage] = useState(false);
  const [imageError, setImageError] = useState<string | null>(null);

  // Advanced Reminder State
  const [reminderType, setReminderType] = useState<'specific' | 'interval' | 'doses'>('specific');
  const [intervalHours, setIntervalHours] = useState(4);
  const [startTime, setStartTime] = useState('08:00');
  const [dosesPerDay, setDosesPerDay] = useState(3);
  const [specificTimes, setSpecificTimes] = useState<string[]>(['08:00']);

  // Auth Listener
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setIsAuthReady(true);
    });
    return () => unsubscribe();
  }, []);

  // Check for first-time onboarding
  useEffect(() => {
    const hasSeenOnboarding = localStorage.getItem('hasSeenOnboarding');
    if (!hasSeenOnboarding) {
      setShowOnboarding(true);
    }
  }, []);

  const handleCloseOnboarding = () => {
    setShowOnboarding(false);
    localStorage.setItem('hasSeenOnboarding', 'true');
  };

  const generateMedicineImage = async () => {
    if (!newName) {
      setImageError("Lütfen önce ilaç adını girin.");
      return;
    }

    setIsGeneratingImage(true);
    setImageError(null);

    try {
      const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
      const prompt = `A professional, clean, and stylized icon for a medicine named "${newName}". The medicine type is ${newIcon === 'pill' ? 'tablet/pill' : newIcon === 'drop' ? 'liquid/drops' : 'injection/syringe'}. The style should be minimalist, 3D rendered, with soft lighting, on a clean white background. High quality, medical app style.`;
      
      const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash-image',
        contents: [{ parts: [{ text: prompt }] }],
        config: {
          imageConfig: {
            aspectRatio: "1:1"
          }
        }
      });

      let base64Image = "";
      for (const part of response.candidates?.[0]?.content?.parts || []) {
        if (part.inlineData) {
          base64Image = part.inlineData.data;
          break;
        }
      }

      if (base64Image) {
        setNewImageUrl(`data:image/png;base64,${base64Image}`);
      } else {
        throw new Error("Görüntü oluşturulamadı.");
      }
    } catch (error) {
      console.error("Image generation error:", error);
      setImageError("Görüntü oluşturulurken bir hata oluştu. Lütfen tekrar deneyin.");
    } finally {
      setIsGeneratingImage(false);
    }
  };

  // Firestore Listener
  useEffect(() => {
    if (!user) {
      setMedicines([]);
      return;
    }

    const q = query(collection(db, 'medicines'), where('userId', '==', user.uid));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const medsData: Medicine[] = [];
      snapshot.forEach((doc) => {
        medsData.push({ id: doc.id, ...doc.data() } as Medicine);
      });
      setMedicines(medsData);
    }, (error) => {
      handleFirestoreError(error, OperationType.GET, 'medicines');
    });

    return () => unsubscribe();
  }, [user]);

  // Fetch logs for selected medicine
  useEffect(() => {
    if (!user || !selectedMedicine) {
      setMedicineLogs([]);
      return;
    }

    const q = query(
      collection(db, 'medicine_logs'),
      where('medicineId', '==', selectedMedicine.id),
      where('userId', '==', user.uid),
      orderBy('takenAt', 'desc'),
      limit(100)
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const logsData: MedicineLog[] = [];
      snapshot.forEach((doc) => {
        logsData.push({ id: doc.id, ...doc.data() } as MedicineLog);
      });
      setMedicineLogs(logsData);
    }, (error) => {
      handleFirestoreError(error, OperationType.GET, 'medicine_logs');
    });

    return () => unsubscribe();
  }, [user, selectedMedicine]);

  // Fetch all logs for the last 7 days for progress tracking
  useEffect(() => {
    if (!user) {
      setWeeklyLogs([]);
      return;
    }

    const sevenDaysAgo = subDays(startOfDay(new Date()), 7);
    const q = query(
      collection(db, 'medicine_logs'),
      where('userId', '==', user.uid),
      where('takenAt', '>=', Timestamp.fromDate(sevenDaysAgo)),
      orderBy('takenAt', 'desc')
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const logsData: MedicineLog[] = [];
      snapshot.forEach((doc) => {
        logsData.push({ id: doc.id, ...doc.data() } as MedicineLog);
      });
      setWeeklyLogs(logsData);
    }, (error) => {
      handleFirestoreError(error, OperationType.GET, 'medicine_logs');
    });

    return () => unsubscribe();
  }, [user]);

  const dailyProgress = useMemo(() => {
    const today = new Date().getDay();
    const activeMeds = medicines.filter(m => m.isActive && (m.days?.includes(today) || m.isDaily));
    
    let totalScheduled = 0;
    activeMeds.forEach(m => {
      totalScheduled += (m.times?.length || 1);
    });

    const todayStart = startOfDay(new Date());
    const takenToday = weeklyLogs.filter(log => 
      log.status === 'Alındı' && 
      log.takenAt.toDate() >= todayStart
    ).length;
    
    return {
      total: totalScheduled,
      taken: takenToday,
      percentage: totalScheduled > 0 ? Math.min(100, Math.round((takenToday / totalScheduled) * 100)) : 0
    };
  }, [medicines, weeklyLogs]);

  const weeklyAdherenceData = useMemo(() => {
    const data = [];
    const today = new Date();
    
    for (let i = 6; i >= 0; i--) {
      const date = subDays(today, i);
      const dayOfWeek = date.getDay();
      const dateStr = format(date, 'dd MMM', { locale: tr });
      const dayStart = startOfDay(date);
      const dayEnd = new Date(dayStart);
      dayEnd.setHours(23, 59, 59, 999);
      
      // Calculate scheduled for that day
      const scheduledMeds = medicines.filter(m => m.isActive && (m.days?.includes(dayOfWeek) || m.isDaily));
      let totalScheduled = 0;
      scheduledMeds.forEach(m => totalScheduled += (m.times?.length || 1));
      
      // Calculate taken for that day
      const takenThatDay = weeklyLogs.filter(log => {
        const takenAt = log.takenAt.toDate();
        return log.status === 'Alındı' && takenAt >= dayStart && takenAt <= dayEnd;
      }).length;
      
      data.push({
        name: dateStr,
        percentage: totalScheduled > 0 ? Math.min(100, Math.round((takenThatDay / totalScheduled) * 100)) : 0
      });
    }
    return data;
  }, [medicines, weeklyLogs]);

  const handleLogin = async () => {
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (error) {
      console.error('Login error:', error);
    }
  };

  const handleLogout = async () => {
    try {
      await signOut(auth);
    } catch (error) {
      console.error('Logout error:', error);
    }
  };

  const handleBulkAdd = async (meds: any[]) => {
    if (!user) return;
    
    try {
      const getInstructionColor = (instr: string) => {
        if (instr.includes('Aç')) return 'bg-red-100 text-red-600';
        if (instr.includes('Tok')) return 'bg-green-100 text-green-600';
        if (instr.includes('Önce')) return 'bg-orange-100 text-orange-600';
        if (instr.includes('Sonra')) return 'bg-blue-100 text-blue-600';
        return 'bg-gray-100 text-gray-600';
      };

      for (const med of meds) {
        const instruction = med.instruction || 'Kahvaltıdan Sonra';
        const medData = {
          ...med,
          userId: user.uid,
          createdAt: Timestamp.now(),
          isActive: true,
          days: med.days || [0, 1, 2, 3, 4, 5, 6],
          instruction,
          instructionColor: getInstructionColor(instruction),
          icon: med.icon || 'pill',
          notificationSound: newNotificationSound,
          times: med.times || [med.time || '08:00'],
          time: med.time || '08:00'
        };
        await addDoc(collection(db, 'medicines'), medData);
      }
      
      setIsBulkModalOpen(false);
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, 'medicines');
    }
  };

  const exportReport = async (formatType: 'pdf' | 'csv', period: 'week' | 'month') => {
    if (!user) return;

    const startDate = period === 'week' ? subDays(new Date(), 7) : subMonths(new Date(), 1);
    const endDate = new Date();

    // Fetch all logs for the period
    const q = query(
      collection(db, 'medicine_logs'),
      where('userId', '==', user.uid),
      where('takenAt', '>=', Timestamp.fromDate(startDate)),
      where('takenAt', '<=', Timestamp.fromDate(endDate)),
      orderBy('takenAt', 'desc')
    );

    const snapshot = await getDocs(q);
    const logsData: any[] = [];
    snapshot.forEach((doc) => {
      const data = doc.data();
      logsData.push({
        medicineName: data.medicineName,
        dosage: data.dosage,
        takenAt: data.takenAt.toDate(),
        status: data.status || 'Alındı'
      });
    });

    if (logsData.length === 0) {
      alert('Seçilen dönem için kayıt bulunamadı.');
      return;
    }

    if (formatType === 'csv') {
      const csvContent = [
        ['İlaç Adı', 'Dozaj', 'Tarih', 'Saat', 'Durum'],
        ...logsData.map(log => [
          log.medicineName,
          log.dosage,
          format(log.takenAt, 'dd.MM.yyyy'),
          format(log.takenAt, 'HH:mm'),
          log.status
        ])
      ].map(e => e.join(",")).join("\n");

      const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
      const link = document.createElement("a");
      const url = URL.createObjectURL(blob);
      link.setAttribute("href", url);
      link.setAttribute("download", `ilac_raporu_${period}.csv`);
      link.style.visibility = 'hidden';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } else {
      const doc = new jsPDF();
      doc.setFontSize(18);
      doc.text('İlaç Kullanım Raporu', 14, 22);
      doc.setFontSize(11);
      doc.text(`Kullanıcı: ${user.displayName || user.email}`, 14, 30);
      doc.text(`Dönem: ${format(startDate, 'dd.MM.yyyy')} - ${format(endDate, 'dd.MM.yyyy')}`, 14, 37);

      (doc as any).autoTable({
        startY: 45,
        head: [['İlaç Adı', 'Dozaj', 'Tarih', 'Saat', 'Durum']],
        body: logsData.map(log => [
          log.medicineName,
          log.dosage,
          format(log.takenAt, 'dd.MM.yyyy'),
          format(log.takenAt, 'HH:mm'),
          log.status
        ]),
        theme: 'striped',
        headStyles: { fillColor: [234, 179, 8] }
      });

      doc.save(`ilac_raporu_${period}.pdf`);
    }
  };

  const toggleDay = (day: number) => {
    setNewDays(prev => 
      prev.includes(day) ? prev.filter(d => d !== day) : [...prev, day]
    );
  };

  const addSpecificTime = () => {
    setSpecificTimes(prev => [...prev, '08:00']);
  };

  const removeSpecificTime = (index: number) => {
    setSpecificTimes(prev => prev.filter((_, i) => i !== index));
  };

  const updateSpecificTime = (index: number, value: string) => {
    setSpecificTimes(prev => prev.map((t, i) => i === index ? value : t));
  };

  const handleSoundUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 500000) { // 500KB limit
      alert('Ses dosyası çok büyük (Maks 500KB)');
      return;
    }

    const reader = new FileReader();
    reader.onloadend = () => {
      setNewNotificationSound(reader.result as string);
    };
    reader.readAsDataURL(file);
  };

  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      // Limit file size to ~200KB to stay within Firestore 1MB limit
      if (file.size > 200000) {
        alert('Görsel boyutu çok büyük. Lütfen 200KB\'dan küçük bir görsel seçin.');
        return;
      }
      const reader = new FileReader();
      reader.onloadend = () => {
        setNewImageUrl(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleSoundChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      // Limit file size to ~300KB
      if (file.size > 300000) {
        alert('Ses dosyası çok büyük. Lütfen 300KB\'dan küçük bir dosya seçin.');
        return;
      }
      const reader = new FileReader();
      reader.onloadend = () => {
        if (typeof reader.result === 'string') {
          setNewNotificationSound(reader.result);
          // Play a preview
          const audio = new Audio(reader.result);
          audio.onerror = (e) => console.error('Audio preview load error:', e);
          audio.play().catch(e => console.error('Audio preview play error:', e));
        }
      };
      reader.readAsDataURL(file);
    }
  };

  // Request Notification Permission
  const requestPermission = useCallback(async () => {
    if (!('Notification' in window)) {
      console.log('Bu tarayıcı bildirimleri desteklemiyor.');
      return;
    }
    const permission = await Notification.requestPermission();
    setNotificationPermission(permission);
  }, []);

  // Check for notification permission on mount
  useEffect(() => {
    if ('Notification' in window) {
      setNotificationPermission(Notification.permission);
    }
  }, []);

  // Generate days for selected month
  const getDaysInMonth = (month: number) => {
    const year = new Date().getFullYear();
    const date = new Date(year, month, 1);
    const days = [];
    while (date.getMonth() === month) {
      days.push({
        day: date.getDate(),
        label: DAYS_TR[date.getDay()]
      });
      date.setDate(date.getDate() + 1);
    }
    return days;
  };

  const daysInMonth = getDaysInMonth(selectedMonth);

  const currentYear = new Date().getFullYear();
  const currentDayOfWeek = new Date(currentYear, selectedMonth, selectedDay).getDay();
  const filteredMedicines = medicines
    .filter(med => {
      const medDays = med.days || [0, 1, 2, 3, 4, 5, 6];
      const matchesDay = medDays.includes(currentDayOfWeek);
      const matchesSearch = med.name.toLowerCase().includes(searchTerm.toLowerCase());
      return matchesDay && matchesSearch;
    })
    .sort((a, b) => a.time.localeCompare(b.time));

  const getTimeGroup = (time: string) => {
    const hour = parseInt(time.split(':')[0]);
    if (hour >= 5 && hour < 12) return { name: 'Sabah', icon: <Sun className="w-4 h-4" /> };
    if (hour >= 12 && hour < 18) return { name: 'Öğle', icon: <SunDim className="w-4 h-4" /> };
    if (hour >= 18 && hour < 22) return { name: 'Akşam', icon: <Sunset className="w-4 h-4" /> };
    return { name: 'Gece', icon: <Moon className="w-4 h-4" /> };
  };

  const groupedMedicines = filteredMedicines.reduce((acc, med) => {
    // Handle multiple times for each medicine
    const medTimes = med.times || [med.time];
    medTimes.forEach(time => {
      const group = getTimeGroup(time).name;
      if (!acc[group]) acc[group] = [];
      
      // Create a "virtual" medicine entry for each time to show in the list
      acc[group].push({
        ...med,
        time // Override the main time with the specific dose time
      });
    });
    return acc;
  }, {} as Record<string, Medicine[]>);

  // Sort medicines within each group by time
  Object.keys(groupedMedicines).forEach(group => {
    groupedMedicines[group].sort((a, b) => a.time.localeCompare(b.time));
  });

  const groupOrder = [
    { name: 'Sabah', icon: <Sun className="w-4 h-4" /> },
    { name: 'Öğle', icon: <SunDim className="w-4 h-4" /> },
    { name: 'Akşam', icon: <Sunset className="w-4 h-4" /> },
    { name: 'Gece', icon: <Moon className="w-4 h-4" /> }
  ];

  // Notification Scheduler with Approaching Warning
  useEffect(() => {
    const playNotificationSound = (soundUrl?: string) => {
      if (!soundUrl || soundUrl === 'undefined') return;
      try {
        const audio = new Audio(soundUrl);
        audio.onerror = (e) => console.error('Notification sound load error:', e);
        audio.play().catch(e => console.error('Notification audio play error:', e));
      } catch (e) {
        console.error('Notification audio creation error:', e);
      }
    };

    const checkReminders = () => {
      if (notificationPermission !== 'granted') return;

      const now = new Date();
      const currentHour = now.getHours();
      const currentMin = now.getMinutes();
      const currentHourMin = `${currentHour.toString().padStart(2, '0')}:${currentMin.toString().padStart(2, '0')}`;
      const todayStr = now.toDateString();

      setMedicines(prevMeds => {
        let updated = false;
        const newMeds = prevMeds.map(med => {
          // Only notify for active medicines on their scheduled days
          const medDays = med.days || [0, 1, 2, 3, 4, 5, 6];
          if (med.isActive === false || !medDays.includes(now.getDay())) {
            return med;
          }

          let medUpdated = false;
          let newLastNotifiedTimes = [...(med.lastNotifiedTimes || [])];
          let newLastWarned = med.lastWarned;
          let newSnoozedUntil = med.snoozedUntil;

          // Check each scheduled time
          const medTimes = med.times || [med.time];
          medTimes.forEach(time => {
            const [medHour, medMin] = time.split(':').map(Number);
            const medTotalMins = medHour * 60 + medMin;
            const nowTotalMins = currentHour * 60 + currentMin;
            const diff = medTotalMins - nowTotalMins;

            // Check if snoozed
            const isSnoozed = med.snoozedUntil && new Date(med.snoozedUntil) > now;
            if (isSnoozed) return;

            // Exact time notification or snooze time reached
            const isSnoozeTimeReached = med.snoozedUntil && new Date(med.snoozedUntil) <= now && new Date(med.snoozedUntil) > new Date(now.getTime() - 60000);
            
            // Check if already notified for THIS time today
            const alreadyNotifiedThisTime = med.lastNotified === todayStr && newLastNotifiedTimes.includes(time);

            if ((time === currentHourMin && !alreadyNotifiedThisTime) || isSnoozeTimeReached) {
              new Notification('İlaç Vakti!', {
                body: `${med.name} (${med.dosage}) zamanı geldi. Talimat: ${med.instruction}`,
                icon: 'https://raw.githubusercontent.com/lucide-react/lucide/main/icons/pill.svg'
              });
              playNotificationSound(med.notificationSound);
              
              if (!newLastNotifiedTimes.includes(time)) {
                newLastNotifiedTimes.push(time);
              }
              medUpdated = true;
              newSnoozedUntil = undefined;
            }

            // Approaching warning (10 minutes before)
            if (diff > 0 && diff <= 10 && med.lastWarned !== todayStr) {
              new Notification('Yaklaşan İlaç Vakti', {
                body: `${med.name} vaktine ${diff} dakika kaldı. Hazırlanmayı unutmayın!`,
                icon: 'https://raw.githubusercontent.com/lucide-react/lucide/main/icons/bell.svg'
              });
              medUpdated = true;
              newLastWarned = todayStr;
            }
          });

          if (medUpdated) {
            updated = true;
            return { 
              ...med, 
              lastNotified: todayStr, 
              lastNotifiedTimes: newLastNotifiedTimes,
              lastWarned: newLastWarned,
              snoozedUntil: newSnoozedUntil 
            };
          }

          return med;
        });
        return updated ? newMeds : prevMeds;
      });
    };

    const interval = setInterval(checkReminders, 30000);
    return () => clearInterval(interval);
  }, [notificationPermission]);

  const getIcon = (type: string) => {
    switch (type) {
      case 'pill': return <Pill className="w-6 h-6" />;
      case 'tablet': return <Circle className="w-6 h-6" />;
      case 'capsule': return <Pill className="w-6 h-6" />;
      case 'drop': return <Droplet className="w-6 h-6" />;
      case 'syringe': return <Syringe className="w-6 h-6" />;
      case 'inhaler': return <Wind className="w-6 h-6" />;
      case 'cream': return <Paintbrush className="w-6 h-6" />;
      case 'syrup': return <FlaskConical className="w-6 h-6" />;
      default: return <Pill className="w-6 h-6" />;
    }
  };

  const handleAddMedicine = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName || !newDosage || !user) return;

    const getInstructionColor = (instruction: string) => {
      if (instruction.includes('Aç')) return 'bg-red-100 text-red-600';
      if (instruction.includes('Tok')) return 'bg-green-100 text-green-600';
      if (instruction.includes('Önce')) return 'bg-orange-100 text-orange-600';
      if (instruction.includes('Sonra')) return 'bg-blue-100 text-blue-600';
      return 'bg-gray-100 text-gray-600';
    };

    const generateTimes = () => {
      let times: string[] = [];
      if (reminderType === 'specific') {
        times = [...specificTimes];
      } else if (reminderType === 'interval') {
        const [startH, startM] = startTime.split(':').map(Number);
        for (let i = 0; i < 24; i += intervalHours) {
          const h = (startH + i) % 24;
          times.push(`${h.toString().padStart(2, '0')}:${startM.toString().padStart(2, '0')}`);
        }
      } else if (reminderType === 'doses') {
        const interval = Math.floor(16 / dosesPerDay); // Assume 16 hours waking time
        const startH = 8; // Start at 8 AM
        for (let i = 0; i < dosesPerDay; i++) {
          const h = (startH + i * interval) % 24;
          times.push(`${h.toString().padStart(2, '0')}:00`);
        }
      } else {
        times = [newTime];
      }
      return Array.from(new Set(times)).sort();
    };

    const calculatedTimes = generateTimes();

    try {
      const newMedData = {
        name: newName,
        time: calculatedTimes[0] || newTime, // Primary time for backward compatibility
        times: calculatedTimes,
        reminderType,
        intervalHours: reminderType === 'interval' ? intervalHours : undefined,
        startTime: reminderType === 'interval' ? startTime : undefined,
        dosesPerDay: reminderType === 'doses' ? dosesPerDay : undefined,
        dosage: newDosage,
        instruction: newInstruction,
        instructionColor: getInstructionColor(newInstruction),
        icon: newIcon,
        isActive: true,
        days: newDays,
        notes: newNotes,
        imageUrl: newImageUrl,
        notificationSound: newNotificationSound,
        userId: user.uid,
        createdAt: Timestamp.now()
      };

      await addDoc(collection(db, 'medicines'), newMedData);
      
      setIsAddModalOpen(false);
      setNewName('');
      setNewDosage('');
      setIsDaily(true);
      setNewDays([0, 1, 2, 3, 4, 5, 6]);
      setNewNotes('');
      setNewImageUrl(undefined);
      setNewInstruction('Kahvaltıdan Sonra');
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, 'medicines');
    }
  };

  const handleDeleteMedicine = async (id: string) => {
    if (!user) return;
    
    try {
      await deleteDoc(doc(db, 'medicines', id));
      setSelectedMedicine(null);
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, 'medicines');
    }
  };

  const handleMarkAsTaken = async (medicineId: string, time?: string) => {
    if (!user) return;

    try {
      const logData = {
        medicineId,
        userId: user.uid,
        takenAt: Timestamp.now(),
        status: 'taken',
        doseTime: time // Log which specific dose was taken
      };

      await addDoc(collection(db, 'medicine_logs'), logData);

      const todayStr = new Date().toDateString();
      const med = medicines.find(m => m.id === medicineId);
      if (!med) return;

      const newLastNotifiedTimes = med.lastNotified === todayStr 
        ? [...(med.lastNotifiedTimes || [])] 
        : [];
      
      if (time && !newLastNotifiedTimes.includes(time)) {
        newLastNotifiedTimes.push(time);
      }

      // Update medicine lastNotified to today
      const medRef = doc(db, 'medicines', medicineId);
      await updateDoc(medRef, { 
        lastNotified: todayStr,
        lastNotifiedTimes: newLastNotifiedTimes,
        snoozedUntil: null 
      });

      // Update local state
      setMedicines(prev => prev.map(m => 
        m.id === medicineId ? { 
          ...m, 
          lastNotified: todayStr, 
          lastNotifiedTimes: newLastNotifiedTimes,
          snoozedUntil: undefined 
        } : m
      ));

      if (selectedMedicine?.id === medicineId) {
        setSelectedMedicine(prev => prev ? { 
          ...prev, 
          lastNotified: todayStr, 
          lastNotifiedTimes: newLastNotifiedTimes,
          snoozedUntil: undefined 
        } : null);
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, 'medicine_logs');
    }
  };

  const handleSnooze = async (medicineId: string, minutes: number) => {
    if (!user) return;
    try {
      const snoozeTime = new Date(Date.now() + minutes * 60000).toISOString();
      const medRef = doc(db, 'medicines', medicineId);
      await updateDoc(medRef, { snoozedUntil: snoozeTime });
      
      // Update local state
      setMedicines(prev => prev.map(m => 
        m.id === medicineId ? { ...m, snoozedUntil: snoozeTime } : m
      ));
      
      if (selectedMedicine?.id === medicineId) {
        setSelectedMedicine(prev => prev ? { ...prev, snoozedUntil: snoozeTime } : null);
      }
      
      alert(`${minutes} dakika ertelendi.`);
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, 'medicines');
    }
  };

  const handleToggleActive = async (medicineId: string, currentStatus: boolean) => {
    if (!user) return;
    try {
      const medRef = doc(db, 'medicines', medicineId);
      await updateDoc(medRef, { isActive: !currentStatus });
      
      // Update local state
      setMedicines(prev => prev.map(m => 
        m.id === medicineId ? { ...m, isActive: !currentStatus } : m
      ));
      
      if (selectedMedicine?.id === medicineId) {
        setSelectedMedicine(prev => prev ? { ...prev, isActive: !currentStatus } : null);
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, 'medicines');
    }
  };

  const testNotification = () => {
    if (notificationPermission === 'granted') {
      new Notification('Test Bildirimi', {
        body: 'İlaç hatırlatıcı bildirimleri başarıyla çalışıyor!',
        icon: 'https://raw.githubusercontent.com/lucide-react/lucide/main/icons/check-circle.svg'
      });
      const audio = new Audio('https://assets.mixkit.co/active_storage/sfx/2869/2869-preview.mp3');
      audio.onerror = (e) => console.error('Test audio load error:', e);
      audio.play().catch(e => console.error('Test audio play error:', e));
    } else if (notificationPermission === 'denied') {
      setShowNotificationGuide(true);
    } else {
      requestPermission();
    }
  };

  return (
    <div className="max-w-md mx-auto min-h-screen bg-[#F8F9FA] pb-10 relative overflow-hidden">
      {/* Header */}
      <header className="px-6 pt-8 pb-4 flex items-center justify-between">
        <button className="p-2 hover:bg-gray-100 rounded-full transition-colors">
          <ArrowLeft className="w-6 h-6 text-gray-700" />
        </button>
        <div className="flex items-center gap-2">
          <button 
            onClick={testNotification}
            className={`p-2 rounded-full transition-colors ${notificationPermission === 'granted' ? 'bg-green-50 text-green-600' : 'bg-gray-100 text-gray-400'}`}
            title={notificationPermission === 'granted' ? 'Bildirimler Aktif' : 'Bildirimleri Aç'}
          >
            {notificationPermission === 'granted' ? <Bell className="w-5 h-5" /> : <BellOff className="w-5 h-5" />}
          </button>
          <button 
            onClick={() => setShowOnboarding(true)}
            className="p-2 hover:bg-gray-100 rounded-full transition-colors text-gray-400"
            title="Uygulama Turu"
          >
            <HelpCircle className="w-6 h-6" />
          </button>
          <button className="p-2 hover:bg-gray-100 rounded-full transition-colors">
            <Menu className="w-6 h-6 text-gray-700" />
          </button>
        </div>
      </header>

      {/* Profile Section */}
      <section className="px-6 mb-6 flex items-center gap-4">
        <div className="relative">
          <div className="w-20 h-20 rounded-full overflow-hidden border-2 border-white shadow-sm bg-gray-100 flex items-center justify-center">
            {user?.photoURL ? (
              <img 
                src={user.photoURL} 
                alt={user.displayName || 'User'} 
                className="w-full h-full object-cover"
                referrerPolicy="no-referrer"
              />
            ) : (
              <UserIcon className="w-10 h-10 text-gray-300" />
            )}
          </div>
          {user && (
            <div className="absolute -bottom-1 -right-1 bg-[#EAB308] p-1.5 rounded-full border-2 border-white shadow-sm">
              <Plus className="w-3 h-3 text-white" />
            </div>
          )}
        </div>
        <div className="flex-1">
          {user ? (
            <>
              <h1 className="text-xl font-bold text-gray-900 truncate max-w-[200px]">
                {user.displayName || 'İsimsiz Kullanıcı'}
              </h1>
              <p className="text-gray-500 text-xs mb-2">{user.email}</p>
              <div className="flex gap-2">
                <button 
                  onClick={() => setIsReportsModalOpen(true)}
                  className="bg-white text-[#EAB308] border border-[#EAB308] px-3 py-1.5 rounded-full text-[10px] font-bold flex items-center gap-2 hover:bg-yellow-50 transition-colors"
                >
                  <FileText className="w-3 h-3" />
                  RAPORLAR
                </button>
                <button 
                  onClick={handleLogout}
                  className="bg-gray-100 text-gray-600 px-4 py-1.5 rounded-full text-[10px] font-bold flex items-center gap-2 hover:bg-gray-200 transition-colors"
                >
                  <LogOut className="w-3 h-3" />
                  ÇIKIŞ YAP
                </button>
              </div>
            </>
          ) : (
            <>
              <h1 className="text-xl font-bold text-gray-900">Hoş Geldiniz</h1>
              <p className="text-gray-500 text-xs mb-2">Programınızı yönetmek için giriş yapın.</p>
              <button 
                onClick={handleLogin}
                className="bg-[#EAB308] text-white px-4 py-1.5 rounded-full text-[10px] font-bold flex items-center gap-2 shadow-sm hover:bg-yellow-600 transition-colors"
              >
                <LogIn className="w-3 h-3" />
                GOOGLE İLE GİRİŞ
              </button>
            </>
          )}
        </div>
      </section>

      {/* Search Bar */}
      <section className="px-6 mb-6">
        <div className="relative group">
          <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
            <Search className="w-5 h-5 text-gray-400 group-focus-within:text-[#EAB308] transition-colors" />
          </div>
          <input
            type="text"
            placeholder="İlaç ara..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full bg-white border border-gray-100 rounded-2xl pl-12 pr-4 py-4 text-sm font-medium shadow-sm focus:ring-2 focus:ring-[#EAB308] focus:border-transparent outline-none transition-all placeholder:text-gray-400"
          />
          {searchTerm && (
            <button 
              onClick={() => setSearchTerm('')}
              className="absolute inset-y-0 right-0 pr-4 flex items-center"
            >
              <X className="w-4 h-4 text-gray-400 hover:text-gray-600" />
            </button>
          )}
        </div>
      </section>

      {/* Notification Banner */}
      {notificationPermission === 'default' && (
        <motion.div 
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          className="mx-6 mb-6 p-4 bg-yellow-50 border border-yellow-100 rounded-2xl flex items-center justify-between"
        >
          <div className="flex items-center gap-3">
            <Bell className="w-5 h-5 text-yellow-600" />
            <p className="text-xs font-medium text-yellow-800">İlaç vakitlerini kaçırmamak için bildirimleri açın.</p>
          </div>
          <button 
            onClick={requestPermission}
            className="text-[10px] font-bold text-yellow-700 underline underline-offset-2"
          >
            AÇ
          </button>
        </motion.div>
      )}

      {notificationPermission === 'denied' && (
        <motion.div 
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          className="mx-6 mb-6 p-4 bg-red-50 border border-red-100 rounded-2xl flex items-center justify-between"
        >
          <div className="flex items-center gap-3">
            <BellOff className="w-5 h-5 text-red-600" />
            <p className="text-xs font-medium text-red-800">Bildirimler kapalı. Hatırlatıcılar çalışmayacak.</p>
          </div>
          <button 
            onClick={() => setShowNotificationGuide(true)}
            className="text-[10px] font-bold text-red-700 underline underline-offset-2"
          >
            NASIL AÇILIR?
          </button>
        </motion.div>
      )}

      {/* Month Selector */}
      <section className="px-6 mb-4">
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar py-2">
          {MONTHS.map((month, idx) => (
            <button
              key={month}
              onClick={() => setSelectedMonth(idx)}
              className={`px-4 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-all ${
                selectedMonth === idx 
                  ? 'bg-gray-900 text-white shadow-md' 
                  : 'bg-white text-gray-400 border border-gray-100'
              }`}
            >
              {month}
            </button>
          ))}
        </div>
      </section>

      {/* Date Selector */}
      <section className="px-4 mb-8">
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-2">
          {daysInMonth.map((date) => (
            <button
              key={date.day}
              onClick={() => setSelectedDay(date.day)}
              className={`flex flex-col items-center justify-center min-w-[64px] h-[84px] rounded-2xl transition-all duration-300 ${
                selectedDay === date.day 
                  ? 'bg-[#4B6B5F] text-white shadow-lg scale-105' 
                  : 'bg-white text-gray-400 border border-gray-100'
              }`}
            >
              <span className="text-lg font-bold">{date.day}</span>
              <span className="text-[10px] uppercase tracking-wider">{date.label}</span>
              {selectedDay === date.day && (
                <div className="mt-1 flex flex-col items-center">
                  <ChevronDown className="w-3 h-3 mt-0.5" />
                </div>
              )}
            </button>
          ))}
        </div>
      </section>

      {/* Daily Progress Card */}
      {user && medicines.length > 0 && (
        <section className="px-6 mb-8">
          <motion.div 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="bg-white rounded-[32px] p-6 shadow-xl border border-gray-50 relative overflow-hidden"
          >
            <div className="absolute top-0 right-0 p-4 opacity-10">
              <Activity className="w-24 h-24 text-[#EAB308]" />
            </div>
            
            <div className="relative z-10">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h3 className="text-lg font-bold text-gray-900">Günlük İlerleme</h3>
                  <p className="text-xs text-gray-500 font-medium">Bugünkü ilaç uyum oranınız</p>
                </div>
                <div className="text-right">
                  <span className="text-3xl font-black text-[#EAB308] tracking-tighter">%{dailyProgress.percentage}</span>
                </div>
              </div>

              <div className="relative h-4 bg-gray-100 rounded-full overflow-hidden mb-4">
                <motion.div 
                  initial={{ width: 0 }}
                  animate={{ width: `${dailyProgress.percentage}%` }}
                  transition={{ duration: 1, ease: "easeOut" }}
                  className="absolute inset-y-0 left-0 bg-gradient-to-r from-[#EAB308] to-yellow-400 rounded-full shadow-[0_0_10px_rgba(234,179,8,0.3)]"
                />
              </div>

              <div className="flex items-center justify-between text-[10px] font-bold text-gray-400 uppercase tracking-widest">
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="w-3 h-3 text-green-500" />
                  <span>{dailyProgress.taken} ALINDI</span>
                </div>
                <div className="flex items-center gap-2">
                  <div className="w-1.5 h-1.5 rounded-full bg-gray-300" />
                  <span>{dailyProgress.total} TOPLAM DOZ</span>
                </div>
              </div>

              {/* Weekly Chart */}
              <div className="mt-6 pt-6 border-t border-gray-50">
                <div className="flex items-center justify-between mb-4">
                  <h4 className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">Son 7 Günlük Uyum</h4>
                  <History className="w-3 h-3 text-gray-300" />
                </div>
                <div className="h-24 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={weeklyAdherenceData}>
                      <Bar 
                        dataKey="percentage" 
                        radius={[4, 4, 0, 0]}
                      >
                        {weeklyAdherenceData.map((entry, index) => (
                          <Cell 
                            key={`cell-${index}`} 
                            fill={index === 6 ? '#EAB308' : '#F3F4F6'} 
                          />
                        ))}
                      </Bar>
                      <XAxis 
                        dataKey="name" 
                        axisLine={false} 
                        tickLine={false} 
                        tick={{ fontSize: 8, fill: '#9CA3AF', fontWeight: 600 }}
                        interval={0}
                      />
                      <Tooltip 
                        cursor={{ fill: 'transparent' }}
                        content={({ active, payload }) => {
                          if (active && payload && payload.length) {
                            return (
                              <div className="bg-gray-900 text-white px-2 py-1 rounded text-[8px] font-bold">
                                %{payload[0].value} Uyum
                              </div>
                            );
                          }
                          return null;
                        }}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>
          </motion.div>
        </section>
      )}

      {/* Schedule Header */}
      <section className="px-6 mb-6 flex items-center justify-between">
        <h2 className="text-2xl font-bold text-gray-900">Program</h2>
        <div className="flex gap-2">
          <button 
            onClick={() => setIsBulkModalOpen(true)}
            className="bg-white text-[#EAB308] border-2 border-[#EAB308] px-4 py-2 rounded-full text-[10px] font-bold flex items-center gap-2 shadow-sm hover:bg-yellow-50 transition-colors"
          >
            <Layers className="w-3 h-3" />
            TOPLU EKLE
          </button>
          <button 
            onClick={() => setIsAddModalOpen(true)}
            className="bg-[#EAB308] text-white px-5 py-2 rounded-full text-xs font-bold flex items-center gap-2 shadow-md hover:bg-yellow-600 transition-colors"
          >
            <Plus className="w-4 h-4" />
            İLAÇ EKLE
          </button>
        </div>
      </section>

      {/* Medicine List */}
      <section className="px-6 relative">
        <div className="absolute left-[34px] top-4 bottom-4 w-0.5 bg-gray-200 -z-0" />

        <div className="space-y-8">
          {groupOrder.map((group) => {
            const medsInGroup = groupedMedicines[group.name];
            if (!medsInGroup || medsInGroup.length === 0) return null;

            return (
              <div key={group.name} className="space-y-4">
                <div className="flex items-center gap-3 mb-2">
                  <div className="w-8 h-8 rounded-full bg-gray-100 flex items-center justify-center z-10 text-gray-400 shadow-sm border border-white">
                    {group.icon}
                  </div>
                  <h3 className="text-xs font-bold text-gray-500 uppercase tracking-widest">{group.name}</h3>
                </div>

                {medsInGroup.map((med, index) => (
                  <motion.div 
                    key={med.id}
                    initial={{ opacity: 0, x: -20 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: index * 0.05 }}
                    className="relative flex items-center gap-6 z-10 cursor-pointer"
                    onClick={() => setSelectedMedicine(med)}
                  >
                    <div className="relative flex items-center justify-center w-4 h-4">
                      <div className={`w-2 h-2 rounded-full ${med.isActive ? 'bg-[#EAB308] ring-4 ring-yellow-100' : 'bg-gray-300'}`} />
                    </div>

                    <div className={`flex-1 bg-white rounded-3xl p-4 flex items-center gap-4 shadow-sm border border-gray-50 hover:shadow-md transition-all ${!med.isActive ? 'opacity-60 grayscale-[0.5]' : ''}`}>
                      <div className="w-12 h-12 rounded-2xl overflow-hidden bg-gray-50 flex items-center justify-center border border-gray-100 shadow-sm flex-shrink-0">
                        {med.imageUrl ? (
                          <img 
                            src={med.imageUrl} 
                            alt={med.name} 
                            className="w-full h-full object-cover" 
                            referrerPolicy="no-referrer"
                          />
                        ) : (
                          <div className="bg-[#F6C344] w-full h-full flex items-center justify-center text-white">
                            {getIcon(med.icon)}
                          </div>
                        )}
                      </div>
                      
                      <div className="flex-1">
                        <div className="flex items-center justify-between mb-0.5">
                          <span className="text-sm font-bold text-gray-900">{med.time}</span>
                          <div className="flex items-center gap-2">
                            <span className="text-[10px] font-semibold text-gray-400">{med.dosage}</span>
                            <button 
                              onClick={(e) => {
                                e.stopPropagation();
                                handleToggleActive(med.id, !!med.isActive);
                              }}
                              className={`p-1.5 rounded-lg transition-colors ${med.isActive ? 'bg-yellow-50 text-yellow-600' : 'bg-gray-100 text-gray-400'}`}
                              title={med.isActive ? 'Devre Dışı Bırak' : 'Etkinleştir'}
                            >
                              <BellOff className={`w-3.5 h-3.5 ${med.isActive ? 'hidden' : 'block'}`} />
                              <Bell className={`w-3.5 h-3.5 ${med.isActive ? 'block' : 'hidden'}`} />
                            </button>
                            <button 
                              onClick={(e) => {
                                e.stopPropagation();
                                handleMarkAsTaken(med.id, med.time);
                              }}
                              className="p-1.5 bg-green-50 text-green-600 rounded-lg hover:bg-green-100 transition-colors"
                              title="Alındı Olarak İşaretle"
                            >
                              <Check className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                        <div className="flex items-center justify-between">
                          <p className="text-[11px] text-gray-500 font-medium truncate max-w-[120px]">{med.name}</p>
                          <div className={`px-3 py-1 rounded-full text-[9px] font-bold ${med.instructionColor}`}>
                            {med.instruction}
                          </div>
                        </div>
                      </div>
                    </div>
                  </motion.div>
                ))}
              </div>
            );
          })}

          {filteredMedicines.length === 0 && (
            <div className="flex flex-col items-center justify-center py-12 text-center">
              <div className="w-16 h-16 bg-gray-100 rounded-full flex items-center justify-center mb-4">
                <Info className="w-8 h-8 text-gray-300" />
              </div>
              <p className="text-gray-400 text-sm font-medium">Bu gün için planlanmış ilaç yok.</p>
            </div>
          )}
        </div>
      </section>

      <AnimatePresence>
        {showOnboarding && (
          <OnboardingModal onClose={handleCloseOnboarding} />
        )}
        {showNotificationGuide && (
          <NotificationGuideModal onClose={() => setShowNotificationGuide(false)} />
        )}
      </AnimatePresence>

      {/* Add Medicine Modal */}
      <AnimatePresence>
        {isAddModalOpen && (
          <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-4">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsAddModalOpen(false)}
              className="absolute inset-0 bg-black/40 backdrop-blur-sm"
            />
            <motion.div 
              initial={{ y: '100%' }}
              animate={{ y: 0 }}
              exit={{ y: '100%' }}
              className="relative w-full max-w-md bg-white rounded-t-[40px] sm:rounded-[40px] p-8 shadow-2xl"
            >
              <div className="flex items-center justify-between mb-6">
                <h3 className="text-xl font-bold text-gray-900">Yeni İlaç Ekle</h3>
                <button onClick={() => setIsAddModalOpen(false)} className="p-2 hover:bg-gray-100 rounded-full">
                  <X className="w-6 h-6 text-gray-400" />
                </button>
              </div>

              <form onSubmit={handleAddMedicine} className="space-y-4">
                <div>
                  <label className="block text-xs font-bold text-gray-400 uppercase mb-2">İlaç Adı</label>
                  <div className="flex gap-2">
                    <input 
                      type="text" 
                      value={newName}
                      onChange={(e) => setNewName(e.target.value)}
                      className="flex-1 bg-gray-50 border-none rounded-2xl px-4 py-3 text-sm focus:ring-2 focus:ring-[#EAB308] outline-none"
                      placeholder="Örn: Parasetamol"
                      required
                    />
                    <button
                      type="button"
                      onClick={generateMedicineImage}
                      disabled={isGeneratingImage}
                      className="bg-yellow-50 text-[#EAB308] p-3 rounded-2xl hover:bg-yellow-100 transition-colors disabled:opacity-50"
                      title="Yapay Zeka ile Görsel Oluştur"
                    >
                      {isGeneratingImage ? (
                        <Loader2 className="w-5 h-5 animate-spin" />
                      ) : (
                        <Sparkles className="w-5 h-5" />
                      )}
                    </button>
                  </div>
                  {imageError && (
                    <p className="text-[10px] text-red-500 mt-1 font-medium">{imageError}</p>
                  )}
                </div>

                {newImageUrl && (
                  <div className="relative w-24 h-24 mx-auto">
                    <img 
                      src={newImageUrl} 
                      alt="Generated Medicine" 
                      className="w-full h-full object-cover rounded-2xl border-2 border-yellow-100 shadow-sm"
                      referrerPolicy="no-referrer"
                    />
                    <button
                      type="button"
                      onClick={() => setNewImageUrl(undefined)}
                      className="absolute -top-2 -right-2 bg-red-500 text-white p-1 rounded-full shadow-md"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                )}

                <div className="space-y-4">
                  <label className="block text-xs font-bold text-gray-400 uppercase mb-2">Hatırlatıcı Tipi</label>
                  <div className="flex gap-2">
                    {(['specific', 'interval', 'doses'] as const).map((type) => (
                      <button
                        key={type}
                        type="button"
                        onClick={() => setReminderType(type)}
                        className={`flex-1 py-3 rounded-2xl text-[10px] font-bold transition-all border-2 ${
                          reminderType === type 
                            ? 'bg-yellow-50 border-[#EAB308] text-[#EAB308]' 
                            : 'bg-gray-50 border-transparent text-gray-400'
                        }`}
                      >
                        {type === 'specific' ? 'BELİRLİ SAAT' : type === 'interval' ? 'ARALIKLI' : 'GÜNLÜK DOZ'}
                      </button>
                    ))}
                  </div>
                  
                  <p className="text-[10px] text-gray-400 italic px-2">
                    {reminderType === 'specific' && "* İlacınızı almanız gereken tam saatleri tek tek ekleyin."}
                    {reminderType === 'interval' && "* İlk dozdan itibaren belirlediğiniz saat aralıklarıyla hatırlatılır."}
                    {reminderType === 'doses' && "* Günlük toplam doz sayısını seçin, biz sizin için saatleri ayarlayalım."}
                  </p>

                  {reminderType === 'specific' && (
                    <div className="space-y-3">
                      <div className="grid grid-cols-2 gap-3">
                        {specificTimes.map((time, idx) => (
                          <div key={idx} className="relative flex items-center gap-2">
                            <input 
                              type="time" 
                              value={time}
                              onChange={(e) => updateSpecificTime(idx, e.target.value)}
                              className="w-full bg-gray-50 border-none rounded-2xl px-4 py-3 text-sm focus:ring-2 focus:ring-[#EAB308] outline-none"
                              required
                            />
                            {specificTimes.length > 1 && (
                              <button 
                                type="button"
                                onClick={() => removeSpecificTime(idx)}
                                className="absolute -right-2 -top-2 bg-red-500 text-white p-1 rounded-full shadow-sm"
                              >
                                <X className="w-3 h-3" />
                              </button>
                            )}
                          </div>
                        ))}
                      </div>
                      <button 
                        type="button"
                        onClick={addSpecificTime}
                        className="w-full py-3 rounded-2xl border-2 border-dashed border-gray-200 text-gray-400 text-[10px] font-bold flex items-center justify-center gap-2 hover:bg-gray-50 transition-colors"
                      >
                        <Plus className="w-3 h-3" />
                        SAAT EKLE
                      </button>
                    </div>
                  )}

                  {reminderType === 'interval' && (
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <label className="block text-[10px] font-bold text-gray-400 uppercase mb-1">Kaç Saatte Bir?</label>
                        <select 
                          value={intervalHours}
                          onChange={(e) => setIntervalHours(Number(e.target.value))}
                          className="w-full bg-gray-50 border-none rounded-2xl px-4 py-3 text-sm focus:ring-2 focus:ring-[#EAB308] outline-none appearance-none"
                        >
                          {[2, 3, 4, 6, 8, 12].map(h => (
                            <option key={h} value={h}>{h} Saatte Bir</option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="block text-[10px] font-bold text-gray-400 uppercase mb-1">Başlangıç Saati</label>
                        <input 
                          type="time" 
                          value={startTime}
                          onChange={(e) => setStartTime(e.target.value)}
                          className="w-full bg-gray-50 border-none rounded-2xl px-4 py-3 text-sm focus:ring-2 focus:ring-[#EAB308] outline-none"
                          required
                        />
                      </div>
                    </div>
                  )}

                  {reminderType === 'doses' && (
                    <div>
                      <label className="block text-[10px] font-bold text-gray-400 uppercase mb-1">Günde Kaç Doz?</label>
                      <div className="flex gap-2">
                        {[1, 2, 3, 4, 5, 6].map(d => (
                          <button
                            key={d}
                            type="button"
                            onClick={() => setDosesPerDay(d)}
                            className={`flex-1 py-3 rounded-2xl text-sm font-bold transition-all border-2 ${
                              dosesPerDay === d 
                                ? 'bg-yellow-50 border-[#EAB308] text-[#EAB308]' 
                                : 'bg-gray-50 border-transparent text-gray-400'
                            }`}
                          >
                            {d}
                          </button>
                        ))}
                      </div>
                      <p className="text-[10px] text-gray-400 mt-2 italic">
                        * Dozlar sabah 08:00'den itibaren gün içine eşit olarak dağıtılacaktır.
                      </p>
                    </div>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-bold text-gray-400 uppercase mb-2">Dozaj</label>
                  <input 
                    type="text" 
                    value={newDosage}
                    onChange={(e) => setNewDosage(e.target.value)}
                    className="w-full bg-gray-50 border-none rounded-2xl px-4 py-3 text-sm focus:ring-2 focus:ring-[#EAB308] outline-none"
                    placeholder="Örn: 1 Tablet"
                    required
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-gray-400 uppercase mb-2">Tür</label>
                  <div className="grid grid-cols-4 gap-2">
                    {(['pill', 'tablet', 'capsule', 'drop', 'syringe', 'inhaler', 'cream', 'syrup'] as const).map((type) => (
                      <button
                        key={type}
                        type="button"
                        onClick={() => setNewIcon(type)}
                        className={`p-3 rounded-2xl border-2 transition-all ${
                          newIcon === type ? 'border-[#EAB308] bg-yellow-50 text-[#EAB308]' : 'border-gray-100 bg-gray-50 text-gray-400'
                        }`}
                      >
                        <div className="flex justify-center mb-1">{getIcon(type)}</div>
                        <span className="text-[8px] font-bold block text-center uppercase truncate">
                          {type === 'pill' ? 'Hap' : 
                           type === 'tablet' ? 'Tablet' : 
                           type === 'capsule' ? 'Kapsül' : 
                           type === 'drop' ? 'Damla' : 
                           type === 'syringe' ? 'İğne' : 
                           type === 'inhaler' ? 'İnhaler' : 
                           type === 'cream' ? 'Krem' : 'Şurup'}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-gray-400 uppercase mb-2">Görsel (Opsiyonel)</label>
                  <div className="flex items-center gap-4">
                    <div className="relative w-24 h-24 bg-gray-50 rounded-2xl border-2 border-dashed border-gray-200 flex items-center justify-center overflow-hidden group">
                      {newImageUrl ? (
                        <>
                          <img 
                            src={newImageUrl} 
                            alt="Preview" 
                            className="w-full h-full object-cover" 
                            referrerPolicy="no-referrer"
                          />
                          <button 
                            type="button"
                            onClick={() => setNewImageUrl(undefined)}
                            className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center"
                          >
                            <X className="w-6 h-6 text-white" />
                          </button>
                        </>
                      ) : (
                        <div className="text-center">
                          <Camera className="w-6 h-6 text-gray-300 mx-auto mb-1" />
                          <span className="text-[8px] font-bold text-gray-400 uppercase">YÜKLE</span>
                        </div>
                      )}
                      <input 
                        type="file" 
                        accept="image/*"
                        onChange={handleImageChange}
                        className="absolute inset-0 opacity-0 cursor-pointer"
                      />
                    </div>
                    <div className="flex-1">
                      <p className="text-[10px] text-gray-400 leading-relaxed mb-2">
                        İlacı görsel olarak tanımak için bir fotoğraf çekin veya galeriden seçin. (Maks: 200KB)
                      </p>
                      <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1">
                        {GALLERY_IMAGES.map((img) => (
                          <button
                            key={img.id}
                            type="button"
                            onClick={() => setNewImageUrl(img.url)}
                            className={`w-10 h-10 rounded-lg overflow-hidden border-2 flex-shrink-0 transition-all ${
                              newImageUrl === img.url ? 'border-[#EAB308] scale-110' : 'border-transparent opacity-60 hover:opacity-100'
                            }`}
                          >
                            <img 
                              src={img.url} 
                              alt={img.label} 
                              className="w-full h-full object-cover" 
                              referrerPolicy="no-referrer"
                            />
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-gray-400 uppercase mb-2">Hatırlatıcı Sesi</label>
                  <div className="flex items-center gap-4">
                    <div className="relative w-full bg-gray-50 rounded-2xl border-2 border-dashed border-gray-200 p-4 flex items-center justify-between group">
                      <div className="flex items-center gap-3">
                        <div className="bg-white p-2 rounded-xl shadow-sm">
                          <Music className="w-5 h-5 text-[#EAB308]" />
                        </div>
                        <div>
                          <p className="text-[10px] font-bold text-gray-900 uppercase">
                            {newNotificationSound.startsWith('data:audio') ? 'ÖZEL SES YÜKLENDİ' : 'VARSAYILAN SES'}
                          </p>
                          <p className="text-[8px] text-gray-400">MP3, WAV veya OGG (Maks 300KB)</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        {newNotificationSound.startsWith('data:audio') && (
                          <button 
                            type="button"
                            onClick={() => {
                              if (newNotificationSound && newNotificationSound !== 'undefined') {
                                const audio = new Audio(newNotificationSound);
                                audio.onerror = (e) => console.error('Custom sound load error:', e);
                                audio.play().catch(e => console.error('Custom sound play error:', e));
                              }
                            }}
                            className="p-2 bg-yellow-100 text-[#EAB308] rounded-xl hover:bg-yellow-200 transition-colors"
                          >
                            <Volume2 className="w-4 h-4" />
                          </button>
                        )}
                        <label className="cursor-pointer bg-[#EAB308] text-white px-4 py-2 rounded-xl text-[10px] font-bold shadow-sm hover:bg-yellow-600 transition-colors">
                          DEĞİŞTİR
                          <input 
                            type="file" 
                            accept="audio/*"
                            onChange={handleSoundChange}
                            className="hidden"
                          />
                        </label>
                      </div>
                    </div>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-gray-400 uppercase mb-2">Talimat</label>
                  <select 
                    value={newInstruction}
                    onChange={(e) => setNewInstruction(e.target.value)}
                    className="w-full bg-gray-50 border-none rounded-2xl px-4 py-3 text-sm focus:ring-2 focus:ring-[#EAB308] outline-none appearance-none"
                  >
                    <option value="Aç Karnına">Aç Karnına</option>
                    <option value="Tok Karnına">Tok Karnına</option>
                    <option value="Kahvaltıdan Önce">Kahvaltıdan Önce</option>
                    <option value="Kahvaltıdan Sonra">Kahvaltıdan Sonra</option>
                    <option value="Yemekle Birlikte">Yemekle Birlikte</option>
                    <option value="Yatmadan Önce">Yatmadan Önce</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-gray-400 uppercase mb-2">Sıklık</label>
                  <div className="flex gap-2 mb-3">
                    <button
                      type="button"
                      onClick={() => {
                        setIsDaily(true);
                        setNewDays([0, 1, 2, 3, 4, 5, 6]);
                      }}
                      className={`flex-1 py-2 rounded-xl text-[10px] font-bold transition-all ${
                        isDaily ? 'bg-[#EAB308] text-white' : 'bg-gray-50 text-gray-400'
                      }`}
                    >
                      HER GÜN
                    </button>
                    <button
                      type="button"
                      onClick={() => setIsDaily(false)}
                      className={`flex-1 py-2 rounded-xl text-[10px] font-bold transition-all ${
                        !isDaily ? 'bg-[#EAB308] text-white' : 'bg-gray-50 text-gray-400'
                      }`}
                    >
                      BELİRLİ GÜNLER
                    </button>
                  </div>

                  {!isDaily && (
                    <motion.div 
                      initial={{ opacity: 0, y: -10 }}
                      animate={{ opacity: 1, y: 0 }}
                      className="flex justify-between gap-1"
                    >
                      {DAYS_TR.map((day, idx) => (
                        <button
                          key={day}
                          type="button"
                          onClick={() => toggleDay(idx)}
                          className={`flex-1 py-2 rounded-xl text-[10px] font-bold transition-all ${
                            newDays.includes(idx) ? 'bg-[#4B6B5F] text-white' : 'bg-gray-50 text-gray-400'
                          }`}
                        >
                          {day}
                        </button>
                      ))}
                    </motion.div>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-bold text-gray-400 uppercase mb-2">Bildirim Sesi</label>
                  <div className="space-y-3">
                    <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1">
                      {NOTIFICATION_SOUNDS.map((sound) => (
                        <button
                          key={sound.id}
                          type="button"
                          onClick={() => {
                            if (sound.url && sound.url !== 'undefined') {
                              setNewNotificationSound(sound.url);
                              const audio = new Audio(sound.url);
                              audio.onerror = (e) => console.error('Sound option load error:', e);
                              audio.play().catch(e => console.error('Sound option play error:', e));
                            }
                          }}
                          className={`px-4 py-2 rounded-xl text-[10px] font-bold whitespace-nowrap transition-all border-2 flex items-center gap-2 ${
                            newNotificationSound === sound.url 
                              ? 'bg-yellow-50 border-[#EAB308] text-[#EAB308]' 
                              : 'bg-gray-50 border-transparent text-gray-400'
                          }`}
                        >
                          <Bell className="w-3 h-3" />
                          {sound.name}
                        </button>
                      ))}
                    </div>
                    <div className="relative">
                      <button
                        type="button"
                        className={`w-full py-3 rounded-2xl border-2 border-dashed text-[10px] font-bold transition-all flex items-center justify-center gap-2 ${
                          !NOTIFICATION_SOUNDS.some(s => s.url === newNotificationSound)
                            ? 'bg-yellow-50 border-[#EAB308] text-[#EAB308]'
                            : 'bg-gray-50 border-gray-200 text-gray-400'
                        }`}
                      >
                        <Plus className="w-3 h-3" />
                        {!NOTIFICATION_SOUNDS.some(s => s.url === newNotificationSound) ? 'Özel Ses Yüklendi' : 'Kendi Sesini Yükle'}
                        <input 
                          type="file" 
                          accept="audio/*"
                          onChange={handleSoundUpload}
                          className="absolute inset-0 opacity-0 cursor-pointer"
                        />
                      </button>
                    </div>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-gray-400 uppercase mb-2">Notlar</label>
                  <textarea 
                    value={newNotes}
                    onChange={(e) => setNewNotes(e.target.value)}
                    className="w-full bg-gray-50 border-none rounded-2xl px-4 py-3 text-sm focus:ring-2 focus:ring-[#EAB308] outline-none min-h-[100px] resize-none"
                    placeholder="Örn: Aç karnına alınacak, bol su ile..."
                  />
                </div>

                <button 
                  type="submit"
                  disabled={!isDaily && newDays.length === 0}
                  className="w-full bg-[#EAB308] text-white py-4 rounded-2xl font-bold shadow-lg hover:bg-yellow-600 transition-colors mt-4 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  KAYDET
                </button>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Reports Modal */}
      <AnimatePresence>
        {isReportsModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsReportsModalOpen(false)}
              className="absolute inset-0 bg-black/40 backdrop-blur-sm"
            />
            <motion.div 
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="relative w-full max-w-sm bg-white rounded-[40px] p-8 shadow-2xl"
            >
              <div className="flex items-center justify-between mb-6">
                <h3 className="text-xl font-bold text-gray-900">Kullanım Raporları</h3>
                <button onClick={() => setIsReportsModalOpen(false)} className="p-2 hover:bg-gray-100 rounded-full">
                  <X className="w-6 h-6 text-gray-400" />
                </button>
              </div>

              <div className="space-y-6">
                <div className="bg-gray-50 rounded-3xl p-6">
                  <h4 className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-4">Dönem Seçin</h4>
                  <div className="grid grid-cols-2 gap-3">
                    <button 
                      onClick={() => exportReport('pdf', 'week')}
                      className="bg-white border-2 border-transparent hover:border-[#EAB308] p-4 rounded-2xl flex flex-col items-center gap-2 transition-all group shadow-sm"
                    >
                      <div className="w-10 h-10 rounded-xl bg-red-50 flex items-center justify-center text-red-500 group-hover:scale-110 transition-transform">
                        <FileText className="w-6 h-6" />
                      </div>
                      <span className="text-[10px] font-bold text-gray-600">HAFTALIK PDF</span>
                    </button>
                    <button 
                      onClick={() => exportReport('pdf', 'month')}
                      className="bg-white border-2 border-transparent hover:border-[#EAB308] p-4 rounded-2xl flex flex-col items-center gap-2 transition-all group shadow-sm"
                    >
                      <div className="w-10 h-10 rounded-xl bg-red-50 flex items-center justify-center text-red-500 group-hover:scale-110 transition-transform">
                        <FileText className="w-6 h-6" />
                      </div>
                      <span className="text-[10px] font-bold text-gray-600">AYLIK PDF</span>
                    </button>
                    <button 
                      onClick={() => exportReport('csv', 'week')}
                      className="bg-white border-2 border-transparent hover:border-[#EAB308] p-4 rounded-2xl flex flex-col items-center gap-2 transition-all group shadow-sm"
                    >
                      <div className="w-10 h-10 rounded-xl bg-green-50 flex items-center justify-center text-green-500 group-hover:scale-110 transition-transform">
                        <FileText className="w-6 h-6" />
                      </div>
                      <span className="text-[10px] font-bold text-gray-600">HAFTALIK CSV</span>
                    </button>
                    <button 
                      onClick={() => exportReport('csv', 'month')}
                      className="bg-white border-2 border-transparent hover:border-[#EAB308] p-4 rounded-2xl flex flex-col items-center gap-2 transition-all group shadow-sm"
                    >
                      <div className="w-10 h-10 rounded-xl bg-green-50 flex items-center justify-center text-green-500 group-hover:scale-110 transition-transform">
                        <FileText className="w-6 h-6" />
                      </div>
                      <span className="text-[10px] font-bold text-gray-600">AYLIK CSV</span>
                    </button>
                  </div>
                </div>

                <div className="flex items-start gap-3 p-4 bg-yellow-50 rounded-2xl border border-yellow-100">
                  <HelpCircle className="w-4 h-4 text-[#EAB308] mt-0.5" />
                  <p className="text-[10px] text-[#a16207] leading-relaxed">
                    Raporlar, seçilen dönemdeki tüm ilaç kullanım geçmişinizi içerir. Doktorunuzla paylaşmak için PDF formatını tercih edebilirsiniz.
                  </p>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Bulk Add Modal */}
      <AnimatePresence>
        {isBulkModalOpen && (
          <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsBulkModalOpen(false)}
              className="absolute inset-0 bg-black/40 backdrop-blur-sm"
            />
            <motion.div 
              initial={{ y: '100%' }}
              animate={{ y: 0 }}
              exit={{ y: '100%' }}
              className="relative w-full max-w-md bg-white rounded-t-[40px] sm:rounded-[40px] p-8 shadow-2xl max-h-[90vh] overflow-y-auto no-scrollbar"
            >
              <div className="flex items-center justify-between mb-6">
                <h3 className="text-xl font-bold text-gray-900">Toplu İlaç Ekle</h3>
                <button onClick={() => setIsBulkModalOpen(false)} className="p-2 hover:bg-gray-100 rounded-full">
                  <X className="w-6 h-6 text-gray-400" />
                </button>
              </div>

              <div className="space-y-8">
                {/* Templates Section */}
                <div>
                  <div className="flex items-center gap-2 mb-4">
                    <Layers className="w-4 h-4 text-[#EAB308]" />
                    <h4 className="text-xs font-bold text-gray-400 uppercase tracking-wider">Hazır Şablonlar</h4>
                  </div>
                  <div className="grid gap-4">
                    {MEDICINE_TEMPLATES.map((template) => (
                      <button
                        key={template.id}
                        onClick={() => handleBulkAdd(template.medicines)}
                        className="flex items-center gap-4 p-4 bg-gray-50 rounded-3xl border-2 border-transparent hover:border-[#EAB308] transition-all text-left group"
                      >
                        <div className="w-12 h-12 rounded-2xl bg-white flex items-center justify-center shadow-sm text-[#EAB308] group-hover:scale-110 transition-transform">
                          <Plus className="w-6 h-6" />
                        </div>
                        <div className="flex-1">
                          <h5 className="font-bold text-gray-900">{template.name}</h5>
                          <p className="text-[10px] text-gray-500">{template.description}</p>
                          <div className="flex gap-1 mt-2">
                            {template.medicines.map((m, i) => (
                              <span key={i} className="px-2 py-0.5 bg-white rounded-full text-[8px] font-bold text-gray-400 border border-gray-100">
                                {m.name}
                              </span>
                            ))}
                          </div>
                        </div>
                        <ChevronRight className="w-5 h-5 text-gray-300" />
                      </button>
                    ))}
                  </div>
                </div>

                {/* CSV Upload Section */}
                <div className="pt-6 border-t border-gray-100">
                  <div className="flex items-center gap-2 mb-4">
                    <FileText className="w-4 h-4 text-[#EAB308]" />
                    <h4 className="text-xs font-bold text-gray-400 uppercase tracking-wider">CSV ile Yükle</h4>
                  </div>
                  
                  <div className="bg-yellow-50 rounded-2xl p-4 mb-4 border border-yellow-100">
                    <div className="flex items-start gap-3">
                      <HelpCircle className="w-4 h-4 text-[#EAB308] mt-0.5" />
                      <div>
                        <p className="text-[10px] font-bold text-[#854d0e] uppercase mb-1">CSV Formatı</p>
                        <p className="text-[10px] text-[#a16207] leading-relaxed">
                          İlaç Adı, Dozaj, Saat (HH:mm), Talimat<br/>
                          Örn: Parasetamol, 500mg, 08:00, Tok Karnına
                        </p>
                      </div>
                    </div>
                  </div>

                  <label className="relative flex flex-col items-center justify-center w-full h-32 bg-gray-50 rounded-3xl border-2 border-dashed border-gray-200 cursor-pointer hover:bg-gray-100 transition-colors group">
                    <div className="flex flex-col items-center justify-center pt-5 pb-6">
                      <Upload className="w-8 h-8 text-gray-300 mb-2 group-hover:text-[#EAB308] transition-colors" />
                      <p className="text-xs font-bold text-gray-400 uppercase">CSV DOSYASI SEÇ</p>
                    </div>
                    <input 
                      type="file" 
                      accept=".csv" 
                      className="hidden" 
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) {
                          const reader = new FileReader();
                          reader.onload = (event) => {
                            const text = event.target?.result as string;
                            const lines = text.split('\n');
                            const meds = lines.slice(1).map(line => {
                              const parts = line.split(',');
                              if (parts.length < 2) return null;
                              const [name, dosage, time, instruction] = parts.map(s => s.trim());
                              if (!name || !time) return null;
                              return { name, dosage, time, instruction };
                            }).filter(Boolean);
                            handleBulkAdd(meds);
                          };
                          reader.readAsText(file);
                        }
                      }}
                    />
                  </label>
                  
                  <button 
                    onClick={() => {
                      const csvContent = "İlaç Adı, Dozaj, Saat, Talimat\nParasetamol, 500mg, 08:00, Tok Karnına\nC Vitamini, 1000mg, 09:00, Kahvaltıdan Sonra";
                      const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
                      const link = document.createElement("a");
                      const url = URL.createObjectURL(blob);
                      link.setAttribute("href", url);
                      link.setAttribute("download", "ilac_sablonu.csv");
                      link.style.visibility = 'hidden';
                      document.body.appendChild(link);
                      link.click();
                      document.body.removeChild(link);
                    }}
                    className="w-full mt-4 py-3 rounded-2xl text-[10px] font-bold text-gray-400 flex items-center justify-center gap-2 hover:bg-gray-50 transition-colors"
                  >
                    <Download className="w-4 h-4" />
                    ÖRNEK ŞABLON İNDİR
                  </button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Medicine Detail Modal */}
      <AnimatePresence>
        {selectedMedicine && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setSelectedMedicine(null)}
              className="absolute inset-0 bg-black/40 backdrop-blur-sm"
            />
            <motion.div 
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="relative w-full max-w-sm bg-white rounded-[40px] p-8 shadow-2xl"
            >
              <button 
                onClick={() => setSelectedMedicine(null)}
                className="absolute top-6 right-6 p-2 hover:bg-gray-100 rounded-full"
              >
                <X className="w-5 h-5 text-gray-400" />
              </button>

              <div className="flex flex-col items-center text-center mb-8">
                <div className="w-24 h-24 rounded-[32px] overflow-hidden bg-gray-50 flex items-center justify-center border border-gray-100 shadow-lg mb-4">
                  {selectedMedicine.imageUrl ? (
                    <img 
                      src={selectedMedicine.imageUrl} 
                      alt={selectedMedicine.name} 
                      className="w-full h-full object-cover" 
                      referrerPolicy="no-referrer"
                    />
                  ) : (
                    <div className="bg-[#F6C344] w-full h-full flex items-center justify-center text-white">
                      {getIcon(selectedMedicine.icon)}
                    </div>
                  )}
                </div>
                <h3 className="text-xl font-bold text-gray-900 mb-1">{selectedMedicine.name}</h3>
                <p className="text-gray-400 text-sm font-medium">{selectedMedicine.dosage}</p>
              </div>

              <div className="space-y-4">
                <div className="flex items-center gap-4 bg-gray-50 p-4 rounded-2xl">
                  <div className="bg-white p-2 rounded-xl shadow-sm">
                    <Clock className="w-5 h-5 text-[#EAB308]" />
                  </div>
                  <div className="flex-1">
                    <p className="text-[10px] font-bold text-gray-400 uppercase">Hatırlatıcı Saatleri</p>
                    <div className="flex flex-wrap gap-2 mt-1">
                      {selectedMedicine.times?.map((t, i) => (
                        <span key={i} className="px-2 py-1 bg-white rounded-lg text-xs font-bold text-gray-900 border border-gray-100 shadow-sm">
                          {t}
                        </span>
                      )) || (
                        <span className="text-sm font-bold text-gray-900">{selectedMedicine.time}</span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <button
                    onClick={() => handleMarkAsTaken(selectedMedicine.id, selectedMedicine.time)}
                    className="flex items-center justify-center gap-2 bg-green-500 text-white py-4 rounded-2xl font-bold shadow-lg hover:bg-green-600 transition-colors"
                  >
                    <Check className="w-5 h-5" />
                    <span>ALINDI</span>
                  </button>
                  <button
                    onClick={() => handleSnooze(selectedMedicine.id, 15)}
                    className="flex items-center justify-center gap-2 bg-yellow-500 text-white py-4 rounded-2xl font-bold shadow-lg hover:bg-yellow-600 transition-colors"
                  >
                    <Timer className="w-5 h-5" />
                    <span>ERTELE</span>
                  </button>
                </div>

                <div className="flex items-center gap-4 bg-gray-50 p-4 rounded-2xl">
                  <div className="bg-white p-2 rounded-xl shadow-sm">
                    <Info className="w-5 h-5 text-[#EAB308]" />
                  </div>
                  <div>
                    <p className="text-[10px] font-bold text-gray-400 uppercase">Talimat</p>
                    <p className="text-sm font-bold text-gray-900">{selectedMedicine.instruction}</p>
                  </div>
                </div>

                <div className="flex items-center justify-between bg-gray-50 p-4 rounded-2xl">
                  <div className="flex items-center gap-4">
                    <div className="bg-white p-2 rounded-xl shadow-sm">
                      <Bell className={`w-5 h-5 ${selectedMedicine.isActive ? 'text-[#EAB308]' : 'text-gray-300'}`} />
                    </div>
                    <div>
                      <p className="text-[10px] font-bold text-gray-400 uppercase">Durum</p>
                      <p className="text-sm font-bold text-gray-900">{selectedMedicine.isActive ? 'Aktif' : 'Pasif'}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    {selectedMedicine.notificationSound && (
                      <button
                        onClick={() => {
                          if (selectedMedicine.notificationSound && selectedMedicine.notificationSound !== 'undefined') {
                            const audio = new Audio(selectedMedicine.notificationSound);
                            audio.onerror = (e) => console.error('Medicine sound load error:', e);
                            audio.play().catch(e => console.error('Medicine sound play error:', e));
                          }
                        }}
                        className="p-2 bg-white rounded-xl shadow-sm hover:bg-gray-100 transition-colors text-[#EAB308]"
                        title="Sesi Dinle"
                      >
                        <Volume2 className="w-4 h-4" />
                      </button>
                    )}
                    <button
                      onClick={() => handleToggleActive(selectedMedicine.id, !!selectedMedicine.isActive)}
                      className={`w-12 h-6 rounded-full p-1 transition-colors ${selectedMedicine.isActive ? 'bg-[#EAB308]' : 'bg-gray-300'}`}
                    >
                      <div className={`w-4 h-4 bg-white rounded-full transition-transform ${selectedMedicine.isActive ? 'translate-x-6' : 'translate-x-0'}`} />
                    </button>
                  </div>
                </div>

                <div className="flex items-center gap-4 bg-gray-50 p-4 rounded-2xl">
                  <div className="bg-white p-2 rounded-xl shadow-sm">
                    <Calendar className="w-5 h-5 text-[#EAB308]" />
                  </div>
                  <div>
                    <p className="text-[10px] font-bold text-gray-400 uppercase">Sıklık</p>
                    <p className="text-sm font-bold text-gray-900">
                      {(!selectedMedicine.days || selectedMedicine.days.length === 7) 
                        ? 'Her Gün' 
                        : selectedMedicine.days.map(d => DAYS_TR[d]).join(', ')}
                    </p>
                  </div>
                </div>

                {selectedMedicine.snoozedUntil && new Date(selectedMedicine.snoozedUntil) > new Date() && (
                  <div className="flex items-center gap-4 bg-yellow-50 p-4 rounded-2xl border border-yellow-100">
                    <div className="bg-white p-2 rounded-xl shadow-sm">
                      <Timer className="w-5 h-5 text-[#EAB308]" />
                    </div>
                    <div>
                      <p className="text-[10px] font-bold text-yellow-600 uppercase">Ertelenmiş</p>
                      <p className="text-sm font-bold text-gray-900">
                        {new Date(selectedMedicine.snoozedUntil).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </p>
                    </div>
                  </div>
                )}

                {selectedMedicine.notes && (
                  <div className="bg-yellow-50 p-4 rounded-2xl border border-yellow-100">
                    <p className="text-[10px] font-bold text-yellow-700 uppercase mb-1">Notlar</p>
                    <p className="text-xs text-yellow-800 leading-relaxed">{selectedMedicine.notes}</p>
                  </div>
                )}

                <MedicineStats logs={medicineLogs} />

                <div className="mt-8">
                  <div className="flex items-center gap-2 mb-3">
                    <History className="w-4 h-4 text-gray-400" />
                    <h4 className="text-xs font-bold text-gray-400 uppercase tracking-wider">Geçmiş (Son 100)</h4>
                  </div>
                  <div className="space-y-2 max-h-40 overflow-y-auto pr-2 no-scrollbar">
                    {medicineLogs.length > 0 ? (
                      medicineLogs.map((log) => (
                        <div key={log.id} className="flex items-center justify-between bg-gray-50 p-3 rounded-xl border border-gray-100">
                          <div className="flex items-center gap-3">
                            <div className="w-2 h-2 rounded-full bg-green-500" />
                            <span className="text-[11px] font-bold text-gray-700">Alındı</span>
                          </div>
                          <span className="text-[10px] text-gray-400 font-medium">
                            {log.takenAt?.toDate().toLocaleString('tr-TR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}
                          </span>
                        </div>
                      ))
                    ) : (
                      <p className="text-[10px] text-gray-400 text-center py-4 italic">Henüz kayıt bulunmuyor.</p>
                    )}
                  </div>
                </div>
              </div>

              <div className="flex flex-col gap-3 mt-8">
                <div className="grid grid-cols-2 gap-3">
                  <button 
                    onClick={() => handleMarkAsTaken(selectedMedicine.id)}
                    className="flex items-center justify-center gap-2 bg-green-500 text-white py-4 rounded-2xl font-bold shadow-lg hover:bg-green-600 transition-colors"
                  >
                    <Check className="w-4 h-4" />
                    ALINDI
                  </button>
                  <div className="relative group">
                    <button 
                      className="w-full flex items-center justify-center gap-2 bg-yellow-500 text-white py-4 rounded-2xl font-bold shadow-lg hover:bg-yellow-600 transition-colors"
                    >
                      <Timer className="w-4 h-4" />
                      ERTELE
                    </button>
                    <div className="absolute bottom-full left-0 w-full mb-2 bg-white rounded-2xl shadow-xl border border-gray-100 opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all z-20 overflow-hidden">
                      {[15, 30, 60].map(mins => (
                        <button
                          key={mins}
                          onClick={() => handleSnooze(selectedMedicine.id, mins)}
                          className="w-full px-4 py-3 text-left text-sm font-bold text-gray-700 hover:bg-gray-50 border-b border-gray-50 last:border-0"
                        >
                          {mins} Dakika
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
                
                <div className="flex gap-4">
                  <button 
                    onClick={() => handleDeleteMedicine(selectedMedicine.id)}
                    className="flex-1 bg-red-50 text-red-600 py-4 rounded-2xl font-bold hover:bg-red-100 transition-colors flex items-center justify-center gap-2"
                  >
                    <Trash2 className="w-4 h-4" />
                    SİL
                  </button>
                  <button 
                    onClick={() => setSelectedMedicine(null)}
                    className="flex-[2] bg-gray-900 text-white py-4 rounded-2xl font-bold shadow-lg hover:bg-black transition-colors"
                  >
                    KAPAT
                  </button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
