import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Image as ImageIcon, Sparkles, RefreshCw, Download, Info, X, Camera, Zap, Bookmark, Heart, Trash2, Library, Check, MoreVertical, Maximize2, ExternalLink } from 'lucide-react';
import { generateImage } from '../lib/gemini';
import { useLanguage } from '../lib/LanguageContext';
import { ImagePicker } from './ImagePicker';
import { SmartMic } from './SmartMic';
import { db, handleFirestoreError, OperationType, clampString, SCHEMA_LIMITS } from '../firebase';
import { collection, addDoc, query, where, onSnapshot, deleteDoc, doc, serverTimestamp, limit } from 'firebase/firestore';
import { useAuth } from '../lib/AuthContext';
import { toMillis } from '../lib/studyUtils';

export const VisualLearning: React.FC = () => {
  const navigate = useNavigate();
  const { t } = useLanguage();
  const { user, authReady } = useAuth();
  const uid = user?.uid;
  const [prompt, setPrompt] = useState('');
  const [selectedImage, setSelectedImage] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState('');
  const [moreOptions, setMoreOptions] = useState(false);
  const [savedImages, setSavedImages] = useState<any[]>([]);
  const [isSaving, setIsSaving] = useState(false);
  const [lastSavedId, setLastSavedId] = useState<string | null>(null);
  const [viewingFullImage, setViewingFullImage] = useState<any | null>(null);
  const [activeMenu, setActiveMenu] = useState<string | null>(null);

  useEffect(() => {
    if (!authReady || !uid) return;

    const q = query(
      collection(db, 'saved_images'),
      where('userId', '==', uid),
      limit(50)
    );

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const list = snapshot.docs
          .map(doc => ({ id: doc.id, ...doc.data() }))
          .sort((a: any, b: any) => toMillis(b.createdAt) - toMillis(a.createdAt));
        setSavedImages(list);
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, 'saved_images');
      }
    );

    return () => unsubscribe();
  }, [authReady, uid]);

  const saveImageToLibrary = async (imageUrl: string, imagePrompt: string) => {
    if (!uid || isSaving) return;
    if (!imageUrl || imageUrl.length > SCHEMA_LIMITS.IMAGE_URL_MAX) return;

    setIsSaving(true);
    try {
      const docRef = await addDoc(collection(db, 'saved_images'), {
        userId: uid,
        url: imageUrl,
        prompt: clampString((imagePrompt || 'Study Visual').trim(), SCHEMA_LIMITS.PROMPT_MAX),
        createdAt: serverTimestamp()
      });
      setLastSavedId(docRef.id);
      setTimeout(() => setLastSavedId(null), 3000);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'saved_images');
    } finally {
      setIsSaving(false);
    }
  };

  const deleteImage = async (id: string) => {
    try {
      await deleteDoc(doc(db, 'saved_images', id));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `saved_images/${id}`);
    }
  };

  const presets = [
    { label: 'Background Change', prompt: 'Change my background to a professional high-tech study library' },
    { label: 'Next to Car', prompt: 'Place me next to a luxury white Rolls Royce at night with cinematic lighting' },
    { label: 'Natural Portrait', prompt: 'A highly detailed professional natural portrait with soft blurred background' },
    { label: 'Study Diagram', prompt: 'A clear labeled diagram of the human respiratory system' },
    { label: '3D Pixar Style', prompt: 'Convert this into a high-quality 3D Disney Pixar animation style character' },
    { label: 'Studio Ghibli', prompt: 'A beautiful hand-drawn Studio Ghibli anime style landscape' },
    { label: 'Cyberpunk', prompt: 'A futuristic cyberpunk city street with neon lights and rainy atmosphere' },
    { label: 'Pencil Sketch', prompt: 'A detailed charcoal pencil sketch on textured paper' },
    { label: 'Macro Nature', prompt: 'Extremely detailed macro shot of a butterfly on a vibrant flower, 8k' },
    { label: 'Futuristic Lab', prompt: 'Change background to a clean futuristic science laboratory with holographic displays' },
    { label: 'Ancient Library', prompt: 'Change background to a grand ancient library with thousands of old books and warm sunlight' },
    { label: 'Comic Style', prompt: 'A bold professional Marvel/DC comic book art style illustration' },
    { label: 'Golden Hour', prompt: 'Cinematic golden hour lighting on a serene mountain landscape' },
    { label: 'Underwater', prompt: 'Deep sea underwater exploration scene with bioluminescent creatures' },
    { label: 'Space Station', prompt: 'Inside a futuristic orbital space station looking out at Earth' },
    { label: 'Fantasy Forest', prompt: 'A magical glowing forest at night with floating spores and mystical energy' },
    { label: 'Retro Style', prompt: 'A nostalgic 80s synthwave style digital art with grid and neon sun' }
  ];

  const handleGenerate = async (arg?: string | React.MouseEvent) => {
    const finalPrompt = typeof arg === 'string' ? arg : prompt;
    if (!finalPrompt.trim() || loading) return;
    
    setLoading(true);
    setError(null);
    setResult(null);
    setStatus(selectedImage ? 'Editing with Nano AI...' : 'Creating Nano Result...');

    try {
      const url = await generateImage(finalPrompt, selectedImage || undefined);
      setResult(url);
      // Automatically save to library as requested
      await saveImageToLibrary(url, finalPrompt);
    } catch (err: any) {
      console.error(err);
      setError(err.message || "Something went wrong. Please try again.");
    } finally {
      setLoading(false);
      setStatus('');
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-8 pb-12">
      <div className="flex items-center gap-4">
        <button 
          onClick={() => navigate('/')}
          className="p-2 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-full transition-colors"
        >
          <ArrowLeft size={24} />
        </button>
        <div className="flex-1 text-center pr-10">
          <h2 className="text-3xl font-black mb-2 bg-gradient-to-r from-orange-600 to-amber-600 bg-clip-text text-transparent">Image Studio</h2>
          <p className="text-gray-500 dark:text-gray-400">Welcome to Image Generate</p>
        </div>
      </div>

      <div className="bg-white dark:bg-[#1e1e1e] rounded-3xl p-6 border border-gray-200 dark:border-gray-800 shadow-xl space-y-6">
        <div className="space-y-4">
          <label className="block text-sm font-black uppercase tracking-widest text-gray-400">Step 1: Upload reference image (Optional)</label>
          
          {!selectedImage ? (
            <ImagePicker onImageSelect={setSelectedImage} />
          ) : (
            <div className="relative rounded-2xl overflow-hidden border-2 border-orange-500/30 group">
              <img src={selectedImage} alt="Selected" className="w-full h-48 object-cover" />
              <button 
                onClick={() => setSelectedImage(null)}
                className="absolute top-2 right-2 p-2 bg-red-500 text-white rounded-full shadow-lg hover:bg-red-600 transition-colors"
              >
                <X size={16} />
              </button>
              <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                <p className="text-white font-bold text-sm">Image Selected</p>
              </div>
            </div>
          )}
        </div>

        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <label className="block text-sm font-black uppercase tracking-widest text-gray-400">
              {selectedImage ? 'Step 2: Describe modifications' : 'Step 2: Describe your vision'}
            </label>
            <div className="flex items-center gap-2">
              {prompt && (
                <button 
                  onClick={() => setPrompt('')}
                  className="p-2 text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-xl transition-colors"
                  title="Clear All"
                >
                  <RefreshCw size={14} />
                </button>
              )}
              <SmartMic onResult={(text) => setPrompt(prev => prev + ' ' + text)} />
            </div>
          </div>

          <div className="space-y-2">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {presets.slice(0, 4).map((p) => (
                <button 
                  key={p.label}
                  onClick={() => { setPrompt(p.prompt); handleGenerate(p.prompt); }}
                  className="px-3 py-2 bg-gray-50 dark:bg-gray-900/50 hover:bg-orange-50 dark:hover:bg-orange-900/20 text-[10px] font-bold rounded-xl border border-gray-100 dark:border-gray-800 transition-all text-center truncate"
                >
                  {p.label}
                </button>
              ))}
            </div>
            
            <AnimatePresence>
              {moreOptions && (
                <motion.div 
                  key="visual-more-options"
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: 'auto', opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  className="overflow-hidden grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1"
                >
                  {presets.slice(4).map((p) => (
                    <button 
                      key={p.label}
                      onClick={() => { setPrompt(p.prompt); handleGenerate(p.prompt); }}
                      className="px-3 py-2 bg-gray-50 dark:bg-gray-900/50 hover:bg-orange-50 dark:hover:bg-orange-900/20 text-[10px] font-bold rounded-xl border border-gray-100 dark:border-gray-800 transition-all text-center truncate"
                    >
                      {p.label}
                    </button>
                  ))}
                </motion.div>
              )}
            </AnimatePresence>

            <button 
              onClick={() => setMoreOptions(!moreOptions)}
              className="w-full py-1.5 flex items-center justify-center gap-1 text-[9px] font-black uppercase tracking-widest text-orange-600 dark:text-orange-400 bg-orange-50 dark:bg-orange-900/10 rounded-lg border border-orange-100 dark:border-orange-800/30"
            >
              <Zap size={10} className={moreOptions ? "rotate-180 transition-transform" : ""} />
              {moreOptions ? 'Show Less' : 'More Options'}
            </button>
          </div>

          <textarea 
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder="What should I create for you?"
            className="w-full h-32 px-6 py-4 bg-gray-50 dark:bg-gray-900/50 border-2 border-gray-100 dark:border-gray-800 rounded-2xl focus:outline-none focus:ring-2 focus:ring-orange-500 transition-all resize-none shadow-inner text-sm"
          />
        </div>

        <button 
          onClick={handleGenerate}
          disabled={!prompt.trim() || loading}
          className={`w-full py-5 rounded-2xl font-black text-lg flex items-center justify-center gap-3 shadow-xl transition-all active:scale-95 disabled:opacity-50 bg-gradient-to-r from-orange-600 to-orange-400 text-white shadow-orange-500/20`}
        >
          {loading ? <RefreshCw size={24} className="animate-spin" /> : <Sparkles size={24} />}
          {loading ? 'Processing...' : (selectedImage ? 'Apply AI Edit' : 'Create Image')}
        </button>
      </div>


      <AnimatePresence>
        {loading && (
          <motion.div 
            key="visual-loading"
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.9 }}
            className="flex flex-col items-center justify-center p-12 bg-white dark:bg-[#1e1e1e] rounded-3xl border border-gray-200 dark:border-gray-800 shadow-xl space-y-6"
          >
            <div className="relative">
              <div className="w-20 h-20 border-4 border-blue-600 border-t-transparent rounded-full animate-spin" />
              <Sparkles size={32} className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 text-blue-600 animate-pulse" />
            </div>
            <div className="text-center">
              <h3 className="text-xl font-bold mb-2">{status}</h3>
              <p className="text-gray-500 text-sm">AI is working hard for your education...</p>
            </div>
          </motion.div>
        )}

        {result && (
          <motion.div 
            key="visual-result"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="bg-white dark:bg-[#1e1e1e] rounded-3xl p-6 border border-gray-200 dark:border-gray-800 shadow-xl space-y-6"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <h3 className="font-black text-lg uppercase tracking-widest">Generated Result</h3>
                <div className="flex items-center gap-1 px-2 py-1 bg-green-50 dark:bg-green-900/20 text-green-600 rounded-lg text-[10px] font-bold">
                  <Check size={12} />
                  Saved to Library
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button 
                  onClick={() => saveImageToLibrary(result, prompt)}
                  disabled={isSaving}
                  className="p-3 bg-gray-100 dark:bg-gray-800 rounded-xl hover:bg-orange-50 dark:hover:bg-orange-900/20 hover:text-orange-600 transition-colors"
                  title="Manual Save"
                >
                  <Bookmark size={20} className={lastSavedId ? "fill-orange-600 text-orange-600" : ""} />
                </button>
                <a 
                  href={result} 
                  download={`study-image-${Date.now()}`}
                  className="p-3 bg-gray-100 dark:bg-gray-800 rounded-xl hover:bg-gray-200 transition-colors"
                  title="Download"
                >
                  <Download size={20} />
                </a>
              </div>
            </div>
            
            <div className="rounded-2xl overflow-hidden border border-gray-100 dark:border-gray-800 bg-black aspect-video flex items-center justify-center">
              <img src={result} alt="Generated study aid" className="w-full h-full object-contain" referrerPolicy="no-referrer" />
            </div>
          </motion.div>
        )}

        {error && (
          <motion.div 
            key="visual-error"
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            className="p-6 bg-red-50 dark:bg-red-900/20 border border-red-100 dark:border-red-800 rounded-3xl text-center"
          >
            <p className="text-red-600 dark:text-red-400 font-bold mb-2">Error: {error}</p>
            <button 
              onClick={handleGenerate}
              className="text-xs font-black uppercase tracking-widest text-blue-600 underline"
            >
              Try Again Now
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Image Library Section */}
      <div className="space-y-6 mt-12">
        <div className="flex items-center justify-between">
          <h3 className="text-2xl font-black flex items-center gap-3">
            <Library className="text-orange-500" />
            Your Image Library
          </h3>
          <span className="px-3 py-1 bg-gray-100 dark:bg-gray-800 rounded-full text-[10px] font-black uppercase tracking-widest text-gray-500">
            {savedImages.length} {savedImages.length === 1 ? 'Image' : 'Images'}
          </span>
        </div>

        {savedImages.length > 0 ? (
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
            {savedImages.map((img, idx) => (
              <motion.div 
                key={`${img.id || 'img'}-${idx}`}
                layout
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                className="group relative bg-white dark:bg-[#1e1e1e] rounded-[2rem] overflow-hidden border border-gray-200 dark:border-gray-800 shadow-sm transition-all hover:shadow-2xl"
              >
                <div className="relative aspect-square overflow-hidden">
                  <img 
                    src={img.url} 
                    alt={img.prompt} 
                    className="w-full h-full object-cover transform group-hover:scale-110 transition-transform duration-700 cursor-pointer"
                    referrerPolicy="no-referrer"
                    onClick={() => setViewingFullImage(img)}
                  />
                  <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center pointer-events-none">
                    <Maximize2 className="text-white" size={32} />
                  </div>
                </div>

                {/* Info Overlay */}
                <div className="p-4 flex items-center justify-between">
                  <div className="flex-1 min-w-0 pr-2">
                    <p className="text-[10px] text-gray-500 font-medium truncate italic">
                      "{img.prompt}"
                    </p>
                  </div>
                  <div className="relative">
                    <button 
                      onClick={(e) => {
                        e.stopPropagation();
                        setActiveMenu(activeMenu === img.id ? null : img.id);
                      }}
                      className="p-2 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-full transition-colors text-gray-400 hover:text-gray-900 dark:hover:text-white"
                    >
                      <MoreVertical size={16} />
                    </button>

                    <AnimatePresence>
                      {activeMenu === img.id && (
                        <div key={`img-menu-${img.id}`}>
                          <div 
                            className="fixed inset-0 z-10" 
                            onClick={() => setActiveMenu(null)} 
                          />
                          <motion.div 
                            initial={{ opacity: 0, scale: 0.95, y: 10 }}
                            animate={{ opacity: 1, scale: 1, y: 0 }}
                            exit={{ opacity: 0, scale: 0.95, y: 10 }}
                            className="absolute bottom-full right-0 mb-2 w-40 bg-white dark:bg-gray-900 rounded-2xl shadow-2xl border border-gray-100 dark:border-gray-800 p-2 z-20"
                          >
                            <button 
                              onClick={() => {
                                setViewingFullImage(img);
                                setActiveMenu(null);
                              }}
                              className="w-full flex items-center gap-2 px-3 py-2 text-[10px] font-bold text-gray-600 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-800 rounded-xl transition-all"
                            >
                              <Maximize2 size={14} />
                              Full View
                            </button>
                            <a 
                              href={img.url}
                              download={`saved-image-${img.id}`}
                              className="w-full flex items-center gap-2 px-3 py-2 text-[10px] font-bold text-gray-600 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-800 rounded-xl transition-all"
                            >
                              <Download size={14} />
                              Download
                            </a>
                            <button 
                              onClick={() => {
                                setResult(img.url);
                                setPrompt(img.prompt);
                                setActiveMenu(null);
                                window.scrollTo({ top: 0, behavior: 'smooth' });
                              }}
                              className="w-full flex items-center gap-2 px-3 py-2 text-[10px] font-bold text-orange-600 hover:bg-orange-50 dark:hover:bg-orange-900/20 rounded-xl transition-all"
                            >
                              <RefreshCw size={14} />
                              Remix AI
                            </button>
                            <div className="h-px bg-gray-100 dark:bg-gray-800 my-1" />
                            <button 
                              onClick={() => {
                                deleteImage(img.id);
                                setActiveMenu(null);
                              }}
                              className="w-full flex items-center gap-2 px-3 py-2 text-[10px] font-bold text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-xl transition-all"
                            >
                              <Trash2 size={14} />
                              Delete
                            </button>
                          </motion.div>
                        </div>
                      )}
                    </AnimatePresence>
                  </div>
                </div>
              </motion.div>
            ))}
          </div>
        ) : (
          <div className="p-12 text-center bg-gray-50 dark:bg-gray-900/30 rounded-3xl border-2 border-dashed border-gray-200 dark:border-gray-800">
            <div className="w-16 h-16 bg-gray-100 dark:bg-gray-800 rounded-full flex items-center justify-center mx-auto mb-4 text-gray-300">
              <ImageIcon size={32} />
            </div>
            <h4 className="font-bold text-gray-500">Your library is empty</h4>
            <p className="text-xs text-gray-400 mt-1">Generated images will appear here automatically.</p>
          </div>
        )}
      </div>

      {/* Full Screen Image Viewer Modal */}
      <AnimatePresence>
        {viewingFullImage && (
          <motion.div 
            key="visual-full-image-modal"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[60] flex items-center justify-center bg-black/95 backdrop-blur-xl p-4 sm:p-8"
            onClick={() => setViewingFullImage(null)}
          >
            <motion.button 
              initial={{ opacity: 0, scale: 0.5 }}
              animate={{ opacity: 1, scale: 1 }}
              className="absolute top-4 right-4 z-[70] w-12 h-12 bg-white/10 hover:bg-white/20 text-white rounded-full flex items-center justify-center backdrop-blur-md transition-all"
              onClick={() => setViewingFullImage(null)}
            >
              <X size={24} />
            </motion.button>

            <motion.div 
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="relative max-w-5xl w-full h-full flex flex-col items-center justify-center gap-6"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="relative w-full flex-1 flex items-center justify-center group">
                <img 
                  src={viewingFullImage.url} 
                  alt={viewingFullImage.prompt}
                  className="max-w-full max-h-full object-contain rounded-2xl shadow-2xl"
                  referrerPolicy="no-referrer"
                />
                <div className="absolute top-4 left-4 right-4 flex items-center justify-between opacity-0 group-hover:opacity-100 transition-opacity">
                  <div className="px-4 py-2 bg-black/40 backdrop-blur-md rounded-full border border-white/10 text-white text-xs font-medium">
                    {viewingFullImage.prompt}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-4">
                <a 
                  href={viewingFullImage.url} 
                  download={`full-detail-image-${viewingFullImage.id}`}
                  className="flex items-center gap-3 px-8 py-4 bg-white text-black rounded-full font-black text-xs uppercase tracking-[0.2em] transition-all hover:scale-105 active:scale-95 shadow-xl hover:shadow-white/20"
                >
                  <Download size={18} />
                  Download File
                </a>
                <button 
                  onClick={() => {
                    deleteImage(viewingFullImage.id);
                    setViewingFullImage(null);
                  }}
                  className="w-14 h-14 bg-red-500/20 hover:bg-red-500 text-red-500 hover:text-white rounded-full flex items-center justify-center transition-all border border-red-500/30"
                >
                  <Trash2 size={24} />
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
