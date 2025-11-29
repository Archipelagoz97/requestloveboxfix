import { useState, useEffect } from 'react';
import { initializeApp } from 'firebase/app';
import {
  getFirestore,
  collection,
  addDoc,
  onSnapshot,
  doc,
  updateDoc,
  deleteDoc,
} from 'firebase/firestore';
import { getAuth, signInAnonymously, onAuthStateChanged } from 'firebase/auth';
import {
  Music,
  Mic2,
  CheckCircle2,
  XCircle,
  Clock,
  Trash2,
  LogIn,
  User,
  Sparkles,
  Wand2,
  MessageSquare,
  QrCode,
  X,
} from 'lucide-react';

// --- CONFIGURATION ---
const firebaseConfig = {
  apiKey: 'AIzaSyCY0Um9QaZZwiDQXSq_lS3dU8fJ-PpqPFA',
  authDomain: 'requestlagu-eb7db.firebaseapp.com',
  projectId: 'requestlagu-eb7db',
  storageBucket: 'requestlagu-eb7db.firebasestorage.app',
  messagingSenderId: '183674833702',
  appId: '1:183674833702:web:673ade62c3e271e324cfe7',
  measurementId: 'G-13FJ56KK25',
};

const apiKey = 'AIzaSyCJmZl1hiJRXG8twMTONk2w39ksPQsE3Sc';

// --- APP INITIALIZATION ---
// Error handling simple biar gak crash kalau config kosong
const app =
  Object.keys(firebaseConfig).length > 0 ? initializeApp(firebaseConfig) : null;
const auth = app ? getAuth(app) : null;
const db = app ? getFirestore(app) : null;

// --- GEMINI API HELPER ---
// FIX: Tambahin ': any' biar TypeScript gak rewel
const callGemini = async (prompt: any) => {
  try {
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-preview-09-2025:generateContent?key=${apiKey}`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
        }),
      }
    );

    if (!response.ok) throw new Error('API Error');
    const data = await response.json();
    return (
      data.candidates?.[0]?.content?.parts?.[0]?.text ||
      'Maaf, AI lagi loading...'
    );
  } catch (error) {
    console.error('Gemini Error:', error);
    return null;
  }
};

export default function SongRequestApp() {
  // FIX: Tambahin <any> biar state gak dianggap null/never selamanya
  const [user, setUser] = useState<any>(null);
  const [requests, setRequests] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  // State for Form
  const [requesterName, setRequesterName] = useState('');
  const [songTitle, setSongTitle] = useState('');
  const [artistName, setArtistName] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  // AI Features State
  const [moodInput, setMoodInput] = useState('');
  const [isAiSuggesting, setIsAiSuggesting] = useState(false);
  const [aiBanter, setAiBanter] = useState<any>(null);
  const [isGeneratingBanter, setIsGeneratingBanter] = useState(false);

  // Sawer Modal State
  const [showSawerModal, setShowSawerModal] = useState(false);

  // State for View Mode (Customer vs Musician)
  const [viewMode, setViewMode] = useState('customer');
  const [adminPass, setAdminPass] = useState('');
  const [showAdminLogin, setShowAdminLogin] = useState(false);

  // --- AUTH & DATA FETCHING ---
  useEffect(() => {
    const initAuth = async () => {
      try {
        // FIX: Hapus __initial_auth_token karena itu variabel hantu
        if (auth) {
          await signInAnonymously(auth);
        }
      } catch (err) {
        console.error('Auth Error:', err);
        setLoading(false);
      }
    };
    initAuth();

    if (auth) {
      const unsubscribeAuth = onAuthStateChanged(auth, (currentUser) => {
        setUser(currentUser);
      });
      return () => unsubscribeAuth();
    }
  }, []);

  useEffect(() => {
    if (!user || !db) return;

    // FIX: Gunakan collection path yang simple biar gak ribet permission
    const requestsRef = collection(db, 'song_requests');

    const unsubscribeData = onSnapshot(
      requestsRef,
      (snapshot) => {
        const fetchedRequests = snapshot.docs.map((doc) => ({
          id: doc.id,
          ...doc.data(),
        }));
        // FIX: Tambahin tipe any di sorting
        const sortedRequests = fetchedRequests.sort(
          (a: any, b: any) => b.timestamp - a.timestamp
        );
        setRequests(sortedRequests);
        setLoading(false);
      },
      (error) => {
        console.error('Error fetching requests:', error);
        setLoading(false);
      }
    );
    return () => unsubscribeData();
  }, [user]);

  // --- AI HANDLERS ---

  const handleAiSuggestion = async () => {
    if (!moodInput.trim()) return;
    setIsAiSuggesting(true);

    const prompt = `Suggest ONE popular song that fits this mood: "${moodInput}". 
    Return ONLY a valid JSON object with this format: {"song": "Song Title", "artist": "Artist Name"}. 
    Do not add markdown formatting or extra text.`;

    try {
      const resultText = await callGemini(prompt);
      const cleanJson = resultText.replace(/```json|```/g, '').trim();
      const suggestion = JSON.parse(cleanJson);

      if (suggestion.song) {
        setSongTitle(suggestion.song);
        setArtistName(suggestion.artist || '');
        setMoodInput('');
      }
    } catch (e) {
      console.error('Failed to parse AI suggestion', e);
      alert('AI lagi bingung, coba mood lain!');
    }
    setIsAiSuggesting(false);
  };

  // FIX: Tambahin tipe any di parameter req
  const handleGenerateBanter = async (req: any) => {
    setIsGeneratingBanter(true);
    setAiBanter({ id: req.id, text: 'Thinking...' });

    const prompt = `You are a cool cafe musician. Write a very short, funny, or charismatic stage intro (1 sentence, max 15 words) 
    to say to the audience before playing "${req.song}" by "${req.artist}". 
    The request came from "${req.requester}". Language: Indonesian mixed with casual English (Jaksel style).`;

    const banter = await callGemini(prompt);
    setAiBanter({ id: req.id, text: banter });
    setIsGeneratingBanter(false);
  };

  // --- HANDLERS ---

  // FIX: Tambahin tipe any di parameter e
  const handleRequestSubmit = async (e: any) => {
    e.preventDefault();
    if (!songTitle.trim() || !requesterName.trim() || !db || !user) return;

    setIsSubmitting(true);
    try {
      const requestsRef = collection(db, 'song_requests');
      await addDoc(requestsRef, {
        requester: requesterName,
        song: songTitle,
        artist: artistName,
        status: 'pending',
        timestamp: Date.now(),
        userId: user.uid,
      });
      setSongTitle('');
      setArtistName('');
      setIsSubmitting(false);

      // SHOW SAWER MODAL AFTER SUCCESSFUL REQUEST
      setShowSawerModal(true);
    } catch (error) {
      console.error('Error adding request:', error);
      setIsSubmitting(false);
    }
  };

  // FIX: Tambahin tipe any di parameter
  const updateRequestStatus = async (id: any, newStatus: any) => {
    if (!db) return;
    try {
      const docRef = doc(db, 'song_requests', id);
      await updateDoc(docRef, { status: newStatus });
    } catch (error) {
      console.error('Error updating status:', error);
    }
  };

  // FIX: Tambahin tipe any di parameter
  const deleteRequest = async (id: any) => {
    if (!db) return;
    if (!window.confirm('Hapus request ini dari history?')) return;
    try {
      const docRef = doc(db, 'song_requests', id);
      await deleteDoc(docRef);
    } catch (error) {
      console.error('Error deleting request:', error);
    }
  };

  const handleAdminLogin = (e: any) => {
    e.preventDefault();
    if (adminPass === 'chris123') {
      setViewMode('admin');
      setShowAdminLogin(false);
      setAdminPass('');
    } else {
      alert('Password salah bro!');
    }
  };

  // --- RENDER HELPERS ---

  const getStatusBadge = (status: any) => {
    switch (status) {
      case 'accepted':
        return (
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-green-100 text-green-800">
            <CheckCircle2 className="w-3 h-3 mr-1" /> Gas!
          </span>
        );
      case 'declined':
        return (
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-red-100 text-red-800">
            <XCircle className="w-3 h-3 mr-1" /> Next Time
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-yellow-100 text-yellow-800">
            <Clock className="w-3 h-3 mr-1" /> Waiting
          </span>
        );
    }
  };

  // --- UI COMPONENTS ---

  if (loading)
    return (
      <div className="min-h-screen bg-slate-900 flex items-center justify-center text-white">
        Loading vibes...
      </div>
    );

  return (
    <div className="min-h-screen bg-slate-900 text-slate-100 font-sans selection:bg-purple-500 selection:text-white pb-10">
      {/* HEADER */}
      <header className="bg-slate-800/50 backdrop-blur-md sticky top-0 z-10 border-b border-slate-700">
        <div className="max-w-md mx-auto px-4 py-4 flex justify-between items-center">
          <div className="flex items-center gap-2">
            <div className="bg-purple-600 p-2 rounded-lg rotate-3">
              <Mic2 className="w-5 h-5 text-white" />
            </div>
            <div>
              <h1 className="font-bold text-lg leading-tight">Hi, Lovebox</h1>
              <p className="text-xs text-slate-400">
                Request a song with LOVEBOX
              </p>
            </div>
          </div>

          <button
            onClick={() =>
              viewMode === 'admin'
                ? setViewMode('customer')
                : setShowAdminLogin(!showAdminLogin)
            }
            className="p-2 text-slate-400 hover:text-purple-400 transition-colors"
          >
            {viewMode === 'admin' ? (
              <User className="w-5 h-5" />
            ) : (
              <LogIn className="w-5 h-5" />
            )}
          </button>
        </div>
      </header>

      {/* ADMIN LOGIN MODAL */}
      {showAdminLogin && viewMode === 'customer' && (
        <div className="fixed inset-0 bg-black/80 z-50 flex items-center justify-center p-4 backdrop-blur-sm">
          <div className="bg-slate-800 p-6 rounded-xl w-full max-w-xs border border-slate-700 shadow-2xl animate-in zoom-in-95">
            <h3 className="text-lg font-bold mb-4 text-center">
              Musician Access
            </h3>
            <form onSubmit={handleAdminLogin} className="space-y-4">
              <input
                type="password"
                placeholder="Enter Passcode"
                className="w-full bg-slate-900 border border-slate-700 rounded-lg px-4 py-2 focus:ring-2 focus:ring-purple-500 outline-none"
                value={adminPass}
                onChange={(e) => setAdminPass(e.target.value)}
              />
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setShowAdminLogin(false)}
                  className="flex-1 py-2 rounded-lg bg-slate-700 hover:bg-slate-600 text-sm"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex-1 py-2 rounded-lg bg-purple-600 hover:bg-purple-500 font-bold text-sm"
                >
                  Login
                </button>
              </div>
            </form>
            <p className="text-center text-xs text-slate-500 mt-4">Hint: c1</p>
          </div>
        </div>
      )}

      {/* SAWER / TIP MODAL */}
      {showSawerModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-in fade-in duration-300">
          <div className="bg-slate-800 border-2 border-purple-500/50 rounded-2xl p-6 max-w-sm w-full text-center shadow-2xl relative animate-in zoom-in-95 duration-300">
            <button
              onClick={() => setShowSawerModal(false)}
              className="absolute top-4 right-4 text-slate-400 hover:text-white bg-slate-700/50 rounded-full p-1"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="w-16 h-16 bg-green-500/20 rounded-full flex items-center justify-center mx-auto mb-4 border border-green-500/30">
              <CheckCircle2 className="w-8 h-8 text-green-400" />
            </div>

            <h3 className="text-xl font-bold text-white mb-2">
              Request Terkirim! 🎸
            </h3>
            <p className="text-slate-300 text-sm mb-6 leading-relaxed">
              Lagu pilihanmu udah masuk antrian. Sambil nunggu, mau traktir
              Chris kopi biar makin semangat?
            </p>

            {/* QR CODE CONTAINER */}
            <div className="bg-white p-4 rounded-xl inline-block mb-4 shadow-lg">
              {/* PENTING: GANTI URL DI BAWAH INI DENGAN LINK GAMBAR QRIS LU */}
              {/* Contoh: upload QRIS lu ke imgur atau hosting lain, terus paste linknya di src */}
              <img
                src="/sawer.jpg"
                alt="Scan QRIS Sawer"
                className="w-40 h-40 object-contain mx-auto"
                // Fallback kalau gambar local gak ada, pake API generator
                onError={(e: any) => {
                  e.target.onerror = null;
                  e.target.src =
                    'https://api.qrserver.com/v1/create-qr-code/?size=150x150&data=TraktirChrisNgopi';
                }}
              />
              <div className="mt-2 flex items-center justify-center gap-1 text-slate-800 text-xs font-bold">
                <QrCode className="w-3 h-3" /> SCAN QRIS
              </div>
            </div>

            <div className="space-y-3">
              <p className="text-xs text-slate-500 italic">
                (Gak wajib kok, santuy aja 😉)
              </p>
              <button
                onClick={() => setShowSawerModal(false)}
                className="w-full py-3 bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 rounded-xl font-bold text-white shadow-lg shadow-purple-900/40 transition-all active:scale-95"
              >
                Oke, Siap!
              </button>
            </div>
          </div>
        </div>
      )}

      <main className="max-w-md mx-auto p-4 space-y-6">
        {/* CUSTOMER VIEW: REQUEST FORM */}
        {viewMode === 'customer' && (
          <div className="bg-gradient-to-br from-purple-900/40 to-slate-800/40 border border-purple-500/30 rounded-2xl p-5 shadow-lg relative overflow-hidden">
            <div className="absolute top-0 right-0 w-32 h-32 bg-purple-600/20 blur-3xl -mr-10 -mt-10 rounded-full pointer-events-none"></div>

            <h2 className="text-xl font-bold mb-4 flex items-center gap-2">
              <Music className="w-5 h-5 text-purple-400" />
              Mau Denger Lagu Apa?
            </h2>

            {/* AI SUGGESTION FEATURE */}
            <div className="mb-6 bg-slate-900/50 p-3 rounded-xl border border-slate-700/50">
              <label className="flex items-center gap-1.5 text-xs font-bold text-purple-300 mb-2">
                <Sparkles className="w-3.5 h-3.5" /> Bingung Pilih Lagu?
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  placeholder="Lagi mood apa? (ex: galau, jatuh cinta)"
                  value={moodInput}
                  onChange={(e) => setMoodInput(e.target.value)}
                  className="flex-1 bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-sm focus:border-purple-500 outline-none"
                />
                <button
                  onClick={handleAiSuggestion}
                  disabled={isAiSuggesting || !moodInput}
                  className="bg-purple-700 hover:bg-purple-600 disabled:opacity-50 text-white px-3 py-2 rounded-lg text-xs font-bold transition-colors whitespace-nowrap flex items-center gap-1"
                >
                  {isAiSuggesting ? (
                    <Wand2 className="w-3 h-3 animate-spin" />
                  ) : (
                    <Wand2 className="w-3 h-3" />
                  )}
                  Cariin
                </button>
              </div>
            </div>

            <form
              onSubmit={handleRequestSubmit}
              className="space-y-3 border-t border-slate-700/50 pt-4"
            >
              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1 ml-1">
                  Nama Kamu
                </label>
                <input
                  type="text"
                  required
                  placeholder="Nama Panggung Kamu"
                  value={requesterName}
                  onChange={(e) => setRequesterName(e.target.value)}
                  className="w-full bg-slate-900/80 border border-slate-700 rounded-xl px-4 py-3 focus:ring-2 focus:ring-purple-500 focus:border-transparent outline-none transition-all placeholder:text-slate-600"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="col-span-2 sm:col-span-1">
                  <label className="block text-xs font-medium text-slate-400 mb-1 ml-1">
                    Judul Lagu
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="Wonderwall"
                    value={songTitle}
                    onChange={(e) => setSongTitle(e.target.value)}
                    className="w-full bg-slate-900/80 border border-slate-700 rounded-xl px-4 py-3 focus:ring-2 focus:ring-purple-500 outline-none"
                  />
                </div>
                <div className="col-span-2 sm:col-span-1">
                  <label className="block text-xs font-medium text-slate-400 mb-1 ml-1">
                    Artist (Optional)
                  </label>
                  <input
                    type="text"
                    placeholder="Oasis"
                    value={artistName}
                    onChange={(e) => setArtistName(e.target.value)}
                    className="w-full bg-slate-900/80 border border-slate-700 rounded-xl px-4 py-3 focus:ring-2 focus:ring-purple-500 outline-none"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full bg-purple-600 hover:bg-purple-500 active:scale-95 text-white font-bold py-3.5 rounded-xl transition-all shadow-lg shadow-purple-900/30 flex justify-center items-center gap-2 mt-2"
              >
                {isSubmitting ? (
                  <span className="animate-pulse">Sending...</span>
                ) : (
                  <>
                    Kirim Request <Mic2 className="w-4 h-4" />
                  </>
                )}
              </button>
            </form>
          </div>
        )}

        {/* LIST SECTION */}
        <div className="space-y-4">
          <div className="flex items-center justify-between px-1">
            <h3 className="font-bold text-slate-200 text-lg">
              {viewMode === 'admin' ? 'Incoming Requests' : 'Antrian Request'}
            </h3>
            <span className="text-xs font-medium bg-slate-800 px-2 py-1 rounded-md text-slate-400">
              Total: {requests.length}
            </span>
          </div>

          {requests.length === 0 ? (
            <div className="text-center py-10 text-slate-500 bg-slate-800/30 rounded-xl border border-dashed border-slate-700">
              <p>Belum ada request nih.</p>
              <p className="text-sm">Ayo request lagu pertama!</p>
            </div>
          ) : (
            <div className="space-y-3">
              {requests.map((req: any) => (
                <div
                  key={req.id}
                  className={`relative p-4 rounded-xl border transition-all ${
                    req.status === 'pending'
                      ? 'bg-slate-800 border-slate-700'
                      : req.status === 'accepted'
                      ? 'bg-slate-800/80 border-green-900/50'
                      : 'bg-slate-800/50 border-slate-800 opacity-60'
                  }`}
                >
                  <div className="flex justify-between items-start mb-2">
                    <div>
                      <h4 className="font-bold text-base text-white">
                        {req.song}
                      </h4>
                      <p className="text-sm text-purple-400">
                        {req.artist || 'Unknown Artist'}
                      </p>
                    </div>
                    {getStatusBadge(req.status)}
                  </div>

                  <div className="flex justify-between items-end mt-2">
                    <div className="flex items-center gap-2">
                      <div className="w-6 h-6 rounded-full bg-slate-700 flex items-center justify-center text-xs font-bold text-slate-300">
                        {req.requester.charAt(0).toUpperCase()}
                      </div>
                      <span className="text-sm text-slate-400">
                        by {req.requester}
                      </span>
                    </div>

                    {/* ADMIN ACTIONS */}
                    {viewMode === 'admin' && (
                      <div className="flex flex-col items-end gap-2">
                        <div className="flex gap-2">
                          <button
                            onClick={() => deleteRequest(req.id)}
                            className="p-2 rounded-lg bg-slate-700 text-slate-400 hover:text-red-400"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                          {req.status === 'pending' && (
                            <>
                              <button
                                onClick={() =>
                                  updateRequestStatus(req.id, 'declined')
                                }
                                className="px-3 py-1.5 rounded-lg bg-slate-700 text-slate-300 hover:bg-red-900/50 hover:text-red-200 text-sm font-medium transition-colors"
                              >
                                Skip
                              </button>
                              <button
                                onClick={() =>
                                  updateRequestStatus(req.id, 'accepted')
                                }
                                className="px-3 py-1.5 rounded-lg bg-purple-600 text-white hover:bg-purple-500 text-sm font-bold shadow-lg shadow-purple-900/20 transition-all active:scale-95"
                              >
                                Gas!
                              </button>
                            </>
                          )}
                        </div>

                        {/* AI MC BANTER BUTTON */}
                        {req.status === 'accepted' && (
                          <button
                            onClick={() => handleGenerateBanter(req)}
                            disabled={isGeneratingBanter}
                            className="text-xs flex items-center gap-1 text-purple-300 hover:text-purple-200 mt-1 bg-purple-900/30 px-2 py-1 rounded border border-purple-500/30"
                          >
                            <MessageSquare className="w-3 h-3" />
                            {isGeneratingBanter && aiBanter?.id === req.id
                              ? 'Creating...'
                              : 'MC Mode ✨'}
                          </button>
                        )}
                      </div>
                    )}
                  </div>

                  {/* AI BANTER RESULT DISPLAY */}
                  {viewMode === 'admin' && aiBanter?.id === req.id && (
                    <div className="mt-3 p-3 bg-indigo-900/40 border border-indigo-500/30 rounded-lg text-sm text-indigo-200 italic animate-in fade-in slide-in-from-top-2">
                      <span className="font-bold not-italic text-xs text-indigo-400 block mb-1">
                        Stage Banter:
                      </span>
                      "{aiBanter.text}"
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
