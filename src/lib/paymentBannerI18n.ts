/**
 * Multi-language translation engine for the pinned Payment Screenshot Verification Banner
 * in NIRAJ SmartStudy AI's Upgrade Plan screen.
 *
 * Provides instant native-script translations for major Indian & global languages,
 * plus automatic cached server translation for any other selected language in the app.
 */

export const CANONICAL_PAYMENT_BANNER_EN =
  'Your payment screenshot has been submitted! Verification is in progress. If your payment details are valid, your upgraded plan will be activated within 24 hours.';

const STATIC_BANNER_TRANSLATIONS: Record<string, string> = {
  english:
    'Your payment screenshot has been submitted! Verification is in progress. If your payment details are valid, your upgraded plan will be activated within 24 hours.',
  hindi:
    'आपका पेमेंट स्क्रीनशॉट सबमिट हो गया है! वेरिफिकेशन जारी है। यदि आपकी पेमेंट जानकारी सही है, तो आपका अपग्रेडेड प्लान 24 घंटे के भीतर एक्टिवेट कर दिया जाएगा।',
  hinglish:
    'Aapka payment screenshot submit ho gaya hai! Verification chal raha hai. Agar aapki payment details sahi hain, toh aapka upgraded plan 24 ghante ke andar activate kar diya jayega.',
  bhojpuri:
    'राउर पेमेंट स्क्रीनशॉट सबमिट हो गइल बा! वेरिफिकेशन चल रहल बा। अगर राउर पेमेंट जानकारी सही बा, त राउर अपग्रेडेड प्लान 24 घंटा के भीतर चालू क दिहल जाई।',
  bengali:
    'আপনার পেমেন্ট স্ক্রিনশট জমা দেওয়া হয়েছে! যাচাইকরণ চলছে। আপনার পেমেন্টের বিবরণ সঠিক হলে, আপনার আপগ্রেড করা প্ল্যানটি ২৪ ঘণ্টার মধ্যে সক্রিয় করা হবে।',
  marathi:
    'तुमचा पेमेंट स्क्रीनशॉट सबमिट केला गेला आहे! पडताळणी सुरू आहे. तुमचे पेमेंट तपशील वैध असल्यास, तुमचा अपग्रेड केलेला प्लॅन २४ तासांच्या आत सक्रिय केला जाईल.',
  telugu:
    'మీ చెల్లింపు స్క్రీన్‌షాట్ సమర్పించబడింది! ధృవీకరణ ప్రక్రియలో ఉంది. మీ చెల్లింపు వివరాలు సరైనవి అయితే, మీ అప్‌గ్రేడ్ చేసిన ప్లాన్ 24 గంటల్లో యాక్టివేట్ చేయబడుతుంది.',
  tamil:
    'உங்கள் கட்டண ஸ்கிரீன்ஷாட் சமர்ப்பிக்கப்பட்டது! சரிபார்ப்பு நடைபெற்று வருகிறது. உங்கள் கட்டண விவரங்கள் சரியாக இருந்தால், உங்கள் மேம்படுத்தப்பட்ட திட்டம் 24 மணி நேரத்திற்குள் செயல்படுத்தப்படும்.',
  gujarati:
    'તમારો પેમેન્ટ સ્ક્રીનશૉટ સબમિટ થઈ ગયો છે! વેરિફિકેશન ચાલુ છે. જો તમારી પેમેન્ટ વિગતો માન્ય હશે, તો તમારો અપગ્રેડેડ પ્લાન 24 કલાકમાં એક્ટિવેટ થઈ જશે.',
  kannada:
    'ನಿಮ್ಮ ಪಾವತಿ ಸ್ಕ್ರೀನ್‌ಶಾಟ್ ಸಲ್ಲಿಸಲಾಗಿದೆ! ಪರಿಶೀಲನೆ ಪ್ರಗತಿಯಲ್ಲಿದೆ. ನಿಮ್ಮ ಪಾವತಿ ವಿವರಗಳು ಮಾನ್ಯವಾಗಿದ್ದರೆ, ನಿಮ್ಮ ಅಪ್‌ಗ್ರೇಡ್ ಮಾಡಿದ ಪ್ಲಾನ್ 24 ಗಂಟೆಗಳ ಒಳಗೆ ಸಕ್ರಿಯಗೊಳಿಸಲಾಗುತ್ತದೆ.',
  malayalam:
    'നിങ്ങളുടെ പേയ്‌മെന്റ് സ്‌ക്രീൻഷോട്ട് സമർപ്പിച്ചു! പരിശോധന പുരോഗമിക്കുകയാണ്. നിങ്ങളുടെ പേയ്‌മെന്റ് വിശദാംശങ്ങൾ സാധുവാണെങ്കിൽ, നിങ്ങളുടെ അപ്‌ഗ്രേഡ് ചെയ്ത പ്ലാൻ 24 മണിക്കൂറിനുള്ളിൽ സജീവമാക്കും.',
  punjabi:
    'ਤੁਹਾਡਾ ਭੁਗਤਾਨ ਸਕ੍ਰੀਨਸ਼ੌਟ ਸਬਮਿਟ ਹੋ ਗਿਆ ਹੈ! ਵੈਰੀਫਿਕੇਸ਼ਨ ਜਾਰੀ ਹੈ। ਜੇਕਰ ਤੁਹਾਡੇ ਭੁਗਤਾਨ ਦੇ ਵੇਰਵੇ ਸਹੀ ਹਨ, ਤਾਂ ਤੁਹਾਡਾ ਅੱਪਗ੍ਰੇਡ ਕੀਤਾ ਪਲਾਨ 24 ਘੰਟਿਆਂ ਦੇ ਅੰਦਰ ਐਕਟੀਵੇਟ ਹੋ ਜਾਵੇਗਾ।',
  urdu:
    'آپ کا پیمنٹ اسکرین شاٹ جمع کر دیا گیا ہے! تصدیق جاری ہے۔ اگر آپ کی ادائیگی کی تفصیلات درست ہیں تو آپ کا اپ گریڈ شدہ پلان 24 گھنٹوں کے اندر فعال کر دیا جائے گا۔',
  odia:
    'ଆପଣଙ୍କ ପେମେଣ୍ଟ ସ୍କ୍ରିନସଟ୍ ଦାଖଲ ହୋଇସାରିଛି! ଯାଞ୍ଚ ପ୍ରକ୍ରିୟା ଚାଲିଛି। ଯଦି ଆପଣଙ୍କ ପେମେଣ୍ଟ ବିବରଣୀ ସଠିକ୍ ଥାଏ, ତେବେ ୨୪ ଘଣ୍ଟା ମଧ୍ୟରେ ଆପଣଙ୍କ ଅପଗ୍ରେଡ୍ ପ୍ଲାନ୍ ସକ୍ରିୟ ହୋଇଯିବ।',
  assamese:
    'আপোনাৰ পেমেণ্ট স্ক্ৰীণশ্বট দাখিল কৰা হৈছে! পৰীক্ষণ চলি আছে। যদি আপোনাৰ পেমেণ্টৰ বিৱৰণ সঠিক হয়, তেন্তে ২৪ ঘণ্টাৰ ভিতৰত আপোনাৰ আপগ্ৰেড কৰা প্লেন সক্ৰিয় কৰা হ’ব।',
  nepali:
    'तपाईंको भुक्तानी स्क्रिनसट पेश गरिएको छ! प्रमाणीकरण प्रक्रिया जारी छ। यदि तपाईंको भुक्तानी विवरण सही छ भने, तपाईंको अपग्रेड गरिएको प्लान २४ घण्टा भित्र सक्रिय हुनेछ।',
  sanskrit:
    'भवतः भुगतान-चित्रं प्रेषितम् अस्ति! सत्यापनं प्रचलति। यदि भवतः भुगतान-विवरणं सत्यम् अस्ति, तर्हि भवतः उन्नत-योजना २४ होराभ्यन्तरे सक्रिया भविष्यति।',
  spanish:
    '¡Tu captura de pantalla de pago ha sido enviada! La verificación está en curso. Si los detalles de tu pago son válidos, tu plan actualizado se activará en un plazo de 24 horas.',
  french:
    'Votre capture d’écran de paiement a été envoyée ! La vérification est en cours. Si vos informations de paiement sont valides, votre forfait mis à niveau sera activé sous 24 heures.',
  german:
    'Dein Zahlungs-Screenshot wurde eingereicht! Die Überprüfung läuft. Wenn deine Zahlungsdaten gültig sind, wird dein Upgrade-Tarif innerhalb von 24 Stunden aktiviert.',
  arabic:
    'تم إرسال لقطة شاشة الدفع الخاصة بك! جارٍ التحقق حاليًا. إذا كانت تفاصيل الدفع صحيحة، فسيتم تفعيل خطتك المُرقّاة خلال 24 ساعة.',
  russian:
    'Ваш скриншот оплаты отправлен! Идёт проверка. Если данные оплаты верны, ваш обновлённый тариф будет активирован в течение 24 часов.',
  japanese:
    'お支払いスクリーンショットが送信されました！現在確認中です。お支払い情報が有効な場合、アップグレードされたプランは24時間以内に有効化されます。',
  korean:
    '결제 스크린샷이 제출되었습니다! 확인이 진행 중입니다. 결제 정보가 유효하면 업그레이드된 플랜이 24시간 이내에 활성화됩니다.',
  portuguese:
    'Seu comprovante de pagamento foi enviado! A verificação está em andamento. Se os dados do pagamento forem válidos, seu plano atualizado será ativado em até 24 horas.',
  chinese:
    '您的付款截图已提交！正在核验中。如果您的付款信息有效，您的升级方案将在24小时内激活。',
};

const CACHE_KEY_PREFIX = 'niraj_pay_banner_i18n_v1_';

function normalizeLangKey(lang: string): string {
  const lower = String(lang || 'english').trim().toLowerCase();
  if (lower.startsWith('hindi') || lower === 'hi') return 'hindi';
  if (lower.startsWith('hinglish')) return 'hinglish';
  if (lower.startsWith('english') || lower === 'en') return 'english';
  if (lower.startsWith('bengali') || lower.startsWith('bangla') || lower === 'bn') return 'bengali';
  if (lower.startsWith('marathi') || lower === 'mr') return 'marathi';
  if (lower.startsWith('telugu') || lower === 'te') return 'telugu';
  if (lower.startsWith('tamil') || lower === 'ta') return 'tamil';
  if (lower.startsWith('gujarati') || lower === 'gu') return 'gujarati';
  if (lower.startsWith('kannada') || lower === 'kn') return 'kannada';
  if (lower.startsWith('malayalam') || lower === 'ml') return 'malayalam';
  if (lower.startsWith('punjabi') || lower === 'pa') return 'punjabi';
  if (lower.startsWith('urdu') || lower === 'ur') return 'urdu';
  if (lower.startsWith('odia') || lower.startsWith('oriya') || lower === 'or') return 'odia';
  if (lower.startsWith('assamese') || lower === 'as') return 'assamese';
  if (lower.startsWith('bhojpuri')) return 'bhojpuri';
  if (lower.startsWith('nepali') || lower === 'ne') return 'nepali';
  if (lower.startsWith('sanskrit') || lower === 'sa') return 'sanskrit';
  if (lower.startsWith('spanish') || lower === 'es') return 'spanish';
  if (lower.startsWith('french') || lower === 'fr') return 'french';
  if (lower.startsWith('german') || lower === 'de') return 'german';
  if (lower.startsWith('arabic') || lower === 'ar') return 'arabic';
  if (lower.startsWith('russian') || lower === 'ru') return 'russian';
  if (lower.startsWith('japanese') || lower === 'ja') return 'japanese';
  if (lower.startsWith('korean') || lower === 'ko') return 'korean';
  if (lower.startsWith('portuguese') || lower === 'pt') return 'portuguese';
  if (lower.startsWith('chinese') || lower.startsWith('mandarin') || lower === 'zh') return 'chinese';
  return lower;
}

export function getInstantPaymentBannerText(languageName: string): string | null {
  const key = normalizeLangKey(languageName);
  if (STATIC_BANNER_TRANSLATIONS[key]) {
    return STATIC_BANNER_TRANSLATIONS[key];
  }
  try {
    const cached = localStorage.getItem(CACHE_KEY_PREFIX + key);
    if (cached && cached.trim()) return cached.trim();
  } catch {
    // Ignore storage errors
  }
  return null;
}

export async function resolvePaymentBannerText(languageName: string): Promise<string> {
  const cleanLang = String(languageName || 'English').trim() || 'English';
  const instant = getInstantPaymentBannerText(cleanLang);
  if (instant) return instant;

  try {
    const resp = await fetch('/api/translate-payment-banner', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ targetLanguage: cleanLang }),
    });
    if (resp.ok) {
      const data = await resp.json().catch(() => ({}));
      const translated = typeof data?.text === 'string' ? data.text.trim() : '';
      if (translated) {
        try {
          localStorage.setItem(CACHE_KEY_PREFIX + normalizeLangKey(cleanLang), translated);
        } catch {
          // Ignore storage quota errors
        }
        return translated;
      }
    }
  } catch {
    // Fallback to English if offline
  }

  return CANONICAL_PAYMENT_BANNER_EN;
}
