import React, { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  Shield,
  FileText,
  Trash2,
  Database,
  Baby,
  CreditCard,
  Mail,
  CheckCircle2,
  AlertTriangle,
  Loader2,
  Lock,
  Languages,
  Send,
  LogIn,
} from 'lucide-react';
import { useAuth } from '../lib/AuthContext';
import { signIn } from '../firebase';
import {
  deleteGuestLocalData,
  deleteSignedInAccount,
  submitPublicDeletionRequest,
  submitSafetyReport,
} from '../lib/accountDeletion';

export type LegalSectionId =
  | 'privacy'
  | 'terms'
  | 'delete-account'
  | 'data-safety'
  | 'child-safety'
  | 'payment-policy';

interface LegalPoliciesPageProps {
  section: LegalSectionId;
}

const CONTACT_EMAIL = 'nirajsmartstudy.ai@gmail.com';
const LAST_UPDATED = '21 December 2026';

const SECTIONS: Array<{
  id: LegalSectionId;
  path: string;
  labelEn: string;
  labelHi: string;
  icon: React.ComponentType<{ size?: number | string; className?: string }>;
}> = [
  { id: 'privacy', path: '/privacy', labelEn: 'Privacy Policy', labelHi: 'गोपनीयता नीति', icon: Shield },
  { id: 'terms', path: '/terms', labelEn: 'Terms & Conditions', labelHi: 'नियम एवं शर्तें', icon: FileText },
  { id: 'data-safety', path: '/data-safety', labelEn: 'Data Safety', labelHi: 'डेटा सुरक्षा', icon: Database },
  { id: 'child-safety', path: '/child-safety', labelEn: 'Child & Student Safety', labelHi: 'बच्चों व छात्रों की सुरक्षा', icon: Baby },
  { id: 'payment-policy', path: '/payment-policy', labelEn: 'Payment & Subscription', labelHi: 'सब्सक्रिप्शन व पेमेंट', icon: CreditCard },
  { id: 'delete-account', path: '/delete-account', labelEn: 'Delete Account', labelHi: 'अकाउंट डिलीट करें', icon: Trash2 },
];

export const LegalPoliciesPage: React.FC<LegalPoliciesPageProps> = ({ section }) => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [lang, setLang] = useState<'both' | 'hi' | 'en'>('both');

  // Delete Account state
  const [confirmText, setConfirmText] = useState('');
  const [deleteReason, setDeleteReason] = useState('');
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [deleteSuccess, setDeleteSuccess] = useState<{
    mode: 'google' | 'guest' | 'request';
    ticketId?: string;
  } | null>(null);

  // Public web deletion request (signed-out users / Play Store URL)
  const [requestEmail, setRequestEmail] = useState('');
  const [requestReason, setRequestReason] = useState('');
  const [requestSubmitting, setRequestSubmitting] = useState(false);

  // Safety Report state
  const [reportCategory, setReportCategory] = useState('Inappropriate AI Reply');
  const [reportDesc, setReportDesc] = useState('');
  const [reportEmail, setReportEmail] = useState('');
  const [reportBusy, setReportBusy] = useState(false);
  const [reportResult, setReportResult] = useState<{ ok: boolean; text: string } | null>(null);

  const showEn = lang === 'both' || lang === 'en';
  const showHi = lang === 'both' || lang === 'hi';

  const activeMeta = useMemo(
    () => SECTIONS.find((s) => s.id === section) || SECTIONS[0],
    [section]
  );

  const handleGoogleAccountDelete = async () => {
    setDeleteError(null);
    if (confirmText.trim().toUpperCase() !== 'DELETE') {
      setDeleteError(
        lang === 'hi'
          ? 'कृपया पुष्टि के लिए बॉक्स में DELETE लिखें।'
          : 'Please type DELETE in the confirmation box first.'
      );
      return;
    }
    setDeleting(true);
    try {
      const outcome = await deleteSignedInAccount(deleteReason);
      if (!outcome.ok) {
        setDeleteError(outcome.error || 'Could not delete account. Please try again.');
        return;
      }
      setDeleteSuccess({ mode: 'google', ticketId: outcome.serverTicketId });
      setConfirmText('');
      setDeleteReason('');
    } finally {
      setDeleting(false);
    }
  };

  const handleGuestDelete = () => {
    setDeleteError(null);
    deleteGuestLocalData();
    setDeleteSuccess({ mode: 'guest' });
  };

  const handlePublicRequestSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setDeleteError(null);
    setRequestSubmitting(true);
    try {
      const res = await submitPublicDeletionRequest({
        email: requestEmail,
        reason: requestReason,
      });
      if (!res.ok) {
        setDeleteError(res.error || 'Could not submit request.');
        return;
      }
      setDeleteSuccess({ mode: 'request', ticketId: res.ticketId });
      setRequestEmail('');
      setRequestReason('');
    } finally {
      setRequestSubmitting(false);
    }
  };

  const handleSafetyReportSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setReportResult(null);
    setReportBusy(true);
    try {
      const res = await submitSafetyReport({
        category: reportCategory,
        description: reportDesc,
        contactEmail: reportEmail || user?.email || '',
      });
      if (!res.ok) {
        setReportResult({ ok: false, text: res.error || 'Could not submit report.' });
        return;
      }
      setReportResult({
        ok: true,
        text: `Report submitted successfully. Reference ID: ${res.ticketId || 'SAFETY-OK'}. Our team reviews all child & student safety reports within 24 hours.`,
      });
      setReportDesc('');
    } finally {
      setReportBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-[#070b14] text-slate-900 dark:text-slate-100">
      {/* Top Bar */}
      <header className="sticky top-0 z-30 bg-white/95 dark:bg-[#0b1120]/95 backdrop-blur border-b border-slate-200 dark:border-slate-800">
        <div className="max-w-5xl mx-auto px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => navigate(user ? '/settings' : '/')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-semibold shrink-0"
            >
              <ArrowLeft size={14} />
              Back
            </button>
            <div className="min-w-0">
              <p className="text-[11px] font-bold uppercase tracking-wider text-sky-600 dark:text-sky-400">
                NIRAJ SmartStudy AI · Legal &amp; Play Store Compliance
              </p>
              <h1 className="text-sm sm:text-base font-extrabold truncate">
                {activeMeta.labelEn} / {activeMeta.labelHi}
              </h1>
            </div>
          </div>

          <div className="inline-flex items-center gap-1 rounded-lg bg-slate-100 dark:bg-slate-900 p-1 border border-slate-200 dark:border-slate-800">
            <Languages size={13} className="ml-1.5 text-slate-400" />
            {(['both', 'hi', 'en'] as const).map((code) => (
              <button
                key={code}
                type="button"
                onClick={() => setLang(code)}
                className={`px-2.5 py-1 rounded-md text-[11px] font-bold transition-colors ${
                  lang === code
                    ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                {code === 'both' ? 'Both' : code === 'hi' ? 'हिंदी' : 'EN'}
              </button>
            ))}
          </div>
        </div>

        {/* Navigation Tabs */}
        <nav className="max-w-5xl mx-auto px-4 pb-2.5 flex items-center gap-1.5 overflow-x-auto">
          {SECTIONS.map((item) => {
            const Icon = item.icon;
            const isActive = item.id === section;
            return (
              <Link
                key={item.id}
                to={item.path}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap border transition-colors ${
                  isActive
                    ? item.id === 'delete-account'
                      ? 'bg-rose-600 text-white border-rose-600'
                      : 'bg-slate-900 text-white border-slate-900 dark:bg-sky-600 dark:border-sky-600'
                    : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800'
                }`}
              >
                <Icon size={13} />
                {lang === 'hi' ? item.labelHi : item.labelEn}
              </Link>
            );
          })}
        </nav>
      </header>

      <main className="max-w-5xl mx-auto px-4 py-6 sm:py-8 space-y-6">
        <div className="text-xs text-slate-500 dark:text-slate-400 flex flex-wrap items-center justify-between gap-2">
          <span>
            Developer: <strong>Niraj Kumar Kannaujiya</strong> · App: <strong>NIRAJ SmartStudy AI</strong>
          </span>
          <span>Last Updated: {LAST_UPDATED}</span>
        </div>

        {/* 1. PRIVACY POLICY */}
        {section === 'privacy' && (
          <article className="bg-white dark:bg-[#0f172a] border border-slate-200 dark:border-slate-800 rounded-2xl p-5 sm:p-8 space-y-6 shadow-sm">
            <header className="space-y-2 border-b border-slate-200 dark:border-slate-800 pb-4">
              <h2 className="text-xl sm:text-2xl font-extrabold flex items-center gap-2">
                <Shield className="text-sky-600 dark:text-sky-400" size={22} />
                Privacy Policy (गोपनीयता नीति)
              </h2>
              {showEn && (
                <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                  NIRAJ SmartStudy AI respects the privacy of students, parents, and teachers. This Privacy Policy explains what data we collect, how we use it, how it is protected, and how you can delete your account and data at any time.
                </p>
              )}
              {showHi && (
                <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                  NIRAJ SmartStudy AI विद्यार्थियों, अभिभावकों और शिक्षकों की गोपनीयता का पूरा सम्मान करता है। यह नीति बताती है कि ऐप कौन-सा डेटा लेता है, उसका उपयोग कैसे होता है, उसे सुरक्षित कैसे रखा जाता है, और आप कभी भी अपना अकाउंट व डेटा कैसे डिलीट कर सकते हैं।
                </p>
              )}
            </header>

            <section className="space-y-2">
              <h3 className="text-base font-bold">1. Information We Collect (हम कौन-सी जानकारी लेते हैं)</h3>
              <ul className="list-disc pl-5 text-sm text-slate-700 dark:text-slate-300 space-y-1.5">
                {showEn && (
                  <>
                    <li><strong>Account Info (Optional Google Sign-In):</strong> Name, email address, and profile photo used to sync your study progress, saved notes, quiz scores, and certificates across devices. Guest mode works without sharing your email.</li>
                    <li><strong>Camera &amp; Photos (User-Triggered Only):</strong> Used solely when you scan a textbook question, upload an image for OCR/solving, or enable video during Live AI Teacher calls. Camera is never accessed silently in the background.</li>
                    <li><strong>Microphone / Audio (User-Triggered Only):</strong> Used only when you press the mic button or join a Live Voice/Video AI call to convert your spoken study questions into replies.</li>
                    <li><strong>Study Content &amp; Progress:</strong> Saved notes, quiz history, study tasks, XP/streak metrics, language preferences, and optional safety/payment support submissions.</li>
                  </>
                )}
                {showHi && (
                  <>
                    <li><strong>अकाउंट जानकारी (वैकल्पिक Google लॉगिन):</strong> नाम, ईमेल और प्रोफ़ाइल फोटो — केवल आपके नोट्स, क्विज़ स्कोर, सर्टिफिकेट और स्टडी प्रोग्रेस को सेव/सिंक करने के लिए। Guest मोड में ईमेल आवश्यक नहीं है।</li>
                    <li><strong>कैमरा व फोटो:</strong> केवल तभी उपयोग होता है जब आप प्रश्न स्कैन करते हैं, फोटो अपलोड करते हैं, या लाइव AI वीडियो कॉल चालू करते हैं। बैकग्राउंड में कभी कैमरा चालू नहीं होता।</li>
                    <li><strong>माइक्रोफोन (ऑडियो):</strong> केवल तभी उपयोग होता है जब आप माइक बटन दबाते हैं या लाइव AI वॉइस/वीडियो कॉल पर बोलते हैं।</li>
                    <li><strong>अध्ययन डेटा:</strong> आपके सेव किए गए नोट्स, क्विज़ परिणाम, टास्क, भाषा पसंद और XP/स्ट्रीक।</li>
                  </>
                )}
              </ul>
            </section>

            <section className="space-y-2">
              <h3 className="text-base font-bold">2. How We Use Your Information (डेटा का उपयोग)</h3>
              {showEn && (
                <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
                  We use your information strictly to deliver educational features: answering study doubts, generating quizzes, summarizing notes, saving your personal study library, verifying certificates, preventing fraud/abuse, and providing customer support. <strong>We do NOT sell your personal data to advertisers or data brokers.</strong>
                </p>
              )}
              {showHi && (
                <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
                  आपकी जानकारी का उपयोग केवल शैक्षिक सेवाएँ देने के लिए किया जाता है — डाउट सॉल्व करना, क्विज़ व नोट्स बनाना, प्रोग्रेस सेव करना और सुरक्षा बनाए रखना। <strong>हम आपका डेटा किसी विज्ञापन कंपनी को कभी नहीं बेचते।</strong>
                </p>
              )}
            </section>

            <section className="space-y-2">
              <h3 className="text-base font-bold">3. Third-Party Services &amp; Security (थर्ड-पार्टी सेवाएँ व सुरक्षा)</h3>
              {showEn && (
                <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
                  All network traffic is encrypted in transit using HTTPS / TLS. Authentication and cloud storage are powered by <strong>Google Firebase (Auth &amp; Cloud Firestore)</strong> with strict per-user security rules. AI text, voice, vision, and OCR queries are processed securely through our server-side API endpoints using cloud AI services — API keys are never exposed in the client app.
                </p>
              )}
              {showHi && (
                <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
                  सभी डेटा HTTPS/TLS एन्क्रिप्शन के साथ ट्रांसफर होता है। लॉगिन और क्लाउड स्टोरेज <strong>Google Firebase</strong> द्वारा सुरक्षित नियमों के साथ संचालित है। AI प्रश्न/उत्तर, आवाज़ और OCR अनुरोध सुरक्षित सर्वर के माध्यम से प्रोसेस किए जाते हैं।
                </p>
              )}
            </section>

            <section className="space-y-2">
              <h3 className="text-base font-bold">4. Data Retention &amp; Deletion (डेटा संग्रहण व हटाने का अधिकार)</h3>
              <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
                {showEn && 'Your study data remains stored until you delete individual notes or delete your entire account. '}
                {showHi && 'आपका डेटा तब तक सेव रहता है जब तक आप उसे या अपना अकाउंट डिलीट न करें। '}
                <Link to="/delete-account" className="text-sky-600 dark:text-sky-400 font-semibold underline">
                  Delete Account / अकाउंट डिलीट करने के लिए यहाँ क्लिक करें
                </Link>
                .
              </p>
            </section>

            <section className="space-y-2">
              <h3 className="text-base font-bold">5. Children&apos;s Privacy (बच्चों की गोपनीयता)</h3>
              <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
                {showEn && 'We follow strict child-safe educational standards: zero behavioral advertising, respectful learning responses, and parental/guardian oversight recommended for younger learners under 13. '}
                {showHi && 'हम बच्चों की सुरक्षा का विशेष ध्यान रखते हैं — कोई थर्ड-पार्टी विज्ञापन नहीं है और 13 वर्ष से कम आयु के विद्यार्थियों को अभिभावक के मार्गदर्शन में ऐप उपयोग करने की सलाह दी जाती है। '}
                <Link to="/child-safety" className="text-sky-600 dark:text-sky-400 font-semibold underline">
                  Child &amp; Student Safety Policy
                </Link>
              </p>
            </section>

            <div className="p-4 rounded-xl bg-sky-50 dark:bg-sky-950/30 border border-sky-200 dark:border-sky-900 flex flex-wrap items-center justify-between gap-3">
              <div className="text-sm">
                <p className="font-bold text-slate-900 dark:text-white">Privacy Contact / संपर्क ईमेल</p>
                <p className="text-xs text-slate-600 dark:text-slate-300">{CONTACT_EMAIL}</p>
              </div>
              <a
                href={`mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent('Privacy Policy Inquiry – NIRAJ SmartStudy AI')}`}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-sky-600 hover:bg-sky-700 text-white text-xs font-bold"
              >
                <Mail size={14} /> Email Support
              </a>
            </div>
          </article>
        )}

        {/* 2. TERMS & CONDITIONS */}
        {section === 'terms' && (
          <article className="bg-white dark:bg-[#0f172a] border border-slate-200 dark:border-slate-800 rounded-2xl p-5 sm:p-8 space-y-6 shadow-sm">
            <header className="space-y-2 border-b border-slate-200 dark:border-slate-800 pb-4">
              <h2 className="text-xl sm:text-2xl font-extrabold flex items-center gap-2">
                <FileText className="text-indigo-600 dark:text-indigo-400" size={22} />
                Terms &amp; Conditions (नियम एवं शर्तें)
              </h2>
              <p className="text-sm text-slate-600 dark:text-slate-300">
                {showEn && 'By accessing or using NIRAJ SmartStudy AI, you agree to these Terms & Conditions.'}
                {showEn && showHi && ' '}
                {showHi && 'NIRAJ SmartStudy AI ऐप का उपयोग करके आप इन नियमों एवं शर्तों से सहमत होते हैं।'}
              </p>
            </header>

            <section className="space-y-2 text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
              <h3 className="text-base font-bold text-slate-900 dark:text-white">1. Educational Purpose &amp; AI Disclaimer</h3>
              {showEn && <p>NIRAJ SmartStudy AI is an educational study companion designed to assist with learning, revision, quizzes, and doubt solving. AI-generated answers may occasionally contain errors; always verify critical exam formulas, official dates, and board syllabus facts with official textbooks or teachers.</p>}
              {showHi && <p>यह ऐप केवल अध्ययन और परीक्षा की तैयारी में सहायता के लिए बनाया गया है। AI द्वारा दिए गए उत्तरों में कभी-कभी त्रुटि हो सकती है — महत्वपूर्ण सूत्र, तिथियों और पाठ्यक्रम की पुष्टि अपनी आधिकारिक पाठ्यपुस्तक या शिक्षक से अवश्य करें।</p>}
            </section>

            <section className="space-y-2 text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
              <h3 className="text-base font-bold text-slate-900 dark:text-white">2. Acceptable &amp; Respectful Use</h3>
              {showEn && <p>Users must use the platform solely for lawful, respectful educational activities. Uploading abusive, vulgar, harmful, illegal, or copyrighted content without permission, attempting to bypass usage limits, or exploiting app APIs is strictly prohibited and may result in account suspension.</p>}
              {showHi && <p>उपयोगकर्ताओं से अपेक्षा की जाती है कि वे ऐप का उपयोग केवल सम्मानजनक और शैक्षिक कार्यों के लिए करें। अभद्र भाषा, गैर-कानूनी सामग्री, बिना अनुमति कॉपीराइट सामग्री साझा करना या सिस्टम का दुरुपयोग करने पर अकाउंट निलंबित किया जा सकता है।</p>}
            </section>

            <section className="space-y-2 text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
              <h3 className="text-base font-bold text-slate-900 dark:text-white">3. Intellectual Property &amp; Third-Party Links</h3>
              {showEn && <p>The NIRAJ SmartStudy AI name, interface, original quizzes, formula compilations, and code belong to developer Niraj Kumar Kannaujiya. External reference links (such as public Google Drive study files or Wikipedia photos) remain owned by their respective publishers.</p>}
              {showHi && <p>ऐप का डिज़ाइन, मूल कोड और शैक्षिक संकलन डेवलपर नीरज कुमार कन्नौजिया के अंतर्गत हैं। किसी भी बाहरी लिंक या रेफरेंस सामग्री का स्वामित्व उसके मूल प्रकाशक के पास रहता है।</p>}
            </section>

            <section className="space-y-2 text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
              <h3 className="text-base font-bold text-slate-900 dark:text-white">4. Accounts, Termination &amp; Updates</h3>
              {showEn && <p>You are responsible for keeping your Google account secure. You may stop using the app or delete your account anytime from Settings or the Delete Account page. Features and these terms may be updated periodically as the app improves.</p>}
              {showHi && <p>अपने Google अकाउंट की सुरक्षा की ज़िम्मेदारी आपकी है। आप कभी भी Settings या Delete Account पेज से अपना अकाउंट हटा सकते हैं। समय-समय पर ऐप की सुविधाओं के अनुसार इन शर्तों में सुधार किया जा सकता है।</p>}
            </section>

            <div className="p-4 rounded-xl bg-slate-100 dark:bg-slate-800/70 text-xs text-slate-600 dark:text-slate-300">
              Questions or copyright takedown notices? Contact us at <strong>{CONTACT_EMAIL}</strong>.
            </div>
          </article>
        )}

        {/* 3. DATA SAFETY INFORMATION (Play Console Data Safety Reference) */}
        {section === 'data-safety' && (
          <article className="bg-white dark:bg-[#0f172a] border border-slate-200 dark:border-slate-800 rounded-2xl p-5 sm:p-8 space-y-6 shadow-sm">
            <header className="space-y-2 border-b border-slate-200 dark:border-slate-800 pb-4">
              <h2 className="text-xl sm:text-2xl font-extrabold flex items-center gap-2">
                <Database className="text-emerald-600 dark:text-emerald-400" size={22} />
                Data Safety Summary (डेटा सुरक्षा जानकारी)
              </h2>
              <p className="text-sm text-slate-600 dark:text-slate-300">
                {showEn && 'Transparent summary of data handling practices aligned with Google Play Data Safety standards.'}
                {showHi && ' Google Play Data Safety मानकों के अनुसार ऐप द्वारा डेटा हैंडलिंग की पारदर्शी जानकारी।'}
              </p>
            </header>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="p-4 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900">
                <Lock size={18} className="text-emerald-600 dark:text-emerald-400 mb-1.5" />
                <p className="text-sm font-bold">Encrypted in Transit</p>
                <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">All data travels over HTTPS / TLS &amp; WSS secure connections.</p>
              </div>
              <div className="p-4 rounded-xl bg-sky-50 dark:bg-sky-950/30 border border-sky-200 dark:border-sky-900">
                <Shield size={18} className="text-sky-600 dark:text-sky-400 mb-1.5" />
                <p className="text-sm font-bold">No Data Sold / No Ads</p>
                <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">Zero third-party ad tracking or selling of student data.</p>
              </div>
              <div className="p-4 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900">
                <Trash2 size={18} className="text-rose-600 dark:text-rose-400 mb-1.5" />
                <p className="text-sm font-bold">Deletion Supported</p>
                <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">Delete account &amp; data anytime in-app or via web URL.</p>
              </div>
            </div>

            <div className="overflow-x-auto border border-slate-200 dark:border-slate-800 rounded-xl">
              <table className="w-full text-left border-collapse text-xs sm:text-sm">
                <thead className="bg-slate-100 dark:bg-slate-800/80">
                  <tr>
                    <th className="p-3 font-bold">Data Type</th>
                    <th className="p-3 font-bold">Collected / Shared</th>
                    <th className="p-3 font-bold">Optional?</th>
                    <th className="p-3 font-bold">Purpose</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  <tr>
                    <td className="p-3 font-semibold">Name, Email &amp; User ID</td>
                    <td className="p-3">Collected · Not Sold</td>
                    <td className="p-3">Optional (Guest available)</td>
                    <td className="p-3">Account login, sync &amp; certificates</td>
                  </tr>
                  <tr>
                    <td className="p-3 font-semibold">Photos &amp; Camera Frames</td>
                    <td className="p-3">Processed transiently (saved only if user saves note)</td>
                    <td className="p-3">Optional (user-triggered)</td>
                    <td className="p-3">Scan question OCR, diagram &amp; live video help</td>
                  </tr>
                  <tr>
                    <td className="p-3 font-semibold">Voice / Audio (Mic)</td>
                    <td className="p-3">Processed transiently · Not sold</td>
                    <td className="p-3">Optional (user-triggered)</td>
                    <td className="p-3">Live AI Voice Call &amp; speech-to-text doubts</td>
                  </tr>
                  <tr>
                    <td className="p-3 font-semibold">App Activity &amp; Notes</td>
                    <td className="p-3">Collected (Firebase Cloud)</td>
                    <td className="p-3">Optional</td>
                    <td className="p-3">Study notes, quiz scores, XP, streaks</td>
                  </tr>
                  <tr>
                    <td className="p-3 font-semibold">Purchase / Payment Proof</td>
                    <td className="p-3">Collected only if user submits upgrade</td>
                    <td className="p-3">Optional</td>
                    <td className="p-3">Membership verification &amp; fraud prevention</td>
                  </tr>
                  <tr>
                    <td className="p-3 font-semibold">Precise Location / Contacts / SMS</td>
                    <td className="p-3 font-semibold text-emerald-600 dark:text-emerald-400">NOT Collected</td>
                    <td className="p-3">—</td>
                    <td className="p-3">Never requested or accessed</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </article>
        )}

        {/* 4. CHILD & STUDENT SAFETY */}
        {section === 'child-safety' && (
          <article className="bg-white dark:bg-[#0f172a] border border-slate-200 dark:border-slate-800 rounded-2xl p-5 sm:p-8 space-y-6 shadow-sm">
            <header className="space-y-2 border-b border-slate-200 dark:border-slate-800 pb-4">
              <h2 className="text-xl sm:text-2xl font-extrabold flex items-center gap-2">
                <Baby className="text-emerald-600 dark:text-emerald-400" size={22} />
                Child &amp; Student Safety (बच्चों व विद्यार्थियों के लिए सुरक्षा व्यवस्था)
              </h2>
              <p className="text-sm text-slate-600 dark:text-slate-300">
                {showEn && 'Our app is designed as a safe, respectful, ad-free learning space for school & competitive exam students.'}
                {showHi && ' यह ऐप स्कूली और प्रतियोगी परीक्षाओं के विद्यार्थियों के लिए सुरक्षित, सम्मानजनक और विज्ञापन-मुक्त पढ़ाई का माध्यम है।'}
              </p>
            </header>

            <ul className="grid grid-cols-1 md:grid-cols-2 gap-3 text-sm">
              <li className="p-4 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                <p className="font-bold mb-1">1. Child-Safe AI Guardrails (सुरक्षित AI उत्तर)</p>
                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  All AI responses strictly avoid abusive, vulgar, violent, adult, or harmful language and gently steer students back to respectful learning.
                </p>
              </li>
              <li className="p-4 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                <p className="font-bold mb-1">2. No Public Social Chat or Strangers (कोई अजनबी चैट नहीं)</p>
                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  Students cannot direct-message strangers or share private phone numbers publicly inside the app, preventing cyberbullying and grooming.
                </p>
              </li>
              <li className="p-4 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                <p className="font-bold mb-1">3. Zero Third-Party Behavioral Ads (कोई विज्ञापन ट्रैकिंग नहीं)</p>
                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  No pop-up ads or third-party ad SDKs tracking minors&apos; browsing or location.
                </p>
              </li>
              <li className="p-4 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                <p className="font-bold mb-1">4. Parental &amp; Teacher Control (अभिभावक नियंत्रण)</p>
                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  Parents can review Camera/Mic permissions anytime in Settings, monitor study history, or permanently delete a student&apos;s account and data.
                </p>
              </li>
            </ul>

            {/* In-App Safety Report Form */}
            <form
              onSubmit={handleSafetyReportSubmit}
              className="p-5 rounded-xl border border-amber-200 dark:border-amber-900/60 bg-amber-50/50 dark:bg-amber-950/20 space-y-3"
            >
              <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <AlertTriangle size={16} className="text-amber-600" />
                Report Unsafe Content / सुरक्षा शिकायत दर्ज करें
              </h3>
              <p className="text-xs text-slate-600 dark:text-slate-300">
                If you ever notice an inappropriate AI reply, harmful content, or child-safety concern, report it directly below. Our team reviews reports within 24 hours.
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <select
                  value={reportCategory}
                  onChange={(e) => setReportCategory(e.target.value)}
                  className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs sm:text-sm"
                >
                  <option>Inappropriate AI Reply</option>
                  <option>Child Safety Concern</option>
                  <option>Incorrect / Misleading Study Fact</option>
                  <option>Harassment or Abuse</option>
                  <option>Copyright / Content Issue</option>
                </select>
                <input
                  type="email"
                  value={reportEmail}
                  onChange={(e) => setReportEmail(e.target.value)}
                  placeholder="Your Email (optional for follow-up)"
                  className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs sm:text-sm"
                />
              </div>
              <textarea
                rows={3}
                required
                value={reportDesc}
                onChange={(e) => setReportDesc(e.target.value)}
                placeholder="Describe what happened so we can fix it immediately..."
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs sm:text-sm"
              />
              {reportResult && (
                <p
                  className={`text-xs font-semibold ${
                    reportResult.ok ? 'text-emerald-700 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'
                  }`}
                >
                  {reportResult.text}
                </p>
              )}
              <button
                type="submit"
                disabled={reportBusy}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-amber-600 hover:bg-amber-700 disabled:opacity-60 text-white text-xs font-bold"
              >
                {reportBusy ? <Loader2 size={14} className="animate-spin" /> : <Send size={14} />}
                Submit Safety Report
              </button>
            </form>
          </article>
        )}

        {/* 5. SUBSCRIPTION & PAYMENT POLICY */}
        {section === 'payment-policy' && (
          <article className="bg-white dark:bg-[#0f172a] border border-slate-200 dark:border-slate-800 rounded-2xl p-5 sm:p-8 space-y-6 shadow-sm">
            <header className="space-y-2 border-b border-slate-200 dark:border-slate-800 pb-4">
              <h2 className="text-xl sm:text-2xl font-extrabold flex items-center gap-2">
                <CreditCard className="text-violet-600 dark:text-violet-400" size={22} />
                Subscription &amp; Payment Policy (सब्सक्रिप्शन व पेमेंट नीति)
              </h2>
            </header>

            <div className="space-y-4 text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
              <section className="space-y-1.5">
                <h3 className="text-base font-bold text-slate-900 dark:text-white">1. Free Plan &amp; Optional Upgrades</h3>
                {showEn && <p>Core learning features (Ask AI, Quiz &amp; Exam Mode, Formula Sheets, Saved Notes) are available on the <strong>Free (₹0)</strong> plan with generous daily limits. Optional <strong>Plus</strong> and <strong>Pro</strong> plans offer higher limits and advanced study tools.</p>}
                {showHi && <p>ऐप की मुख्य पढ़ाई सुविधाएँ <strong>Free (₹0)</strong> प्लान में उपलब्ध हैं। अधिक दैनिक क्रेडिट और एडवांस सुविधाओं के लिए वैकल्पिक <strong>Plus</strong> और <strong>Pro</strong> प्लान दिए गए हैं।</p>}
              </section>

              <section className="space-y-1.5">
                <h3 className="text-base font-bold text-slate-900 dark:text-white">2. No Hidden Auto-Debit / Transparent Validity</h3>
                {showEn && <p>Web membership upgrades have clear fixed validity (Weekly, Monthly, or Yearly) and expire automatically without unexpected hidden auto-charges unless you explicitly renew.</p>}
                {showHi && <p>हर प्लान की अवधि (साप्ताहिक, मासिक, वार्षिक) स्पष्ट होती है। बिना आपकी अनुमति के कोई छिपा हुआ ऑटो-डेबिट नहीं होता।</p>}
              </section>

              <section className="p-4 rounded-xl bg-violet-50 dark:bg-violet-950/30 border border-violet-200 dark:border-violet-900 space-y-1.5">
                <h3 className="text-sm font-bold text-violet-900 dark:text-violet-200">3. Google Play Billing Notice (Android Play Store)</h3>
                <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                  For Android app builds distributed via Google Play Store, digital in-app subscriptions comply with <strong>Google Play&apos;s Payments Policy</strong> (processed via Google Play Billing where applicable). External UPI/QR verification is only offered on the standalone web platform.
                </p>
              </section>

              <section className="space-y-1.5">
                <h3 className="text-base font-bold text-slate-900 dark:text-white">4. Cancellation &amp; Refunds</h3>
                {showEn && <p>If a duplicate payment occurs, a payment fails to activate within 24 hours after valid verification, or you wish to request a refund within 7 days of an unused plan purchase, email <strong>{CONTACT_EMAIL}</strong> with your registered email and payment reference/UTR. Verified refunds are processed within 5–7 business days.</p>}
                {showHi && <p>यदि डबल पेमेंट हो जाए, वेरिफिकेशन के बाद 24 घंटे में प्लान एक्टिव न हो, या अनयूज़्ड प्लान के लिए 7 दिन के भीतर रिफंड चाहिए, तो अपनी रजिस्टर्ड ईमेल व UTR के साथ <strong>{CONTACT_EMAIL}</strong> पर ईमेल करें। सत्यापित रिफंड 5–7 कार्यदिवस में पूरा किया जाता है।</p>}
              </section>
            </div>
          </article>
        )}

        {/* 6. DELETE ACCOUNT (IN-APP + PUBLIC PLAY STORE WEB URL) */}
        {section === 'delete-account' && (
          <article className="bg-white dark:bg-[#0f172a] border border-slate-200 dark:border-slate-800 rounded-2xl p-5 sm:p-8 space-y-6 shadow-sm">
            <header className="space-y-2 border-b border-slate-200 dark:border-slate-800 pb-4">
              <h2 className="text-xl sm:text-2xl font-extrabold text-rose-600 dark:text-rose-400 flex items-center gap-2">
                <Trash2 size={22} />
                Delete Account &amp; Data (अकाउंट और डेटा डिलीट करें)
              </h2>
              <p className="text-sm text-slate-600 dark:text-slate-300">
                {showEn && 'Permanently delete your NIRAJ SmartStudy AI account and personal study data.'}
                {showHi && ' अपना NIRAJ SmartStudy AI अकाउंट और व्यक्तिगत अध्ययन डेटा स्थायी रूप से डिलीट करें।'}
              </p>
            </header>

            {deleteSuccess ? (
              <div className="p-6 rounded-2xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900 text-center space-y-3">
                <CheckCircle2 size={36} className="mx-auto text-emerald-600 dark:text-emerald-400" />
                <h3 className="text-lg font-extrabold text-emerald-900 dark:text-emerald-200">
                  {deleteSuccess.mode === 'request'
                    ? 'Deletion Request Submitted (अनुरोध दर्ज हो गया)'
                    : 'Account & Data Deleted (अकाउंट और डेटा डिलीट हो गया)'}
                </h3>
                <p className="text-sm text-slate-700 dark:text-slate-300 max-w-lg mx-auto">
                  {deleteSuccess.mode === 'google' &&
                    'Your Google login account, personal study notes, quiz results, saved images, AI memories, avatar photo, and local device cache have been permanently removed.'}
                  {deleteSuccess.mode === 'guest' &&
                    'All Guest profile data, local notes, quiz history, and session data on this device have been permanently wiped.'}
                  {deleteSuccess.mode === 'request' &&
                    'Your account deletion request has been logged. Our team will permanently delete any remaining server records within 7 business days and confirm via email.'}
                </p>
                {deleteSuccess.ticketId && (
                  <p className="text-xs font-mono font-bold text-slate-600 dark:text-slate-300">
                    Reference ID: {deleteSuccess.ticketId}
                  </p>
                )}
                <button
                  type="button"
                  onClick={() => navigate('/')}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-slate-900 dark:bg-sky-600 text-white text-sm font-bold"
                >
                  Return to Home
                </button>
              </div>
            ) : (
              <>
                {/* What gets deleted notice */}
                <div className="p-4 rounded-xl bg-rose-50 dark:bg-rose-950/25 border border-rose-200 dark:border-rose-900/60 space-y-2">
                  <p className="text-xs sm:text-sm font-bold text-rose-800 dark:text-rose-300 flex items-center gap-2">
                    <AlertTriangle size={16} />
                    What gets permanently deleted / क्या-क्या स्थायी रूप से डिलीट होगा:
                  </p>
                  <ul className="list-disc pl-5 text-xs text-slate-700 dark:text-slate-300 space-y-1">
                    <li>Your sign-in account (Firebase Authentication record)</li>
                    <li>Personal Study Notes, Quiz Results, Study Tasks, Saved Images &amp; AI Memories</li>
                    <li>Uploaded profile details, avatar image &amp; device cache</li>
                    <li>Note: Anonymized legal payment audit/tax logs (if any) are retained only as required by law and never used for marketing.</li>
                  </ul>
                </div>

                {deleteError && (
                  <div className="p-3.5 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 text-xs sm:text-sm font-semibold text-red-700 dark:text-red-300">
                    {deleteError}
                  </div>
                )}

                {/* Signed-in Google User: Instant Self-Service Deletion */}
                {user ? (
                  <div className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 space-y-4">
                    <div>
                      <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
                        Signed in account
                      </p>
                      <p className="text-sm font-bold text-slate-900 dark:text-white mt-0.5">
                        {user.displayName || 'Student'} ({user.email})
                      </p>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        Reason for deleting (optional)
                      </label>
                      <input
                        type="text"
                        value={deleteReason}
                        onChange={(e) => setDeleteReason(e.target.value)}
                        placeholder="e.g., No longer needed, privacy preference..."
                        className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-rose-700 dark:text-rose-400 mb-1">
                        Type <span className="font-mono px-1.5 py-0.5 rounded bg-rose-100 dark:bg-rose-900/50">DELETE</span> to permanently delete your account:
                      </label>
                      <input
                        type="text"
                        value={confirmText}
                        onChange={(e) => setConfirmText(e.target.value)}
                        placeholder="DELETE"
                        className="w-full sm:w-64 px-3 py-2 rounded-lg border border-rose-300 dark:border-rose-800 bg-white dark:bg-slate-900 text-sm font-mono font-bold uppercase"
                      />
                    </div>
                    <button
                      type="button"
                      disabled={deleting}
                      onClick={() => void handleGoogleAccountDelete()}
                      className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-60 text-white text-sm font-bold transition-colors"
                    >
                      {deleting ? <Loader2 size={16} className="animate-spin" /> : <Trash2 size={16} />}
                      {deleting ? 'Deleting Account...' : 'Permanently Delete My Account'}
                    </button>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {/* Option A: Sign in to delete instantly + Wipe Guest data */}
                    <div className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 space-y-3 flex flex-col justify-between">
                      <div className="space-y-2">
                        <h3 className="text-sm font-bold">Option 1: Instant Deletion (तुरंत डिलीट करें)</h3>
                        <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                          Sign in with your Google account to delete your cloud account &amp; data immediately — or wipe all Guest data stored on this device.
                        </p>
                      </div>
                      <div className="flex flex-col gap-2 pt-2">
                        <button
                          type="button"
                          onClick={async () => {
                            try {
                              await signIn();
                            } catch {
                              // User cancelled
                            }
                          }}
                          className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-slate-900 dark:bg-sky-600 hover:opacity-95 text-white text-xs font-bold"
                        >
                          <LogIn size={14} /> Sign in with Google to Delete
                        </button>
                        <button
                          type="button"
                          onClick={handleGuestDelete}
                          className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-rose-300 dark:border-rose-800 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 text-xs font-bold"
                        >
                          <Trash2 size={14} /> Delete Guest Data on This Device
                        </button>
                      </div>
                    </div>

                    {/* Option B: Public Web Deletion Request (Play Store Required for Logged-Out Users) */}
                    <form
                      onSubmit={handlePublicRequestSubmit}
                      className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 space-y-3"
                    >
                      <h3 className="text-sm font-bold">Option 2: Request Deletion by Email</h3>
                      <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                        If you cannot sign in or have uninstalled the app, submit your registered email below and we will delete your data within 7 business days.
                      </p>
                      <input
                        type="email"
                        required
                        value={requestEmail}
                        onChange={(e) => setRequestEmail(e.target.value)}
                        placeholder="Registered Google Email"
                        className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs sm:text-sm"
                      />
                      <input
                        type="text"
                        value={requestReason}
                        onChange={(e) => setRequestReason(e.target.value)}
                        placeholder="Reason (optional)"
                        className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs sm:text-sm"
                      />
                      <button
                        type="submit"
                        disabled={requestSubmitting}
                        className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-60 text-white text-xs font-bold"
                      >
                        {requestSubmitting ? <Loader2 size={14} className="animate-spin" /> : <Send size={14} />}
                        Submit Account Deletion Request
                      </button>
                    </form>
                  </div>
                )}
              </>
            )}
          </article>
        )}

        {/* Footer links */}
        <footer className="pt-4 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-center gap-x-4 gap-y-2 text-xs text-slate-500 dark:text-slate-400">
          {SECTIONS.map((s) => (
            <Link key={s.id} to={s.path} className="hover:text-sky-600 dark:hover:text-sky-400 font-medium">
              {s.labelEn}
            </Link>
          ))}
          <a href={`mailto:${CONTACT_EMAIL}`} className="hover:text-sky-600 dark:hover:text-sky-400 font-medium">
            {CONTACT_EMAIL}
          </a>
        </footer>
      </main>
    </div>
  );
};
