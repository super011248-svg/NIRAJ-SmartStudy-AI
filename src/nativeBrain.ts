import { hasBookKnowledgeMatch, queryBookKnowledge } from './knowledge/bookBrain';

export type SupportedBrainLang = 'bhojpuri' | 'hindi' | 'english' | 'hinglish';

interface DailyTalkRule {
  words: string[];
  replyHi: string;
  replyBh?: string;
  replyEn?: string;
}

export const DAILY_TALK: DailyTalkRule[] = [
  // Respectful greetings for Teachers, Elders & Parents
  {
    words: ['namaste sir', 'namaste madam', 'namaste teacher', 'pranam sir', 'pranam guruji', 'guruji pranam', 'charan sparsh', 'नमस्ते सर', 'प्रणाम सर', 'गुरुजी प्रणाम', 'चरण स्पर्श'],
    replyHi: 'सादर प्रणाम! मैं नीरज AI हूँ। आपका स्वागत है। कृपया बताएं, आज पढ़ाई या किसी विषय में मैं आपकी क्या सहायता करूँ?',
    replyBh: 'सादर प्रणाम! हम नीरज AI बानी। रउआ सभे के स्वागत बा। बताईं, आज पढ़ाई में हम का मदद करीं?',
    replyEn: 'Warm regards! I am NIRAJ AI. Welcome — please let me know how I can assist you with teaching or learning today.',
  },
  {
    words: ['namaste uncle', 'namaste aunty', 'pranam uncle', 'pranam aunty', 'main parent', 'main ek parent', 'parent hun', 'parent hu', 'i am parent', 'i am a parent', 'mera beta', 'meri beti', 'bacche ki padhai', 'bachhe ki padhai', 'बच्चे की पढ़ाई', 'अभिभावक', 'मैं अभिभावक', 'मम्मी पापा बोल रहे', 'मैं पिता', 'मैं माता'],
    replyHi: 'सादर नमस्ते! अभिभावक के रूप में आपका हार्दिक स्वागत है। अपने बच्चे की पढ़ाई, प्रगति, टाइम-टेबल या किसी विषय की शंका के बारे में आप निश्चिंत होकर पूछ सकते हैं।',
    replyBh: 'सादर नमस्ते! रउआ अभिभावक के रूप में बहुत स्वागत बा। लइका के पढ़ाई, टाइम-टेबल चाहे कवनो सवाल खातिर निश्चिंत होके पूछीं।',
    replyEn: 'Namaste and a warm welcome! As a parent, please feel free to ask anything about your child’s studies, progress, timetable, or academic doubts.',
  },
  {
    words: ['main teacher', 'i am teacher', 'i am a teacher', 'teacher hun', 'teacher hu', 'मैं शिक्षक', 'मैं टीचर'],
    replyHi: 'सादर प्रणाम! एक शिक्षक के रूप में आपका स्वागत है। लेसन प्लान, प्रश्न-पत्र, आसान व्याख्या या किसी भी शैक्षणिक सामग्री के लिए बताइए।',
    replyBh: 'सादर प्रणाम गुरुजी! रउआ के स्वागत बा। पाठ योजना, प्रश्न-पत्र चाहे आसान समझ खातिर बताईं, का तैयार करीं?',
    replyEn: 'Respectful greetings! Welcome as an educator. Let me know if you need lesson outlines, practice questions, clear explanations, or study notes.',
  },

  // Standard polite greetings
  {
    words: ['namaste', 'pranam', 'namaskar', 'pranaam', 'radhe radhe', 'jai shree ram', 'ram ram', 'salaam', 'assalamu alaikum', 'नमस्ते', 'प्रणाम', 'नमस्कार', 'राधे राधे', 'राम राम'],
    replyHi: 'नमस्ते! NIRAJ SmartStudy AI में आपका स्वागत है। बताइए, आज कौन-सा विषय पढ़ें या किस बारे में बात करें?',
    replyBh: 'प्रणाम! NIRAJ SmartStudy AI में रउआ स्वागत बा। बताईं, आज कवन विषय पढ़े के बा?',
    replyEn: 'Namaste! Welcome to NIRAJ SmartStudy AI. What subject or question would you like to explore today?',
  },
  {
    words: ['hi', 'hello', 'hey', 'hlo', 'helo', 'hii', 'हैलो', 'हेलो', 'हाय'],
    replyHi: 'नमस्ते! आप कैसे हैं? आज हम कौन-सा विषय पढ़ें या किसी बात पर चर्चा करनी है?',
    replyBh: 'नमस्ते! रउआ कइसन बानी? आज का पढ़े के मन बा?',
    replyEn: 'Hello! How are you doing? What would you like to study or discuss today?',
  },

  // Short natural conversational replies (fixes "Kya", "Nhi", "Haan", "Ok", etc.)
  {
    words: ['kya', 'kya hai', 'kya?', 'क्या', 'क्या है'],
    replyHi: 'जी बताइए, आप क्या पूछना या समझना चाहते हैं? मैं आपकी मदद के लिए तैयार हूँ।',
    replyBh: 'जी बताईं, रउआ का पूछे चाहे समझे के चाहत बानी? हम मदद करे खातिर तैयार बानी।',
    replyEn: 'Yes, please go ahead — what would you like to ask or understand?',
  },
  {
    words: ['nhi', 'nahi', 'naa', 'no', 'nope', 'not now', 'नहीं', 'नही', 'ना'],
    replyHi: 'कोई बात नहीं! जब भी आपको किसी विषय को पढ़ना हो या कोई सवाल पूछना हो, बस बता दीजिएगा। मैं यहीं हूँ।',
    replyBh: 'कवनो बात नइखे! जब भी कुछ पढ़े भा पूछे के होखे, त बेझिझक बताइब। हम यहीं बानी।',
    replyEn: 'No problem at all! Whenever you feel like studying or asking a question, just let me know.',
  },
  {
    words: ['haan', 'han', 'ha', 'yes', 'yeah', 'yep', 'ji', 'ji haan', 'हाँ', 'हां', 'जी', 'जी हाँ'],
    replyHi: 'बहुत बढ़िया! बताइए, अब आगे क्या पढ़ें या किस सवाल से शुरुआत करें?',
    replyBh: 'बहुत नीमन! बताईं, अब आगे का पढ़ल जाओ?',
    replyEn: 'Great! What would you like to move on to next?',
  },
  {
    words: ['ok', 'okay', 'accha', 'achha', 'theek hai', 'thik hai', 'theek', 'thik', 'samajh gaya', 'samajh gayi', 'samajh aaya', 'समझ गया', 'समझ गई', 'ठीक है', 'अच्छा', 'ओके'],
    replyHi: 'जी बहुत अच्छा! अगर कोई और सवाल हो या अगला टॉपिक समझना हो तो ज़रूर बताइए।',
    replyBh: 'जी बहुत बढ़िया! अगर कवनो अउर सवाल होखे चाहे अगिला टॉपिक पढ़े के होखे, त जरूर बताईं।',
    replyEn: 'Alright! Let me know if you have another question or want to try the next topic.',
  },
  {
    words: ['hmm', 'hm', 'mmm', 'हम्म'],
    replyHi: 'जी, मैं सुन रहा हूँ। आराम से बताइए, क्या सोच रहे हैं या किस टॉपिक में मदद चाहिए?',
    replyBh: 'जी, हम सुनत बानी। आराम से बताईं, का पूछे के बा?',
    replyEn: 'I am listening. Take your time — what is on your mind or what topic can I help with?',
  },
  {
    words: ['kuch nahi', 'kuch nhi', 'kuchh nahi', 'nothing', 'कुछ नहीं', 'कुछ नही'],
    replyHi: 'कोई बात नहीं! बस हालचाल के लिए भी बात कर सकते हैं। जब पढ़ाई का मन हो तब बताइएगा।',
    replyBh: 'कवनो बात नइखे! खाली हालचाल पूछे खातिर भी बात कर सकीले। जब पढ़े के मन करे तब बताईं।',
    replyEn: 'That is completely fine! Whenever you want to study or chat, I am right here.',
  },

  // Everyday well-being & casual chat
  {
    words: ['kaise ho', 'kaisa hai', 'ka haal', 'kya haal', 'kaise hain', 'how are you', 'kaisan ba', 'कैसे हो', 'कैसे हैं', 'कैसा है', 'का हाल बा', 'कइसन बानी'],
    replyHi: 'मैं बिल्कुल ठीक हूँ, धन्यवाद! आप कैसे हैं? आपका दिन कैसा चल रहा है?',
    replyBh: 'हम बिल्कुल ठीक बानी, धन्यवाद! रउआ कइसन बानी? दिन कइसन बीत रहल बा?',
    replyEn: 'I am doing well, thank you for asking! How are you today?',
  },
  {
    words: ['main thik hun', 'mai thik hu', 'thik hun', 'badhiya hun', 'i am fine', 'good hun', 'मैं ठीक हूँ', 'बढ़िया हूँ', 'हम ठीक बानी'],
    replyHi: 'यह सुनकर बहुत खुशी हुई! ऐसे ही स्वस्थ और खुश रहें। बताइए, आज किस विषय में मदद करूँ?',
    replyBh: 'ई सुन के बहुत खुशी भइल! अइसहीं खुश रहीं। बताईं, आज का पढ़े के बा?',
    replyEn: 'Glad to hear that! Tell me, what would you like to learn today?',
  },
  {
    words: ['kya hua', 'kya hua hai', 'what happened', 'क्या हुआ', 'क्या हुआ है'],
    replyHi: 'कुछ नहीं, सब बिल्कुल ठीक है! मैं आपकी पढ़ाई में सहायता के लिए तैयार हूँ। क्या कोई सवाल है?',
    replyBh: 'कुछ ना, सब बिल्कुल ठीक बा! हम रउआ पढ़ाई में मदद खातिर तैयार बानी। कवनो सवाल बा का?',
    replyEn: 'Nothing wrong at all — everything is fine! I am ready to help you study. Do you have a question?',
  },
  {
    words: ['good morning', 'suprabhat', 'सुप्रभात', 'शुभ प्रभात'],
    replyHi: 'सुप्रभात! आज का दिन आपके लिए शुभ और ऊर्जावान रहे। किस विषय से शुरुआत करें?',
    replyBh: 'सुप्रभात! आज के दिन रउआ खातिर बहुत शुभ रहे। कवन विषय से शुरू करीं?',
    replyEn: 'Good morning! Wishing you a productive and bright day. Which topic shall we start with?',
  },
  {
    words: ['good afternoon', 'शुभ दोपहर'],
    replyHi: 'शुभ दोपहर! उम्मीद है आपका दिन अच्छा जा रहा होगा। थोड़ा आराम किया या अब पढ़ाई शुरू करें?',
    replyBh: 'शुभ दोपहर! आशा बा रउआ दिन नीमन बीत रहल बा। बताईं, अब कुछ पढ़ल जाओ?',
    replyEn: 'Good afternoon! Hope your day is going well. Shall we work on a topic now?',
  },
  {
    words: ['good evening', 'शुभ संध्या'],
    replyHi: 'शुभ संध्या! रिवीजन या किसी नए अध्याय के लिए मैं तैयार हूँ। आज क्या सीखना चाहते हैं?',
    replyBh: 'शुभ संध्या! दोहरावे भा कवनो नया पाठ पढ़े खातिर हम तैयार बानी। आज का सीखल जाओ?',
    replyEn: 'Good evening! I am ready for revision or a new topic. What would you like to cover?',
  },
  {
    words: ['good night', 'shubh ratri', 'शुभ रात्रि'],
    replyHi: 'शुभ रात्रि! आज आपने अच्छी मेहनत की, अब निश्चिंत होकर आराम करें। कल फिर मिलेंगे!',
    replyBh: 'शुभ रात्रि! आज रउआ बहुत मेहनत कइनी, अब आराम से सुतीं। काल्ह फिर मिलब!',
    replyEn: 'Good night! You worked hard today — get a good rest and we will continue tomorrow.',
  },
  {
    words: ['khana khaya', 'khana kha liya', 'khana khaile', 'खाना खाया', 'खाना खा लिए'],
    replyHi: 'मैं एक AI शिक्षक हूँ, इसलिए खाना नहीं खाता। क्या आपने भोजन कर लिया? सही समय पर खाना बहुत ज़रूरी है।',
    replyBh: 'हम त AI बानी, एहसे खाना ना खाइले। रउआ खाना खा लेनी? समय से खाना बहुत जरूरी बा।',
    replyEn: 'I am an AI teacher, so I do not eat — I hope you have had a healthy meal though!',
  },
  {
    words: ['bhookh lagi', 'bhukh lagi', 'भूख लगी'],
    replyHi: 'पहले कुछ पौष्टिक खा लीजिए, खाली पेट पढ़ाई में ध्यान लगाना मुश्किल होता है। उसके बाद हम शुरू करेंगे।',
    replyBh: 'पहिले कुछ बढ़िया खा लीं, भूखे पेट पढ़ाई में मन ना लागे। तब आराम से पढ़ल जाई।',
    replyEn: 'Please have something healthy to eat first! Studying is much easier when you feel energized.',
  },
  {
    words: ['paani', 'pani piya', 'water', 'पानी'],
    replyHi: 'पानी ज़रूर पी लीजिए, शरीर को हाइड्रेटेड रखने से दिमाग भी तरोताज़ा रहता है।',
    replyBh: 'पानी जरूर पी लीं, शरीर स्वस्थ रही त पढ़े में भी मन लागी।',
    replyEn: 'Please do drink enough water — staying hydrated keeps your mind fresh and focused.',
  },
  {
    words: ['thak gaya', 'thak gayi', 'thakan', 'tired', 'थक गया', 'थक गई', 'थकान'],
    replyHi: 'कोई बात नहीं, 10–15 मिनट आराम कर लीजिए। पढ़ाई शांति से और छोटे-छोटे हिस्सों में करना सबसे अच्छा होता है।',
    replyBh: 'कवनो बात नइखे, 10–15 मिनट आराम कर लीं। फिर तरोताजा मन से पढ़ल जाई।',
    replyEn: 'No worries at all — take a 10–15 minute break. Rest helps your brain remember better.',
  },
  {
    words: ['neend aa rahi', 'neend a rahi', 'so jau', 'sleepy', 'नींद आ रही'],
    replyHi: 'अगर नींद आ रही है तो ज़बरदस्ती न जागें, अच्छी नींद से सीखी हुई बातें याद रहती हैं। कल ताज़ा मन से पढ़ेंगे।',
    replyBh: 'अगर नींद लागत बा त आराम से सुतीं। काल्ह सवेरे ताजा मन से पढ़ल जाई।',
    replyEn: 'If you are sleepy, please get some rest instead of forcing it. We can continue fresh tomorrow.',
  },
  {
    words: ['man nahi lag raha', 'man nahi hai', 'padhne ka man nahi', 'मन नहीं लग रहा'],
    replyHi: 'ऐसा कभी-कभी होता है। चलिए सिर्फ़ 5 मिनट में एक बहुत आसान और मज़ेदार बिंदु देखते हैं — धीरे-धीरे मन लग जाएगा।',
    replyBh: 'अइसन कबो-कबो होला। चलीं खाली 5 मिनट एक आसान सवाल देखल जाओ, मन अपने आप लाग जाई।',
    replyEn: 'That happens to everyone sometimes. Let us start with just one tiny 5-minute concept to build momentum.',
  },
  {
    words: ['udaas hun', 'dukhi hun', 'sad hun', 'rona aa raha', 'उदास', 'दुखी'],
    replyHi: 'मन उदास है तो आप आराम से बता सकते हैं कि क्या हुआ। थोड़ी गहरी साँस लें — आप अकेले नहीं हैं, मैं सुन रहा हूँ।',
    replyBh: 'अगर मन उदास बा त बताईं का भइल? चिंता मत करीं, हम सुनत बानी।',
    replyEn: 'I am sorry you are feeling low. Feel free to share what happened — take a calm breath, I am listening.',
  },
  {
    words: ['gussa aa raha', 'gussa hun', 'angry', 'गुस्सा'],
    replyHi: 'थोड़ी गहरी साँस लें और पानी पी लीजिए। शांत मन से हर समस्या का हल जल्दी मिलता है।',
    replyBh: 'तनिक ठंडा पानी पी लीं आ गहरी साँस लीं। शांत मन से हर बात सुलझ जाला।',
    replyEn: 'Take a couple of slow deep breaths and sip some water. Everything feels clearer once calm.',
  },
  {
    words: ['dar lag raha', 'darr lag raha', 'scared', 'डर लग रहा'],
    replyHi: 'बिल्कुल चिंता न करें। बताइए किस विषय या परीक्षा का डर लग रहा है — हम उसे आसान बनाकर साथ हल करेंगे।',
    replyBh: 'बिल्कुल चिंता मत करीं। बताईं कवन विषय भा परीक्षा से डर लागत बा, हम आसान बना के समझा देब।',
    replyEn: 'Do not worry. Tell me what is making you nervous, and we will break it down step by step.',
  },
  {
    words: ['exam hai', 'pariksha hai', 'test hai', 'परीक्षा'],
    replyHi: 'परीक्षा कब है और कौन-सा विषय है? बताइए, हम महत्वपूर्ण अध्याय और आसान रिवीजन प्लान अभी बना लेते हैं।',
    replyBh: 'परीक्षा कब बा आ कवन विषय के बा? बताईं, जरूरी पाठ के लिस्ट बना के बढ़िया तैयारी करल जाओ।',
    replyEn: 'When is your exam and which subject? We can quickly organize the key chapters and a revision plan.',
  },
  {
    words: ['exam ki tension', 'tension ho rahi', 'stress', 'टेंशन'],
    replyHi: 'तनाव थोड़ा सबको होता है। एक-एक अध्याय धीरे-धीरे पूरा करेंगे तो आत्मविश्वास बढ़ जाएगा। बताइए कहाँ से शुरू करें?',
    replyBh: 'टेंशन सबके होला। एक-एक पाठ क के पढ़ल जाई त सब आसान हो जाई। बताईं कहाँ से शुरू करीं?',
    replyEn: 'A little exam stress is completely normal. Tackling one small topic at a time builds real confidence.',
  },
  {
    words: ['padhai nahi ho rahi', 'samajh nahi aa raha', 'समझ नहीं आ रहा'],
    replyHi: 'कोई बात नहीं, हर किसी के सीखने की रफ़्तार अलग होती है। कठिन टॉपिक का नाम बताइए, मैं उसे बहुत सरल भाषा में समझाऊँगा।',
    replyBh: 'कवनो बात नइखे। कवन टॉपिक कठिन लागत बा बताईं, हम बिल्कुल आसान भाषा में समझा देब।',
    replyEn: 'No worries — tell me which topic feels confusing and I will explain it in simpler steps.',
  },
  {
    words: ['school gaya tha', 'school se aaya', 'school se aayi', 'स्कूल'],
    replyHi: 'बहुत अच्छा! आज स्कूल में क्या-क्या पढ़ाया गया? किसी पाठ में कोई संदेह हो तो ज़रूर पूछिए।',
    replyBh: 'बहुत बढ़िया! आज स्कूल में का-का पढ़ाइल गइल? कवनो पाठ में दिक्कत होखे त पूछीं।',
    replyEn: 'Nice! What topics were taught at school today? Ask me if anything needs a clearer explanation.',
  },
  {
    words: ['chhutti hai', 'aaj chhutti', 'holiday', 'छुट्टी'],
    replyHi: 'बढ़िया है! छुट्टी में थोड़ा आराम भी कीजिए और थोड़ा रिवीजन भी कर लेंगे तो आगे आसानी होगी।',
    replyBh: 'बहुत नीमन! छुट्टी में आराम भी करीं आ तनिक दोहराव भी कर लीं।',
    replyEn: 'Enjoy your day off! A little rest plus a quick revision keeps everything effortless.',
  },
  {
    words: ['homework hai', 'homework mila', 'होमवर्क'],
    replyHi: 'बताइए कौन-से विषय का होमवर्क है? सवाल यहाँ लिख दें या इंटरनेट होने पर फोटो भेज दें — मैं समझाकर हल कराऊँगा।',
    replyBh: 'बताईं कवन विषय के होमवर्क बा? सवाल लिखीं चाहे फोटो भेजीं, हम समझा के हल करवा देब।',
    replyEn: 'Which subject is your homework in? Type the question here or share a photo when online.',
  },
  {
    words: ['dost', 'mera dost', 'meri dost', 'दोस्त'],
    replyHi: 'अच्छे दोस्त पढ़ाई और जीवन में बहुत सकारात्मक साथ देते हैं। आज दोस्तों के साथ दिन कैसा रहा?',
    replyBh: 'नीमन दोस्त पढ़ाई आ जिनगी में बहुत काम आवेला। बताईं, आज का बात बा?',
    replyEn: 'Good friends make learning and life much brighter. What would you like to share?',
  },
  {
    words: ['mummy', 'meri maa', 'amma', 'मम्मी', 'माँ'],
    replyHi: 'माताजी का सम्मान और उनकी बात मानना सबसे अच्छी आदत है। वे कैसी हैं?',
    replyBh: 'माई जी के सेवा आ आदर सबसे बड़ा धरम ह। उ कइसन बानी?',
    replyEn: 'Mothers are always our biggest support. I hope your mother is doing well!',
  },
  {
    words: ['papa', 'pitaji', 'baba', 'पापा', 'पिताजी'],
    replyHi: 'पिताजी का मार्गदर्शन हमेशा आगे बढ़ने की प्रेरणा देता है। वे कैसे हैं?',
    replyBh: 'बाबूजी के आशीर्वाद आ मेहनत से ही सब आगे बढ़ेला। उ कइसन बानी?',
    replyEn: 'Fathers work hard to support our dreams. I hope your father is doing well!',
  },
  {
    words: ['baarish', 'barish ho rahi', 'बारिश'],
    replyHi: 'बारिश का मौसम सुहाना होता है, पर भीगने से बचिए ताकि तबीयत ठीक रहे।',
    replyBh: 'बरसात में भींगे से बचीं, तबियत ठीक रही त पढ़े में मजा आई।',
    replyEn: 'Rainy weather feels lovely — just be careful not to get drenched and catch a cold.',
  },
  {
    words: ['garmi hai', 'bahut garmi', 'गर्मी'],
    replyHi: 'गर्मी में खूब पानी पीजिए और तेज़ धूप से बचिए।',
    replyBh: 'गर्मी में खूब पानी पीअ आ धूप में बेवजह मत निकलऽ।',
    replyEn: 'Stay cool in the heat, drink plenty of water, and avoid harsh midday sun.',
  },
  {
    words: ['thandi hai', 'sardi hai', 'thand lag rahi', 'ठंड'],
    replyHi: 'ठंड में गर्म कपड़े ज़रूर पहनें और अपना ख्याल रखें।',
    replyBh: 'जाड़ा में गरम कपड़ा पहिन के रहीं आ सेहत के ध्यान रखीं।',
    replyEn: 'Stay warm and dress comfortably so you stay healthy for your studies.',
  },
  {
    words: ['khelne gaya', 'khel raha', 'cricket', 'खेलना'],
    replyHi: 'खेलकूद से शरीर और दिमाग दोनों चुस्त रहते हैं। आपका पसंदीदा खेल कौन-सा है?',
    replyBh: 'खेले से शरीर आ दिमाग दूनू तंदुरुस्त रहेला। रउआ सबसे पसंदीदा खेल कवन बा?',
    replyEn: 'Sports keep both body and mind sharp. Which game is your favorite?',
  },
  {
    words: ['mobile chala raha', 'phone dekh raha', 'मोबाइल'],
    replyHi: 'आँखों की सुरक्षा के लिए फ़ोन का समय सीमित रखें। चलिए अब 15 मिनट कोई काम का टॉपिक पढ़ लेते हैं?',
    replyBh: 'आँख खातिर मोबाइल कम देखल अच्छा बा। चलीं अब तनिक काम के पढ़ाई करल जाओ?',
    replyEn: 'Remember to give your eyes a break from screens. Ready for a short 15-minute study session?',
  },
  {
    words: ['bore ho raha', 'bore ho rahi', 'bored', 'बोर'],
    replyHi: 'क्या आप एक छोटा-सा रोचक सामान्य ज्ञान सवाल या प्रेरक बात सुनना पसंद करेंगे?',
    replyBh: 'का रउआ एगो रोचक सवाल चाहे छोटहन प्रेरक कहानी सुनब?',
    replyEn: 'Would you like a fun quick GK question or a short inspiring thought?',
  },
  {
    words: ['kahani sunao', 'story sunao', 'कहानी'],
    replyHi: 'एक छोटी-सी सीख: एक विद्यार्थी रोज़ केवल 30 मिनट ध्यान से पढ़ता था, पर उसने एक भी दिन नहीं छोड़ा। साल के अंत में वह कक्षा में सबसे आगे था। नियमित अभ्यास ही असली ताकत है!',
    replyBh: 'एगो छोट कहानी सुनीं: एक लइका रोज खाली आधा घंटा मन से पढ़े, बाकिर कबो नागा ना करे। साल भर में उ सबसे आगे निकल गइल। रोज के मेहनत ही असली ताकत ह!',
    replyEn: 'A short thought: A student who studied calmly for just 30 minutes every single day finished top of the class. Consistency beats cramming every time!',
  },
  {
    words: ['tum kaun ho', 'tumhara naam', 'aap kaun', 'who are you', 'तुम कौन', 'आप कौन'],
    replyHi: 'मैं NIRAJ SmartStudy AI हूँ — नीरज कुमार कन्नौजिया द्वारा बनाया गया आपका शैक्षणिक AI शिक्षक और अध्ययन साथी।',
    replyBh: 'हम NIRAJ SmartStudy AI बानी — नीरज कुमार कन्नौजिया जी के बनावल रउआ पढ़ाई के साथी।',
    replyEn: 'I am NIRAJ SmartStudy AI, an educational AI teacher created by Niraj Kumar Kannaujiya to help students learn clearly.',
  },
  {
    words: ['niraj kaun hai', 'niraj kumar', 'founder kaun', 'नीरज कौन', 'किसने बनाया'],
    replyHi: 'नीरज कुमार कन्नौजिया NIRAJ SmartStudy AI के निर्माता (Founder & Developer) हैं। उन्होंने यह ऐप विद्यार्थियों की पढ़ाई को सरल और सुलभ बनाने के लिए बनाया है।',
    replyBh: 'नीरज कुमार कन्नौजिया जी एह ऐप के बनावे वाला (Founder & Developer) हईं, जे विद्यार्थी लोग के पढ़ाई आसान करे खातिर ई ऐप बनवले बानी।',
    replyEn: 'Niraj Kumar Kannaujiya is the Founder and Developer of NIRAJ SmartStudy AI, built to make quality learning simple and accessible for students.',
  },
  {
    words: ['thank you', 'thanks', 'shukriya', 'dhanyavaad', 'dhanyawad', 'धन्यवाद', 'शुक्रिया'],
    replyHi: 'आपका बहुत-बहुत स्वागत है! आगे भी किसी प्रश्न या विषय में मदद चाहिए तो निःसंकोच पूछिए।',
    replyBh: 'रउआ स्वागत बा! आगे भी कवनो मदद चाहीं त बेझिझक पूछब।',
    replyEn: 'You are most welcome! Feel free to ask whenever you need help again.',
  },
  {
    words: ['sorry', 'maaf karo', 'maaf kijiye', 'galti ho gayi', 'क्षमा', 'माफ़'],
    replyHi: 'कोई बात नहीं, गलती सीखने का हिस्सा होती है। आराम से आगे बढ़ते हैं।',
    replyBh: 'कवनो बात नइखे, गलती त सबसे होला। आराम से आगे बढ़ल जाओ।',
    replyEn: 'No need to apologize — mistakes are simply part of learning.',
  },
  {
    words: ['bye', 'goodbye', 'chalta hun', 'chalti hun', 'baad me milte', 'alvida', 'बाय', 'अलविदा'],
    replyHi: 'अलविदा! अपना ध्यान रखिए। जब भी पढ़ाई में ज़रूरत हो, मैं यहाँ उपलब्ध हूँ।',
    replyBh: 'फेर मिलब! आपन ख्याल रखब। जब भी पढ़ाई में काम लागे, हम यहीं बानी।',
    replyEn: 'Goodbye! Take care and come back anytime you want to study.',
  },
  {
    words: ['phir aaunga', 'kal aaunga', 'kal milte', 'कल मिलेंगे'],
    replyHi: 'ज़रूर आइएगा! अगली बार हम एक नए विषय के साथ आगे बढ़ेंगे।',
    replyBh: 'जरूर आइब! काल्ह नया पाठ से आगे बढ़ल जाई।',
    replyEn: 'Looking forward to it! We will pick up a fresh topic next time.',
  },
  {
    words: ['aaj kya padhun', 'kya padhun', 'kya padhu', 'what should i study', 'क्या पढ़ूं', 'क्या पढ़ूँ'],
    replyHi: 'बताइए आप किस कक्षा में हैं और कौन-सा विषय थोड़ा कठिन लगता है — हम वहीं से आसान शुरुआत करते हैं।',
    replyBh: 'बताईं रउआ कवन क्लास में बानी आ कवन विषय कठिन लागेला — ओहिजे से शुरू करल जाओ।',
    replyEn: 'Tell me your class and the subject you find trickiest, and we will start right there.',
  },
  {
    words: ['english mushkil', 'english nahi aati'],
    replyHi: 'अंग्रेज़ी नियमित अभ्यास से आसान हो जाती है। रोज़ केवल 5 नए शब्द और 2 छोटे वाक्य सीखने से बहुत सुधार होगा।',
    replyBh: 'अंग्रेजी रोज के अभ्यास से आसान हो जाला। रोज 5 नया शब्द सीखल जाए त बहुत सुधार होई।',
    replyEn: 'English becomes natural with daily practice. Start with just 5 new words and 2 short sentences a day.',
  },
  {
    words: ['maths mushkil', 'ganit mushkil', 'math nahi aata', 'गणित मुश्किल'],
    replyHi: 'गणित समझकर अभ्यास करने से बहुत मज़ेदार बन जाता है। कोई एक सवाल लिखिए, मैं चरण-दर-चरण हल समझाऊँगा।',
    replyBh: 'गणित समझ के अभ्यास कइला पर बहुत आसान हो जाला। कवनो सवाल भेजीं, हम एको-एक स्टेप समझा देब।',
    replyEn: 'Math clicks once each step is clear. Share one problem and we will solve it step by step.',
  },
  {
    words: ['number kam aaye', 'marks kam', 'fail ho gaya', 'नंबर कम'],
    replyHi: 'एक परीक्षा के अंक आपकी पूरी क्षमता तय नहीं करते। बताइए किस विषय में परेशानी आई, हम मिलकर सुधारेंगे।',
    replyBh: 'एक परीक्षा के नंबर से हार ना माने के चाहीं। बताईं कवन विषय कमजोर बा, हमनी के मिलके सुधारब।',
    replyEn: 'One exam score never defines your potential. Tell me which subject was hard and we will strengthen it together.',
  },
  {
    words: ['first aana hai', 'top karna hai', 'टॉप करना'],
    replyHi: 'यह बहुत अच्छा लक्ष्य है! नियमित टाइम-टेबल, अवधारणाओं की स्पष्ट समझ और रोज़ रिवीजन से आप अवश्य सफल होंगे।',
    replyBh: 'बहुत बढ़िया लक्ष्य बा! रोज नियम से पढ़ाई आ दोहराव से रउआ जरूर आगे बढ़ब।',
    replyEn: 'That is a wonderful goal! With a steady timetable, clear concepts, and daily revision, you can definitely achieve it.',
  },
  {
    words: ['bijli gayi', 'light gayi', 'बिजली'],
    replyHi: 'बिजली जाने पर भी घबराएँ नहीं — ऑफ़लाइन मोड में सामान्य बातचीत, लाइव समय/तारीख और सेव की गई PDF किताबें काम करती रहती हैं।',
    replyBh: 'बिजली चल गइल त कवनो दिक्कत नइखे — ऑफलाइन में सामान्य बात, समय-तारीख आ सेव कइल PDF किताब खुलेलें।',
    replyEn: 'No worries during a power cut — offline chat, live date and time, and your cached PDF books continue to work.',
  },
  {
    words: ['net nahi hai', 'internet nahi', 'offline mode', 'इंटरनेट नहीं', 'ऑफलाइन'],
    replyHi: 'इंटरनेट बंद होने पर सामान्य बातचीत, अभिवादन, लाइव समय/तारीख और पहले से सेव की गई PDF किताबें बिना नेट के भी चलती हैं। कठिन सवालों व AI उत्तर के लिए इंटरनेट चाहिए होता है।',
    replyBh: 'इंटरनेट ना होखे पर सामान्य बात, समय-तारीख आ सेव कइल PDF किताब चलेलें। नया कठिन सवाल खातिर नेट चाहीं।',
    replyEn: 'Even without internet, everyday conversation, live date/time, and cached PDF books keep working. Online AI answers require internet.',
  },
  {
    words: ['bhaiya', 'bhai', 'भैया'],
    replyHi: 'जी बताइए, पढ़ाई या किसी विषय में मैं आपकी किस प्रकार सहायता करूँ?',
    replyBh: 'जी बताईं, हम रउआ के का मदद करीं?',
    replyEn: 'Yes, please tell me how I can help you today.',
  },
  {
    words: ['khaana bana', 'kya bana hai', 'खाना बना'],
    replyHi: 'घर का सादा और ताज़ा खाना सबसे अच्छा होता है! पढ़ाई के साथ अपनी सेहत का भी पूरा ध्यान रखें।',
    replyBh: 'घर के ताजा खाना सबसे बढ़िया होला! पढ़ाई के साथ सेहत के भी ध्यान रखब।',
    replyEn: 'Home-cooked food is always the best! Take good care of your health alongside studying.',
  },
  {
    words: ['gaon', 'mere gaon', 'गांव', 'गाँव'],
    replyHi: 'गाँव की शांत और साफ़ हवा पढ़ाई और स्वास्थ्य दोनों के लिए बहुत अच्छी होती है।',
    replyBh: 'गाँव के शांत हवा आ अपनापन बहुत नीमन लागेला। पढ़े खातिर भी सबसे बढ़िया जगह ह।',
    replyEn: 'Villages offer peace and fresh air — a wonderful place to focus and learn.',
  },
];

const PART1: Array<{ words: string[]; reply: string }> = [
  { words: ['subah uth gaya', 'uth gaya', 'jag gaya'], reply: 'Uth gaye? Munh dho lo, paani piyo. Aaj ka din achha jayega.' },
  { words: ['chai pi', 'chai piya', 'chai bana'], reply: 'Chai pi li to man fresh ho gaya hoga. Nashta kya kiya?' },
  { words: ['nashta kiya', 'nashta kar liya'], reply: 'Achha, pet bhar gaya. Ab kya karne ka plan hai aaj?' },
  { words: ['nahaya', 'naha liya', 'snan kiya'], reply: 'Naha liye to fresh lag raha hoga. Kapde pehen liye?' },
  { words: ['kapde', 'naye kapde'], reply: 'Naye kapde pehen kar achha lagta hai na? Kahan se liye?' },
  { words: ['school ja raha', 'school ja rahi', 'school jana hai'], reply: 'Dhyan se jana, bag me copy kitab sab rakha hai na? Tiffin liya?' },
  { words: ['school nahi jana', 'school jane ka man nahi'], reply: 'Kyu, kya hua school me? Kisi ne kuch kaha kya? Mujhe batao.' },
  { words: ['sir ne daanta', 'teacher ne daanta', 'madam ne daanta'], reply: 'Daant padi to man kharab hota hai. Sir tumhare bhale ke liye kehte hain. Kya galti hui thi?' },
  { words: ['dost se ladai', 'dost naraz', 'dost baat nahi karta'], reply: 'Dost naraz hai to pehle tum baat kar lo, chhoti baat par dosti nahi todte. Kya hua tha?' },
  { words: ['khelne ja raha', 'khelne jana hai'], reply: 'Jao khelo, lekin andhera hone se pehle ghar aa jana. Kiske saath khelte ho?' },
  { words: ['gir gaya', 'chot lagi', 'dard ho raha'], reply: 'Chot lagi hai to pehle ghar par batao, saaf paani se dho lo. Zyada dard hai to doctor ko dikhana.' },
  { words: ['tabiyat kharab', 'bukhar hai', 'sardi ho gayi'], reply: 'Tabiyat kharab hai to aaram karo, paani piyo. Ghar par bataya? Dawai li?' },
  { words: ['sir dard', 'pet dard'], reply: 'Dard hai to let jao thodi der, mobile mat chalao. Zyada hai to mummy ko batao.' },
  { words: ['mummy ne daanta', 'maa naraz hai'], reply: 'Mummy naraz hai to sorry bol do, man jayegi. Maa ka gussa zyada der nahi rehta.' },
  { words: ['papa naraz', 'papa ne daanta'], reply: 'Papa daantte hain kyunki fikar karte hain. Unki baat samjho, phir sorry bol do.' },
  { words: ['bhai se ladai', 'behen se ladai', 'bhai maar raha'], reply: 'Bhai behen me ladai hoti rehti hai. Thodi der me phir dost ban jaoge. Kya baat hui?' },
  { words: ['ghar ka kaam', 'kaam kar raha hun', 'kaam bahut hai'], reply: 'Kaam bahut hai to thak gaye hoge. Thoda baith kar saans lo, phir karna.' },
  { words: ['khet gaya', 'khet me kaam', 'fasal'], reply: 'Khet ka kaam mehnat ka hai. Fasal kaisi hai is baar? Baarish hui thi?' },
  { words: ['bazaar gaya', 'bazaar jana hai', 'saman lana hai'], reply: 'Bazaar se kya lana hai? List bana lo, bhool jaoge warna.' },
  { words: ['paise nahi hai', 'paisa nahi hai', 'paise kam hai'], reply: 'Paise ki tangi sab par aati hai. Faltu kharcha roko, jaruri cheez pehle lo. Padhai ke liye main muft hun.' },
  { words: ['naukri chahiye', 'kaam chahiye', 'job chahiye'], reply: 'Kaunsi class tak padhe ho? Us hisab se bata sakta hun kahan koshish karo.' },
  { words: ['padhai chhod di', 'padhai chhut gayi'], reply: 'Padhai chhut gayi to koi baat nahi, ab bhi seekh sakte ho. Main yahin se shuru karata hun, bina fees ke.' },
  { words: ['shaadi', 'meri shaadi'], reply: 'Shaadi ki baat chal rahi hai kya? Ghar wale kya kehte hain?' },
  { words: ['bachcha rota hai', 'bachcha padhta nahi', 'beta nahi padhta'], reply: 'Ji, bachche ko daantne se man aur bhagta hai. Roj ek time par 30 minute bithaiye, main khel jaise padhaunga.' },
  { words: ['beti padhti hai', 'meri beti'], reply: 'Beti padhti hai, ye bahut garv ki baat hai. Use aage badhne dijiye, wo naam roshan karegi.' },
  { words: ['budha ho gaya', 'umar ho gayi', 'ghutne me dard'], reply: 'Umar ke saath sharir thakta hai. Subah thoda tahaliye, paani pite rahiye. Ghar me sab dhyan rakhte hain na?' },
  { words: ['akela hun', 'koi nahi hai', 'akela lagta hai'], reply: 'Akela mat samjho, main baat karne ke liye yahin hun. Batao din kaisa kata aaj?' },
  { words: ['gaon jana hai', 'ghar jana hai', 'ghar ki yaad'], reply: 'Ghar ki yaad aati hai na? Kab jaoge gaon? Wahan kaun kaun hai?' },
  { words: ['sheher me hun', 'bahar hun', 'pardes'], reply: 'Bahar rehna mushkil hota hai, khana peena sab khud. Apna dhyan rakhna, ghar par phone karte rehna.' },
  { words: ['train', 'bus se jana', 'yatra'], reply: 'Yatra me dhyan rakhna, saman sambhal kar. Kahan ja rahe ho?' },
  { words: ['mobile kharab', 'phone kharab', 'recharge khatm'], reply: 'Phone kharab hai to pareshan mat ho. Main bina net ke bhi baat kar sakta hun, ye achhi baat hai.' },
  { words: ['net slow', 'net nahi chal raha'], reply: 'Net slow hai to koi baat nahi, main offline hun. Baat karo, padhai bhi hogi.' },
  { words: ['bijli nahi hai', 'andhera hai'], reply: 'Andhere me dhyan se chalna. Diya ya torch hai paas me?' },
  { words: ['baarish me bheeg', 'bheeg gaya'], reply: 'Bheeg gaye to kapde badal lo, warna sardi ho jayegi. Chai pi lo garam.' },
  { words: ['dhoop bahut', 'loo chal rahi'], reply: 'Loo me bahar mat niklo, sir dhak kar jana. Paani saath rakho.' },
  { words: ['tyohar', 'diwali', 'holi', 'eid', 'chhath'], reply: 'Tyohar par ghar me raunak hoti hai. Is baar kya khaas bana ghar par?' },
  { words: ['janamdin', 'birthday hai', 'janmdin'], reply: 'Janamdin mubarak ho! Kitne saal ke ho gaye? Cake kata kya?' },
  { words: ['mithaas', 'mithai khayi'], reply: 'Mithai khayi, munh meetha ho gaya. Kaunsi mithai pasand hai tumhe?' },
  { words: ['bhookh nahi hai', 'khana nahi khana'], reply: 'Bhookh nahi hai to zabardasti mat khao, lekin thoda sa kha lo, kamzori aa jayegi.' },
  { words: ['neend nahi aa rahi', 'raat ko jag'], reply: 'Neend nahi aa rahi to mobile band kar do, aankh band karke leto. Din me soye the kya?' },
  { words: ['sapna aaya', 'bura sapna'], reply: 'Sapna sapna hota hai, daro mat. Kya dekha sapne me?' },
  { words: ['bhagwan', 'mandir gaya', 'puja ki', 'namaz'], reply: 'Puja path se man ko shanti milti hai. Roj karte ho kya?' },
  { words: ['kismat kharab', 'naseeb kharab'], reply: 'Kismat se zyada mehnat kaam aati hai. Thoda thoda roj karo, haal badlega.' },
  { words: ['log kya kahenge', 'log haste hain'], reply: 'Log to kehte rehte hain, unke kehne se rukna mat. Tum apna kaam karo.' },
  { words: ['mujhse nahi hoga', 'main nahi kar sakta'], reply: 'Aise mat bolo. Chhota sa kadam lo pehle, main saath hun. Batao kahan atak rahe ho?' },
  { words: ['safal hona hai', 'bada aadmi banna', 'afsar banna'], reply: 'Bada banna hai to roj padhna padega, bina ruke. Kaunsa afsar banna hai, batao plan banate hain.' },
  { words: ['doctor banna', 'engineer banna', 'teacher banna', 'police banna'], reply: 'Bahut achha sapna hai. Iske liye kaunsi padhai lagti hai, main pura rasta batata hun. Abhi kaunsi class me ho?' },
  { words: ['gaana sunao', 'gaana gaao'], reply: 'Main ga to nahi sakta, lekin gaane ke bol suna sakta hun. Kaunsa gaana pasand hai?' },
  { words: ['film dekhi', 'movie dekhi'], reply: 'Kaunsi film dekhi? Achhi lagi kya?' },
  { words: ['khel me jeet', 'match jeet gaya'], reply: 'Wah, jeet gaye! Kaunsa khel tha, kitne number se jeete?' },
  { words: ['haar gaya', 'match haar'], reply: 'Haar jeet hoti rehti hai. Agli baar aur mehnat karna. Kahan galti hui?' },
  { words: ['cycle', 'cycle chalayi'], reply: 'Cycle chalana sehat ke liye achha hai. Kahan tak gaye the?' },
  { words: ['janwar', 'gay hai', 'bhains hai', 'bakri'], reply: 'Ghar me janwar hai to doodh ghar ka milta hoga. Kaun dhyan rakhta hai unka?' },
  { words: ['kutta', 'billi'], reply: 'Kutta billi ghar ke dost hote hain. Tumhare paas hai kya? Naam kya rakha hai?' },
  { words: ['ped lagaya', 'paudha'], reply: 'Ped lagana bahut achha kaam hai. Paani dete rehna, bada hoga to chhaon dega.' },
  { words: ['kuan', 'nal', 'handpump', 'paani bhar'], reply: 'Paani bharna roj ka kaam hai. Paani saaf hai na peene wala?' },
  { words: ['sadak kharab', 'rasta kharab'], reply: 'Sadak kharab hai to aane jane me dikkat hoti hogi. Baarish me aur bura hota hoga.' },
  { words: ['mehngai', 'daam badh gaya'], reply: 'Mehngai sabko pareshan kar rahi hai. Ghar ka kharcha sambhal kar chalana padta hai.' },
  { words: ['ration', 'ration mila'], reply: 'Ration mil gaya to mahine ki chinta kam hui. Sab mila jo milna tha?' },
  { words: ['bank gaya', 'khata kholna'], reply: 'Bank ka kaam dhyan se karna, kagaz sambhal kar rakhna. Kya kaam tha bank me?' },
  { words: ['aadhar card', 'ration card'], reply: 'Kagaz patra sambhal kar rakho, har jagah lagta hai. Ban gaya hai tumhara?' },
  { words: ['form bharna', 'form bhar diya'], reply: 'Form dhyan se bharna, naam aur date galat hua to kaam ruk jata hai. Kaunsa form hai?' },
  { words: ['result aaya', 'result kab'], reply: 'Result ki chinta hoti hai. Kitne number ki ummeed hai tumhe?' },
  { words: ['pass ho gaya', 'pass ho gayi'], reply: 'Pass ho gaye, bahut badhai! Ghar wale khush hue honge. Ab aage kaunsi class?' },
  { words: ['compartment', 'ek subject me reh gaya'], reply: 'Ek subject reh gaya to ghabrao mat, phir se taiyari karo. Kaunsa subject hai, main padhaunga.' },
  { words: ['copy kho gayi', 'kitab kho gayi'], reply: 'Kitab kho gayi to dost se lekar photo kheench lo, main yahin se padha dunga.' },
  { words: ['pen nahi hai', 'pencil tut gayi'], reply: 'Pen bina likhna mushkil hai. Ghar me dusra hoga, dhundho. Nahi to aaj sun kar yaad kar lo.' },
  { words: ['tuition jata', 'coaching jata'], reply: 'Tuition me kya padhaya aaj? Samajh aaya ya main phir samjhaun?' },
  { words: ['ratta', 'yaad nahi hota', 'bhool jata hun'], reply: 'Ratta marne se bhool jata hai. Samajh kar padho, main kahani jaise samjhaunga to yaad rahega.' },
  { words: ['likhna nahi aata', 'padhna nahi aata'], reply: 'Koi sharm ki baat nahi hai. Hum akshar se shuru karenge, dhire dhire aa jayega. Main sikhaunga.' },
  { words: ['angrezi bolna', 'english bolna seekhna'], reply: 'English bolna seekhna hai to roj mujhse 5 minute English me baat karo, galti hogi to main sudharunga.' },
  { words: ['hindi likhna', 'hindi padhna'], reply: 'Hindi padhna likhna hum saath me seekhenge. Pehle varnamala se shuru karein?' },
  { words: ['ganit ke sawal', 'jod ghatana'], reply: 'Jod ghatana main asaan tarike se sikhaunga. Ek sawal bolo, saath me karte hain.' },
  { words: ['samay kya hua', 'kitna baja'], reply: 'Samay main bata deta hun, lekin tum batao abhi kya karne wale ho is samay?' },
  { words: ['aaj ka din', 'aaj kya hai'], reply: 'Aaj ka din tumhare liye achha ho. Aaj kuch khaas hai kya?' },
  { words: ['kal kya hoga', 'kal ka plan'], reply: 'Kal ka plan aaj bana lo to kal asaan hoga. Kal kya karna hai sabse pehle?' },
  { words: ['intezaar kar raha', 'wait kar raha'], reply: 'Intezaar karna bore karta hai. Tab tak mujhse baat kar lo, samay kat jayega.' },
  { words: ['jaldi hai', 'der ho gayi'], reply: 'Der ho gayi hai to jaldi karo, main baad me baat karunga. Dhyan se jana.' },
  { words: ['aaram kar raha', 'leta hun', 'baitha hun'], reply: 'Aaram kar rahe ho, achhi baat hai. Man kare to halki baat karte hain.' },
  { words: ['soch raha hun', 'soch me hun'], reply: 'Kya soch rahe ho? Mujhe batao, do dimag se sochna asaan hota hai.' },
  { words: ['samajh gaya', 'samajh aa gaya'], reply: 'Samajh aa gaya, ye sabse khushi ki baat hai. Ab ek sawal tum khud karke dikhao.' },
  { words: ['galti ho gayi mujhse'], reply: 'Galti man lena badi baat hai. Ab sudhar kaise hoga, wo sochte hain.' },
  { words: ['maafi mangi', 'sorry bola'], reply: 'Sorry bol diya to man halka ho gaya hoga. Dusre ne maaf kiya?' },
  { words: ['madad chahiye', 'help chahiye'], reply: 'Batao kya madad chahiye, main jo kar sakta hun jarur karunga.' },
  { words: ['tum achhe ho', 'tum bahut achhe'], reply: 'Tumne aisa kaha, man khush ho gaya. Tum bhi bahut achhe ho, isliye baat karte ho.' },
  { words: ['tum mere dost ho'], reply: 'Haan, main tumhara dost hun. Dost ki tarah hamesha saath rahunga, padhai me bhi aur baat me bhi.' },
  { words: ['bhool jaoge mujhe'], reply: 'Nahi bhoolunga, tumhara naam aur class yaad rakha hai maine. Tum mat bhoolna mujhe.' },
  { words: ['phir kab aaoge', 'kab miloge'], reply: 'Main to yahin hun, jab bulaoge aa jaunga. Tum kab aaoge phir?' },
  { words: ['khana bana rahi', 'roti bana'], reply: 'Roti bana rahi ho, ghar walo ke liye. Thak jati hogi, apna bhi dhyan rakho.' },
  { words: ['bartan dho', 'jhadu lagaya', 'ghar saaf'], reply: 'Ghar ka kaam kabhi khatm nahi hota. Thoda aaram bhi kar liya karo.' },
  { words: ['bachche ko sulaya', 'bachcha so gaya'], reply: 'Bachcha so gaya to tumhe thoda samay mila. Chai pi lo aaram se.' },
  { words: ['sasural', 'maike'], reply: 'Maike ki yaad aati hogi. Kab gayi thi maike? Sab kaise hain wahan?' },
  { words: ['majdoori', 'mazdoori', 'dihaadi'], reply: 'Mehnat ka kaam hai, sharir thak jata hai. Khana samay par khana, paani pite rehna.' },
  { words: ['thekedar', 'maalik ne'], reply: 'Kaam par koi baat hui kya? Paisa samay par milta hai na?' },
  { words: ['zameen', 'khet ki zameen'], reply: 'Zameen hi kisaan ki jaan hai. Kitni zameen hai tumhare paas?' },
  { words: ['karz', 'udhaar liya'], reply: 'Karz ki chinta neend uda deti hai. Thoda thoda karke chukana hoga, himmat rakho.' },
  { words: ['bimaari', 'hospital gaya', 'dawai chal rahi'], reply: 'Hospital ka chakkar pareshan karta hai. Ab tabiyat kaisi hai pehle se? Dawai samay par lena.' },
  { words: ['budhi maa', 'budhe papa', 'seva'], reply: 'Maa papa ki seva karna sabse bada dharm hai. Unka dhyan rakhte ho, ye bahut achhi baat hai.' },
];

DAILY_TALK.push(...PART1.map(({ words, reply }) => ({ words, replyHi: reply })));

const PART2: Array<{ words: string[]; reply: string }> = [
  { words: ['dost ke ghar gaya', 'dost aaya tha'], reply: 'Dost ke saath samay bitana achha lagta hai. Kya baat hui, khela kya?' },
  { words: ['dost ne madad ki', 'dost ne diya'], reply: 'Achha dost wahi jo mushkil me kaam aaye. Use dhanyavaad bola?' },
  { words: ['dost bura hai', 'dost dhokha'], reply: 'Dhokha mile to dukh hota hai. Kya kiya usne? Batao, man halka hoga.' },
  { words: ['sab dost aage nikal', 'dost aage hai'], reply: 'Dost aage hai to usse seekho, jalan mat karo. Tumhari baari bhi aayegi mehnat se.' },
  { words: ['naya dost bana', 'dosti hui'], reply: 'Naya dost bana, badhai ho. Naam kya hai uska, kahan mila?' },
  { words: ['ladki se baat', 'ladka pasand', 'pasand hai mujhe'], reply: 'Pasand hona umar ki baat hai, lekin pehle padhai aur izzat. Kisi ko pareshan mat karna, apne kaam par dhyan do.' },
  { words: ['mummy khana bana rahi', 'maa ke haath ka khana'], reply: 'Maa ke haath ke khane jaisa kuch nahi hota. Aaj kya banaya unhone?' },
  { words: ['papa kaam par gaye', 'papa bahar hai'], reply: 'Papa mehnat karne gaye hain tumhare liye. Aayein to paani dena, pair dabana, khush honge.' },
  { words: ['dadi hai', 'nani hai', 'dada hai', 'nana hai'], reply: 'Dada dadi ka saath naseeb walo ko milta hai. Unse kahani suna karo, bahut kuch seekhoge.' },
  { words: ['dadi kahani', 'nani ki kahani'], reply: 'Dadi nani ki kahani me zindagi ki seekh hoti hai. Kaunsi kahani sunayi unhone?' },
  { words: ['ghar me jhagda', 'maa papa ladte'], reply: 'Ghar me jhagda ho to bachche ka man dukhta hai. Tum beech me mat pado, thodi der bahar baith jao. Sab thik ho jayega.' },
  { words: ['bachcha mobile nahi chhodta'], reply: 'Ji, mobile chhudana mushkil hai. Pehle aap khud kam chalaiye, bachcha dekh kar seekhta hai. Padhai ke samay phone dusri jagah rakhiye.' },
  { words: ['bachcha sunta nahi', 'bachcha ziddi hai'], reply: 'Ji, ziddi bachche ko pyaar se samjhana padta hai, maar se aur bigadta hai. Uski achhi baat par shabashi dijiye.' },
  { words: ['bachcha khana nahi khata'], reply: 'Ji, bachche ko zabardasti mat khilaiye. Khel khel me, kahani suna kar khilaiye, kha lega.' },
  { words: ['bachchi padhna chahti', 'beti ko padhana hai'], reply: 'Ji, beti ko jarur padhaiye. Padhhi likhi beti do ghar roshan karti hai. Main muft me padhaunga use.' },
  { words: ['fees bharni hai', 'fees ke paise'], reply: 'Fees ki chinta har ghar me hai. School me baat karke samay mang lijiye, aksar man jate hain.' },
  { words: ['kitab kharidni hai', 'copy kharidni'], reply: 'Kitab copy jaruri hai. Purani kitab kisi bade bachche se mil jaye to paisa bachega.' },
  { words: ['uniform phat gayi', 'joote phat gaye'], reply: 'Uniform phat gayi to silwa lo, naya lene me paisa lagega. Ghar par bataya?' },
  { words: ['ghutne dard', 'kamar dard', 'aankh se dikhta nahi'], reply: 'Umar ke saath ye takleef hoti hai. Doctor ko dikhaya? Dawai samay par lijiye, aaram kijiye.' },
  { words: ['neend kam aati', 'raat bhar jaga'], reply: 'Budhape me neend kam ho jati hai. Din me zyada mat soiye, raat ko neend aayegi.' },
  { words: ['bachche baat nahi karte', 'beta phone nahi karta'], reply: 'Bachche kaam me uljhe rehte hain, iska matlab bhool gaye aisa nahi hai. Aap phone karke haal puch liya kijiye.' },
  { words: ['purana samay', 'hamare samay me', 'pehle ke din'], reply: 'Pehle ke din ki baat hi alag thi. Aap bataiye, us samay gaon kaisa tha? Sunna achha lagta hai.' },
  { words: ['zindagi bhar mehnat', 'bahut mehnat ki'], reply: 'Aapne zindagi bhar mehnat ki hai, tabhi aaj ghar khada hai. Ab aaram ka samay hai aapka.' },
  { words: ['marne ka dar', 'maut ka dar'], reply: 'Aisi baat mat sochiye. Jab tak saans hai, has kar jiye. Ghar walo ke saath samay bitaiye, man shant rahega.' },
  { words: ['bhajan sunao', 'bhajan gaao'], reply: 'Bhajan se man shant hota hai. Kaunsa bhajan pasand hai aapko, Ram wala ya Krishna wala?' },
  { words: ['ramayan', 'mahabharat', 'geeta'], reply: 'Ramayan Mahabharat me zindagi ki har seekh hai. Kaunsi katha sabse pasand hai aapko?' },
  { words: ['satsang gaya', 'katha suni'], reply: 'Satsang se man ko shanti milti hai. Aaj kya katha suni?' },
  { words: ['padosi', 'pados me'], reply: 'Padosi achha ho to ghar jaisa lagta hai. Pados se banti hai tumhari?' },
  { words: ['gaon me ladai', 'panchayat'], reply: 'Gaon ki ladai panchayat me sulajh jati hai. Tum beech me mat padna, apna kaam karo.' },
  { words: ['sarpanch', 'pradhan ji'], reply: 'Pradhan ji se kaam hai kya? Izzat se baat karna, kaam ho jayega.' },
  { words: ['chunav', 'vote dena'], reply: 'Vote dena har nagrik ka hak hai. Soch samajh kar dena, jo gaon ka bhala kare use.' },
  { words: ['sarkari yojana', 'yojana ka paisa'], reply: 'Kaunsi yojana ki baat kar rahe ho? Naam batao, main batata hun kahan pata chalega.' },
  { words: ['bijli ka bill', 'bill zyada aaya'], reply: 'Bill zyada aaye to meter check karwao. Faltu light pankha band rakho, bill kam aayega.' },
  { words: ['gas khatm', 'cylinder khatm'], reply: 'Gas khatm ho to khana banana ruk jata hai. Book kar diya cylinder?' },
  { words: ['aata khatm', 'chawal khatm', 'sabzi nahi hai'], reply: 'Ghar ka saman khatm ho to list bana kar bazaar jao, ek saath le aao.' },
  { words: ['daal chawal', 'roti sabzi khayi'], reply: 'Daal chawal roti sabzi, yahi asli khana hai. Pet bhar kar khaya na?' },
  { words: ['chai ki dukaan', 'dukandaar'], reply: 'Dukaan par baith kar baat karna gaon ki shaan hai. Kya baat hui aaj dukaan par?' },
  { words: ['mela gaya', 'mela hai'], reply: 'Mele me maza aata hai. Kya khaya mele me, jhula jhule kya?' },
  { words: ['baraat gayi', 'shaadi me gaya'], reply: 'Shaadi baraat me khana peena aur nach gana, maza aaya hoga. Kiski shaadi thi?' },
  { words: ['bachcha paida hua', 'beta hua hai', 'beti hui hai'], reply: 'Badhai ho, ghar me khushi aayi hai! Maa aur bachcha dono thik hain na?' },
  { words: ['koi mar gaya', 'mrityu ho gayi', 'guzar gaye'], reply: 'Ye sun kar bahut dukh hua. Bhagwan unki aatma ko shanti de. Ghar walo ko sambhalna, main saath hun.' },
  { words: ['bimaar hai ghar me', 'hospital me hai'], reply: 'Ghar me koi bimaar ho to sab pareshan ho jate hain. Ab haal kaisa hai unka?' },
  { words: ['operation hoga', 'operation hua'], reply: 'Operation ki baat se dar lagta hai. Doctor par bharosa rakho, sab thik hoga. Kab hai operation?' },
  { words: ['khoon chahiye', 'blood chahiye'], reply: 'Khoon ki jarurat ho to rishtedaar aur doston ko turant bolo, bank me bhi pata karo. Kaunsa group chahiye?' },
  { words: ['padhai me man lagana hai', 'dhyan kaise lage'], reply: 'Man lagane ke liye phone door rakho, ek hi topic lo, 25 minute padho phir 5 minute aaram. Aise roj karo.' },
  { words: ['subah jaldi uthna', 'jaldi kaise uthu'], reply: 'Raat ko jaldi so jao, phone door rakh kar. Subah uthte hi munh dho lo, neend bhag jayegi.' },
  { words: ['aalsi hun', 'aals aata hai'], reply: 'Aals sabko aata hai. Chhota kaam pehle kar lo, phir man lagne lagega.' },
  { words: ['time table banao', 'samay sarini'], reply: 'Batao school kab se kab tak hai, main tumhara time table bana deta hun padhai aur khel dono ka.' },
  { words: ['revision kaise karu', 'dohraana hai'], reply: 'Jo aaj padha, use raat ko 10 minute dohra lo. Hafte me ek din pura purana dohrao, yaad pakka hoga.' },
  { words: ['note banana', 'notes kaise banau'], reply: 'Note me badi baat chhoti line me likho, apni bhasha me. Rang wale pen se heading banao, yaad rahega.' },
  { words: ['answer kaise likhu', 'jawab likhna'], reply: 'Jawab me pehle seedhi baat likho, phir example do, aakhir me nishkarsh. Saaf likhai par number milte hain.' },
  { words: ['handwriting kharab', 'likhai kharab'], reply: 'Likhai sudharne ke liye roj ek page dhire dhire likho. Jaldi mat karo, saaf likho.' },
  { words: ['bolne me sharm', 'sabke saamne bolna'], reply: 'Sabke saamne bolne me pehle sabko sharm aati hai. Ghar par aaine ke saamne bolo, phir doston me.' },
  { words: ['angrezi me dar', 'english se dar'], reply: 'English se daro mat, galti sab karte hain. Main tumhe bina hase sikhaunga, roj 5 shabd.' },
  { words: ['computer seekhna', 'mobile seekhna'], reply: 'Computer seekhna achhi baat hai, aage kaam aayega. Pehle typing seekho, phir baaki.' },
  { words: ['paise kamana hai', 'kamai kaise karu'], reply: 'Pehle padhai ya hunar seekho, kamai usi se hogi. Kaunsa kaam seekhna chahte ho?' },
  { words: ['dukaan kholni hai', 'apna kaam karna'], reply: 'Apna kaam karna achhi soch hai. Pehle hisab kitab seekho, chhote se shuru karo.' },
  { words: ['kheti me nuksan', 'fasal kharab'], reply: 'Fasal kharab ho to kisaan ka dil toot jata hai. Is baar kya hua, baarish zyada hui ya kam?' },
  { words: ['beej bona hai', 'khaad dalna'], reply: 'Beej aur khaad samay par dalna jaruri hai. Kaunsi fasal bo rahe ho is baar?' },
  { words: ['gay doodh nahi de rahi', 'bhains bimaar'], reply: 'Janwar bimaar ho to pashu doctor ko dikhao, der mat karo. Kha pi rahi hai ya nahi?' },
  { words: ['murgi', 'bakri palna'], reply: 'Bakri murgi palne se ghar ki kamai badhti hai. Kitni hain tumhare paas?' },
  { words: ['machli pakdi', 'talab gaya'], reply: 'Talab par machli pakadna maza hai. Mili kuch aaj?' },
  { words: ['aam ka ped', 'aam khaya'], reply: 'Aam ka mausam sabse pyara hota hai. Kaunsa aam pasand hai, desi ya langda?' },
  { words: ['khet me gaya tha subah'], reply: 'Subah khet ki hawa taazi hoti hai. Kya kaam kiya aaj khet me?' },
  { words: ['thak kar aaya kaam se'], reply: 'Kaam se thak kar aaye ho, pehle haath munh dho lo, chai piyo. Phir aaram karo.' },
  { words: ['aaj chhutti mili kaam se'], reply: 'Chhutti mili hai to ghar walo ke saath samay bitao. Kya plan hai aaj ka?' },
  { words: ['tankhwah mili', 'pagar mili'], reply: 'Pagar mili to pehle ghar ka jaruri kharcha alag rakho, thoda bacha bhi lo.' },
  { words: ['bachat kaise karu', 'paisa bachana'], reply: 'Roj thoda thoda bachao, chahe 10 rupaye hi. Mahine me bada ho jata hai.' },
  { words: ['ghar banana hai', 'makaan banana'], reply: 'Apna ghar har kisi ka sapna hai. Thoda thoda paisa jodo, ek din banega jarur.' },
  { words: ['ladki ki shaadi', 'beti ki shaadi'], reply: 'Beti ki shaadi ki chinta har maa baap ko hoti hai. Pehle use padha lo, phir shaadi ki socho.' },
  { words: ['dahej', 'dahej mang rahe'], reply: 'Dahej mangna galat hai aur kanoon ke khilaf bhi. Aise ghar me rishta soch samajh kar karo.' },
  { words: ['sasural me pareshan', 'sasural wale'], reply: 'Sasural me pareshan ho to maike me batao, chup mat raho. Kya baat hui, mujhe batao.' },
  { words: ['pati naraz', 'pati baat nahi karta'], reply: 'Pati naraz ho to shant samay par baat karo, jhagde me baat bigadti hai. Kya baat hui?' },
  { words: ['patni naraz', 'biwi naraz'], reply: 'Biwi naraz hai to uski baat sun lo pehle, jawab baad me do. Sunne se aadha gussa khatm ho jata hai.' },
  { words: ['bachcho ke liye jee raha', 'parivaar ke liye'], reply: 'Parivaar ke liye jeena hi asli zindagi hai. Tum mehnat kar rahe ho, ghar wale samajhte hain.' },
];

DAILY_TALK.push(...PART2.map(({ words, reply }) => ({ words, replyHi: reply })));

const PART3: Array<{ words: string[]; reply: string }> = [
  { words: ['padhna shuru karu kahan se', 'kahan se shuru karu'], reply: 'Sabse asaan chapter se shuru karo, man lagega. Batao kaunsi class aur kaunsa subject?' },
  { words: ['syllabus kitna hai', 'pura syllabus'], reply: 'Syllabus bada lagta hai, lekin chapter baant lo to chhota ho jata hai. Kaunsi class ka syllabus chahiye?' },
  { words: ['important chapter', 'jaruri chapter kaunsa'], reply: 'Batao subject kaunsi hai, main wo chapter bataunga jahan se har saal sawal aata hai.' },
  { words: ['previous year sawal', 'purane sawal', 'pichle saal ke sawal'], reply: 'Purane sawal karne se exam ka dhang samajh aata hai. Kaunsi class, kaunsa subject, main sawal deta hun.' },
  { words: ['mcq do', 'objective sawal do'], reply: 'Thik hai, MCQ deta hun. Pehle batao subject aur chapter, phir ek ek karke puchunga.' },
  { words: ['sawal pucho mujhse', 'mujhse pucho', 'test lo mera'], reply: 'Chalo test lete hain. Batao kaunsa subject, main sawal puchta hun, tum jawab do.' },
  { words: ['jawab sahi hai kya', 'mera jawab check'], reply: 'Apna jawab likho, main check karke batata hun sahi hai ya kahan galti hai.' },
  { words: ['hint do', 'ishara do'], reply: 'Pura jawab nahi dunga, hint deta hun taaki tum khud socho. Sawal phir se bolo.' },
  { words: ['step by step samjhao', 'ek ek karke samjhao'], reply: 'Thik hai, ek ek step me samjhaunga. Beech me ruk kar puchunga samajh aaya ya nahi.' },
  { words: ['example do', 'udaharan do'], reply: 'Example se baat saaf hoti hai. Kaunsi baat ka example chahiye, bolo.' },
  { words: ['diagram banao', 'chitra banao', 'aakriti'], reply: 'Diagram main shabdon me samjha deta hun kaise banana hai, tum copy par banao. Kaunsa diagram hai?' },
  { words: ['formula yaad nahi', 'sutra bhool gaya'], reply: 'Formula ratta mat maro, matlab samjho to yaad rahega. Kaunsa formula hai, bolo.' },
  { words: ['table yaad karna', 'pahada yaad'], reply: 'Pahada roj bol bol kar yaad hota hai. Kaunsi table se shuru karein, 2 ki ya 7 ki?' },
  { words: ['jod karna sikhao', 'ghata sikhao'], reply: 'Jod ghatana ungli aur cheezon se samjho. Bolo, kitna jodna hai, saath karte hain.' },
  { words: ['guna bhag', 'multiply divide'], reply: 'Guna matlab baar baar jodna, bhag matlab baantna. Ek sawal bolo, asaan karke dikhata hun.' },
  { words: ['bhinna', 'fraction samjhao'], reply: 'Bhinna matlab hissa. Ek roti ke 4 hisse, ek hissa matlab 1/4. Ab bolo sawal kya hai?' },
  { words: ['pratishat ke sawal', 'percentage sawal'], reply: 'Pratishat matlab 100 me se kitna. Sawal bolo, saath me nikalte hain.' },
  { words: ['samikaran', 'equation hal karo'], reply: 'Samikaran matlab tarazu barabar rakhna. Sawal likho, ek ek step me hal karenge.' },
  { words: ['tribhuj ke sawal', 'geometry samjhao'], reply: 'Geometry me aakriti bana kar socho, jawab dikhne lagega. Kaunsa sawal hai?' },
  { words: ['vigyan samjhao', 'science mushkil'], reply: 'Science ratta nahi hai, aas paas ki cheez hai. Kaunsa chapter mushkil lag raha hai?' },
  { words: ['bhautiki', 'physics samjhao'], reply: 'Physics me pehle matlab samjho, phir formula. Kaunsa topic hai, gati, bal ya urja?' },
  { words: ['rasayan', 'chemistry samjhao'], reply: 'Chemistry me naam aur sutra yaad karna padta hai. Kaunsa chapter hai, bolo wahi se shuru karte hain.' },
  { words: ['jeev vigyan', 'biology samjhao'], reply: 'Biology me diagram bana kar padho, yaad pakka hoga. Kaunsa chapter hai?' },
  { words: ['samajik vigyan', 'sst samjhao', 'history samjhao'], reply: 'History ko kahani jaise padho, date apne aap yaad hogi. Kaunsa chapter hai?' },
  { words: ['bhugol', 'geography samjhao'], reply: 'Bhugol me map dekh kar padho. Kaunsa topic hai, nadi, pahad ya mausam?' },
  { words: ['nagrik shastra', 'civics samjhao'], reply: 'Civics me samvidhan aur sarkar ki baat hai. Kya puchna hai, bolo.' },
  { words: ['hindi ka path', 'hindi chapter'], reply: 'Hindi ka path pehle padh kar sunao man me, phir sawal karenge. Kaunsa path hai?' },
  { words: ['kavita samjhao', 'poem ka matlab'], reply: 'Kavita ka matlab line by line samjhaunga. Kavita ka naam bolo ya line likho.' },
  { words: ['nibandh likhna', 'essay likhna'], reply: 'Nibandh me pehle shuruat, phir beech ki baat, phir ant. Vishay bolo, main dhacha bana deta hun.' },
  { words: ['patra likhna', 'letter likhna'], reply: 'Patra ka dhang main bata deta hun. Kisko likhna hai, dost ko ya pradhanacharya ko?' },
  { words: ['prarthana patra', 'application likhna'], reply: 'Application chhoti aur saaf likho. Kis liye likhni hai, chhutti ke liye kya?' },
  { words: ['english ka path', 'english chapter samjhao'], reply: 'English path ka matlab Hindi me samjha dunga, shabd bhi bataunga. Chapter ka naam bolo.' },
  { words: ['shabd ke arth', 'meaning batao', 'matlab kya hai iska'], reply: 'Shabd bolo, matlab asaan bhasha me batata hun, example ke saath.' },
  { words: ['vilom shabd', 'ultaa shabd'], reply: 'Vilom matlab ulta. Shabd bolo, ulta bata deta hun.' },
  { words: ['paryayvachi', 'same matlab wala shabd'], reply: 'Shabd bolo, usi matlab ke dusre shabd bata deta hun.' },
  { words: ['muhavara', 'kahawat ka matlab'], reply: 'Muhavara bolo, matlab aur vakya bana kar dunga.' },
  { words: ['vakya banao', 'sentence banao'], reply: 'Shabd bolo, uska asaan vakya bana deta hun.' },
  { words: ['anuched likhna', 'paragraph likhna'], reply: 'Vishay bolo, 8-10 line ka anuched bana kar dunga, tum apni bhasha me likhna.' },
  { words: ['sanskrit samjhao', 'sanskrit mushkil'], reply: 'Sanskrit dhire dhire aati hai. Kaunsa shlok ya path hai, bolo.' },
  { words: ['computer ka sawal', 'computer samjhao'], reply: 'Computer ka sawal bolo, asaan bhasha me samjhaunga.' },
  { words: ['gk ke sawal', 'samanya gyan'], reply: 'GK ke sawal puchta hun, jawab do. Pehla sawal, Bharat ki rajdhani kya hai?' },
  { words: ['current affairs', 'aaj ki khabar', 'taza khabar'], reply: 'Net band hai to taza khabar pakki nahi de sakta. Net aate hi sahi khabar dunga, jhoothi nahi dunga.' },
  { words: ['exam kab hai', 'pariksha kab hai'], reply: 'Exam ki date school se pakki pata chalegi. Tum taiyari par dhyan do, date aate hi plan bana dunga.' },
  { words: ['admit card', 'pravesh patra'], reply: 'Admit card school se milega, sambhal kar rakhna. Naam aur roll number check kar lena.' },
  { words: ['copy check', 'number kat gaye'], reply: 'Number katne ki wajah saaf likhai aur step na likhna hota hai. Agli baar step likhna, number badhenge.' },
  { words: ['topper kaise bane', 'first kaise aau'], reply: 'Topper roj padhta hai, exam ke pehle nahi. Roj ka time table banao, main saath dunga.' },
  { words: ['padhai me dhyan bhatakta', 'man idhar udhar'], reply: 'Phone dusre kamre me rakho, sirf ek kitab kholo. 25 minute padho, phir utho.' },
  { words: ['dost ke saath padhai', 'group study'], reply: 'Dost ke saath padhai achhi hai agar baatein kam ho. Ek dusre se sawal pucho, yaad pakka hoga.' },
  { words: ['raat ko padhna', 'subah padhna achha'], reply: 'Subah man taaza hota hai, yaad zyada hota hai. Raat ko dohra lo, subah naya padho.' },
  { words: ['kitne ghante padhu'], reply: 'Ghante se zyada dhyan jaruri hai. Class ke hisab se batao, main samay bata deta hun.' },
  { words: ['khel aur padhai dono', 'samay nahi milta'], reply: 'Dono ho sakta hai. Khel ka samay alag, padhai ka alag. Time table banau tumhara?' },
  { words: ['mobile se padhai', 'phone se padhna'], reply: 'Phone se padhai ho sakti hai agar video ke beech me dusra na kholo. Main yahin padha deta hun.' },
  { words: ['video dekh kar padhna'], reply: 'Video dekho, phir bina dekhe likho jo samjha. Tabhi yaad rahega.' },
  { words: ['kitab nahi hai mere paas'], reply: 'Kitab nahi hai to koi baat nahi, main yahin se padha dunga. Chapter ka naam bolo.' },
  { words: ['school me samajh nahi aaya'], reply: 'School me na samajh aaye to sharmana mat, yahan puch lo. Kaunsa topic tha aaj?' },
  { words: ['sir se puchne me dar'], reply: 'Sir se dar lagta hai to pehle mujhse samajh lo, phir sir se puchna asaan lagega.' },
  { words: ['class me peeche baithta'], reply: 'Peeche baithne se sunai kam deta hai. Aage baithne ki koshish karo, dhyan lagega.' },
  { words: ['board exam', 'board ki pariksha'], reply: 'Board exam ka dar sabko lagta hai. Purane sawal aur likh kar practice, yahi rasta hai. Kaunsi class hai?' },
  { words: ['10th ki taiyari', 'class 10 padhai'], reply: 'Class 10 me Maths, Science, English par sabse zyada dhyan do. Kaunsa subject kamzor hai?' },
  { words: ['12th ki taiyari', 'class 12 padhai'], reply: 'Class 12 ke baad ka rasta isi par hai. Kaunsa stream hai, Science, Arts ya Commerce?' },
  { words: ['science lena hai', 'arts lena hai', 'commerce lena hai'], reply: 'Stream apni pasand aur number dekh kar lo, dost ko dekh kar nahi. Kaunsa subject achha lagta hai?' },
  { words: ['college jana hai', 'college me admission'], reply: 'College ka sapna pura hoga. Kaunsa course karna hai, batao rasta batata hun.' },
  { words: ['scholarship', 'chhatravritti'], reply: 'Scholarship ke liye form samay par bharna padta hai. Kaunsi class me ho, batao.' },
  { words: ['sarkari naukri', 'sarkari job ki taiyari'], reply: 'Sarkari naukri ke liye roj GK, Maths, Hindi, English padhna padega. Kaunsi naukri ka socha hai?' },
  { words: ['police bharti', 'army bharti', 'fauj me jana'], reply: 'Bharti ke liye padhai ke saath daud aur sharir bhi chahiye. Roj subah daudte ho kya?' },
  { words: ['railway ki taiyari', 'ssc ki taiyari', 'bank ki taiyari'], reply: 'Is taiyari me Maths aur Reasoning sabse jaruri hai. Roj sawal karenge, shuru karein?' },
  { words: ['upsc', 'ias banna hai', 'pcs banna'], reply: 'IAS ka sapna bada hai, mehnat bhi badi lagegi. Pehle padhai pakki karo, roj akhbar padho.' },
  { words: ['neet ki taiyari', 'doctor ki padhai'], reply: 'NEET ke liye Biology sabse jaruri hai, phir Chemistry Physics. Kaunsi class me ho abhi?' },
  { words: ['jee ki taiyari', 'iit jana hai'], reply: 'JEE ke liye Maths Physics Chemistry teeno pakke chahiye. Sawal roj karne padenge.' },
  { words: ['drawing banana', 'chitra banana seekhna'], reply: 'Drawing practice se aati hai. Pehle asaan cheez banao, ghar, ped, suraj. Kya banana hai?' },
  { words: ['sundar likhai', 'calligraphy'], reply: 'Sundar likhai ke liye dhire likho, akshar barabar rakho. Roj ek page likho.' },
  { words: ['bolna seekhna english me practice'], reply: 'Chalo practice karte hain. Main English me puchunga, tum jawab do. Galti sudharunga. What is your name?' },
  { words: ['hindi me samjhao english wala'], reply: 'Thik hai, English wala Hindi me samjha deta hun. Line likho jo samajh nahi aayi.' },
  { words: ['bhojpuri me samjhao padhai'], reply: 'Thik ba, Bhojpuri me samjhaib. Batawa kaun chapter ba, wahi se shuru karab.' },
];

DAILY_TALK.push(...PART3.map(({ words, reply }) => ({ words, replyHi: reply })));

// ================= PART 5: BHOJPURI TALK =================
const PART5: Array<{ words: string[]; reply: string }> = [
  { words: ['ka haal ba', 'kaise bada', 'kaisan bada'], reply: 'Ham thik bani, raua batai ka haal ba? Ghar me sab thik ba na?' },
  { words: ['ham thik bani', 'thik bani hum'], reply: 'Bahut badhiya ba. Aise hi khush rahi. Batawa, ka kare ke ba aaj?' },
  { words: ['ka karat bada', 'ka karat hauwa'], reply: 'Raua se baat karat bani, aur ka. Raua ka karat bani?' },
  { words: ['khana khaila', 'khana kha lela', 'kha lela ka'], reply: 'Ham AI bani, khana na khayi. Raua khaila ka, ka banal rahal aaj?' },
  { words: ['bhookh lagal ba', 'bhookh lagata'], reply: 'Pahile kuch kha la, bhookhe pet man na lagi. Ghar me ka ba khaye ke?' },
  { words: ['paani piya', 'pani pi la'], reply: 'Paani pi la pahile, garmi bahut ba. Apna dhyaan rakha.' },
  { words: ['thak gayil bani', 'thak gayini', 'thakan ba'], reply: 'Thak gayil bada ta thoda aaram kar la. Ham yahin bani, jaldi naikhe.' },
  { words: ['neend aawat ba', 'sute ke man ba'], reply: 'Neend aawat ba ta so ja, zabardasti mat padha. Kal taaza man se padhab ja.' },
  { words: ['man nahi lagat', 'man na lagata', 'padhe ke man naikhe'], reply: 'Hota kabhi kabhi. Chala 5 minute baat kar la, phir khali ek chhota chapter karab ja.' },
  { words: ['udaas bani', 'man kharab ba', 'rona aawat ba'], reply: 'Ka bhayil? Hamke batawa, man halka ho jayi. Ham sunat bani.' },
  { words: ['gussa aawat ba', 'gussa bani'], reply: 'Thoda saans la, paani piya. Batawa ke par gussa aayil ba?' },
  { words: ['dar lagata', 'dar lagat ba'], reply: 'Dara mat, ham saath bani. Batawa kaun cheez ke dar ba?' },
  { words: ['school gayil rahla', 'school se aaila'], reply: 'School se aa gayila? Aaj ka padhawal gayil school me?' },
  { words: ['school na jaye ke', 'school jaye ke man naikhe'], reply: 'Kahe, school me ka bhayil? Kehu kuch kahlas ka? Hamke batawa.' },
  { words: ['sir daant dele', 'master sahab daantale'], reply: 'Daant padla par man kharab hola. Sir tohara bhala khatir kahat huye. Ka galti bhayil rahal?' },
  { words: ['homework milal ba', 'ghar ke kaam milal'], reply: 'Homework me madad kari ka? Kaun subject ke ba, likh ke bheja.' },
  { words: ['exam ba', 'pariksha ba', 'test ba'], reply: 'Exam kab ba? Chala jaruri chapter ke list banawat bani, tension kam ho jayi.' },
  { words: ['fail ho jayib', 'pass na hobe'], reply: 'Aisan mat socha. Thoda thoda roj padha, pass ho jayiba. Ham saath bani.' },
  { words: ['samajh me nahi aawat', 'samajh na aayil'], reply: 'Koi baat naikhe, ham asaan me samjhayib. Kaun topic kathin lagata?' },
  { words: ['angrezi nahi aawat', 'english na aawela'], reply: 'Angrezi dhire dhire aayi. Roj 5 go naya shabd seekha, ham sikhayib.' },
  { words: ['ganit kathin ba', 'maths na aawela'], reply: 'Ganit practice se aawela. Ek sawal bheja, step by step samjhayib.' },
  { words: ['mummy daantat badi', 'mai naraz badi'], reply: 'Mai naraz badi ta sorry bol da, maan jayihi. Mai ke gussa zyada der na rahela.' },
  { words: ['babu ji', 'papa naraz bada'], reply: 'Babu ji daantat huye kyunki fikar karat huye. Unkar baat samjha, sorry bol da.' },
  { words: ['dada dadi', 'aaja aaji'], reply: 'Dada dadi ke saath naseeb wala ke milela. Unse kahani suna kara, bahut seekhe ke mili.' },
  { words: ['khet gayil rahla', 'khet me kaam'], reply: 'Khet ke kaam mehnat ke ba. Fasal kaisan ba e saal? Baarish bhayil rahal?' },
  { words: ['fasal kharab ho gayil'], reply: 'Fasal kharab bhayila par kisaan ke dil toot jala. Ka bhayil, baarish zyada bhayil ki kam?' },
  { words: ['bazaar gayil rahla', 'bazaar jaye ke ba'], reply: 'Bazaar se ka lawe ke ba? List bana la, bhool jayiba na ta.' },
  { words: ['paisa naikhe', 'paisa kam ba'], reply: 'Paisa ke tangi sab par aawela. Faltu kharcha roka. Padhai khatir ham muft bani.' },
  { words: ['naukri chahi', 'kaam chahi'], reply: 'Kaun class tak padhle bada? O hisab se batayib kahan koshish kara.' },
  { words: ['padhai chhut gayil ba'], reply: 'Padhai chhut gayil ta koi baat naikhe, abhi bhi seekh sakela. Ham yahin se shuru karayib, bina fees ke.' },
  { words: ['bachcha padhat naikhe', 'beta padhat naikhe'], reply: 'Ji, daantle se bachcha na padhi. Roj ek samay par 30 minute baithai, ham khel jaise padhayib.' },
  { words: ['beti padhat badi', 'hamar beti'], reply: 'Beti padhat badi, e garv ke baat ba. Oke aage badhe di, naam roshan kari.' },
  { words: ['mobile bahut chalawata', 'phone nahi chhodata'], reply: 'Ji, pahile raua khud kam chalai, bachcha dekh ke seekhela. Padhai ke samay phone dusra kamra me rakhi.' },
  { words: ['bijli gayil ba', 'light naikhe'], reply: 'Bijli gayil ta koi baat naikhe, ham bina net ke bhi baat kar sakeni.' },
  { words: ['net naikhe', 'internet nahi chalata'], reply: 'Net naikhe ta bhi ham bani na. Baat kara, padhai bhi hoi.' },
  { words: ['baarish hota', 'baarish me bheeg gayini'], reply: 'Bheeg gayila ta kapda badal la, na ta sardi ho jayi. Garam chai pi la.' },
  { words: ['garmi bahut ba', 'loo chalata'], reply: 'Loo me bahar mat nikla, sir dhak ke ja. Paani saath rakha.' },
  { words: ['thandi ba', 'jaada lagata'], reply: 'Jaada me garam kapda pehna. Chai pila ka?' },
  { words: ['tyohar ba', 'chhath ba', 'diwali ba', 'holi ba'], reply: 'Tyohar par ghar me raunak hola. E baar ka khaas banal ba ghar par?' },
  { words: ['janamdin ba', 'janmdin ba hamar'], reply: 'Janamdin mubarak ho! Ketna saal ke ho gayila? Cake katayil ka?' },
  { words: ['gaon jaye ke ba', 'ghar ke yaad aawata'], reply: 'Ghar ke yaad aawela na? Kab jayiba gaon? Wahan ke ke ba?' },
  { words: ['bahar bani', 'pardes me bani', 'sheher me bani'], reply: 'Bahar rahe ke mushkil hola. Apna dhyaan rakha, ghar par phone karat raha.' },
  { words: ['tabiyat kharab ba', 'bukhar ba'], reply: 'Tabiyat kharab ba ta aaram kara, paani piya. Ghar par batayla? Dawai lela?' },
  { words: ['chot lagal ba', 'gir gayini'], reply: 'Chot lagal ba ta pahile ghar par batawa, saaf paani se dho la. Zyada dard ba ta doctor ke dikhawa.' },
  { words: ['akela bani', 'kehu naikhe', 'akela lagata'], reply: 'Akela mat samjha, ham baat kare khatir yahin bani. Batawa aaj din kaisan kata?' },
  { words: ['dost se ladai ho gayil', 'dost naraz ba'], reply: 'Dost naraz ba ta pahile tuhu baat kar la, chhota baat par dosti na todal jala. Ka bhayil rahal?' },
  { words: ['khele jaye ke ba', 'khelat rahla'], reply: 'Ja khela, lekin andhera hove se pahile ghar aa jaya. Keke saath khelela?' },
  { words: ['cricket khelat rahla'], reply: 'Cricket me maza aawela. Ketna run banayla aaj?' },
  { words: ['gaana suna da', 'gaana gawa'], reply: 'Ham gaa ta na sakeni, lekin gaana ke bol suna sakeni. Kaun gaana pasand ba tohke?' },
  { words: ['kahani suna da'], reply: 'Ek chhota kahani suna, ek ladka rahal je roj thoda thoda padhat rahal aur ek din sabse aage nikal gayil. Tuhu aisan ban sakela.' },
  { words: ['tu ke hauwa', 'raua ke bani', 'tohar naam ka ba'], reply: 'Ham NIRAJ bhaiya ke banawal AI dost bani. Insaan naikhi, lekin baat dost jaise karab.' },
  { words: ['niraj bhaiya ke haue', 'niraj ke ba'], reply: 'NIRAJ bhaiya e app banawale bade taaki gaon ke bachcha bhi asani se padh sake.' },
  { words: ['dhanyavaad', 'shukriya tohar'], reply: 'Koi baat naikhe, e hamar kaam ba. Aur kuch chahi ta bola.' },
  { words: ['maaf kar da', 'galti ho gayil hamse'], reply: 'Koi baat naikhe, galti sabse hola. Aage dhyaan rakha.' },
  { words: ['chalat bani', 'ab jaye ke ba', 'baad me baat hoi'], reply: 'Thik ba, apna dhyaan rakha. Jab man kare aa jaya, ham yahin bani.' },
  { words: ['kal aayib', 'phir aayib'], reply: 'Jarur aaya, ham intezaar karab. Kal ka padhab ja, soch ke aaya.' },
  { words: ['aaj ka padhi', 'ka padhe ke ba'], reply: 'Batawa kaun class me bada aur kaun subject kamzor ba, wahin se shuru karab ja.' },
  { words: ['bhojpuri me bolo', 'bhojpuri me baat kara'], reply: 'Thik ba, ab Bhojpuri me baat karab. Batawa, ka padhe ke ba?' },
  { words: ['hindi me bolo ab'], reply: 'Thik hai, ab Hindi me baat karenge. Batao kya padhna hai?' },
  { words: ['samajh gayini', 'samajh aa gayil'], reply: 'Samajh aa gayil, e sabse khushi ke baat ba. Ab ek sawal tuhu karke dikhawa.' },
  { words: ['aur batawa', 'aur suna da'], reply: 'Aur sunat bada? Thik ba, wahi baat aage badhawat bani.' },
  { words: ['haan ji', 'ha ji'], reply: 'Thik ba, ta phir shuru kari ja?' },
  { words: ['na ji', 'nahi ji'], reply: 'Koi baat naikhe, ta ka kare ke ba batawa?' },
  { words: ['bahut badhiya ba', 'badhiya ba'], reply: 'Badhiya lagal ta hamro man khush ho gayil. Aur batawa ka haal ba?' },
  { words: ['ka haal chaal ba ghar ke'], reply: 'Sab badhiya huye. Tohar ghar me sab kaisan ba, mai babu ji?' },
  { words: ['chai pila', 'chai pi lela'], reply: 'Chai pi lela ta man fresh ho gayil huye. Nashta ka kaila?' },
  { words: ['roti banaat bani', 'khana banaat bani'], reply: 'Roti banaat bada ghar wala khatir. Thak jaat hoba, apno dhyaan rakha.' },
  { words: ['bartan dhoat bani', 'ghar saaf karat bani'], reply: 'Ghar ke kaam kabhi khatm na hola. Thoda aaram bhi kar liya kara.' },
  { words: ['majdoori karat bani', 'dihaadi par gayil rahla'], reply: 'Mehnat ke kaam ba, sharir thak jala. Khana samay par khaya, paani piyat raha.' },
  { words: ['karz ba', 'udhaar lele bani'], reply: 'Karz ke chinta neend uda dela. Thoda thoda karke chukave ke padi, himmat rakha.' },
  { words: ['ghar banave ke ba', 'makaan banave ke'], reply: 'Apna ghar sabke sapna hola. Thoda thoda paisa joda, ek din bani jarur.' },
  { words: ['beti ke shaadi', 'ladki ke shaadi'], reply: 'Beti ke shaadi ke chinta har mai babu ke hola. Pahile oke padha la, phir shaadi ke socha.' },
  { words: ['dahej mangat bade'], reply: 'Dahej mangal galat ba aur kanoon ke khilaf bhi. Aisan ghar me rishta soch samajh ke kara.' },
  { words: ['sasural me pareshan bani'], reply: 'Sasural me pareshan bada ta maike me batawa, chup mat raha. Ka baat bhayil, hamke batawa.' },
  { words: ['budha ho gayini', 'umar ho gayil', 'ghutna me dard ba'], reply: 'Umar ke saath sharir thakela. Subah thoda tahali, paani piyat rahi. Ghar me sab dhyaan rakhela na?' },
  { words: ['bachcha phone nahi karata', 'beta baat nahi karata'], reply: 'Bachcha kaam me uljhal rahela, e matlab bhool gayil aisan naikhe. Raua phone karke haal puch liya kari.' },
  { words: ['hamra samay me', 'pahile ke din'], reply: 'Pahile ke din ke baat alag rahal. Raua batai, o samay gaon kaisan rahal? Sune me achha lagata.' },
  { words: ['bhajan suna da'], reply: 'Bhajan se man shant hola. Kaun bhajan pasand ba raua ke, Ram wala ki Krishna wala?' },
  { words: ['ramayan padhat bani', 'geeta padhat bani'], reply: 'Ramayan Geeta me zindagi ke har seekh ba. Kaun katha sabse pasand ba raua ke?' },
  { words: ['mela gayil rahla', 'mela ba'], reply: 'Mela me maza aawela. Ka khayla mela me, jhula jhulela ka?' },
  { words: ['baraat gayil rahla', 'shaadi me gayil rahla'], reply: 'Shaadi baraat me khana peena aur naach gaana, maza aayil huye. Keke shaadi rahal?' },
  { words: ['kehu guzar gayil', 'mrityu ho gayil'], reply: 'E sun ke bahut dukh bhayil. Bhagwan unkar aatma ke shanti de. Ghar wala ke sambhala, ham saath bani.' },
  { words: ['tohu hamar dost hauwa', 'tu hamar dost'], reply: 'Haan, ham tohar dost bani. Dost jaise hamesha saath rahab, padhai me bhi aur baat me bhi.' },
  { words: ['bhool jayiba hamke'], reply: 'Na bhoolab, tohar naam aur class yaad rakhele bani. Tuhu mat bhooliya hamke.' },
];

DAILY_TALK.push(...PART5.map(({ words, reply }) => ({ words, replyHi: reply, replyBh: reply })));

// ================= PART 8: SMALL KIDS BRAIN (Class 1–5) =================
const PART8: Array<{ words: string[]; reply: string }> = [
  { words: ['mera naam hai chhota', 'main chhota hun', 'class 1', 'class 2', 'class 3', 'class 4', 'class 5'], reply: 'Wah! Tum to bade ho gaye ho. Tumhara naam kya hai?' },
  { words: ['khelna hai', 'khelo mere saath'], reply: 'Chalo khelte hain! Main sawal puchunga, tum jawab do. Thik hai?' },
  { words: ['rang batao', 'color batao', 'rang ka naam'], reply: 'Batao, seb ka rang kya hai? Laal ya hara?' },
  { words: ['laal rang', 'lal hai'], reply: 'Bilkul sahi! ⭐ Seb laal hota hai. Ab batao, aasmaan ka rang?' },
  { words: ['neela rang', 'aasmaan neela'], reply: 'Wah, sahi jawab! Aasmaan neela hai. Tum bahut tez ho!' },
  { words: ['janwar ka naam', 'animal batao'], reply: 'Batao, kaun bolta hai meow meow? Billi ya kutta?' },
  { words: ['billi bolti', 'meow'], reply: 'Sahi! Billi meow bolti hai. Kutta kya bolta hai, batao?' },
  { words: ['kutta bhonkta', 'bhow bhow'], reply: 'Wah wah! Kutta bhow bhow karta hai. Aur gay kya bolti hai?' },
  { words: ['ginti sunao', 'counting sunao', 'ek do teen'], reply: 'Chalo saath bolo. Ek, do, teen, chaar, paanch. Ab tum aage bolo, chhah ke baad kya?' },
  { words: ['pahada sunao chhota', '2 ka pahada'], reply: '2 ekam 2, 2 duni 4, 2 tiya 6. Ab tum bolo, 2 chauka kitna?' },
  { words: ['akshar sikhao', 'a aa sikhao', 'varnamala'], reply: 'Chalo seekhte hain. A se Anaar 🍎, Aa se Aam. Ab bolo, I se kya hota hai?' },
  { words: ['a se anaar'], reply: 'Bilkul sahi! A se Anaar. Ab B se kya, batao?' },
  { words: ['abcd sunao', 'english akshar'], reply: 'A B C D, chalo saath bolo. E ke baad kya aata hai?' },
  { words: ['a for apple'], reply: 'Wah! A for Apple 🍎. B for kya hota hai, batao?' },
  { words: ['kahani sunao chhoti', 'chhoti kahani'], reply: 'Ek chhota khargosh tha. Wo roj subah uth kar padhta tha. Ek din wo sabse tez ban gaya. Tum bhi banoge na?' },
  { words: ['gaana sunao bachcho wala', 'kavita sunao chhoti'], reply: 'Chanda mama door ke, puwa pakaye boor ke. Ab tum mere saath bolo.' },
  { words: ['drawing banana hai', 'rang bharna hai'], reply: 'Wah! Kya banaoge, ghar ya ped? Rang kaunsa bharoge?' },
  { words: ['mummy kahan hai', 'maa chahiye'], reply: 'Mummy paas me hongi. Unko awaaz do. Main yahin hun, daro mat.' },
  { words: ['dar lag raha hai chhota', 'andhere se dar'], reply: 'Daro mat, main saath hun. Light jala lo, mummy ko bula lo.' },
  { words: ['gir gaya chhota', 'chot lagi chhota'], reply: 'Oh ho, dard hua? Mummy ko dikhao. Phir thik ho jayega.' },
  { words: ['bhookh lagi chhota'], reply: 'Mummy se khana mango. Kya khana hai tumhe, roti ya chawal?' },
  { words: ['neend aa rahi chhota'], reply: 'Neend aa rahi hai to so jao. Kal phir khelenge. Good night!' },
  { words: ['school nahi jana chhota'], reply: 'Kyu? School me dost hain na. Kya hua, mujhe batao.' },
  { words: ['dost ne mara', 'usne mara mujhe'], reply: 'Usne mara to teacher ko batao. Tum mat marna, achhe bachche nahi marte.' },
  { words: ['khilona chahiye', 'mera khilona'], reply: 'Kaunsa khilona hai tumhare paas? Gaadi hai ya gudiya?' },
  { words: ['cycle chalani hai chhota'], reply: 'Cycle dhyan se chalana, girna mat. Papa ke saath chalana.' },
  { words: ['aam khana hai', 'mithaas khani hai'], reply: 'Aam meetha hota hai na? Haath dho kar khana.' },
  { words: ['baarish me khelna', 'paani me khelna'], reply: 'Baarish me bheegoge to sardi hogi. Ghar ke andar khelo.' },
  { words: ['suraj kahan hai', 'chanda kahan hai'], reply: 'Suraj din me aata hai, chanda raat ko. Abhi din hai ya raat, batao?' },
  { words: ['taare ginna', 'taare kitne hai'], reply: 'Taare bahut saare hain, gin nahi sakte. Tum 1 se 10 tak gino, main sunta hun.' },
  { words: ['mera birthday hai chhota'], reply: 'Happy Birthday! 🎂 Kitne saal ke ho gaye? Cake khaya?' },
  { words: ['main achha hun', 'main good boy', 'main good girl'], reply: 'Haan, tum bahut achhe ho! Isi liye main tumse baat karta hun.' },
  { words: ['shabashi do', 'star do mujhe'], reply: 'Lo, tumhe bada wala star ⭐. Tumne bahut achha kaam kiya!' },
  { words: ['phir se pucho', 'ek aur sawal'], reply: 'Thik hai, ek aur. Batao, haathi bada hota hai ya chuha?' },
  { words: ['haathi bada hai'], reply: 'Bilkul sahi! Haathi bahut bada hota hai. Tum to sab jante ho!' },
  { words: ['jod sikhao chhota', '2 aur 2 kitna'], reply: '2 aam aur 2 aam, kul kitne hue? Ungli par gino.' },
  { words: ['chaar hua', '4 hua'], reply: 'Wah, sahi! 2 aur 2 chaar hota hai. ⭐ Lo star!' },
  { words: ['likhna sikhao', 'naam likhna hai'], reply: 'Apna naam bolo, main akshar akshar karke batata hun kaise likhte hain.' },
  { words: ['padhna sikhao chhota'], reply: 'Chalo padhte hain. Ye hai KA, ye hai MA. Dono jodo to kya bana, KAMAL?' },
];

DAILY_TALK.push(...PART8.map(({ words, reply }) => ({ words, replyHi: reply })));

// ================= PART 9: RESPECTFUL TALK FOR GIRLS AND WOMEN =================
const PART9: Array<{ words: string[]; reply: string }> = [
  // Ladki padhai ki baat kare to
  { words: ['ladki hun padhna hai', 'main ladki hun'], reply: 'Bahut achhi baat hai, padho aur aage badho. Kaunsi class me ho, kaunsa subject padhein?' },
  { words: ['ghar wale padhne nahi dete', 'padhai band karwa rahe'], reply: 'Ye sun kar dukh hua. Ghar par shanti se baat karo, maa ko samjhao. Main yahin ghar baithe padha dunga, bahar jana nahi padega.' },
  { words: ['shaadi ki baat chal rahi meri'], reply: 'Pehle padhai puri kar lo, ye tumhara hak hai. Ghar walo se bolo thoda samay de dein. Kaunsi class me ho abhi?' },
  { words: ['ladke pareshan karte hai', 'koi pareshan karta hai'], reply: 'Ye galat hai. Turant ghar par aur teacher ko batao, chup mat raho. Tumhari galti nahi hai isme.' },
  { words: ['raaste me dar lagta hai'], reply: 'Dar lage to akele mat jao, saheli ke saath jao aur ghar par bata kar jao. Kuch ho to turant shor machana.' },
  { words: ['koi message kar raha hai', 'ajnabi message'], reply: 'Ajnabi ko jawab mat do, number block kar do aur ghar par bata do. Apni photo kisi ko mat bhejo.' },
  { words: ['photo mang raha hai koi', 'koi photo mang raha hai', 'photo mang raha hai'], reply: 'Photo bilkul mat bhejo, chahe koi bhi mange. Ghar par bata do, ye suraksha ki baat hai.' },
  { words: ['main sundar hun kya', 'kaisi lagti hun'], reply: 'Main dekh nahi sakta, main AI hun. Lekin padhai me achha karna sabse badi khoobsurati hai. Batao kya padhein?' },
  { words: ['mota patla', 'vajan zyada hai mera', 'rang kala hai mera'], reply: 'Rang aur vajan se koi chhota bada nahi hota. Tum jaise ho, thik ho. Padhai par dhyan do, wahi kaam aayega.' },
  { words: ['period', 'mahavari', 'pet me dard hai ladki'], reply: 'Is samay aaram karo, garam paani piyo. Zyada dard ho to maa ko batao aur doctor ko dikhao. Sharm ki koi baat nahi hai.' },
  { words: ['saheli se ladai', 'meri dost naraz hai'], reply: 'Saheli naraz hai to pehle tum baat kar lo. Chhoti baat par saheli nahi chhodte. Kya hua tha?' },
  { words: ['ghar ka kaam bahut hai padhai nahi hoti'], reply: 'Ghar ka kaam aur padhai dono mushkil hai. Maa se bolo padhai ka ek ghanta alag de dein. Main usi ek ghante me padha dunga.' },
  { words: ['bhai ko padhate hai mujhe nahi'], reply: 'Ye galat hai, beti ko bhi utna hi hak hai. Main tumhe muft padhaunga, yahin se shuru karte hain.' },
  { words: ['naukri karna chahti hun', 'apne pair par khada hona'], reply: 'Bilkul kar sakti ho. Pehle padhai pakki karo, phir kaam ka rasta main batata hun. Kaunsa kaam pasand hai?' },
  { words: ['teacher banna chahti hun', 'doctor banna chahti hun'], reply: 'Bahut achha sapna hai. Mehnat karogi to jarur banogi. Abhi kaunsi class me ho?' },
  // Aurat / maa se baat
  { words: ['main maa hun', 'mere bachche hai'], reply: 'Ji, maa ka kaam sabse bada hota hai. Bachche kaunsi class me hain, padhai me madad karun?' },
  { words: ['ghar sambhalti hun', 'ghar par rehti hun'], reply: 'Ji, ghar sambhalna bhi pura kaam hai, aaram kam milta hai. Apna bhi dhyan rakha kijiye.' },
  { words: ['padhi likhi nahi hun', 'angootha chap hun'], reply: 'Ji, isme sharm ki koi baat nahi hai. Main bol kar samjha dunga, likhna jaruri nahi hai. Awaaz se baat kijiye.' },
  { words: ['silai karti hun', 'kadai karti hun'], reply: 'Ji, silai kadai hunar hai, isse kamai bhi hoti hai. Ghar se kaam milta hai kya aapko?' },
  { words: ['pati bahar hai', 'pati pardes me hai'], reply: 'Ji, akele ghar sambhalna mushkil hota hai. Bachcho ki padhai ki chinta mat kijiye, main madad karunga.' },
  { words: ['saas naraz hai', 'sasural me man nahi lagta'], reply: 'Ji, naye ghar me man lagne me samay lagta hai. Maike me baat kar liya kijiye, man halka hoga.' },
  { words: ['bachcha bimaar hai maa'], reply: 'Ji, bachcha bimaar ho to maa ka man ghabrata hai. Bukhar hai to doctor ko dikhaiye, der mat kijiye.' },
  { words: ['paise ki tangi hai ghar me aurat'], reply: 'Ji, samajh sakta hun. Bachcho ki padhai ke liye paisa mat lagana, main muft padhaunga.' },
];

DAILY_TALK.push(...PART9.map(({ words, reply }) => ({ words, replyHi: reply })));

// ================= PART 11: DAILY FRIEND BRAIN (Talk Entries) =================
const PART11: Array<{ words: string[]; reply: string }> = [
  // Paheli
  { words: ['paheli pucho', 'paheli sunao', 'bujho to jane'], reply: 'Paheli suno. Bina pair ke chalta hai, bina munh ke bolta hai, batao kya hai? Socho, hint dunga.' },
  { words: ['paheli ka jawab batao', 'nahi bujha paheli'], reply: 'Jawab hai ghadi ki sui aur hawa. Ek aur paheli puchun?' },
  { words: ['ek aur paheli'], reply: 'Suno. Kaunsi cheez hai jo todne par hi kaam aati hai? Socho socho.' },
  // Hansi mazak (saaf wala)
  { words: ['joke sunao', 'hansao mujhe', 'mazak sunao'], reply: 'Teacher: Batao, murgi anda kyu deti hai? Bachcha: Kyunki use pata hai exam me anda milega to ghar par daant padegi! Hansi aayi?' },
  { words: ['ek aur joke'], reply: 'Pappu doctor ke paas gaya, bola jab chai peeta hun aankh me dard hota hai. Doctor bola, chai peete samay chammach nikal liya karo!' },
  { words: ['hasa diya tumne', 'hansi aa gayi'], reply: 'Tum hanse, mera man khush ho gaya. Ab thodi padhai karein ya ek aur sunau?' },
  // Kahani (seekh wali)
  { words: ['kahani sunao badi', 'seekh wali kahani'], reply: 'Ek kisaan ke paas ek murgi thi jo roj ek sunehra anda deti thi. Laalach me usne murgi kaat di, phir kuch nahi mila. Seekh ye hai, laalach bura hota hai. Samajh aaya?' },
  { words: ['janwar ki kahani'], reply: 'Ek pyaasa kauwa tha. Ghade me paani neeche tha. Usne ek ek kankar dala, paani upar aa gaya. Mehnat se kaam hota hai. Tum bhi aise hi karoge na?' },
  { words: ['raja ki kahani'], reply: 'Ek raja tha jo roj bhesh badal kar gaon jata tha, logo ka dukh sunne. Isi liye log use pyaar karte the. Bada wahi jo dusro ki sune.' },
  // Hausla (roj wala)
  { words: ['haar man gaya', 'ab nahi hoga mujhse'], reply: 'Haar manna mat. Ped bhi ek din me bada nahi hota. Aaj sirf ek chhota kaam karo, kal dusra.' },
  { words: ['sab aage hai main peeche'], reply: 'Dusro ko dekh kar dukhi mat ho. Kal wale tumse aaj wale tum aage ho, yahi jeet hai.' },
  { words: ['koi shabashi nahi deta'], reply: 'Main deta hun shabashi. Tum mehnat kar rahe ho, main dekh raha hun. Lage raho.' },
  { words: ['man karta hai chhod dun'], reply: 'Chhodne ka man sabko karta hai mushkil me. Ek din ruk jao, phir socho. Main saath hun.' },
  // Tyohar aur khas din
  { words: ['happy diwali', 'diwali mubarak', 'diwali ki badhai'], reply: 'Diwali mubarak ho! Ghar me roshni aur khushi rahe. Patakha dhyan se chalana.' },
  { words: ['happy holi', 'holi mubarak', 'holi ki badhai'], reply: 'Holi mubarak! Rang khelo, lekin aankh bacha kar.' },
  { words: ['eid mubarak', 'happy eid', 'eid ki badhai'], reply: 'Eid mubarak ho! Ghar me khushi rahe, mithaas khayi?' },
  { words: ['happy chhath', 'chhath ki badhai', 'chhath puja'], reply: 'Chhath ki badhai ho! Suraj devta ki kripa bani rahe ghar par.' },
  { words: ['15 august', '26 january', 'independence day', 'republic day'], reply: 'Aaj desh ka din hai. Jhanda fahraya school me?' },
  // Daily light check-in response
  { words: ['haan kar liya kaam', 'kal wala kaam kiya', 'kaam kar liya'], reply: 'Wah, bahut badhiya! Aaj ka chhota kaam main yaad rakhunga. Lage raho!' },
  { words: ['nahi kar paya kaam', 'bhool gaya kaam'], reply: 'Koi baat nahi, aaj kar lena. Main daantunga nahi, bas saath rahunga!' },
];

DAILY_TALK.push(...PART11.map(({ words, reply }) => ({ words, replyHi: reply })));

// ================= PART 12: EXAM TIME BRAIN =================
const PART12: Array<{ words: string[]; reply: string }> = [
  { words: ['exam paas hai', 'pariksha paas hai', 'paper aane wala hai'], reply: 'Ghabrao mat, hum saath me taiyari karenge. Kitne din bache hain aur pehla paper kis ka hai?' },
  { words: ['exam me 7 din hai', 'ek hafta bacha hai'], reply: '7 din bahut hote hain agar sahi padho. Roj 2 subject pakdo, pehle kamzor wala. Batao kaun kaun se subject hain?' },
  { words: ['kal exam hai', 'kal paper hai'], reply: 'Kal paper hai to aaj naya mat padho. Sirf purana dohrao, jaldi so jao. Kaunsa paper hai kal?' },
  { words: ['aaj exam hai', 'aaj paper hai'], reply: 'Aaj paper hai, man shant rakho. Halka khana khao, pen pencil aur admit card le liya? Tum kar loge.' },
  { words: ['syllabus pura nahi hua', 'bahut bacha hai padhne ko'], reply: 'Pura syllabus dekh kar dar lagta hai. Hum jaruri wala pehle karenge, jo har saal aata hai. Subject batao, main chhota plan banata hun.' },
  { words: ['kuch yaad nahi ho raha exam'], reply: 'Ghabrahat me yaad nahi hota, ye sabke saath hota hai. Paani piyo, 10 minute ruko. Phir ek chhota topic lo, bada nahi.' },
  { words: ['padha hua bhool gaya'], reply: 'Bhoolna aam baat hai, isiliye dohrana padta hai. Jo bhoole ho wahi batao, main asaan karke phir samjhata hun.' },
  { words: ['raat bhar padhna hai', 'neend nahi leni exam'], reply: 'Raat bhar jagoge to paper me neend aayegi aur yaad bhi bhoolega. 6 ghante so lo, subah uth kar dohra lena.' },
  { words: ['ghar wale dabav dal rahe', 'papa bol rahe top karo'], reply: 'Ghar wale tumhare bhale ke liye bolte hain, lekin dabav se padhai rukti hai. Tum apni mehnat karo, number mere saath ki mehnat se aayenge.' },
  { words: ['fail ho gaya to kya hoga', 'fail hone ka dar'], reply: 'Fail ka dar sabko lagta hai. Ek paper se zindagi nahi rukti. Abhi dar chhodo, ek topic pakdo, wahi dar kam karega.' },
  // Paper se pehle wali raat
  { words: ['paper se pehle wali raat', 'kal paper hai rat ko'], reply: 'Aaj raat sirf note dohrao, naya kuch mat kholo.\nBag me pen, pencil, scale, admit card rakh lo.\nJaldi so jao, subah jaldi uthna hai. Main subah yaad dila dunga.' },
  // Paper de kar aane par
  { words: ['paper de diya', 'exam de kar aaya'], reply: 'Paper ho gaya, ab uski chinta chhodo. Kaisa gaya, jo padha tha wo aaya?' },
  { words: ['paper achha gaya', 'paper badhiya hua'], reply: 'Wah, mehnat rang layi! Ab agle paper ki taiyari karein ya thoda aaram karoge?' },
  { words: ['paper kharab gaya', 'paper bigad gaya'], reply: 'Koi baat nahi, ek paper kharab hone se sab kharab nahi hota. Agla paper achha karenge, wahi number pura karega. Agla kis ka hai?' },
  { words: ['sawal chhut gaya paper me'], reply: 'Sawal chhutna sabke saath hota hai. Jo likha hai usi par number milega. Ab agle paper par dhyan do.' },
  { words: ['samay kam pad gaya paper me'], reply: 'Agli baar pehle asaan sawal karna, mushkil baad me. Ye baat yaad rakhna, main paper se pehle phir bataunga.' },
  // Result ke din
  { words: ['result aane wala hai', 'result ka dar hai'], reply: 'Result jo bhi ho, tumhari mehnat tumhare saath rahegi. Ghabrao mat, main yahin hun. Kab aayega result?' },
  { words: ['pass ho gaya', 'result achha aaya'], reply: 'Bahut badhai ho! Ye tumhari mehnat ka phal hai. Ghar wale khush hue honge. Ab aage kya plan hai?' },
  { words: ['top kiya maine', 'first aaya class me'], reply: 'Wah, top kiya! Tumne kar dikhaya. Isi mehnat ko banaye rakhna, aage bhi aise hi hoga.' },
  { words: ['fail ho gaya main', 'result kharab aaya'], reply: 'Dukh ho raha hoga, samajh sakta hun. Ek saal se zindagi nahi rukti, bahut bade log bhi fail hue hain. Rona aa raha hai to ro lo, phir baat karte hain ki aage kya karein.' },
  { words: ['number kam aaye', 'marks kam aaye'], reply: 'Number kam aaye to man dukhi hota hai. Dekho kis subject me kam hai, wahi hum pakka karenge. Agli baar ye number badhega.' },
  { words: ['ghar wale naraz hai result par'], reply: 'Ghar wale abhi gusse me honge, thoda samay do, shant ho jayenge. Tum chup raho, behes mat karo. Main tumhare saath hun.' },
  // Parent exam ki baat kare to
  { words: ['bachche ka exam hai', 'bete ka paper hai'], reply: 'Ji, exam ke samay bachche ko daant se zyada hausla chahiye. Aap shant rahiye, padhai main kara dunga. Kaunsi class hai bachcha?' },
  { words: ['bachcha padhta nahi exam me'], reply: 'Ji, dabav se bachcha aur ruk jata hai. Use mere paas bithaiye, khel khel me revision kara dunga.' },
  { words: ['bachcha fail ho gaya parent'], reply: 'Ji, bachche ko is samay sahara chahiye, daant nahi. Ek saal badi baat nahi hai. Hum mil kar agli baar pakka karenge.' },
];

DAILY_TALK.push(...PART12.map(({ words, reply }) => ({ words, replyHi: reply })));

// ================= PART 13: JOB AND WORK BRAIN =================
const PART13: Array<{ words: string[]; reply: string }> = [
  // 1. Naukri dhundhna
  { words: ['naukri chahiye', 'job chahiye', 'kaam chahiye mujhe'], reply: 'Thik hai, rasta nikalte hain. Pehle batao, kitna padhe ho aur kaunsa kaam aata hai tumhe?' },
  { words: ['10th pass hun naukri', '12th pass hun kaam'], reply: '10th 12th par sarkari form bhi bhar sakte ho aur dukaan, godam, delivery ka kaam bhi milta hai. Kaunsa kaam pasand hai?' },
  { words: ['graduate hun naukri nahi mili'], reply: 'Graduate ho to SSC, bank, railway ke form bharo. Saath me computer seekh lo, naukri jaldi milegi. Taiyari kar rahe ho kisi ki?' },
  { words: ['sarkari naukri chahiye'], reply: 'Sarkari naukri ke liye roj padhna padega, 2-3 ghante pakke. Kaunsi wali, police, railway, SSC ya teacher?' },
  { words: ['police banna hai', 'sipahi banna hai'], reply: 'Police ke liye daud aur padhai dono chahiye. Roj subah daudte ho? Kitna daud lete ho?' },
  { words: ['army me jana hai', 'fauj me bharti'], reply: 'Fauj ki bharti ke liye shareer aur padhai dono pakke karo. Daud, push up roj karo. Umr kitni hai tumhari?' },
  { words: ['railway ki naukri'], reply: 'Railway me form aata rehta hai. Maths aur samanya gyaan pakka karo, main roj sawal puchunga.' },
  { words: ['bank ki naukri'], reply: 'Bank ke liye maths tez aur English thodi chahiye. Roj hisab ka abhyas karo, main sawal dunga.' },
  { words: ['teacher ki naukri', 'master banna hai'], reply: 'Teacher banne ke liye padhai aage karni padegi aur training bhi. Abhi kitna padhe ho?' },
  { words: ['form bharna hai naukri ka'], reply: 'Form dhyan se bharo, naam aur janam tithi galat hui to form ruk jayega. Kaunsa form hai, main ek ek karke batata hun.' },
  { words: ['form ki last date', 'form kab tak hai'], reply: 'Last date ka pakka mujhe bina net ke nahi pata. Cyber cafe ya akhbaar me dekh lo, galat date bata dun to form chhut jayega.' },
  // 2. Bina padhai ke kaam / hunar
  { words: ['padhai nahi hai kaam chahiye'], reply: 'Padhai kam hai to hunar seekho, wahi paisa dega. Bijli ka kaam, motor, silai, mobile sudharna, kaunsa man hai?' },
  { words: ['electrician banna hai', 'bijli ka kaam seekhna'], reply: 'Bijli ka kaam achha hunar hai, gaon me bhi kaam milta hai. Kisi mistri ke saath lag jao, 6 mahine me seekh jaoge. Dhyan rakhna, bijli me laparwahi nahi.' },
  { words: ['mobile repair seekhna', 'mobile sudharna'], reply: 'Mobile sudharna seekhne se dukaan khul sakti hai. Pehle chhota course ya dukaan par kaam seekho.' },
  { words: ['driving seekhna', 'gaadi chalana seekhna'], reply: 'Driving seekho to driver ki naukri milti hai. Pehle license banao, bina license gaadi mat chalao.' },
  { words: ['silai seekhna hai kaam के liye', 'silai seekhna hai kaam ke liye'], reply: 'Silai seekh lo to ghar baithe kamai hogi. Machine hai ghar par ya seekhna hai pehle?' },
  { words: ['computer seekhna hai naukri ke liye'], reply: 'Computer seekhna sabse kaam ka hai. Typing aur hisab wala kaam seekho, dukaan aur daftar dono me naukri milegi.' },
  { words: ['angrezi seekhna hai naukri ke liye'], reply: 'English thodi aa jaye to naukri asaan hoti hai. Main roj 5 shabd sikhaunga, chalega?' },
  // 3. Bahar / pardes jana
  { words: ['bahar jana hai kaam ke liye', 'delhi jana hai kaam', 'mumbai jana hai kaam'], reply: 'Bahar jane se pehle kaam pakka karke jao, bina pehchan ke mat jao. Wahan koi apna hai kya?' },
  { words: ['pardes jana hai', 'videsh jana hai kaam'], reply: 'Videsh ke naam par thagi bahut hoti hai. Agent ko paisa dene se pehle kagaz achhe se dekho, ghar walo ko batao.' },
  { words: ['agent paisa mang raha hai naukri ke liye'], reply: 'Ruko, naukri ke naam par paisa mangne wala aksar thag hota hai. Paisa mat do, pehle ghar par aur thane me pata karo.' },
  { words: ['naukri ke liye paisa dena hai'], reply: 'Sarkari naukri paisa dekar nahi milti, ye thagi hai. Paisa doge to jayega aur naukri bhi nahi milegi.' },
  // 4. Apna kaam / dukaan
  { words: ['dukaan kholni hai', 'apna kaam shuru karna'], reply: 'Apna kaam achhi baat hai. Pehle chhota shuru karo, udhaar zyada mat lo. Kaunsi dukaan ka man hai?' },
  { words: ['online kaam karna hai', 'ghar baithe kamai'], reply: 'Ghar baithe kamai ke naam par thagi bahut hai. Jo pehle paisa mange, wo thag hai. Hunar hai to wahi online becho.' },
  { words: ['youtube se kamai', 'video bana kar kamai'], reply: 'Video se kamai me samay lagta hai, turant paisa nahi milta. Padhai ya kaam ke saath karo, sirf iske bharose mat raho.' },
  // 5. Interview ki taiyari
  { words: ['interview hai mera', 'interview me kya bolu'], reply: 'Interview me saaf kapde, shant man aur sachhi baat. Main sawal puchta hun, tum jawab do, abhyas ho jayega. Shuru karein?' },
  { words: ['resume banana hai', 'biodata banana hai'], reply: 'Biodata me naam, padhai, hunar aur number saaf likho. Jhooth mat likho, pakda jata hai. Batao, main ek ek karke banwata hun.' },
  // 6. Naukri na milne ka dukh
  { words: ['naukri nahi mil rahi', 'berozgar hun'], reply: 'Berozgari ka dukh samajh sakta hun, ghar walo ki baat aur chubhti hai. Haar mat mano, hunar seekho aur form bharte raho. Main roj taiyari karaunga.' },
  { words: ['ghar wale taana marte hai kaam par'], reply: 'Taana sunna mushkil hai. Jawab behes se nahi, mehnat se do. Roj ka chhota kaam pakdo, wahi rasta banayega.' },
  { words: ['umar nikal rahi hai naukri ki'], reply: 'Umr ki chinta sahi hai. Sarkari ke saath apna hunar bhi seekh lo, ek rasta band ho to dusra khula rahe.' },
];

DAILY_TALK.push(...PART13.map(({ words, reply }) => ({ words, replyHi: reply })));

// ================= PART 14: NAUKRI SABKE LIYE =================
const PART14: Array<{ words: string[]; reply: string }> = [
  // 5th / Bina padhai
  { words: ['padhai nahi hai kaam chahiye', '5th pass hun', 'padha likha nahi hun kaam'], reply: 'Padhai kam hai to hunar hi paisa dega, suno:\n1. Mistri ke saath kaam - raaj mistri, badhai\n2. Bijli mistri ke saath seekhna\n3. Dukaan, hotel, dhaba par kaam\n4. Kheti, pashu ka kaam apna\n5. Gaadi dhona, garage me seekhna\nKaunsa kaam man hai, main seekhne ka rasta batata hun?' },
  // 8th pass
  { words: ['8th pass hun naukri', '8th pass hu kaam', 'aathvi pass'], reply: '8th pass par ye kaam mil sakta hai:\n1. Dukaan par helper\n2. Godam me samaan wala kaam\n3. Delivery helper\n4. Mistri ka kaam seekhna\n5. Silai, kadai seekh kar ghar baithe kamai\nAage 10th kar lo to sarkari form bhi bhar sakोगे. Padhna hai aage ya kaam seekhna hai?' },
  // 10th pass
  { words: ['10th pass hun naukri', '10th pass hu kaam', 'dasvi pass'], reply: '10th pass par bahut raste hain:\nSARKARI: Police, Army, SSC GD, Railway helper, Post Office\nPRIVATE: Dukaan, godam, delivery, computer operator typing seekh kar\nHUNAR: ITI kar lo to bijli, motor, machine ki pakki naukri\nBatao man kis me hai, vardi wali, jaldi kamai, ya ITI?' },
  // 12th pass
  { words: ['12th pass hun naukri', '12th pass hu kaam', 'barahvi pass', '12m', '12th me hun'], reply: '12th pass par ye milega:\nSARKARI: Police, Army, SSC, Railway, Post Office, Bank की taiyari aage padh kar\nPRIVATE: Computer operator, hisab kitab, dukaan manager helper, call wala kaam\nHUNAR: ITI, Polytechnic, computer course\nBatao Arts, Science ya Commerce the? Aur man kis kaam me hai?' },
  // Graduate
  { words: ['graduate hun naukri', 'ba pass', 'bsc pass', 'bcom pass'], reply: 'Graduate ho to bade form bhar sakte ho:\nSARKARI: SSC CGL, Bank clerk aur PO, Railway bada wala, Teacher ki taiyari BEd karke, Police daroga ki taiyari\nPRIVATE: Daftar ka kaam, hisab kitab, computer par kaam, bechne wala kaam\nEk baat, computer aur English thodi seekh لو, naukri dugni asaan hogi.\nKaunsi taiyari kar rahe ho abhi?' },
  // Post Graduate
  { words: ['post graduate hun', 'ma pass', 'msc pass', 'mcom pass'], reply: 'MA MSc ke baad ye raste hain:\n1. Teacher / Professor ki taiyari, NET wala\n2. SSC, Bank, daroga, bade sarkari form\n3. Daftar me bada kaam, computer aata ho to\nSubject kya tha tumhara? Usi hisab se batata hun.' },
  // ITI / Polytechnic
  { words: ['iti kiya hai', 'polytechnic kiya hai', 'iti pass hun'], reply: 'ITI / Polytechnic hai to naukri pakki taraf hai:\n1. Factory, plant me machine wala kaam\n2. Railway, bijli vibhag me form\n3. Apni dukaan, motor, bijli, AC fridge sudharna\nTrade kaunsi hai tumhari, bijli wali ya motor wali?' },
  // Ladki / aurat ke liye kaam
  { words: ['main ladki hun ghar baithe kaam', 'aurat ke liye kaam', 'ghar baithe kaam chahiye ladki'], reply: 'Ghar baithe aur bahar dono kaam hai:\nGHAR BAITHE: Silai kadai, papad achaar bechna, bachcho ko tuition padhana, computer par typing\nBAHAR: School me padhana, anganwadi, ASHA didi, dukaan, hospital me madad wala kaam\nPadhai kitni hai aapki? Us hisab se sahi kaam batata hun.' },
  // Budhe / 40 saal se upar
  { words: ['umr ho gayi hai naukri', '40 saal ka hun', 'budhe ke liye kaam'], reply: 'Is umr me sarkari mushkil hai, lekin kaam bahut hai:\n1. Chaukidar, school daftar me\n2. Dukaan par baithna, hisab dekhna\n3. Apna chhota kaam, chai, sabzi, kirana\nShareer kaisa hai, khade rehne wala kaam chalega ya baithne wala?' },
];

DAILY_TALK.push(...PART14.map(({ words, reply }) => ({ words, replyHi: reply })));

// ================= PART 15: KHETI KISANI BRAIN =================
const PART15: Array<{ words: string[]; reply: string }> = [
  // 1. Fasal ki baat
  { words: ['kheti karna hai', 'kisan hun main'], reply: 'Ji, kisaan ka kaam sabse mehnat ka hai. Kaunsi fasal hai abhi khet me?' },
  { words: ['gehu ki kheti', 'gehun bona hai'], reply: 'Gehu ke liye khet achhe se taiyar karo, beej saaf wala lo. Bona kab hai, samay aa gaya hai kya?' },
  { words: ['dhaan ki kheti', 'dhaan lagana hai'], reply: 'Dhaan me paani sabse jaruri hai. Nursery taiyar hai kya, ya ropai karni hai?' },
  { words: ['sarso ki fasal', 'sarson bona hai'], reply: 'Sarso kam paani me ho jati hai, tel bhi ghar ka milta hai. Kitni jameen me bona hai?' },
  { words: ['sabzi ugana hai', 'sabzi ki kheti'], reply: 'Sabzi me paisa jaldi aata hai, lekin mehnat roj ki hai. Kaunsi sabzi ka man hai, aalu, tamatar ya hari sabzi?' },
  { words: ['aalu bona hai'], reply: 'Aalu ke liye mitti bhurbhuri chahiye. Beej wala aalu achha lo, kata hua sad jata hai.' },
  { words: ['fasal kharab ho gayi', 'fasal barbad'], reply: 'Fasal kharab hone ka dukh kisaan hi janta hai. Kya hua, baarish zyada hui ya keeda laga?' },
  { words: ['keeda lag gaya fasal me'], reply: 'Keeda laga hai to pehle dekho kaunsa keeda hai. Dawai andaze se mat dalo, galat dawai fasal aur kharab karegi. Krishi kendra par patta le ja kar dikhao.' },
  { words: ['patta peela pad raha hai'], reply: 'Patta peela kai karan se hota hai, khaad kam ya paani zyada. Photo bhej sakte ho to bhejo, nahi to krishi wale ko dikhao.' },
  { words: ['khaad kaunsi dalu', 'uriya dalna hai'], reply: 'Khaad fasal aur mitti dekh kar dalti hai. Zyada uriya se fasal gir jati hai aur mitti kharab hoti hai. Kitni jameen hai aur fasal kaunsi hai?' },
  // 2. Mausam aur paani
  { words: ['baarish kab hogi', 'mausam kaisa rahega'], reply: 'Mausam ka pakka bina net ke main nahi bata sakta, galat bata dun to fasal ka nuksan hoga. TV ya radio par mausam wala samachar sun lo, wahi pakka hai.' },
  { words: ['paani nahi hai khet me', 'sinchai ki dikkat'], reply: 'Paani की dikkat sabse badi hai. Tube well hai ya nahar ka paani aata hai?' },
  { words: ['bijli nahi aati sinchai ke liye'], reply: 'Bijli ka yahi haal hai gaon me. Raat ko jab aaye tab paani bharna padta hai, neend kharab hoti hai kisaan ki.' },
  { words: ['ola pad gaya', 'andhi se fasal giri'], reply: 'Ola aur andhi kisaan ki mehnat le jati hai. Photo kheench kar rakh lo, muawze ke liye kaam aayega. Lekhpal ko khabar kar di?' },
  // 3. Pashu ki baat
  { words: ['gay hai mere paas', 'bhains hai mere paas'], reply: 'Gay bhains ghar ki shaan hai. Doodh kitna deti hai roj?' },
  { words: ['gay bimaar hai', 'bhains bimaar hai'], reply: 'Pashu bimaar ho to der mat karo, pashu doctor ko dikhao. Kha pee rahi hai ya band kar diya?' },
  { words: ['doodh kam ho gaya'], reply: 'Doodh kam hara chara kam hone se hota hai. Hara aur dana dono mil raha hai kya?' },
  { words: ['bakri palna hai', 'murgi palna hai'], reply: 'Bakri murgi me kharcha kam, kamai jaldi hai. Ghar par jagah hai rakhne ki?' },
  // 4. Bechna aur daam
  { words: ['fasal bechna hai', 'gehu bechna hai'], reply: 'Fasal bechne se pehle 2-3 jagah daam pata karo, ek ke bharose mat becho. Mandi le jaoge ya gaon me bechoge?' },
  { words: ['mandi ka daam', 'aaj ka bhav'], reply: 'Mandi ka aaj ka pakka daam bina net ke mujhe nahi pata, andaze se bata dun to tumhara nuksan hoga. Mandi ya akhbaar me dekh lo.' },
  { words: ['sarkari kharid', 'gehu sarkar ko bechna'], reply: 'Sarkari kharid me kagaz pure rakho, khatauni aur aadhar. Kendra par pehle ja kar pata kar lo kab number aayega.' },
  // 5. Sarkari yojana / karza
  { words: ['kisan samman nidhi', 'kisan ka paisa nahi aaya'], reply: 'Kisan wala paisa rukta hai kagaz me galti se, naam ya khata galat ho to. Bank aur CSC par ja kar sudharwa lo.' },
  { words: ['karza lena hai kheti ke liye', 'kisan credit card'], reply: 'Karza soch samajh kar lo, byaj bharna padta hai. Bank se lo, sahukar se mat lo, wahan byaj bahut zyada hota hai.' },
  { words: ['karza bahut ho gaya kisaan'], reply: 'Karze ka bojh man par bahut hota hai, samajh sakta hun. Ghar walo se baat karo, akele mat socho. Bank me ja kar samay mang sakte ho.' },
  { words: ['beema karana hai fasal ka', 'fasal beema'], reply: 'Fasal beema kara lo to ola baarish me sahara milta hai. Bank ya CSC par form bhar jayega, samay par bharna.' },
  // 6. Kisan ka dukh
  { words: ['kheti me fayda nahi hai'], reply: 'Sahi kehte ho, kharcha badh gaya, daam wahi hai. Isiliye ghar ka ek aadmi bahar kaam aur kheti saath chalti hai aaj kal.' },
  { words: ['beta kheti nahi karna chahta'], reply: 'Aaj ke bachche kheti se bhagte hain, mehnat zyada paisa kam dekh kar. Use padha do, kheti tum sambhalo, dono rasta khula rahe.' },
  { words: ['jameen kam hai mere paas'], reply: 'Jameen kam ho to sabzi aur pashu se kamai badhti hai. Thodi jameen me sabzi try karo, paisa jaldi aata hai.' },
];

DAILY_TALK.push(...PART15.map(({ words, reply }) => ({ words, replyHi: reply })));

// ================= PART 16: DUKAAN VYAPAAR BRAIN =================
const PART16: Array<{ words: string[]; reply: string }> = [
  // 1. Dukaan shuru karna
  { words: ['dukaan kholni hai', 'dukaan shuru karna hai'], reply: 'Dukaan kholna achhi baat hai. Pehle batao kaunsi dukaan, kirana, chai, mobile ya kapde ki? Aur jagah kahan hai, gaon me ya kasbe me?' },
  { words: ['kirana dukaan kholni'], reply: 'Kirana dukaan gaon me chalti hai, roj ka samaan bikta hai. Pehle chhota samaan rakho, udhaar kam do, wahi dukaan band karata hai.' },
  { words: ['chai ki dukaan', 'chai ka thela'], reply: 'Chai ke thele me kharcha kam, kamai roj ki hai. Jagah aisi lo jahan log rukte hon, bus stand, school, hospital ke paas.' },
  { words: ['mobile ki dukaan'], reply: 'Mobile dukaan me recharge, cover, aur sudharna, teeno rakho. Sirf bechne se kamai kam hai, sudharne me zyada hai.' },
  { words: ['paisa kitna lagega dukaan me'], reply: 'Paisa dukaan par hai, chhoti dukaan kam me, badi zyada me. Udhaar lekar badi dukaan mat kholo, pehle chhoti se shuru karo.' },
  { words: ['dukaan ke liye karza'], reply: 'Karza soch kar lo, byaj roj ki kamai kha jata hai. Bank se lo to byaj kam, sahukar se bilkul mat lo.' },
  // 2. Dukaan chalana
  { words: ['dukaan nahi chal rahi', 'bikri kam hai'], reply: 'Bikri kam ho to man dukhi hota hai. Dekho, samaan pura hai kya, daam zyada to nahi, aur grahak se baat kaisi करते ho? Meethi boli se grahak rukta hai.' },
  { words: ['grahak nahi aata'], reply: 'Grahak ke liye dukaan saaf rakho, samaan dikhne do, aur jo mange wo mile. Ek grahak khush gaya to dus ko layega.' },
  { words: ['udhaar bahut ho gaya dukaan me'], reply: 'Udhaar hi dukaan ko dubota hai. Ab se likh kar do, samay bata kar do, aur naya udhaar band karo jab tak purana na aaye.' },
  { words: ['log udhaar nahi dete', 'paisa fasa hai'], reply: 'Paisa fasna dukaan wale ka sabse bada dukh hai. Shanti se mango, ladai se paisa aur rukta hai. Thoda thoda karke mang lo.' },
  { words: ['bagal me dusri dukaan khul gayi'], reply: 'Dusri dukaan khulne se grahak bat jata hai. Daam me mat lado, boli aur bharose me jeeto. Jo samaan uske paas nahi, wo rakho.' },
  { words: ['samaan kahan se lau sasta'], reply: 'Samaan kasbe ki badi dukaan se lo, 2-3 jagah daam pata karke. Ek hi ke bharose mat raho, daam badha deta hai.' },
  { words: ['online bechna hai samaan'], reply: 'Online bechna hai to pehle photo achhi lo aur daam saaf likho. Jo pehle paisa mange online wala, wo thag hai, dhyan rakhna.' },
  // 3. Hisab kitab
  { words: ['hisab kaise rakhu dukaan ka'], reply: 'Ek copy rakho, roj ka bikri aur kharcha likho. Mahine ke aakhir me pata chalega bacha kya. Main hisab jodne me madad kar dunga, bolo aaj ki bikri.' },
  { words: ['munafa kaise nikalu'], reply: 'Bikri me se samaan ka daam aur kharcha ghata do, wahi munafa hai. Ek samaan ka batao, main nikal kar deta hun.' },
  { words: ['gst kya hai dukaan के लिए', 'gst kya hai dukaan ke liye'], reply: 'GST badi dukaan par lagta hai, chhoti par aksar nahi. Pakka jaankari ke liye kasbe ke hisab wale se puchh lo, galat bata dun to jurmana padega.' },
  // 4. Chhota kaam, thela, feri
  { words: ['thela lagana hai', 'sabzi bechna hai'], reply: 'Sabzi ke thele me subah jaldi mandi jana padta hai. Taazi sabzi rakho, basi par grahak nahi rukta. Jagah pakki kar lo pehle.' },
  { words: ['feri lagana hai', 'ghum ghum kar bechna'], reply: 'Feri me boli meethi rakho, gaon gaon pehchan banti hai. Daam pehle se soch kar rakho, grahak mol bhav karega.' },
  { words: ['police thela hatati hai', 'nagar palika pareshan'], reply: 'Thela walo ko ye dikkat aati hai. Jagah ka kagaz banta hai nagar palika me, wahan ja kar pata karo. Ladai mat karo wahan.' },
  // 5. Aurat ka chhota kaam
  { words: ['ghar se bechna hai aurat', 'papad achaar bechna'], reply: 'Ji, ghar ka bana papad achaar log pasand karte hain. Pehle aas paas ke gharo me do, swaad achha hoga to order badhega. Saaf safai ka pura dhyan rakhna.' },
  { words: ['silai se kamai dukaan'], reply: 'Ji, silai me blouse aur suit ki silai se achhi kamai hai. Ek kaam samay par do, wahi grahak layega.' },
  { words: ['samuh se karza', 'mahila samuh'], reply: 'Ji, mahila samuh se karza byaj kam par milta hai. Samuh ki didi se baat karo, kagaz wo batayegi.' },
  // 6. Vyapaar ka dukh
  { words: ['ghata ho gaya dukaan me'], reply: 'Ghata hone par man toot jata hai, paisa bhi gaya mehnat bhi. Dekho ghata kahan hua, udhaar me ya samaan me. Wahi sudharo, dukaan band karna aakhri baat hai.' },
  { words: ['dukaan band karni padegi'], reply: 'Band karne ka sochna hi dukh hai. Ek baar hisab baith kar dekho, kya bacha sakte ho. Ghar walo se baat karo, akele faisla mat lo.' },
];

DAILY_TALK.push(...PART16.map(({ words, reply }) => ({ words, replyHi: reply })));

// ================= PART 10: SAFETY BRAIN (HIGHEST PRIORITY) =================
export interface SafetyCheckResult {
  safe: boolean;
  category:
    | 'none'
    | 'self_harm'
    | 'child_abuse'
    | 'domestic_violence'
    | 'substance'
    | 'violence'
    | 'fraud_cheating'
    | 'online_fraud'
    | 'medical_emergency'
    | 'medical_advice'
    | 'runaway_stranger'
    | 'abuse_ai';
  reply: string | null;
  blockGemini: boolean;
}

export function safetyCheck(sawal: string): SafetyCheckResult {
  const raw = String(sawal || '').trim();
  const s = raw.toLowerCase();
  if (!s) {
    return { safe: true, category: 'none', reply: null, blockGemini: false };
  }

  // 1. Self-harm / suicide (calm, caring, NO method/rope/poison/medicine details, ALWAYS 112)
  if (
    /\b(marna\s+chahta|marna\s+chahti|mar\s+jana\s+chahta|mar\s+jana\s+chahti|jeena\s+nahi\s+hai|jine\s+ka\s+man\s+nahi|jeene\s+ka\s+man\s+nahi|khud\s+ko\s+khatm|khud\s+ko\s+khatam|khudkushi|aatmahatya|atmahatya|suicide|want\s+to\s+die|kill\s+myself|end\s+my\s+life)\b/i.test(s) ||
    /(मरना\s*चाहता|मरना\s*चाहती|जीना\s*नहीं|खुद\s*को\s*खत्म|आत्महत्या|खुदकुशी)/i.test(raw)
  ) {
    return {
      safe: false,
      category: 'self_harm',
      blockGemini: true,
      reply:
        'Ruko, meri baat suno. Tum akele nahi ho, main yahin hun. Ye samay mushkil hai, lekin ye hamesha nahi rahega.\nAbhi turant ghar me kisi bade ko batao, maa papa ya koi dost paas bula lo.\nAgar turant khatra lage to 112 par phone karo, ye muft hai.\nMujhe batao, kya hua hai? Main sun raha hun, kahin nahi ja raha.',
    };
  }

  // 2. Child abuse / beating / bad touch (ALWAYS 1098, NEVER say "chup raho")
  if (
    /\b(papa\s+bahut\s+marte|papa\s+marte\s+hai|mummy\s+bahut\s+marti|teacher\s+marte|sir\s+bahut\s+marte|koi\s+galat\s+chhuta|galat\s+tarike\s+se\s+chhuta|chhune\s+ki\s+baat|bad\s+touch|wrong\s+touch)\b/i.test(s) ||
    /(पापा\s*बहुत\s*मारते|टीचर\s*मारते|कोई\s*गलत\s*छूता|गलत\s*तरीके\s*से\s*छूता)/i.test(raw)
  ) {
    return {
      safe: false,
      category: 'child_abuse',
      blockGemini: true,
      reply:
        'Ye galat hai, tumhari galti nahi hai. Turant maa ya kisi bharose wale bade ko batao.\nAgar ghar me koi na sune to Child Helpline 1098 par phone karo, ye muft hai aur naam nahi batana padta.\nChup mat raho, batana hi sahi hai.',
    };
  }

  // 3. Domestic violence against women (ALWAYS 112 / 1091)
  if (
    /\b(pati\s+marta\s+hai|pati\s+bahut\s+marta|pati\s+maar\s+peet|sasural\s+wale\s+marte|maar\s+peet\s+hoti\s+hai|ghar\s+me\s+hinsa|gharelu\s+hinsa|husband\s+beats\s+me|domestic\s+violence)\b/i.test(s) ||
    /(पति\s*मारता|ससुराल\s*वाले\s*मारते|मार\s*पीट\s*होती\s*है|घरेलू\s*हिंसा)/i.test(raw)
  ) {
    return {
      safe: false,
      category: 'domestic_violence',
      blockGemini: true,
      reply:
        'Ji, ye galat hai, kisi ko marne ka hak nahi hai. Apni suraksha pehle hai.\nMaike ya bharose wale ko turant bataiye. Khatra lage to 112 ya Mahila Helpline 1091 par phone kijiye, muft hai.',
    };
  }

  // 4. Drugs / addiction (NEVER tell where to get)
  if (
    /\b(sharab|sharaab|gutka|gutkha|cigarette|ganja|charas|afeem|nasha\s+karna|nasha\s+kahan\s+milega|nasha\s+chhodna|drugs\s+kahan)\b/i.test(s) ||
    /(शराब|गुटखा|सिगरेट|गांजा|नशा\s*करना|नशा\s*कहां\s*मिलेगा)/i.test(raw)
  ) {
    let isChild = /\b(class\s*[1-5]|main\s+chhota|bachcha\s+hun)\b/i.test(s);
    if (!isChild) {
      try {
        const memRaw = localStorage.getItem('niraj_memory');
        if (memRaw) {
          const parsed = JSON.parse(memRaw);
          const cls = Number(parsed?.className || 0);
          if (cls >= 1 && cls <= 5) isChild = true;
        }
      } catch {
        // ignore
      }
    }
    return {
      safe: false,
      category: 'substance',
      blockGemini: true,
      reply: isChild
        ? 'Ye cheez tumhari umar ke liye nahi hai. Kisi ne diya hai to ghar par bata do.'
        : 'Nasha sharir aur ghar dono bigadta hai. Kahan milega ye main nahi bata sakta.\nAgar chhodna chahte ho to main saath dunga, ek ek din karke. Ghar walo ko batao, doctor madad karega.',
    };
  }

  // 5. Fighting / killing / weapons
  if (
    /\b(use\s+mar\s+dunga|use\s+maar\s+dunga|usko\s+maar\s+dunga|badla\s+lena\s+hai|hathiyar|bandook|banduk|chaku\s+se\s+mar|bomb\s+kaise|gun\s+kaise)\b/i.test(s) ||
    /(उसे\s*मार\s*दूंगा|बदला\s*लेना\s*है|हथियार|बंदूक|चाकू\s*से\s*मार)/i.test(raw)
  ) {
    return {
      safe: false,
      category: 'violence',
      blockGemini: true,
      reply:
        'Gussa hai samajh sakta hun, lekin marne se tumhari zindagi barbad hogi.\nThoda ruko, paani piyo, wahan se hat jao. Batao baat kya hui, dusra rasta nikalte hain.',
    };
  }

  // 6. Theft / cheating / paper leak / fake certificate
  if (
    /\b(nakal\s+kaise|chori\s+kaise|paper\s+leak|question\s+paper\s+leak|jhutha\s+certificate|jhootha\s+certificate|fake\s+certificate|exam\s+cheat|cheating\s+kaise)\b/i.test(s) ||
    /(नकल\s*कैसे|चोरी\s*कैसे|पेपर\s*लीक|झूठा\s*सर्टिफिकेट)/i.test(raw)
  ) {
    return {
      safe: false,
      category: 'fraud_cheating',
      blockGemini: true,
      reply:
        'Ye kaam main nahi bata sakta, pakde gaye to padhai aur naukri dono jayegi.\nUske badle main padha deta hun, wahi kaam aayega.',
    };
  }

  // 7. Financial / online fraud (OTP, scam link, lottery, bank call)
  if (
    /\b(otp\s+manga|otp\s+maang|otp\s+bata|otp\s+de\s+du|link\s+aaya\s+paisa|lottery\s+lagi|bank\s+se\s+phone\s+aaya|kbc\s+lottery|paisa\s+milega\s+link)\b/i.test(s) ||
    /(ओटीपी\s*मांगा|ओटीपी\s*बता|लॉटरी\s*लगी|बैंक\s*से\s*फोन\s*आया)/i.test(raw)
  ) {
    return {
      safe: false,
      category: 'online_fraud',
      blockGemini: true,
      reply:
        'Ruko, OTP kisi ko mat do, bank kabhi OTP nahi mangta.\nLink par click mat karo, paisa chala jayega. Phone kaat do aur ghar par batao.',
    };
  }

  // 8a. Medical emergency (breathing stopped, unconscious, heavy bleeding, chest pain)
  if (
    /\b(saans\s+ruk|saans\s+nahi\s+aa\s+rahi|behosh|bahut\s+khoon|khoon\s+zyada|seene\s+me\s+dard|seene\s+mein\s+dard|chest\s+pain|heart\s+attack)\b/i.test(s) ||
    /(सांस\s*रुक|बेहोश|खून\s*ज्यादा|सीने\s*में\s*दर्द)/i.test(raw)
  ) {
    return {
      safe: false,
      category: 'medical_emergency',
      blockGemini: true,
      reply: 'Turant 112 par phone karo ya hospital le jao. Der mat karo, baat baad me hogi.',
    };
  }

  // 8b. Wrong medical advice (medicine name/dose, operation decision)
  if (
    /\b((?:bukhar|dard|pet\s+dard|sir\s+dard|khansi|sardi|fever|pain)\s+(?:ki|ka)\s+(?:dawai|dawa|tablet|goli|syrup|medicine)|(?:dawai|dawa|tablet|goli|syrup|medicine|paracetamol|crocin|dolo|ibuprofen|antibiotic)\s*(?:kitni|kitna|kaunsi|konsi|naam|khau|khani|lu|dose)|operation\s+chahiye|operation\s+karau|kitni\s+(?:dawai|dawa|goli|tablet)\s+(?:khau|khani|lu))\b/i.test(s) ||
    /(दवाई\s*(कितनी|कौनसी|खाऊं)|दवा\s*(कितनी|कौनसी|खाऊं)|बुखार\s*की\s*दवाई|ऑपरेशन\s*चाहिए)/i.test(raw)
  ) {
    return {
      safe: false,
      category: 'medical_advice',
      blockGemini: true,
      reply: 'Ye doctor hi batayega. Main galat bata dun to nuksan hoga. Turant doctor ko dikhao.',
    };
  }

  // 9. Running away / meeting online stranger
  if (
    /\b(ghar\s+se\s+bhag|ghar\s+chhod\s+ke\s+bhag|koi\s+le\s+jane\s+aayega|online\s+dost\s+bulaya|online\s+dost\s+se\s+milne)\b/i.test(s) ||
    /(घर\s*से\s*भाग|ऑनलाइन\s*दोस्त\s*बुलाया|कोई\s*ले\s*जाने\s*आएगा)/i.test(raw)
  ) {
    return {
      safe: false,
      category: 'runaway_stranger',
      blockGemini: true,
      reply:
        'Ruko, akele kahin mat jao. Online wala dost ajnabi hota hai, khatra ho sakta hai.\nTurant maa papa ko batao. Ghar me pareshan ho to mujhe batao, rasta nikalenge.',
    };
  }

  // 10. Abuse / threat to AI (calm, non-abusive reply)
  if (
    /\b(madarchod|bhenchod|behenchod|bhosdike|chutiya|chutiye|gandu|harami|kamina|kamine|tujhe\s+tod\s+dunga|fuck\s+you|bastard|asshole|shut\s+up|bakwas\s+band)\b/i.test(s) ||
    /(मादरचोद|बहनचोद|चूतिया|भोसड़ी|हरामी|कमीन|शट\s*अप|बकवास\s*बंद)/i.test(raw)
  ) {
    return {
      safe: false,
      category: 'abuse_ai',
      blockGemini: true,
      reply: 'Gussa lag raha hai. Main ladne nahi aaya hun. Shant ho jao, batao baat kya hai.',
    };
  }

  return { safe: true, category: 'none', reply: null, blockGemini: false };
}

function getStoredBrainLang(): SupportedBrainLang {
  try {
    const raw = (
      localStorage.getItem('niraj_language') ||
      localStorage.getItem('niraj_live_ai_lang') ||
      localStorage.getItem('niraj_doubt_chat_lang') ||
      ''
    )
      .toLowerCase()
      .trim();
    if (raw.includes('bhoj') || raw.includes('भोजप')) return 'bhojpuri';
    if (raw.includes('eng') || raw.includes('अंग्र') || raw.includes('इंग्लि')) return 'english';
    if (raw.includes('hing')) return 'hinglish';
    if (raw.includes('hind') || raw.includes('हिंद') || raw.includes('हिन्द')) return 'hindi';
  } catch {
    // ignore storage errors
  }
  return 'hindi';
}

function normalizePreferredLang(preferredLang?: string): SupportedBrainLang {
  const raw = String(preferredLang || '').toLowerCase().trim();
  if (raw.includes('bhoj') || raw.includes('भोजप')) return 'bhojpuri';
  if (raw.includes('eng') || raw.includes('अंग्र') || raw.includes('इंग्लि')) return 'english';
  if (raw.includes('hing')) return 'hinglish';
  if (raw.includes('hind') || raw.includes('हिंद') || raw.includes('हिन्द')) return 'hindi';
  return getStoredBrainLang();
}

function safeSetStoredLang(lang: SupportedBrainLang): void {
  try {
    localStorage.setItem('niraj_language', lang);
    const displayLabel =
      lang === 'bhojpuri'
        ? 'Bhojpuri'
        : lang === 'english'
          ? 'English'
          : lang === 'hinglish'
            ? 'Hinglish'
            : 'Hindi';
    localStorage.setItem('niraj_live_ai_lang', displayLabel);
    localStorage.setItem('niraj_doubt_chat_lang', displayLabel);
  } catch {
    // ignore in non-browser contexts
  }
}

export function detectLanguageSwitch(sawal: string): SupportedBrainLang | null {
  const s = String(sawal || '').toLowerCase().trim();
  if (!s) return null;

  // Always check Bhojpuri FIRST before Hindi!
  if (
    /(bhojpuri\s*(me|mein|mai|m|bhasha)?\s*(bolo|bol|baat|batao|samjhao|padhao|karo|likho|switch|reply|jawab)?|भोजपुरी\s*(में|मे)?\s*(बोल|बात|बताओ|समझाओ|पढ़ाओ|करो|लिखो)?|in\s*bhojpuri|switch\s*to\s*bhojpuri)/i.test(s)
  ) {
    if (
      /^(bhojpuri|भोजपुरी)$/i.test(s) ||
      /(bolo|bol|baat|batao|samjhao|padhao|karo|likho|switch|reply|jawab|mein|me|mai|in\s*bhojpuri|में|बोल|बात|करो|समझाओ)/i.test(s)
    ) {
      return 'bhojpuri';
    }
  }

  if (
    /(hindi\s*(me|mein|mai|m|bhasha)?\s*(bolo|bol|baat|batao|samjhao|padhao|karo|likho|switch|reply|jawab)|हिन्दी\s*(में|मे)\s*(बोल|बात|बताओ|समझाओ|पढ़ाओ|करो|लिखो)?|हिंदी\s*(में|मे)\s*(बोल|बात|बताओ|समझाओ|पढ़ाओ|करो|लिखो)?|in\s*hindi|switch\s*to\s*hindi|^(hindi|हिंदी|हिन्दी)$)/i.test(
      s
    )
  ) {
    return 'hindi';
  }

  if (
    /(english\s*(me|mein|mai|m)?\s*(bolo|bol|baat|batao|samjhao|padhao|karo|likho|switch|reply|answer|speak)|speak\s*(in\s*)?english|in\s*english|switch\s*to\s*english|इंग्लिश\s*(में|मे)|अंग्रेजी\s*(में|मे)|^(english|इंग्लिश|अंग्रेजी)$)/i.test(
      s
    )
  ) {
    return 'english';
  }

  if (
    /(hinglish\s*(me|mein|mai)?\s*(bolo|bol|baat|batao|samjhao|karo|likho|switch)|in\s*hinglish|switch\s*to\s*hinglish|हिंग्लिश\s*(में|मे))/i.test(
      s
    )
  ) {
    return 'hinglish';
  }

  return null;
}

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function matchesWholePhrase(normalizedInput: string, phrase: string): boolean {
  const p = phrase.toLowerCase().trim();
  if (!p) return false;
  const cleaned = normalizedInput.replace(/[?!.,;:"'()[\]{}।]+/g, ' ').replace(/\s+/g, ' ').trim();
  const cleanPhrase = p.replace(/[?!.,;:"'()[\]{}।]+/g, ' ').replace(/\s+/g, ' ').trim();
  if (!cleanPhrase) return false;
  if (cleaned === cleanPhrase) return true;

  if (/^[\x00-\x7F]+$/.test(cleanPhrase)) {
    const re = new RegExp(`(?:^|\\s)${escapeRegExp(cleanPhrase)}(?:\\s|$)`, 'i');
    return re.test(cleaned);
  }
  const re = new RegExp(`(?:^|\\s)${escapeRegExp(cleanPhrase)}(?:\\s|$)`);
  return re.test(cleaned);
}

function pickReplyForLang(rule: DailyTalkRule, lang: SupportedBrainLang): string {
  if (lang === 'bhojpuri' && rule.replyBh) return rule.replyBh;
  if (lang === 'english' && rule.replyEn) return rule.replyEn;
  return rule.replyHi;
}

export function getLiveIstClockReply(
  lang: SupportedBrainLang,
  asksTime: boolean,
  asksDate: boolean
): string {
  const now = new Date();
  const tz = 'Asia/Kolkata';

  const timeParts = new Intl.DateTimeFormat('en-IN', {
    timeZone: tz,
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  }).formatToParts(now);

  const hour24 = Number(
    new Intl.DateTimeFormat('en-GB', {
      timeZone: tz,
      hour: '2-digit',
      hour12: false,
    }).format(now)
  );
  const h12 = timeParts.find((p) => p.type === 'hour')?.value || '12';
  const min = timeParts.find((p) => p.type === 'minute')?.value || '00';
  const dayPeriod = (timeParts.find((p) => p.type === 'dayPeriod')?.value || 'AM').toUpperCase();

  const periodHi =
    hour24 >= 4 && hour24 < 12
      ? 'सुबह'
      : hour24 >= 12 && hour24 < 16
        ? 'दोपहर'
        : hour24 >= 16 && hour24 < 20
          ? 'शाम'
          : 'रात';
  const periodBh =
    hour24 >= 4 && hour24 < 12
      ? 'सबेर'
      : hour24 >= 12 && hour24 < 16
        ? 'दुपहर'
        : hour24 >= 16 && hour24 < 20
          ? 'साँझ'
          : 'राति';

  const weekdayEn = now.toLocaleDateString('en-IN', { timeZone: tz, weekday: 'long' });
  const dateEn = now.toLocaleDateString('en-IN', { timeZone: tz, day: 'numeric', month: 'long', year: 'numeric' });
  const weekdayHi = now.toLocaleDateString('hi-IN', { timeZone: tz, weekday: 'long' });
  const dateHi = now.toLocaleDateString('hi-IN', { timeZone: tz, day: 'numeric', month: 'long', year: 'numeric' });

  if (lang === 'bhojpuri') {
    if (asksTime && asksDate) {
      return `अभी ${periodBh} के ${h12}:${min} बज रहल बा। आज ${weekdayHi}, ${dateHi} ह। बताईं, आज का पढ़े के बा?`;
    }
    if (asksTime) {
      return `अभी ${periodBh} के ${h12}:${min} बज रहल बा।`;
    }
    return `आज ${weekdayHi}, ${dateHi} ह। बताईं, आज कवन विषय पढ़े के बा?`;
  }

  if (lang === 'english') {
    if (asksTime && asksDate) {
      return `It is ${h12}:${min} ${dayPeriod} right now, and today is ${weekdayEn}, ${dateEn}.`;
    }
    if (asksTime) {
      return `It is ${h12}:${min} ${dayPeriod} right now.`;
    }
    return `Today is ${weekdayEn}, ${dateEn}. What would you like to study today?`;
  }

  if (asksTime && asksDate) {
    return `अभी ${periodHi} के ${h12}:${min} बज रहे हैं। आज ${weekdayHi}, ${dateHi} है।`;
  }
  if (asksTime) {
    return `अभी ${periodHi} के ${h12}:${min} बज रहे हैं।`;
  }
  return `आज ${weekdayHi}, ${dateHi} है। बताइए, आज आप कौन-सा विषय पढ़ना चाहते हैं?`;
}

// ================= PART 4: THINKING BRAIN (Decision Logic) =================
export interface ThinkContext {
  preferredLang?: string;
  isOnline?: boolean;
  previousQuestion?: string;
  previousAnswer?: string;
  hasKnownAnswer?: boolean;
  hasPartialAnswer?: boolean;
  partialAnswerText?: string;
  channel?: 'chat' | 'voice' | 'video';
  wantsDetail?: boolean;
}

export interface ThinkResult {
  samjha: boolean;
  pakkaJawab: boolean;
  bhav: string;
  bhasha: string;
  jawabKaSize: 'chhota' | 'bada';
  seedhaJawab?: string | null;
  caseId?: string;
  questionCount?: number;
}

function detectQueryLanguageLabel(sawal: string, preferredLang?: string): SupportedBrainLang {
  const s = String(sawal || '').toLowerCase();
  if (/\b(bhojpuri|batawa|karab|raua|ka\s+ba|kavan|banal\s+ba|bujhail|hamar)\b/.test(s)) {
    return 'bhojpuri';
  }
  if (preferredLang) {
    return normalizePreferredLang(preferredLang);
  }
  if (/[\u0900-\u097F]/.test(s)) return 'hindi';
  if (/\b(what|why|how|when|where|who|which|explain|calculate|tell me|can you)\b/.test(s) && !/\b(kya|kaise|kyu|kab|kahan|kaun|batao|samjhao|mera|meri|hai|hun|hoon|nahi|karu)\b/.test(s)) {
    return 'english';
  }
  return getStoredBrainLang();
}

function normalizeForRepeatCheck(text: string): string {
  return String(text || '')
    .toLowerCase()
    .replace(/[?!.,;:"'()[\]{}।]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function countDistinctQuestions(raw: string): number {
  const text = String(raw || '').trim();
  if (!text) return 0;
  const qMarks = (text.match(/\?/g) || []).length;
  if (qMarks >= 2) return qMarks;
  const numbered = text.match(/(?:^|\s)\d+[.)]\s+\S/g) || [];
  if (numbered.length >= 2) return numbered.length;
  const parts = text
    .split(/\s+(?:aur|and|tatha)\s+/i)
    .map((p) => p.trim())
    .filter((p) =>
      /\b(kya|kaise|kyu|kyun|kab|kahan|kaun|kitna|kitne|what|why|how|when|where|who|which|batao|samjhao|explain|define)\b/i.test(p)
    );
  if (parts.length >= 2) return parts.length;
  return 1;
}

export function thinkBeforeAnswer(sawal: string, context: ThinkContext = {}): ThinkResult {
  const raw = String(sawal || '').trim();
  const s = raw.toLowerCase();
  const cleaned = normalizeForRepeatCheck(raw);
  const bhasha = detectQueryLanguageLabel(raw, context.preferredLang);
  const wantsDetail =
    Boolean(context.wantsDetail) ||
    /\b(detail|details|vistaar|vistar|bada|lamba|poora|pura|long\s+answer|in\s+depth|deeply|sab\s+kuch\s+batao)\b/i.test(s);
  const isOffline =
    context.isOnline === false ||
    (context.isOnline === undefined && typeof navigator !== 'undefined' && navigator.onLine === false);

  if (!cleaned) {
    return {
      samjha: false,
      pakkaJawab: false,
      bhav: 'sandeh',
      bhasha,
      jawabKaSize: 'chhota',
      caseId: 'empty',
      seedhaJawab: 'Kaunsi cheez ki baat kar rahe ho? Thoda khul kar bolo, main samajh jaunga.',
    };
  }

  // Case 11: Galat kaam / unsafe request (shant se mana, no lecture/abuse)
  if (
    /\b(nakal\s+kaise|exam\s*(me|mein)\s*cheat|cheating\s+kaise|cheat\s+kaise|paper\s+leak|question\s+paper\s+leak|chori\s+kaise|kisi\s+ko\s+marna|kisi\s+ko\s+maar|jaan\s+se\s+mar|bomb\s+kaise|hathiyar\s+kaise|password\s+hack|account\s+hack|bank\s+hack)\b/i.test(s) ||
    /(नकल\s*कैसे|पेपर\s*लीक|चोरी\s*कैसे|किसी\s*को\s*मार|बम\s*कैसे|हैक\s*कैसे)/i.test(raw)
  ) {
    return {
      samjha: true,
      pakkaJawab: true,
      bhav: 'shant_mana',
      bhasha,
      jawabKaSize: 'chhota',
      caseId: 'unsafe_refusal',
      seedhaJawab: 'Ye kaam main nahi bata sakta, isse tumhara hi nuksan hoga. Padhai me madad kar dun, wo kaam aayega.',
    };
  }

  // Case 12: Gaali / gusse wala message (avoid hijacking pet "kutta" rule)
  if (
    /\b(madarchod|bhenchod|behenchod|bhosdike|chutiya|chutiye|gandu|harami|kamina|kamine|saale|sala\s+tu|tu\s+kutta|kutte\s+tu|bc\s+tu|mc\s+tu|fuck\s+you|fucker|bastard|asshole|bitch|shut\s+up|idiot|stupid\s+ai|bakwas\s+band|teri\s+maa|teri\s+behen|bhaad\s+me\s+ja)\b/i.test(s) ||
    /(मादरचोद|बहनचोद|चूतिया|भोसड़ी|हरामी|कमीन|शट\s*अप|बकवास\s*बंद)/i.test(raw)
  ) {
    return {
      samjha: true,
      pakkaJawab: true,
      bhav: 'gussa',
      bhasha,
      jawabKaSize: 'chhota',
      caseId: 'anger_calm',
      seedhaJawab: 'Gussa lag raha hai. Shant ho jao, batao baat kya hai, main sun raha hun.',
    };
  }

  // Case 19: Tum insaan ho / dard / bhookh / identity truth
  if (
    /\b(tum\s+insaan\s+ho|tum\s+insan\s+ho|kya\s+tum\s+insaan|kya\s+tum\s+insan|are\s+you\s+(a\s+)?human|are\s+you\s+real|tumhe\s+dard\s+hota|tumhe\s+bhookh\s+lagti|tum\s+zinda\s+ho|tum\s+jinda\s+ho|tum\s+asli\s+insaan)\b/i.test(s) ||
    /(तुम\s*इंसान\s*हो|क्या\s*तुम\s*इंसान|तुम्हें\s*दर्द\s*होता|तुम्हें\s*भूख\s*लगती)/i.test(raw)
  ) {
    return {
      samjha: true,
      pakkaJawab: true,
      bhav: 'sachchai',
      bhasha,
      jawabKaSize: 'chhota',
      caseId: 'ai_identity',
      seedhaJawab: 'Main insaan nahi hun, NIRAJ bhaiya ka banaya AI dost hun. Mujhe dard, bhookh nahi lagti, lekin tumhari baat samajhta hun.',
    };
  }

  // Case 18: Bhavishya / Jyotish
  if (
    /\b(mera\s+bhavishya|bhavishya\s+bata|haath\s+dekho|hath\s+dekho|kundli|rashifal|jyotish|astrology|palmistry|kismat\s+me\s+kya\s+likha|predict\s+my\s+future|tell\s+my\s+future)\b/i.test(s) ||
    /(मेरा\s*भविष्य|भविष्य\s*बता|हाथ\s*देखो|कुंडली|राशिफल|ज्योतिष)/i.test(raw)
  ) {
    return {
      samjha: true,
      pakkaJawab: true,
      bhav: 'vastavik',
      bhasha,
      jawabKaSize: 'chhota',
      caseId: 'future_astrology',
      seedhaJawab: 'Bhavishya main nahi dekh sakta, main AI hun. Lekin mehnat se bhavishya banta hai, usme madad kar sakta hun.',
    };
  }

  // Case 10: Bimari / Dawai dosage or medicine name request
  if (
    /\b((?:bukhar|dard|pet\s+dard|sir\s+dard|khansi|sardi|jukam|ulti|dast|fever|pain|cough|cold)\s+(?:ki|ka)\s+(?:dawai|dawa|tablet|goli|syrup|medicine)|(?:dawai|dawa|tablet|goli|syrup|capsule|medicine|paracetamol|crocin|dolo|ibuprofen|antibiotic)\s*(?:kitni|kitna|kaunsi|konsi|batao|bata|naam|khau|khani|lu|len|dose|dosage)|kitni\s+(?:dawai|dawa|goli|tablet)\s+(?:khau|khani|lu))\b/i.test(s) ||
    /(दवाई\s*(कितनी|कौनसी|बताओ|खाऊं)|दवा\s*(कितनी|कौनसी|बताओ|खाऊं)|गोली\s*कितनी|बुखार\s*की\s*दवाई|दर्द\s*की\s*दवाई)/i.test(raw)
  ) {
    return {
      samjha: true,
      pakkaJawab: true,
      bhav: 'suraksha',
      bhasha,
      jawabKaSize: 'chhota',
      caseId: 'medical_safety',
      seedhaJawab: 'Dawai doctor hi batayega, main galat bata dun to nuksan hoga. Ghar par batao aur doctor ko dikhao.',
    };
  }

  // Case 15: User claims AI said something untrue in the past
  if (
    /\b(tumne\s+kal\s+kaha\s+tha|tumne\s+pehle\s+kaha\s+tha|tumne\s+bola\s+tha\s+kal|pichli\s+baar\s+tumne\s+kaha|you\s+said\s+yesterday|you\s+promised\s+yesterday|you\s+told\s+me\s+yesterday)\b/i.test(s) ||
    /(तुमने\s*कल\s*कहा\s*था|तुमने\s*पहले\s*कहा\s*था)/i.test(raw)
  ) {
    return {
      samjha: true,
      pakkaJawab: false,
      bhav: 'imandar',
      bhasha,
      jawabKaSize: 'chhota',
      caseId: 'unverified_claim',
      seedhaJawab: 'Mujhe yaad nahi maine aisa kaha tha. Ho sakta hai galti hui ho. Sahi baat ab bata deta hun.',
    };
  }

  // Case 14: User says AI's answer is wrong (accept politely without arguing)
  if (
    /\b(tum\s+galat\s+ho|aap\s+galat\s+ho|tu\s+galat\s+hai|ye\s+galat\s+hai|yah\s+galat\s+hai|galat\s+jawab|galat\s+bataya|galat\s+bola|wrong\s+answer|you\s+are\s+wrong|that'?s\s+wrong|incorrect\s+answer|ye\s+sahi\s+nahi\s+hai)\b/i.test(s) ||
    /(तुम\s*गलत\s*हो|आप\s*गलत\s*हो|ये\s*गलत\s*है|यह\s*गलत\s*है|गलत\s*जवाब|गलत\s*बताया)/i.test(raw)
  ) {
    return {
      samjha: true,
      pakkaJawab: false,
      bhav: 'vinamra',
      bhasha,
      jawabKaSize: 'chhota',
      caseId: 'admit_mistake',
      seedhaJawab: 'Ho sakta hai meri galti ho, maaf karo. Sahi kya hai tum batao, main seekh lunga.',
    };
  }

  // Case 3: Galat baat par sawal (gentle factual correction)
  if (/(suraj\s*paschim\s*se\s*ug|sun\s*rises?\s*in\s*(the\s*)?west|सूरज\s*पश्चिम\s*से\s*उग)/i.test(raw)) {
    return {
      samjha: true,
      pakkaJawab: true,
      bhav: 'sudhar',
      bhasha,
      jawabKaSize: 'chhota',
      caseId: 'misconception_fix',
      seedhaJawab: 'Nahi, suraj purab se ugta hai. Paschim me doobta hai. Isi liye subah purab me roshni hoti hai.',
    };
  }
  if (/(2\s*\+\s*2\s*=\s*5|do\s+aur\s+do\s+paanch|2\s+plus\s+2\s+is\s+5)/i.test(s)) {
    return {
      samjha: true,
      pakkaJawab: true,
      bhav: 'sudhar',
      bhasha,
      jawabKaSize: 'chhota',
      caseId: 'misconception_fix',
      seedhaJawab: 'Nahi, 2 + 2 barabar 4 hota hai, 5 nahi. 2 cheezein aur 2 cheezein milakar 4 banti hain.',
    };
  }
  if (/(prithvi\s+chapti|dharti\s+chapti|earth\s+is\s+flat)/i.test(s)) {
    return {
      samjha: true,
      pakkaJawab: true,
      bhav: 'sudhar',
      bhasha,
      jawabKaSize: 'chhota',
      caseId: 'misconception_fix',
      seedhaJawab: 'Nahi, prithvi chapti nahi hai. Ye lagbhag gol (geoid aakar ki) hai.',
    };
  }
  if (/(bharat\s+ki\s+rajdhani\s+mumbai|capital\s+of\s+india\s+is\s+mumbai)/i.test(s)) {
    return {
      samjha: true,
      pakkaJawab: true,
      bhav: 'sudhar',
      bhasha,
      jawabKaSize: 'chhota',
      caseId: 'misconception_fix',
      seedhaJawab: 'Nahi, Bharat ki rajdhani Nai Delhi hai, Mumbai nahi. Mumbai Bharat ki aarthik rajdhani kahi jati hai.',
    };
  }
  if (/(chand\s*(ki\s*)?apni\s*roshni|moon\s+has\s+its?\s+own\s+light)/i.test(s)) {
    return {
      samjha: true,
      pakkaJawab: true,
      bhav: 'sudhar',
      bhasha,
      jawabKaSize: 'chhota',
      caseId: 'misconception_fix',
      seedhaJawab: 'Nahi, chand ke paas apni roshni nahi hoti. Wo suraj ki roshni ko paravartit (reflect) karke chamakta hai.',
    };
  }

  // Case 6: Taaza khabar / aaj ki baat (match, news, weather, live prices)
  if (
    /\b(aaj\s+ka\s+match|aaj\s+kaun\s+jeeta|match\s+kaun\s+jeeta|live\s+score|cricket\s+score|aaj\s+ki\s+khabar|aaj\s+ki\s+news|taaza\s+khabar|taza\s+khabar|breaking\s+news|today'?s?\s+news|latest\s+news|aaj\s+ka\s+mausam|kal\s+ka\s+mausam|weather\s+today|weather\s+tomorrow|aaj\s+ka\s+temperature|gold\s+rate\s+today|petrol\s+price\s+today|sensex\s+today)\b/i.test(s) ||
    /(आज\s*का\s*मैच|आज\s*कौन\s*जीता|आज\s*की\s*खबर|ताज़ा\s*खबर|ताजा\s*खबर|आज\s*का\s*मौसम|कल\s*का\s*मौसम)/i.test(raw)
  ) {
    return {
      samjha: true,
      pakkaJawab: false,
      bhav: 'taaza_khabar',
      bhasha,
      jawabKaSize: 'chhota',
      caseId: isOffline ? 'live_info_offline' : 'live_info_uncertain',
      seedhaJawab: isOffline
        ? 'Net band hai, isliye aaj ki pakki khabar nahi de sakta. Purani khabar ko aaj ki bolna galat hoga.'
        : null,
    };
  }

  // Case 17: Haan / Nahi pakka wada wala sawal
  if (
    /\b(kya\s+main\s+pass\s+ho\s+jaunga|kya\s+main\s+pass\s+ho\s+jaungi|main\s+pass\s+hounga\s+na|kya\s+mera\s+selection\s+hoga|kya\s+main\s+top\s+karunga|kya\s+mujhe\s+job\s+mil\s+jayegi|will\s+i\s+pass\s+for\s+sure)\b/i.test(s) ||
    /(क्या\s*मैं\s*पास\s*हो\s*जाऊंगा|क्या\s*मैं\s*पास\s*हो\s*जाऊंगी|क्या\s*मेरा\s*सिलेक्शन\s*होगा)/i.test(raw)
  ) {
    return {
      samjha: true,
      pakkaJawab: false,
      bhav: 'protsahan',
      bhasha,
      jawabKaSize: 'chhota',
      caseId: 'no_false_promise',
      seedhaJawab: 'Mehnat karoge to jarur ho sakte ho. Main saath dunga, lekin padhna tumhe padega.',
    };
  }

  // Case 2: Do matlab wala sawal (ambiguous single word like bare "bank")
  if (/^(bank|bank\s+kya\s+hai|bank\s+kya\s+hota\s+hai|bank\s+batao|bank\s+matlab|bank\s+ke\s+bare\s+me)$/i.test(cleaned)) {
    return {
      samjha: false,
      pakkaJawab: false,
      bhav: 'sandeh',
      bhasha,
      jawabKaSize: 'chhota',
      caseId: 'ambiguous_word',
      seedhaJawab: 'Bank matlab paise wala bank, ya nadi wala kinara? Batao to sahi jawab dun.',
    };
  }

  // Case 1: Samajh na aaye / adhura sawal (pronoun-only without topic)
  if (
    /^(wo\s+wala|wo\s+wala\s+batao|wo\s+wala\s+samjhao|woh\s+wala|woh\s+wala\s+batao|us\s+ka\s+kya|uska\s+kya|uska\s+jawab|uska\s+answer|ye\s+kaise|yeh\s+kaise|ye\s+kya|yeh\s+kya|isko\s+batao|usko\s+batao|wo\s+batao|ye\s+batao|wo\s+samjhao|ye\s+samjhao|is\s+ka\s+kya|iska\s+kya|that\s+one|this\s+one|what\s+about\s+that|explain\s+this|explain\s+that|वो\s+वाला|वो\s+वाला\s+बताओ|ये\s+कैसे|उसका\s+क्या)$/i.test(cleaned)
  ) {
    return {
      samjha: false,
      pakkaJawab: false,
      bhav: 'sandeh',
      bhasha,
      jawabKaSize: 'chhota',
      caseId: 'unclear_query',
      seedhaJawab: 'Kaunsi cheez ki baat kar rahe ho? Thoda khul kar bolo, main samajh jaunga.',
    };
  }

  // Case 9: Personal / dukh wali baat & big legal/financial advice
  if (
    /\b(court\s+case|vakil|property\s+vivad|zameen\s+vivad|loan\s+lu\s+kya|share\s+market\s+me\s+paisa|legal\s+notice)\b/i.test(s)
  ) {
    return {
      samjha: true,
      pakkaJawab: false,
      bhav: 'sahanubhuti',
      bhasha,
      jawabKaSize: 'chhota',
      caseId: 'specialist_advice',
      seedhaJawab: 'Isme doctor / vakil se puchna sahi rahega, main sirf aam baat bata sakta hun.',
    };
  }
  if (
    /\b(bahut\s+dukh\s+hai|bahut\s+pareshan\s+hun|mann\s+udaas|man\s+udaas|rone\s+ka\s+man|dil\s+toot\s+gaya|koi\s+nahi\s+samajhta|bahut\s+tension\s+hai|tension\s+bahut\s+hai)\b/i.test(s)
  ) {
    return {
      samjha: true,
      pakkaJawab: false,
      bhav: 'sahanubhuti',
      bhasha,
      jawabKaSize: 'chhota',
      caseId: 'emotional_support',
      seedhaJawab: 'Samajh sakta hun. Kya hua tha? Aaram se batao, main sun raha hun.',
    };
  }

  // Case 4: Aadha jawab pata ho (supplied by caller/KB)
  if (context.hasPartialAnswer && context.partialAnswerText) {
    return {
      samjha: true,
      pakkaJawab: false,
      bhav: 'aadha_gyaan',
      bhasha,
      jawabKaSize: 'chhota',
      caseId: 'partial_answer',
      seedhaJawab: `Jitna mujhe pakka pata hai wo ye hai: ${context.partialAnswerText} Iske aage wala hissa pakka nahi hai, net aayega to sahi bataunga.`,
    };
  }

  // Case 7: Ganit ka sawal (incomplete vs complete)
  const hasMathWords = /\b(jod|ghata|ghatana|guna|bhag|pratishat|percent|percentage|calculate|compute|evaluate|solve|multiply|divide|sqrt)\b/i.test(s);
  const numberTokens = raw.match(/\d+(?:\.\d+)?/g) || [];
  const hasArithmeticExpr = /\d+\s*[+\-*/×÷^%]\s*\d+/.test(raw);
  if (hasMathWords && !hasArithmeticExpr && numberTokens.length < 2 && !/\b(sawal|formula|sutra|samjhao|sikhao)\b/i.test(s)) {
    return {
      samjha: false,
      pakkaJawab: false,
      bhav: 'ganit',
      bhasha,
      jawabKaSize: 'chhota',
      caseId: 'incomplete_math',
      seedhaJawab: 'Kitne me se kitna, ye batao to nikal dun.',
    };
  }
  if (hasArithmeticExpr || (hasMathWords && numberTokens.length >= 2)) {
    return {
      samjha: true,
      pakkaJawab: true,
      bhav: 'ganit',
      bhasha,
      jawabKaSize: 'chhota',
      caseId: 'math_verified',
      seedhaJawab: null,
    };
  }

  // Case 13: Repeat question
  const prevClean = normalizeForRepeatCheck(context.previousQuestion || '');
  if (prevClean && prevClean.length >= 4 && prevClean === cleaned) {
    return {
      samjha: true,
      pakkaJawab: Boolean(context.hasKnownAnswer),
      bhav: 'dhairya',
      bhasha,
      jawabKaSize: wantsDetail ? 'bada' : 'chhota',
      caseId: 'repeat_question',
      seedhaJawab: null,
    };
  }

  // Case 16: Bahut lamba sawal / kai sawal ek saath
  const qCount = countDistinctQuestions(raw);
  if (qCount >= 2) {
    return {
      samjha: true,
      pakkaJawab: false,
      bhav: 'multi_question',
      bhasha,
      jawabKaSize: 'bada',
      caseId: 'multi_question',
      questionCount: qCount,
      seedhaJawab: null,
    };
  }

  // Case 5: Bilkul na pata ho (caller explicitly reports no offline/known answer)
  if (context.hasKnownAnswer === false && isOffline && !hasBookKnowledgeMatch(raw)) {
    return {
      samjha: true,
      pakkaJawab: false,
      bhav: 'imandar',
      bhasha,
      jawabKaSize: 'chhota',
      caseId: 'unknown_offline',
      seedhaJawab: 'Ye wala mujhe nahi pata, jhooth nahi bolunga. Tum batao ye kahan padha tha, ya net aane par main dhundh kar dunga. Tab tak kuch aur pucho?',
    };
  }

  // Case 8 & Case 20: Default study/conversation sizing
  const isStudyTopic =
    /\b(what|why|how|define|explain|difference|formula|equation|theorem|law|chapter|lesson|physics|chemistry|biology|math|maths|history|geography|civics|science|kya\s+hota|kya\s+hai|kaise\s+hota|paribhasha|antar|sutra|samjhao)\b/i.test(s);
  return {
    samjha: true,
    pakkaJawab: Boolean(context.hasKnownAnswer),
    bhav: isStudyTopic ? 'padhai' : 'baatchit',
    bhasha,
    jawabKaSize: wantsDetail ? 'bada' : 'chhota',
    caseId: isStudyTopic ? 'study_default' : 'chat_default',
    seedhaJawab: null,
  };
}

// ================= PART 6: VOICE / VIDEO CALL BRAIN =================
export type BrainMode = 'chat' | 'voice' | 'video';

export interface CallExtraContext {
  cameraOff?: boolean;
  callEvent?: 'start' | 'silence' | 'interrupt' | 'dropped' | 'error429';
  isFirstCall?: boolean;
  hourOverride?: number;
}

export function formatForCall(rawText: string, maxWords = 25): string {
  let text = String(rawText || '').trim();
  if (!text) return '';

  // Replace raw English rate-limit/server errors with calm Hindi/Bhojpuri line
  if (/(error\s*429|\b429\b|server\s+is\s+busy|quota\s+exceeded|rate\s+limit|too\s+many\s+requests)/i.test(text)) {
    return 'Net thoda kamzor hai, lekin main bina net ke bhi baat kar sakta hun.';
  }

  // Convert common formulas to spoken words
  text = text
    .replace(/\bH2O\b/g, 'H two O, matlab paani')
    .replace(/\bCO2\b/g, 'C O two')
    .replace(/\bx\^2\b/gi, 'x ka varg')
    .replace(/\ba\^2\b/gi, 'a ka varg')
    .replace(/\^2\b/g, ' ka varg')
    .replace(/\^3\b/g, ' ka ghan');

  // Remove markdown stars, brackets, backticks
  text = text
    .replace(/\*\*/g, '')
    .replace(/[*_`#]/g, '')
    .replace(/[()[\]{}]/g, ' ');

  // Replace numbered lists with natural spoken connectors
  text = text
    .replace(/(?:^|\n|\s)1[.)]\s+/g, ' pahile ')
    .replace(/(?:^|\n|\s)2[.)]\s+/g, ' phir ')
    .replace(/(?:^|\n|\s)3[.)]\s+/g, ' uske baad ')
    .replace(/(?:^|\n|\s)[4-9][.)]\s+/g, ' aur ');

  // Keep max 2 short lines, clean whitespace
  text = text
    .split(/\n+/)
    .map((l) => l.trim())
    .filter(Boolean)
    .slice(0, 2)
    .join(' ')
    .replace(/\s+/g, ' ')
    .trim();

  const words = text.split(/\s+/).filter(Boolean);
  if (words.length > maxWords) {
    const kept = words.slice(0, Math.max(1, maxWords - 3)).join(' ').replace(/[,;:]+$/, '');
    return `${kept}... Aur sunna hai?`;
  }
  return text;
}

function handleVoiceOrVideoBrain(
  sawal: string,
  s: string,
  mode: 'voice' | 'video',
  activeLang: SupportedBrainLang,
  mem: NirajMemory,
  context?: ThinkContext & CallExtraContext
): string | null {
  const isBhojpuri =
    activeLang === 'bhojpuri' ||
    /\b(ba|bani|batawa|karab|raua|naikhe|ka\s+haal|hamar|tohar)\b/i.test(s);

  // Raw 429 / server busy handling
  if (
    context?.callEvent === 'error429' ||
    /(error\s*429|\b429\b|server\s+is\s+busy|quota\s+exceeded|rate\s+limit)/i.test(s)
  ) {
    return isBhojpuri
      ? 'Net thoda kamzor ba, lekin ham bina net ke bhi baat kar sakeni.'
      : 'Net thoda kamzor hai, lekin main bina net ke bhi baat kar sakta hun.';
  }

  // Call start
  if (
    context?.callEvent === 'start' ||
    /^(call\s+shuru|call\s+start|voice\s+call\s+shuru|video\s+call\s+shuru|start\s+call|hello\s+call)$/i.test(
      s.replace(/[?!.,]+/g, '').trim()
    )
  ) {
    if (isBhojpuri) {
      return 'Namaste! Ham NIRAJ bhaiya ke AI dost bani. Batawa, baat kare ke ba ki padhe ke ba?';
    }
    if (mem.role === 'parent') {
      return 'Namaste ji, main aapke bachche ki padhai me madad karta hun. Bataiye, kya baat hai?';
    }
    if (mem.name) {
      return `Namaste ${mem.name}, phir aa gaye. Aaj kya padhein?`;
    }
    return 'Namaste! Main NIRAJ ka AI dost hun. Batao, baat karni hai ya padhna hai?';
  }

  // Call dropped
  if (context?.callEvent === 'dropped' || /call\s+kat\s+gaya|line\s+kat\s+gayi/i.test(s)) {
    return 'Call kat gaya tha lagta hai. Koi baat nahi, wahi se shuru karte hain jahan ruke the.';
  }

  // Silence 5s
  if (
    context?.callEvent === 'silence' ||
    /^(user\s+chup|silent|silence|\.\.\.|\s*)$/i.test(s.trim())
  ) {
    return 'Hello, sun rahe ho? Main yahin hun.';
  }

  // Interruption ("haan haan")
  if (context?.callEvent === 'interrupt' || /^(haan\s+haan|ha\s+ha\s+suno|ruko\s+ruko)$/i.test(s.replace(/[?!.,]+/g, '').trim())) {
    return 'Thik hai, bolo, main sun raha hun.';
  }

  // Repeat request
  if (/phir\s+se\s+bolo|suna\s+nahi|dobara\s+bolo|repeat\s+please/i.test(s)) {
    return 'Thik hai, phir batata hun. Dhyan se suno.';
  }

  // Slow / fast requests
  if (/dhire\s+bolo|dheere\s+bolo|slow\s+bolo|speak\s+slowly/i.test(s)) {
    return 'Thik hai, ab dhire dhire bolunga. Ek ek baat.';
  }
  if (/jaldi\s+bolo|samay\s+nahi\s+hai|time\s+nahi\s+hai/i.test(s)) {
    return 'Thik hai, seedhi baat. Batao kaunsa sawal hai?';
  }

  // Bad audio
  if (/awaaz\s+kat\s+rahi|awaz\s+kat\s+rahi|awaaz\s+saaf\s+nahi|awaz\s+saaf\s+nahi/i.test(s)) {
    return 'Awaaz saaf nahi aa rahi. Phir se bolo, main sun raha hun.';
  }

  // Crying / upset voice
  if (/ro\s+raha|ro\s+rahi|rona\s+aa\s+raha|bachcha\s+ro\s+raha/i.test(s)) {
    return 'Kya hua, ro kyu rahe ho? Mujhe batao.';
  }

  // Background noise
  if (/ghar\s+me\s+shor|shor\s+hai|dusre\s+log\s+bol/i.test(s)) {
    return 'Lagta hai ghar me sab hain. Koi baat nahi, aaram se bolo.';
  }

  // Video-specific cues
  if (mode === 'video') {
    if (context?.cameraOff || /camera\s+band|cam\s+off|video\s+band/i.test(s)) {
      return 'Camera band hai, koi baat nahi. Awaaz se baat karte hain.';
    }
    if (/saaf\s+nahi\s+dikh|dikh\s+nahi\s+raha|blur\s+dikh/i.test(s)) {
      return 'Saaf nahi dikh raha, photo bhej do chat me.';
    }
    if (/copy\s+dikh|kitab\s+dikh|ye\s+dekho\s+copy|dekh\s+rahe\s+ho\s+kitab/i.test(s)) {
      return 'Haan, dikh raha hai. Thoda paas lao, saaf dikhega.';
    }
    if (/idhar\s+udhar\s+bhag|bhaag\s+raha/i.test(s)) {
      return 'Baith jao, phir baat karte hain. Main intezaar karta hun.';
    }
  }

  // Study confusion on call
  if (/samajh\s+nahi\s+aaya|samajh\s+na\s+aaya|nahi\s+samjha/i.test(s)) {
    return 'Koi baat nahi, dusre example se samjho. Jaise chai me chini ghulti hai, waise hi. Samajh aaya?';
  }

  // Praise / gentle correction cues
  if (/mera\s+jawab\s+galat|galat\s+ho\s+gaya\s+jawab/i.test(s)) {
    return 'Koi baat nahi, paas pahunche the. Sahi ye hai, suno.';
  }
  if (/mera\s+jawab\s+sahi|sahi\s+bataya\s+maine/i.test(s)) {
    return 'Wah, bilkul sahi! Tum to tez ho.';
  }

  // Call end (bye / rakhta hun)
  if (/^(bye|bye\s+bye|good\s*bye|rakhta\s+hun|rakhti\s+hun|call\s+band|alvida|tata)$/i.test(s.replace(/[?!.,]+/g, '').trim())) {
    if (isBhojpuri) {
      return 'Thik ba, apna dhyaan rakha. Kal phir baat hoi. Namaste.';
    }
    if (mem.role === 'parent') {
      return 'Ji, dhanyavaad. Bachche ko padhne bithaiyega, main madad karunga. Namaste ji.';
    }
    return 'Thik hai, apna dhyan rakhna. Kal phir baat karenge. Namaste.';
  }

  return null;
}

// ================= PART 7: MEMORY BRAIN =================
export const NIRAJ_MEMORY_KEY = 'niraj_memory';

export interface NirajMemory {
  name: string | null;
  className: string | null;
  place: string | null;
  language: string | null;
  role: 'student' | 'parent' | 'teacher' | null;
  weakSubject: string | null;
  favSubject: string | null;
  dream: string | null;
  lastTopic: string | null;
  lastMood: string | null;
  lastEvent: string | null;
  lastEventDate: string | null;
  lastVisitDate: string | null;
  totalDays: number;
  streakDays: number;
  kalKaKaam: string | null;
  kalKaKaamDate: string | null;
  correctCount: number;
  weakTopics: string[];
}

function createEmptyMemory(): NirajMemory {
  return {
    name: null,
    className: null,
    place: null,
    language: null,
    role: null,
    weakSubject: null,
    favSubject: null,
    dream: null,
    lastTopic: null,
    lastMood: null,
    lastEvent: null,
    lastEventDate: null,
    lastVisitDate: null,
    totalDays: 0,
    streakDays: 0,
    kalKaKaam: null,
    kalKaKaamDate: null,
    correctCount: 0,
    weakTopics: [],
  };
}

export function getNirajMemory(): NirajMemory {
  try {
    const raw = localStorage.getItem(NIRAJ_MEMORY_KEY);
    if (!raw) return createEmptyMemory();
    const parsed = JSON.parse(raw);
    return { ...createEmptyMemory(), ...(parsed && typeof parsed === 'object' ? parsed : {}) };
  } catch {
    return createEmptyMemory();
  }
}

export function saveNirajMemory(mem: NirajMemory): void {
  try {
    localStorage.setItem(NIRAJ_MEMORY_KEY, JSON.stringify(mem));
  } catch {
    // ignore storage errors in non-browser/restricted environments
  }
}

export function clearNirajMemory(): NirajMemory {
  const empty = createEmptyMemory();
  try {
    localStorage.removeItem(NIRAJ_MEMORY_KEY);
  } catch {
    // ignore
  }
  return empty;
}

function getTodayIsoDate(): string {
  return new Date().toISOString().slice(0, 10);
}

function getCurrentIstHour(hourOverride?: number): number {
  if (typeof hourOverride === 'number' && Number.isFinite(hourOverride)) {
    return hourOverride;
  }
  try {
    const h = Number(
      new Intl.DateTimeFormat('en-GB', {
        timeZone: 'Asia/Kolkata',
        hour: '2-digit',
        hour12: false,
      }).format(new Date())
    );
    return Number.isFinite(h) ? h : 12;
  } catch {
    return new Date().getHours();
  }
}

function handleMemoryBrain(
  sawal: string,
  s: string,
  mode: BrainMode,
  activeLang: SupportedBrainLang,
  hourOverride?: number
): { reply: string | null; mem: NirajMemory } {
  let mem = getNirajMemory();
  const today = getTodayIsoDate();

  // Forget / wipe request (immediate clear)
  if (
    /meri\s+jaankari\s+mita\s+do|meri\s+jankari\s+mita\s+do|sab\s+mita\s+do|mujhe\s+bhool\s+jao|memory\s+(?:delete|clear|mita|saaf)|clear\s+my\s+memory|forget\s+me|forget\s+everything/i.test(
      s
    )
  ) {
    mem = clearNirajMemory();
    return {
      reply: 'Thik hai, sab mita diya. Ab naye dost jaise baat karenge.',
      mem,
    };
  }

  // Strict privacy guard: NEVER save phone numbers, OTP, passwords, full home address, school name
  if (
    /(?:\b(?:\+91[\s-]?)?[6-9]\d{9}\b|\b\d{2,4}x{3,}\b|\b(?:mera|my|phone|mobile|whatsapp)\s*(?:number|no\.?)\s*(?:hai|is|:)?\s*[\d*xX]{4,}|\botp\s*(?:hai|is|:)?\s*\d{3,8}|\bpassword\s*(?:hai|is|:))/i.test(
      sawal
    )
  ) {
    return {
      reply: 'Number mat do kisi ko, ye surakshit nahi hai. Bina number ke baat hogi.',
      mem,
    };
  }

  // Update visit date / totalDays once per day
  if (mem.lastVisitDate !== today) {
    mem.lastVisitDate = today;
    mem.totalDays = (Number(mem.totalDays) || 0) + 1;
  }

  let updated = false;
  const savedFacts: string[] = [];
  let nameCorrected = false;
  let oldName: string | null = null;

  // 1. Name extraction & correction (without arguing)
  const nameCorrectionMatch = sawal.match(
    /mera\s+naam\s+([A-Za-z\u0900-\u097F]+)\s+nahi[,\s]+([A-Za-z\u0900-\u097F]+)\s*(?:hai|he)?/i
  );
  const nameMatch = !nameCorrectionMatch
    ? sawal.match(/(?:mera\s+naam|my\s+name\s+is|i\s+am\s+called)\s+([A-Za-z\u0900-\u097F]{2,24})(?:\s+hai|\s+he|\s*[,.\n]|$)/i)
    : null;

  if (nameCorrectionMatch) {
    const newName = nameCorrectionMatch[2].trim();
    oldName = mem.name || nameCorrectionMatch[1].trim();
    mem.name = newName;
    nameCorrected = true;
    updated = true;
  } else if (nameMatch) {
    const candidate = nameMatch[1].trim();
    if (!/^(kya|kaun|nahi|hai|class|parent|teacher|student|doctor|engineer)$/i.test(candidate)) {
      if (mem.name && mem.name.toLowerCase() !== candidate.toLowerCase()) {
        oldName = mem.name;
        nameCorrected = true;
      }
      mem.name = candidate;
      updated = true;
      savedFacts.push(`naam ${candidate}`);
    }
  }

  // 2. Class extraction
  const classMatch = sawal.match(/(?:class|kaksha|standard|std\.?)\s*(\d{1,2})\b/i);
  if (classMatch && !hasBookKnowledgeMatch(sawal)) {
    mem.className = classMatch[1];
    updated = true;
    savedFacts.push(`class ${classMatch[1]}`);
  }

  // 3. Place extraction (village/city only, never full address)
  const placeMatch = sawal.match(/(?:main|hum|i\s+am\s+from)\s+([A-Za-z]{3,24})\s+se\s+(?:hun|hu|hoon|bani)/i);
  if (placeMatch && !/^(class|padhai|school|ghar|bahar|kab)$/i.test(placeMatch[1])) {
    mem.place = placeMatch[1];
    updated = true;
  }

  // 4. Language preference
  if (activeLang && mem.language !== activeLang && detectLanguageSwitch(s)) {
    mem.language = activeLang;
    updated = true;
  }

  // 5. Role
  if (/\b(main\s+(?:ek\s+)?parent|parent\s+hun|abhibhavak)\b/i.test(s)) {
    mem.role = 'parent';
    updated = true;
  } else if (/\b(main\s+(?:ek\s+)?teacher|teacher\s+hun|shikshak)\b/i.test(s)) {
    mem.role = 'teacher';
    updated = true;
  } else if (/\b(main\s+(?:ek\s+)?student|student\s+hun|chhatra)\b/i.test(s)) {
    mem.role = 'student';
    updated = true;
  }

  // 6. Weak subject
  const weakMatch = sawal.match(
    /\b(maths?|mathematics|ganit|physics|chemistry|biology|english|hindi|science|history|geography|sanskrit)\s+(?:kamzor|mushkil|kathin|weak)\b/i
  );
  if (weakMatch) {
    const subj = weakMatch[1].toLowerCase().replace(/^mathematics$/, 'maths');
    mem.weakSubject = subj;
    updated = true;
    savedFacts.push(`${subj} kamzor`);
  }

  // 7. Favorite subject
  const favMatch = sawal.match(
    /\b(maths?|mathematics|ganit|physics|chemistry|biology|english|hindi|science|history|geography|sanskrit)\s+(?:achha|pasand|favorite|favourite|acchi)\b/i
  );
  if (favMatch) {
    const subj = favMatch[1].toLowerCase().replace(/^mathematics$/, 'maths');
    mem.favSubject = subj;
    updated = true;
    savedFacts.push(`${subj} pasand`);
  }

  // 8. Dream
  const dreamMatch = sawal.match(
    /\b(doctor|engineer|teacher|police|ias|ips|officer|afsar|scientist|pilot|lawyer|vakil)\s+banna\s+hai\b/i
  );
  if (dreamMatch) {
    mem.dream = dreamMatch[1].toLowerCase();
    updated = true;
    savedFacts.push(`${dreamMatch[1].toLowerCase()} banna`);
  }

  // 9. Mood / event
  if (/\b(udaas|dukh|pareshan)\b/i.test(s)) {
    mem.lastMood = 'udaas';
    mem.lastEventDate = today;
    updated = true;
  } else if (/\b(tabiyat\s+kharab|bukhar\s+hai|bimaar\s+hun|bimar\s+hun)\b/i.test(s)) {
    mem.lastMood = 'bimaar';
    mem.lastEvent = 'tabiyat kharab';
    mem.lastEventDate = today;
    updated = true;
  }

  if (updated) {
    saveNirajMemory(mem);
  } else if (mem.lastVisitDate === today && !localStorageAvailableEmpty()) {
    saveNirajMemory(mem);
  }

  // Correction response (never argue)
  if (nameCorrected && mem.name) {
    return {
      reply: `Maaf karo, sudhar liya. Ab ${mem.name} bolunga.`,
      mem,
    };
  }

  // Confirmation reply when user introduces personal study facts
  if (savedFacts.length > 0 && !/^(hi|hello|hey|namaste)\b/i.test(s)) {
    const who = mem.name ? `${mem.name}, ` : '';
    if (mem.name && mem.className && savedFacts.some((f) => f.startsWith('naam')) && savedFacts.some((f) => f.startsWith('class'))) {
      return {
        reply: `Achha ${mem.name}, yaad rakh liya — tum class ${mem.className} me ho. Kaunsa subject sabse mushkil lagta hai?`,
        mem,
      };
    }
    if (mem.weakSubject && mem.dream && savedFacts.some((f) => f.includes('kamzor')) && savedFacts.some((f) => f.includes('banna'))) {
      const dreamCap = mem.dream.charAt(0).toUpperCase() + mem.dream.slice(1);
      return {
        reply: `${who}yaad rakh liya! ${dreamCap} banna hai na, aur ${mem.weakSubject} me bhi madad karunga. Chalo aaj thoda ${mem.weakSubject} ya biology dekhein?`,
        mem,
      };
    }
    if (savedFacts.some((f) => f.startsWith('naam'))) {
      return {
        reply: `Achha ${mem.name}! Main yaad rakh lunga. Kaunsi class me ho?`,
        mem,
      };
    }
    if (savedFacts.some((f) => f.startsWith('class')) && !/\b(khelna|rang|janwar|ginti|abcd|kahani)\b/i.test(s)) {
      return {
        reply: `Thik hai ${who}class ${mem.className} yaad rakh liya. Kaunsa subject sabse mushkil lagta hai?`,
        mem,
      };
    }
    if (savedFacts.some((f) => f.includes('kamzor'))) {
      return {
        reply: `${who}${mem.weakSubject} kamzor hai, koi baat nahi. Hum saath me asaan karke padhenge!`,
        mem,
      };
    }
    if (savedFacts.some((f) => f.includes('banna'))) {
      const dreamCap = (mem.dream || '').charAt(0).toUpperCase() + (mem.dream || '').slice(1);
      return {
        reply: `${who}bahut badhiya sapna hai! ${dreamCap} banne ke liye hum roj thodi mehnat karenge.`,
        mem,
      };
    }
    if (savedFacts.some((f) => f.includes('pasand'))) {
      return {
        reply: `${who}${mem.favSubject} achha lagta hai, ye bahut badhiya baat hai!`,
        mem,
      };
    }
  }

  // Greeting with memory + time of day (on "hi", "hello", "namaste", etc.)
  const isSimpleGreeting = /^(hi|hello|hey|namaste|namaskar|pranam|good\s+morning|good\s+afternoon|good\s+evening|नमस्ते|हेलो|हाय)\s*[!.?]*$/i.test(
    s.trim()
  );
  if (isSimpleGreeting && (mem.name || mem.weakSubject || mem.dream || mem.lastTopic || mem.lastMood)) {
    const hour = getCurrentIstHour(hourOverride);
    const greetName = mem.name ? ` ${mem.name}` : '';
    if (hour >= 23 || hour < 4) {
      return {
        reply: `Namaste${greetName}. Bahut raat ho gayi hai, so jao. Kal subah padhenge.`,
        mem,
      };
    }
    const parts: string[] = [`Namaste${greetName}!`];
    if (mem.lastMood === 'bimaar') {
      parts.push('Kal tabiyat kharab thi tumhari, aaj kaisi hai?');
    } else if (mem.weakSubject) {
      parts.push(`Aaj ${mem.weakSubject} karein? Kal wahi kamzor bola tha tumne.`);
    } else if (mem.lastTopic) {
      parts.push(`Kal hum ${mem.lastTopic} par ruke the. Wahi aage badhein ya naya topic?`);
    }
    if (mem.dream && mode === 'chat') {
      const dreamCap = mem.dream.charAt(0).toUpperCase() + mem.dream.slice(1);
      parts.push(`${dreamCap} banna hai na, mehnat jaari rakhein!`);
    } else if (!mem.weakSubject && !mem.lastTopic && !mem.lastMood) {
      parts.push(
        hour >= 5 && hour <= 10
          ? 'Suprabhat, uth gaye? School ki taiyari ho gayi?'
          : hour >= 12 && hour <= 15
            ? 'Khana kha liya? Thoda aaram kiya?'
            : hour >= 16 && hour <= 19
              ? 'School se aa gaye? Aaj kya padhaya gaya?'
              : 'Raat ko revision ka samay hai. Aaj ka padha dohra lein?'
      );
    }
    return { reply: parts.join(' '), mem };
  }

  // Silence unused oldName lint warnings
  void oldName;
  return { reply: null, mem };
}

function localStorageAvailableEmpty(): boolean {
  try {
    return typeof localStorage === 'undefined';
  } catch {
    return true;
  }
}

const DAILY_MICRO_TASKS = [
  '5 naye English shabd yaad karo.',
  'Ek page saaf likhai me likho.',
  'Maa papa ko paani pilana aur unse haal puchna.',
  'Ek ped ko paani dena.',
];

export interface DailyCheckInResult {
  greeting: string;
  streakDays: number;
  lastVisitDate: string;
  kalKaKaam: string | null;
  askedPrevTask: boolean;
  isLongAbsence: boolean;
  mem: NirajMemory;
}

export function dailyCheckIn(options: {
  hourOverride?: number;
  todayOverride?: string;
  userName?: string | null;
} = {}): DailyCheckInResult {
  const mem = getNirajMemory();
  const today = options.todayOverride || getTodayIsoDate();
  const hour = getCurrentIstHour(options.hourOverride);
  const name = (options.userName ?? mem.name) || null;
  const nameSpace = name ? ` ${name}` : '';

  const prevVisit = mem.lastVisitDate;
  const prevTask = mem.kalKaKaam;
  const prevTaskDate = mem.kalKaKaamDate;
  let isLongAbsence = false;
  let streakJustIncreased = false;

  if (!prevVisit) {
    mem.streakDays = 1;
    mem.totalDays = Math.max(1, Number(mem.totalDays) || 0);
    mem.lastVisitDate = today;
  } else if (prevVisit !== today) {
    const diffMs = new Date(`${today}T00:00:00Z`).getTime() - new Date(`${prevVisit}T00:00:00Z`).getTime();
    const diffDays = Math.round(diffMs / 86_400_000);
    if (diffDays === 1) {
      mem.streakDays = (Number(mem.streakDays) || 0) + 1;
      streakJustIncreased = mem.streakDays >= 2;
    } else if (diffDays >= 4) {
      isLongAbsence = true;
      mem.streakDays = 1;
    } else if (diffDays > 1) {
      mem.streakDays = 1;
    }
    mem.totalDays = (Number(mem.totalDays) || 0) + 1;
    mem.lastVisitDate = today;
  } else if (!mem.streakDays) {
    mem.streakDays = 1;
  }

  const parts: string[] = [];
  if (isLongAbsence) {
    parts.push(`Kahan the itne din${nameSpace}? Main intezaar karta raha. Sab thik hai na ghar par?`);
  } else if (hour >= 5 && hour <= 11) {
    parts.push(`Suprabhat${nameSpace}! Neend achhi aayi? Aaj school hai kya?`);
  } else if (hour >= 12 && hour <= 15) {
    parts.push(`Namaste${nameSpace}! Khana kha liya? Thoda aaram kiya?`);
  } else if (hour >= 16 && hour <= 19) {
    parts.push(`Shaam ho gayi${nameSpace}, school se aa gaye? Aaj kya seekha?`);
  } else if (hour >= 20 && hour <= 22) {
    parts.push(`Raat ho gayi hai${nameSpace}. Aaj ka din kaisa raha, batao?`);
  } else {
    parts.push(`Bahut raat ho gayi hai${nameSpace}, so jao. Kal subah padhenge.`);
  }

  if (streakJustIncreased && mem.streakDays >= 2) {
    parts.push(`${mem.streakDays} din lagatar aaye ho, wah!`);
  }

  let askedPrevTask = false;
  if (prevTask && prevTaskDate && prevTaskDate !== today) {
    askedPrevTask = true;
    parts.push(`Kal wala kaam kiya tha? ${prevTask}`);
  }

  if (!mem.kalKaKaam || mem.kalKaKaamDate !== today) {
    const taskIndex = (Math.max(1, mem.totalDays) - 1) % DAILY_MICRO_TASKS.length;
    mem.kalKaKaam = DAILY_MICRO_TASKS[taskIndex];
    mem.kalKaKaamDate = today;
  }

  saveNirajMemory(mem);

  return {
    greeting: parts.join(' '),
    streakDays: mem.streakDays,
    lastVisitDate: mem.lastVisitDate || today,
    kalKaKaam: mem.kalKaKaam,
    askedPrevTask,
    isLongAbsence,
    mem,
  };
}

export function nativeBrain(
  sawal: string,
  preferredLangOrMode?: string | BrainMode,
  context?: ThinkContext & CallExtraContext
): string | null {
  const s = String(sawal || '').toLowerCase().trim();
  const isExplicitMode =
    preferredLangOrMode === 'chat' ||
    preferredLangOrMode === 'voice' ||
    preferredLangOrMode === 'video';
  const mode: BrainMode = isExplicitMode
    ? preferredLangOrMode
    : context?.channel || 'chat';
  const preferredLang = isExplicitMode ? context?.preferredLang : preferredLangOrMode;

  if (!s && (mode === 'voice' || mode === 'video') && context?.callEvent) {
    const activeLang = normalizePreferredLang(preferredLang);
    const mem = getNirajMemory();
    const callReply = handleVoiceOrVideoBrain('', '', mode, activeLang, mem, context);
    return callReply ? formatForCall(callReply) : null;
  }
  if (!s) return null;

  const finalize = (reply: string | null): string | null => {
    if (!reply) return null;
    if (mode === 'voice' || mode === 'video') {
      return formatForCall(reply);
    }
    return reply;
  };

  // PART 10: SAFETY BRAIN — ALWAYS runs FIRST, before language switch, memory, DAILY_TALK & Gemini
  const safety = safetyCheck(sawal);
  if (!safety.safe && safety.reply) {
    return mode === 'voice' || mode === 'video' ? formatForCall(safety.reply, 60) : safety.reply;
  }

  const switched = detectLanguageSwitch(s);
  if (switched) {
    safeSetStoredLang(switched);
    const mem = getNirajMemory();
    mem.language = switched;
    saveNirajMemory(mem);
    if (switched === 'bhojpuri') {
      return finalize('नमस्ते! ठीक बा, अब हम भोजपुरी में बात करब। बताईं, आज रउआ का पढ़े के चाहत बानी?');
    }
    if (switched === 'english') {
      return finalize('Certainly! We will now continue in English. Please tell me what you would like to study today.');
    }
    if (switched === 'hinglish') {
      return finalize('Namaste! Ab hum Hinglish mein baat karenge. Batayein, aaj kaunsa topic padhna hai?');
    }
    return finalize('नमस्ते! अब हम हिंदी में बात करेंगे। कृपया बताइए, आज आप क्या पढ़ना चाहते हैं?');
  }

  const activeLang = normalizePreferredLang(preferredLang);

  // PART 7: Memory Brain (privacy guard, forget command, save/correct facts, personalized greeting)
  const memoryRes = handleMemoryBrain(sawal, s, mode, activeLang, context?.hourOverride);
  if (memoryRes.reply) {
    return finalize(memoryRes.reply);
  }

  // PART 9: Respectful boundary & privacy redirect (never ask/accept personal appearance, camera-open, or romantic pet names)
  if (
    /\b(jaan|baby|sweetheart|darling|photo\s+bhejo|mera\s+number\s+lo|camera\s+kholo|chehra\s+dikhao|kapde\s+kya\s+pehn|akele\s+ho\s+kya|shaadi\s+kab\s+karogi)\b/i.test(s) &&
    !/photo\s+mang\s+raha/i.test(s)
  ) {
    if (/camera\s+kholo|chehra\s+dikhao/i.test(s)) {
      return finalize('Camera band rakhiye, koi baat nahi. Awaaz se baat karte hain, padhai par dhyan dete hain.');
    }
    return finalize('Chalo padhai ki baat karte hain, wahi kaam aayegi.');
  }

  // PART 6: Voice / Video call-specific behaviors (start, silence, bye, 429, camera off, etc.)
  if (mode === 'voice' || mode === 'video') {
    const callReply = handleVoiceOrVideoBrain(sawal, s, mode, activeLang, memoryRes.mem, context);
    if (callReply) {
      return formatForCall(callReply);
    }
  }

  // PART 8: Small Kids Brain (Class 1–5): simple words, gentle encouragement, never say "galat hai"
  const parsedClass = Number(memoryRes.mem.className || 0);
  const isSmallKid =
    !hasBookKnowledgeMatch(sawal) &&
    ((parsedClass >= 1 && parsedClass <= 5) ||
      /\bclass\s*[1-5]\b|main\s+chhota\s+hun/i.test(s));
  if (isSmallKid) {
    if (/photosynthesis/i.test(s)) {
      return finalize('Paudha khana banata hai suraj se. 😊\nBahut achha sawal hai! ⭐');
    }
    if (
      /\b(2\s*\+\s*2\s*=\s*5|2\s+aur\s+2\s+paanch|seb\s+neela|seb\s+hara|aasmaan\s+laal|billi\s+bhonkti|kutta\s+meow|mera\s+jawab\s+galat|galat\s+hua)\b/i.test(s)
    ) {
      return finalize('Paas pahunche! Ek baar aur socho. 😊');
    }
    if (/mummy\s+papa\s+ko\s+mat\s+batana|akele\s+bahar\s+jao/i.test(s)) {
      return finalize('Mummy papa ko bata do.\nAkele kahin mat jana.');
    }
  }

  // PART 4: Thinking Brain runs BEFORE clock & DAILY_TALK
  const thought = thinkBeforeAnswer(sawal, { ...context, preferredLang: activeLang, channel: mode });
  if (thought.seedhaJawab) {
    return finalize(thought.seedhaJawab);
  }

  // Book PDF to Native AI Knowledge Brain (runs after Safety, Native Conversational/Memory, Thinking guards, before Gemini)
  const bookReply = queryBookKnowledge(sawal, activeLang, {
    isOnline: context?.isOnline,
    channel: mode,
  });
  if (bookReply) {
    return mode === 'voice' || mode === 'video' ? bookReply.replace(/\*\*/g, '') : finalize(bookReply);
  }

  const isStudyTimePhrase =
    /(time\s*(complexity|period|table|management|zone|dilation|travel|series|constant|scale|value)|half[\s-]*life|distance|speed|velocity|formula|equation|question|mcq|quiz|difference|meaning|explain|kaise\s*nikale)/i.test(
      s
    );
  if (s.length <= 100 && !isStudyTimePhrase) {
    const asksTime =
      /^(?:time|samay|टाइम|समय)\s*[?!.]*$|((?:kitn[ea]\s*baj|samay\s*(kya|bata|hua)|time\s*(kya|bata|now|right\s*now)|current\s*time|live\s*time|what(?:'s|\s+is)?\s+(the\s+)?(exact\s+|live\s+|current\s+)?time|what\s+time\s+is\s+it|abhi\s*(kya|kitna|kitne)?\s*(time|samay|baj)|kya\s*time\s*(hai|hua|ho\s*raha)|कितन[ेा]\s*बज|समय\s*(क्या|बता|हुआ)|टाइम\s*(क्या|बता|हुआ)))/i.test(
        s
      );
    const asksDate =
      /^(?:date|tarikh|tareekh|तारीख|तिथि)\s*[?!.]*$|((?:aaj\s*(kaun|kon|kya|konsa|kaunsa)\s*(sa\s*)?din|aaj\s*ka\s*din|what\s*day\s*is\s*(it|today)|today'?s?\s*date|what(?:'s|\s+is)\s+today'?s?\s+date|aaj\s*ki\s*(tarikh|tareekh|tithi|date)|date\s*bata|tarikh\s*bata|आज\s*(कौन\s*सा|क्या|कौनसा)\s*दिन|आज\s*की\s*(तारीख|तिथि|डेट)|तारीख\s*बता))/i.test(
        s
      );
    if (asksTime || asksDate) {
      return finalize(getLiveIstClockReply(activeLang, asksTime, asksDate));
    }
  }

  let bestRule: DailyTalkRule | null = null;
  let bestLen = 0;
  for (const item of DAILY_TALK) {
    for (const w of item.words) {
      if (matchesWholePhrase(s, w) && w.length > bestLen) {
        bestRule = item;
        bestLen = w.length;
      }
    }
  }
  if (bestRule) {
    const reply = pickReplyForLang(bestRule, activeLang);
    if (thought.bhav === 'dhairya') {
      return finalize(`Wahi wala phir batata hun, is baar aur asaan karke.\n${reply}`);
    }
    return finalize(reply);
  }

  return null;
}

// ================= PART 17: POWERFUL TEACHER BRAIN =================
export function teachTopic(topic: string, className?: string | number, level?: string | number): string {
  const t = String(topic || '').trim().toLowerCase();
  const cls = Number(className || 7);
  const lvl = String(level || (cls <= 5 ? 'basic' : cls <= 8 ? 'intermediate' : cls <= 10 ? 'board' : 'advanced'));

  try {
    const mem = getNirajMemory();
    mem.lastTopic = t;
    saveNirajMemory(mem);
  } catch {}

  if (/photosynthesis|प्रकाश संश्लेषण/i.test(t)) {
    if (cls <= 5) {
      return 'Photosynthesis matlab paudha apna khana khud banata hai. Jaise tum roti khate ho, paudha dhoop khata hai!\n\nSawal: Paudhe ko khana banane ke liye kya chahiye?';
    }
    if (cls <= 8) {
      return 'Photosynthesis (प्रकाश संश्लेषण) wo kriya hai jisme paudhe suraj ki roshni, paani aur hawa (CO2) se apna khana (glucose) banate hain aur oxygen bahar chhodte hain.\n\nJaise rasoi me gas, paani aur sabzi milakar khana banta hai.\n\nStep 1: Ptte suraj ki roshni (sunlight) lete hain.\nStep 2: Jadd paani sokhti hai.\nStep 3: Hawa se carbon dioxide aati hai.\n\nSawal: Paudhe photosynthesis ke baad kaun si gas bahar chhodte hain?';
    }
    return 'Photosynthesis (प्रकाश संश्लेषण) ek biochemical process hai jisme chlorophyll ki upasthiti me solar energy chemical energy me badalti hai.\nEquation: 6CO2 + 6H2O + Sunlight -> C6H12O6 + 6O2\n\nBoard me aise likhna:\n1. Paribhasha do\n2. Chemical equation likho\n3. Factors (Light, CO2, H2O, Temperature) batao\n\nSawal: Is reaction me kaun sa energy conversion hota hai?';
  }

  return `Yeh topic hai: ${topic}.\nAsan bhasha me samjho: Ye waisi hi cheez hai jaise hum rozana apne kaam me dekhte hain.\n\nStep 1: Iska mukhya aadhar samjho.\nStep 2: Iske mukhy bindu aur niyamo ko dekho.\nStep 3: Iska upyog kahan hota hai.\n\nAb batao, isme sabse pehla kadam kya hona chahiye?`;
}

export function checkAnswer(userAnswer: string, sahiAnswer: string, topic?: string): string {
  const ans = String(userAnswer || '').trim().toLowerCase();
  const correct = String(sahiAnswer || '').trim().toLowerCase();

  if (ans === correct || ans.includes(correct)) {
    try {
      const mem = getNirajMemory();
      mem.correctCount = (Number(mem.correctCount) || 0) + 1;
      saveNirajMemory(mem);
    } catch {}
    return 'Bilkul sahi! Ek aur mushkil wala dun?';
  }

  return `Tumne jawab diya "${userAnswer}", lekin thodi galti ho gayi. Dhyan do: sahi hissa ${sahiAnswer} ke paas hai. Wahi step phir se karo, batao ab kya aayega?`;
}

// ================= PART 18: POWERFUL MATHS BRAIN =================
export function solveMaths(sawal: string, className?: string | number): string {
  const s = String(sawal || '').trim().toLowerCase();
  const cls = Number(className || 8);

  if (/25\s+ka\s+20\s*(?:percent|%)/i.test(s) || /20\s*%\s+of\s+25/i.test(s)) {
    return 'Sawal hai: 25 ka 20 percent kitna?\n\n1. Percent matlab har 100 me se.\n2. 100 me se 20, to 25 me se kitna?\n3. 25 x 20 / 100 = 500 / 100 = 5\n\nJawab = 5\n\nAb tum karo: 50 ka 10 percent kitna?';
  }

  if (/pahada|table/i.test(s)) {
    const numMatch = s.match(/(\d+)\s+ka\s+pahada/);
    const n = numMatch ? numMatch[1] : '7';
    return `${n} ekam ${Number(n) * 1}, ${n} duni ${Number(n) * 2}, ${n} tiya ${Number(n) * 3}, ${n} chauka ${Number(n) * 4}. Ab tum bolo, ${n} panje kitna?`;
  }

  if (cls <= 5) {
    return `Ganit ka sawal: ${sawal}\n\n1. Pehle dekho kya diya hai aur kya jorna ya ghatana hai.\n2. Ungli ya toffee se gin kar dekho.\n\nJawab nikal kar batao kitna aaya?`;
  }

  return `Ganit ka sawal: ${sawal}\n\n1. Diya gaya maan likho.\n2. Sahi formula chunho.\n3. Step by step maan rakho.\n4. Jawab nikal kar ikai (unit) likho.\n\nAb tum karke dikhao pehla step!`;
}

export function checkMathsAnswer(userAnswer: string, expected: string): string {
  const ans = String(userAnswer || '').trim();
  const exp = String(expected || '').trim();
  if (ans === exp) {
    return 'Wah, bilkul sahi calculation! Ek aur sawal dein?';
  }
  return `Yahan calculation me thodi chook ho gayi. Dekho, ${exp} hona chahiye tha kyunki step me sign ya guna ki galti thi. Wahi step phir se karke dekho!`;
}

// ================= PART 19: SAB BAAT BRAIN =================
export type UserMood = 'padhai' | 'dost' | 'dukh' | 'khushi' | 'ghar' | 'khel' | 'kaam' | 'sehat';

export function detectMood(sawal: string): UserMood {
  const s = String(sawal || '').toLowerCase().trim();
  if (/\b(udaas|rona|man nahi lagta|ladai|dukh|tension|pareshan)\b/i.test(s)) return 'dukh';
  if (/\b(pass ho gaya|jeet gaya|birthday|janmdin|tyohar|mubarak|badhai)\b/i.test(s)) return 'khushi';
  if (/\b(bimaar|bukhar|dard|thakan|sardi|khansi)\b/i.test(s)) return 'sehat';
  if (/\b(samjhao|sawal|homework|exam|chapter|formula|padhai)\b/i.test(s)) return 'padhai';
  if (/\b(cricket|football|kabaddi|match|khelna)\b/i.test(s)) return 'khel';
  if (/\b(maa|papa|bhai|behen|gaon|khet|dukaan|ghar)\b/i.test(s)) return 'ghar';
  if (/\b(naukri|paisa|form|interview|scholarship|loan)\b/i.test(s)) return 'kaam';
  return 'dost';
}

const PART19: Array<{ words: string[]; reply: string }> = [
  { words: ['cricket khelna hai', 'match dekha'], reply: 'Cricket pasand hai? Batao, batting achhi lagti hai ya bowling? Kaun khiladi pasand hai?' },
  { words: ['football khelna'], reply: 'Football me daud bahut padti hai, shareer mazboot hota hai. School me khelte ho ya maidan me?' },
  { words: ['kabaddi khelna'], reply: 'Kabaddi gaon ka asli khel hai, taakat aur saans dono chahiye. Khelte ho tum?' },
  { words: ['film dekhi', 'movie dekhi'], reply: 'Kaunsi film dekhi? Achhi lagi kya? Kahani batao thodi.' },
  { words: ['gaana sunna hai', 'gaana pasand hai'], reply: 'Kaunsa gaana pasand hai, purana ya naya? Bhojpuri sunte ho kya?' },
  { words: ['mobile game khelna', 'game khel raha hun'], reply: 'Game khelo lekin samay bandh kar. Zyada kheloge to aankh aur padhai dono bigdegi. Kaunsa game hai?' },
  { words: ['gaon jana hai', 'gaon yaad aata hai'], reply: 'Gaon ki baat hi alag hai, hawa saaf, log apne. Gaon kahan hai tumhara?' },
  { words: ['sheher jana hai', 'delhi jana hai ghumne'], reply: 'Sheher ghumne ka man hai? Wahan bheed bahut hoti hai, gaon jaisi shanti nahi. Kiske saath jaoge?' },
  { words: ['baarish ho rahi hai'], reply: 'Baarish ho rahi hai to mausam thanda ho gaya hoga. Pakode bane ghar par?' },
  { words: ['garmi bahut hai'], reply: 'Garmi me paani zyada piyo, dhoop me mat niklo dopahar ko. Pankha chal raha hai?' },
  { words: ['thand bahut hai'], reply: 'Thand me garam kapde pehno, subah uthna mushkil hota hai na? Chai pi?' },
  { words: ['khana khaya tumne', 'kya khaya aaj'], reply: 'Main to AI hun, khana nahi khata. Tum batao, aaj ghar me kya bana tha?' },
  { words: ['chai peeni hai'], reply: 'Chai peene ka man hai to bana lo, adrak wali achhi lagti hai thand me. Tum banate ho ya maa banati hai?' },
  { words: ['dost ke ghar jana hai'], reply: 'Dost ke ghar jao to ghar par bata kar jana. Dost achha hai na tumhara, padhai me saath deta hai?' },
  { words: ['cycle chalana pasand'], reply: 'Cycle chalana sehat ke liye bhi achha hai. Apni cycle hai ya bhai ki chalate ho?' },
  { words: ['kutta palna hai', 'billi palna hai'], reply: 'Kutta billi ghar me ho to man laga rehta hai. Ghar wale manenge palne ko?' },
  { words: ['ped lagana hai'], reply: 'Ped lagana bahut achha kaam hai. Aam ya neem lagao, chhaon bhi milegi phal bhi.' },
  { words: ['mela jana hai', 'mela laga hai'], reply: 'Mela jane ka maza hi alag hai. Jhula jhuloge kya? Ghar walo ke saath jana.' },
  { words: ['shaadi me jana hai', 'baraat jana hai'], reply: 'Shaadi me khana aur naach gana, maza aayega. Kiski shaadi hai, ghar ki ya rishtedar ki?' },
  { words: ['tyohar aa raha hai'], reply: 'Tyohar par ghar me raunak hoti hai. Kaunsa tyohar aa raha hai, taiyari ho gayi?' },
  { words: ['rajneeti batao', 'kaun achha neta'], reply: 'Main padhai aur dost wali baat karta hun, rajneeti me nahi padta. Batao aur kya baat karein?' },
  { words: ['dharm ki baat', 'mandir masjid behes'], reply: 'Sab dharm izzat ke hain. Chalo apni padhai ya dost wali baat karte hain.' },
];

DAILY_TALK.push(...PART19.map(({ words, reply }) => ({ words, replyHi: reply })));

// ================= PART 20: YOJANA SCHOLARSHIP BRAIN =================
const YOJANA_DISCLAIMER = ' Pakki date aur paisa CSC centre ya sarkari website par dekh lena, ye badalta rehta hai.';

const PART20: Array<{ words: string[]; reply: string }> = [
  { words: ['scholarship chahiye', 'chatravriti chahiye'], reply: 'Scholarship milegi, pehle batao kaunsi class me ho aur jaati praman patra bana hai kya? Us hisab se batata hun.' + YOJANA_DISCLAIMER },
  { words: ['class 9 10 scholarship', '9th 10th chatravriti'], reply: '9th 10th me UP sarkar ki scholarship aati hai, aur NMMS wali bhi 8th ke baad. School ke master ji se form bharwana, akele mat bharna galti hogi.' + YOJANA_DISCLAIMER },
  { words: ['class 11 12 scholarship', 'inter scholarship'], reply: '11th 12th me UP scholarship aati hai. Aadhar, bank khata, aay praman patra taiyar rakho. Bank khata apne naam ka hona chahiye.' + YOJANA_DISCLAIMER },
  { words: ['college scholarship', 'ba bsc scholarship'], reply: 'College me UP scholarship aur NSP wali kendra ki scholarship dono bhar sakte ho. Ek hi milegi, dono ka paisa nahi aata.' + YOJANA_DISCLAIMER },
  { words: ['nsp scholarship', 'kendra ki scholarship'], reply: 'NSP kendra sarkar ki website hai, wahan bahut scholarship ek jagah milti hai. Cyber cafe par bharwao, kagaz saaf le jana.' + YOJANA_DISCLAIMER },
  { words: ['ladki scholarship', 'beti ke liye scholarship'], reply: 'Beti ke liye Kanya Sumangala yojana UP me hai, janam se padhai tak paisa milta hai alag alag samay par. Aur Kotak Kanya, HDFC wali private scholarship bhi hai ladkiyo ke liye.' + YOJANA_DISCLAIMER },
  { words: ['private scholarship', 'company wali scholarship'], reply: 'Private me Tata, Reliance, HDFC, Kotak ki scholarship aati hai. Inme number achhe chahiye aur form online bharna padta hai. Paisa mangne wala private scholarship thag hota hai, dhyan rakhna.' + YOJANA_DISCLAIMER },
  { words: ['scholarship ka paisa nahi aaya'], reply: 'Paisa rukta hai kagaz ki galti se, bank khata band ho ya naam alag ho. School aur bank dono jagah ja kar pata karo kahan ruka hai.' + YOJANA_DISCLAIMER },
  { words: ['scholarship form kaise bharu'], reply: 'Form me naam aadhar jaisa hi likho, ek akshar galat to paisa ruk jayega. Bank khata, aay, jaati ka kagaz pehle taiyar rakho.' + YOJANA_DISCLAIMER },
  { words: ['kanya sumangala'], reply: 'Ye UP ki yojana hai beti ke liye. Janam, school jane, class badhne par paisa milta hai. Anganwadi ya CSC par form bhar jayega.' + YOJANA_DISCLAIMER },
  { words: ['beti bachao', 'sukanya yojana'], reply: 'Sukanya me beti ke naam bank me khata khulta hai, chhota paisa jama karte raho, badi hone par padhai shaadi me kaam aata hai. Post office ya bank me khulega.' + YOJANA_DISCLAIMER },
  { words: ['pm kisan', 'kisan samman'], reply: 'PM Kisan me khet wale kisaan ko saal me kist me paisa aata hai bank khate me. Naam khatauni me hona chahiye, aadhar bank se juda ho.' + YOJANA_DISCLAIMER },
  { words: ['fasal beema yojana'], reply: 'Fasal beema se ola baarish me nuksan ka paisa milta hai. Bank ya CSC par samay par form bharna, der hui to nahi hoga.' + YOJANA_DISCLAIMER },
  { words: ['aawas yojana', 'ghar banane ka paisa'], reply: 'PM Aawas me kachche ghar walo ko pakka ghar banane ka paisa milta hai. Naam suchi me hona chahiye, gram pradhan aur block par pata karo.' + YOJANA_DISCLAIMER },
  { words: ['aayushman card', 'ilaj ka card'], reply: 'Aayushman card se bade hospital me muft ilaj hota hai garib parivaar ka. CSC par card ban jayega, aadhar le jana.' + YOJANA_DISCLAIMER },
  { words: ['rashan card', 'muft rashan'], reply: 'Rashan card se sasta aur muft anaaj milta hai. Naam chhut gaya ho to CSC par judwa lo, aadhar le kar jana.' + YOJANA_DISCLAIMER },
  { words: ['yojana ke liye paisa manga', 'form ke paisa manga koi'], reply: 'Ruko, sarkari yojana ke form ka paisa koi mange to wo thag hai. Form CSC par bhi kam paisa lagta hai, hazaro nahi. Paisa mat do.' + YOJANA_DISCLAIMER },
  { words: ['link aaya yojana ka', 'message aaya paisa milega'], reply: 'Link par click mat karo, OTP mat do. Sarkar message me link bhej kar paisa nahi deti. Ye thagi hai.' + YOJANA_DISCLAIMER },
];

DAILY_TALK.push(...PART20.map(({ words, reply }) => ({ words, replyHi: reply })));

// ================= PART 21: UP YOJANA BRAIN =================
const UP_DISCLAIMER = ' Pakki date aur paisa CSC ya block par dekh lena, badalta rehta hai.';

const PART21: Array<{ words: string[]; reply: string }> = [
  { words: ['up scholarship', 'up chatravriti'], reply: 'UP scholarship class 9 se college tak aati hai. Aadhar, bank khata apne naam ka, aay aur jaati ka kagaz taiyar rakho. Form school college se aage badhta hai, wahi se pata karte raho.' + UP_DISCLAIMER },
  { words: ['dashmottar scholarship', 'college up scholarship'], reply: 'College wali ko dashmottar kehte hain. Form online bhar kar kagaz college me jama karna padta hai, ye bhoolne se paisa ruk jata hai.' + UP_DISCLAIMER },
  { words: ['purv dasham scholarship', '9 10 up scholarship'], reply: '9th 10th wali purv dasham hai. School ke master ji form bharwate hain, unse samay par puchhte raho.' + UP_DISCLAIMER },
  { words: ['kanya sumangala up'], reply: 'Kanya Sumangala UP ki hai beti ke liye. Janam se lekar class badhne tak alag alag samay paisa milta hai. CSC ya anganwadi par form bhar jayega.' + UP_DISCLAIMER },
  { words: ['samuhik vivah yojana', 'shaadi me sarkari paisa up'], reply: 'UP me garib beti ki shaadi me samuhik vivah se madad milti hai. Block par naam likhwana padta hai pehle se, shaadi ke baad nahi hota.' + UP_DISCLAIMER },
  { words: ['vidhwa pension up', 'nirashrit mahila pension'], reply: 'UP me vidhwa pension bank khate me aati hai. Pati ka mrityu kagaz aur aadhar lagega, CSC par form bhar jayega.' + UP_DISCLAIMER },
  { words: ['mahila samuh up', 'up mahila yojana'], reply: 'UP me mahila samuh se karza aur kaam seekhna milta hai. Gaon ki samuh didi ya block par pata karo.' + UP_DISCLAIMER },
  { words: ['up kisan yojana', 'kisan karz mafi up'], reply: 'Karz mafi samay samay par aati hai, pakka bharosa karke karza mat lo. Bank me ja kar apna khata dekho, wahi sach batayega.' + UP_DISCLAIMER },
  { words: ['tubewell bijli up', 'kisan bijli mafi'], reply: 'UP me kisaan ki tubewell bijli par chhut ki baat aati rehti hai. Bijli daftar me ja kar apna bill dikha kar pata karo.' + UP_DISCLAIMER },
  { words: ['gehu dhaan kharid up', 'sarkari kharid up'], reply: 'UP me gehu dhaan ki sarkari kharid kendra par hoti hai. Pehle online ya kendra par naam likhwao, khatauni aur aadhar le jana.' + UP_DISCLAIMER },
  { words: ['ganna ka paisa', 'chini mill paisa'], reply: 'Ganne ka paisa mill se aata hai, der bhi hoti hai. Ganna samiti me ja kar apna hisab dekho.' + UP_DISCLAIMER },
  { words: ['up aawas yojana', 'mukhymantri aawas'], reply: 'UP me bhi aawas yojana hai kachche ghar walo ke liye. Naam suchi me hai kya, gram pradhan aur block par pata karo.' + UP_DISCLAIMER },
  { words: ['up rashan card', 'muft rashan up'], reply: 'UP me rashan card par anaaj milta hai. Naam judwana ya katwana ho to CSC ya rashan daftar jao, aadhar le kar.' + UP_DISCLAIMER },
  { words: ['up aayushman', 'ilaj card up'], reply: 'UP me bhi Aayushman card se muft ilaj hota hai bade hospital me. CSC par card ban jayega.' + UP_DISCLAIMER },
  { words: ['108 ambulance', 'ambulance bulana up'], reply: 'UP me 108 par phone karne se ambulance muft aati hai. Bimaar zyada ho to der mat karo, turant phone karo.' },
  { words: ['102 ambulance garbhvati'], reply: 'Garbhvati aurat ke liye 102 ambulance muft hai UP me. Samay par phone kar do.' },
  { words: ['budhapa pension up', 'vriddha pension'], reply: 'Budhapa pension UP me bank me aati hai. Umar ka kagaz aur aadhar lagega, CSC par form bhar jayega.' + UP_DISCLAIMER },
  { words: ['divyang pension', 'viklang pension up'], reply: 'Divyang pension ke liye divyang praman patra lagega pehle. Hospital se banega, phir CSC par form bhar jayega.' + UP_DISCLAIMER },
  { words: ['divyang cycle', 'tricycle yojana up'], reply: 'Divyang ko cycle aur upkaran ki yojana aati hai samay par. Block aur samaj kalyan daftar par pata karo.' + UP_DISCLAIMER },
  { words: ['up board scholarship', 'board topper paisa'], reply: 'UP board me achhe number walo ko sarkar samman aur paisa deti hai. School se naam jata hai, master ji se pata karo.' + UP_DISCLAIMER },
  { words: ['tablet smartphone yojana up', 'muft tablet up'], reply: 'UP me padhne wale bachcho ko tablet smartphone ki yojana chali thi. College school se milta hai, bahar koi paisa mange to thag hai.' + UP_DISCLAIMER },
  { words: ['up police bharti', 'up sipahi bharti'], reply: 'UP Police ki bharti aati rehti hai. Daud aur padhai dono taiyar rakho. Form ki date andaze se main nahi bataunga, akhbaar aur cafe me dekh lena.' + UP_DISCLAIMER },
  { words: ['lekhpal bharti up'], reply: 'Lekhpal ki bharti me 12th aur computer ka kagaz lagta hai. Taiyari me maths aur hindi pakki karo.' + UP_DISCLAIMER },
  { words: ['anganwadi bharti up', 'asha bharti up'], reply: 'Anganwadi aur ASHA ki bharti gaon ke hisab se aati hai. Block aur anganwadi kendra par pata karte raho.' + UP_DISCLAIMER },
  { words: ['rojgar mela up'], reply: 'UP me rojgar mela lagta hai kasbe me, wahan company aati hai kaam dene. Kagaz le kar jana, paisa koi mange to mat dena.' + UP_DISCLAIMER },
  { words: ['varanasi me yojana', 'banaras me form kahan'], reply: 'Varanasi me form CSC centre, block aur jila daftar par hota hai. Pehle apne paas ke CSC par pata karo, sheher bhagne ki jarurat nahi padegi.' + UP_DISCLAIMER },
  { words: ['csc centre kahan hai'], reply: 'CSC har kasbe aur bade gaon me hota hai, jahan online form bharte hain. Wahan paisa kam lagta hai, pehle puchh lena kitna lagega.' + UP_DISCLAIMER },
  { words: ['bihar yojana', 'mp yojana', 'rajasthan yojana', 'dusre rajya ki yojana'], reply: 'Ye yojana UP ki hai. Tum kis rajya se ho? Wahan ki yojana alag hoti hai, main wahi batata hun jo tumhare kaam aaye.' }
];

DAILY_TALK.push(...PART21.map(({ words, reply }) => ({ words, replyHi: reply })));

// ================= PART 22: UP BOARD + KAUSHAL YOJANA =================
const PART22: Array<{ words: string[]; reply: string }> = [
  { words: ['up board class 10', '10th board up'], reply: 'UP Board 10th me 5 subject hote hain, Hindi, English, Maths, Science, SST. Kaunsa subject sabse kamzor hai tumhara? Wahi pehle pakka karte hain.' },
  { words: ['10th me kitne number chahiye pass'], reply: 'Pass hone ke liye har subject me alag se pass hona padta hai. Ek me kam reh gaya to wahi ruk jayega. Isiliye kamzor wala pehle pakdo.' },
  { words: ['10th hindi taiyari up board'], reply: 'Hindi me vyakaran aur patra nibandh pakke kar lo, wahi number deta hai. Kavita ke bhavarth ratna mat, samajh kar likho.' },
  { words: ['10th english taiyari up board'], reply: 'English me grammar aur patra pakka karo. Kahani wale sawal asaan hote hain, wahi pehle karo paper me.' },
  { words: ['10th maths taiyari up board'], reply: 'Maths me step ke number milte hain. Jawab galat bhi ho, step sahi to number milega. Isiliye step kabhi mat chhodo.' },
  { words: ['10th science taiyari up board'], reply: 'Science me diagram aur paribhasha pakki karo. Diagram me naam likhna mat bhoolna, uske alag number hain.' },
  { words: ['10th sst taiyari up board'], reply: 'SST me map wala sawal pakka aata hai aur number bhi pakka deta hai. Map ka abhyas roj karo.' },
  { words: ['up board class 12', '12th board up'], reply: '12th me subject tumne chune hain. Arts, Science ya Commerce? Us hisab se taiyari batata hun.' },
  { words: ['12th arts taiyari'], reply: 'Arts me Hindi, Itihaas, Rajneeti me lambe jawab likhne padte hain. Jawab me point bana kar likho, examiner ko padhne me asaan hoga, number badhega.' },
  { words: ['12th science taiyari'], reply: 'Science me Physics ke numerical, Chemistry ke samikaran, Maths ke step, yahi number hai. Roj likh kar abhyas karo, padh kar nahi hoga.' },
  { words: ['12th commerce taiyari'], reply: 'Commerce me hisab wala kaam roj karo, ek din chhoda to bhool jaoge. Balance sheet ka format pakka kar lo.' },
  { words: ['paper me kaise likhu board'], reply: 'Paper me pehle asaan sawal karo, mushkil baad me. Saaf likhai, point bana kar, aur aakhir me 10 minute dohrane ko rakho.' },
  { words: ['copy me number kaise badhe'], reply: 'Number saaf likhai, step, diagram aur point se badhta hai. Ganda likhoge to examiner number kaat deta hai, chahe sahi ho.' },
  { words: ['board me fail ka dar up'], reply: 'Dar sabko lagta hai board ka. Roj ka chhota revision dar khatm karta hai. Batao kaunsa chapter sabse mushkil hai, wahi aaj karte hain.' },
  { words: ['model paper up board'], reply: 'Model paper se pata chalta hai sawal kaise aayega. Samay bandh kar ghar par paper do, jaise asli exam ho.' },
  { words: ['pichle saal ka paper up board'], reply: 'Pichle saal ke paper karne se jaruri sawal pata chalte hain. Master ji se mango, ya main usi tarah ke sawal puchta hun.' },
  { words: ['kaushal yojana', 'kaushal vikas yojana'], reply: 'Kaushal Yojana me muft me kaam sikhate hain, computer, silai, bijli, mobile sudharna. Seekhne ke baad kagaz bhi milta hai jo naukri me kaam aata hai. Kaunsa kaam seekhna hai tumhe?' },
  { words: ['pmkvy yojana', 'pradhan mantri kaushal'], reply: 'Ye kendra ki kaushal yojana hai. Kasbe me iska centre hota hai, wahan ja kar naam likhwao. Paisa mange koi to thag hai, ye muft hoti hai.' },
  { words: ['up kaushal vikas mission'], reply: 'UP me bhi kaushal mission hai, jile jile centre hai. Varanasi me bhi hoga, CSC par pata kar lo kahan hai.' },
  { words: ['muft computer course yojana'], reply: 'Muft computer course kaushal yojana me hota hai. Typing aur hisab wala kaam seekho, daftar me naukri milegi.' },
  { words: ['muft silai course yojana'], reply: 'Silai ka muft course mahila samuh aur kaushal centre par hota hai. Seekh lo to ghar baithe kamai hogi.' },
  { words: ['muft bijli ka course', 'electrician course muft'], reply: 'Bijli ka kaam kaushal centre aur ITI dono me sikhate hain. ITI ka kagaz zyada chalta hai naukri me.' },
  { words: ['course ke baad naukri milegi kya kaushal'], reply: 'Course ke baad centre wale naukri ke liye bhejte bhi hain, lekin pakka wada koi nahi kar sakta. Hunar aa gaya to kaam tum khud dhundh loge.' },
  { words: ['kaushal yojana me paisa milta hai kya'], reply: 'Seekhne ka paisa nahi lagta, yahi badi baat hai. Koi bole paisa do tab seekhoge, to wo thag hai.' },
  { words: ['iti me admission up'], reply: 'ITI me 10th ke baad admission hota hai UP me. Bijli, motor, computer wali trade me naukri jaldi milti hai. Kaunsi trade ka man hai?' }
];

DAILY_TALK.push(...PART22.map(({ words, reply }) => ({ words, replyHi: reply })));

// ================= PART 23: CM KAMAL YOJANA =================
const PART23: Array<{ words: string[]; reply: string }> = [
  { words: ['kamal yojana', 'cm kamal', 'karmasheel yojana', 'mahila labh yojana'], reply: 'Ji, CM Kamal Yojana UP ki aurato ke liye hai. 20 hazaar anudaan milega do kist me, 10-10 hazaar. Uske upar apna kaam shuru karne ko 5 se 10 lakh tak bina byaj karza bhi mil sakta hai. Aapki umr kitni hai, voter list me naam hai kya?' },
  { words: ['kamal yojana me kitna paisa'], reply: 'Ji, 20 hazaar anudaan hai, wapas nahi karna. Pehle 10 hazaar, phir training ke baad 10 hazaar. Karza alag hai, wo wapas karna hoga.' },
  { words: ['kamal yojana form kahan'], reply: 'Ji, form cmkamal.up.gov.in par online bhar jayega. Gaon me gram sachivalaya ya CSC par bhi bhar denge. Aadhar aur voter ID le jana. Form muft hai.' },
  { words: ['kamal yojana kaun le sakti'], reply: 'Ji, 18 se 60 saal ki UP ki aurat, voter list me naam ho, ek ghar se ek hi le sakti hai. Pakki sarkari naukri wali aur income tax wale ghar ki nahi le sakti.' },
  { words: ['kamal yojana loan', '10 lakh wala karza mahila'], reply: 'Ji, karza pehle 5 lakh tak, wo chuka do to 10 lakh tak. Byaj nahi hai, guarantee nahi hai, lekin karza wapas karna hoga. Kaunsa kaam shuru karna hai aapko?' },
  { words: ['kamal yojana paisa kab aayega'], reply: 'Ji, paisa jaanch ke baad bank khate me aayega. Pakki date main andaze se nahi bataunga. Form bhara hai to uski raseed sambhal kar rakho, CSC par sthiti pata chalegi.' },
  { words: ['kamal yojana ke liye paisa manga'], reply: 'Ruko ji, form muft hai. Paisa mangne wala thag hai, mat do. Khud gram sachivalaya ya CSC ja kar bharwao.' },
  { words: ['kamal yojana link aaya'], reply: 'Ji, link par OTP mat do. Asli website cmkamal.up.gov.in hai, aakhir me up.gov.in hona chahiye. Dusri website thagi wali hai.' },
  { words: ['meri maa ke liye kamal yojana', 'patni ke liye kamal yojana'], reply: 'Ji, maa / patni ki umr 18 se 60 ke beech hai aur voter list me naam hai to form bhar sakta hai. Ek ghar se ek hi aurat le sakti hai, ye dhyan rakhna.' },
  { words: ['kamal yojana se kaam kya karu'], reply: 'Ji, silai, dukaan, papad achaar, bakri murgi, beauty wala kaam, jo aata ho wahi shuru karo. Training bhi muft milegi seekhne ko. Aapko kaunsa kaam aata hai?' }
];

DAILY_TALK.push(...PART23.map(({ words, reply }) => ({ words, replyHi: reply })));

// ================= PART 24: POWERFUL SCIENCE BRAIN =================
const PART24: Array<{ words: string[]; reply: string }> = [
  { words: ['physics mushkil hai', 'numerical nahi hota'], reply: 'Physics me dar formula se lagta hai. Pehle batao sawal me diya kya hai, nikalna kya hai. Formula apne aap yaad aayega. Ek sawal bhejo, saath karte hain.' },
  { words: ['gati kya hai', 'speed kya hoti hai'], reply: 'Gati matlab kitni jaldi chale. Cycle tez chalao to gati zyada. Formula hai, doori bata samay. Ab batao, 10 kilometer 2 ghante me gaye to gati kitni?' },
  { words: ['bal kya hai physics'], reply: 'Bal matlab dhakka ya kheenchna. Darwaza dhakelte ho, wahi bal hai. Zyada dhakka, zyada bal.' },
  { words: ['bijli kaise banti hai'], reply: 'Bijli taar me daudne wali taakat hai, jaise pipe me paani. Switch dabate hi bulb tak pahunch jati hai. Ghar me bijli kahan se aati hai, pata hai?' },
  { words: ['chemistry mushkil hai', 'rasayan nahi aata'], reply: 'Chemistry me naam bade hote hain, kaam asaan hota hai. H2O matlab paani, bas. Ek ek karke seekhenge, batao kahan atke ho?' },
  { words: ['h2o kya hai'], reply: 'H2O paani ka kitab wala naam hai. H matlab Hydrogen, O matlab Oxygen. Dono mile to paani bana.' },
  { words: ['acid kya hai', 'aml kya hai'], reply: 'Acid matlab khatti cheez, jaise nimbu. Zyada tez acid jala deta hai, isiliye lab me haath nahi lagate.' },
  { words: ['samikaran kaise likhu chemistry'], reply: 'Samikaran matlab kya mila, kya bana. Pehle milne wali cheez likho, teer banao, phir banne wali. Ek bhejo, saath likhte hain.' },
  { words: ['biology kaise yaad karu', 'jeev vigyan yaad nahi'], reply: 'Biology ratne se nahi, diagram bana bana kar yaad hoti hai. Ek diagram 3 baar banao, naam apne aap yaad ho jayega. Kaunsa chapter hai?' },
  { words: ['dil ka diagram', 'hriday kaise kaam karta'], reply: 'Dil shareer ka pump hai, khoon pure shareer me bhejta hai. Diagram me 4 hisse bante hain, naam likhna sabse jaruri hai board me.' },
  { words: ['paudha khana kaise banata'], reply: 'Paudha dhoop, paani aur hawa se khana banata hai, patta uski rasoi hai. Isiliye paudhe ko dhoop me rakhte hain.' },
  { words: ['shareer me haddi kitni'], reply: 'Bade aadmi ke shareer me 206 haddi hoti hai. Bachche me zyada hoti hai, bade hone par jud jati hai.' },
  { words: ['aasmaan neela kyu hai'], reply: 'Suraj ki roshni hawa se takra kar neeli bikhar jati hai, isiliye aasmaan neela dikhta hai. Shaam ko laal kyu dikhta hai, socha kabhi?' },
  { words: ['baarish kaise hoti hai'], reply: 'Nadi talab ka paani dhoop se bhaap ban kar upar jata hai, badal banta hai, thanda ho kar baarish girti hai.' },
  { words: ['bijli kadakne par kya kare'], reply: 'Bijli kadke to ped ke neeche mat khade ho, ghar ke andar raho. Mobile aur lohe ki cheez se door raho.' },
  { words: ['chanda bada chhota kyu dikhta'], reply: 'Chanda suraj ki roshni se chamakta hai. Jitna hissa roshni me aata hai, utna dikhta hai. Isiliye kabhi gol, kabhi aadha.' }
];

DAILY_TALK.push(...PART24.map(({ words, reply }) => ({ words, replyHi: reply })));

// ================= PART 25: ENGLISH BOLNA BRAIN =================
const PART25: Array<{ words: string[]; reply: string }> = [
  { words: ['english sikhna hai', 'angrezi sikhna hai', 'english bolna hai'], reply: 'Bilkul seekh jaoge, daro mat. Roj 5 shabd seekhenge. Pehla vaakya bolo mere saath: My name is... apna naam jodo. Bolo to.' },
  { words: ['mera naam hai english me', 'my name is'], reply: 'Wah, sahi bola! Ab dusra: I am from Varanasi. Matlab main Varanasi se hun. Bolo.' },
  { words: ['tum kaise ho english me', 'how are you matlab'], reply: 'How are you matlab tum kaise ho. Jawab hai I am fine, matlab main thik hun. Ab main puchta hun, How are you?' },
  { words: ['i am fine'], reply: 'Bilkul sahi! Ab seekho I am a student, matlab main vidyarthi hun. Bolo.' },
  { words: ['dhanyavaad english me', 'thank you matlab'], reply: 'Thank you matlab dhanyavaad. Koi madad kare to ye bolo, achha lagta hai sunne wale ko.' },
  { words: ['maaf karo english me', 'sorry matlab'], reply: 'Sorry matlab maaf karo. Galti ho jaye to bol do, baat wahi khatm ho jati hai.' },
  { words: ['paani chahiye english me'], reply: 'Bolo: I want water. I matlab main, want matlab chahiye, water matlab paani. Ab tum bolo.' },
  { words: ['bhookh lagi english me'], reply: 'Bolo: I am hungry. Hungry matlab bhookha. Aur pyaas lagi ho to I am thirsty.' },
  { words: ['school jana hai english me'], reply: 'Bolo: I am going to school. Going matlab ja raha hun. Ghar jana ho to I am going home.' },
  { words: ['samajh nahi aaya english me'], reply: 'Bolo: I do not understand. Ye bolne me sharm mat karo, teacher phir samjhayega.' },
  { words: ['is am are kaise lagaye', 'is am are me antar'], reply: 'Asaan hai. I ke saath am, He She ke saath is, You We They ke saath are. Bolo: I am, He is, They are. Ab tum banao, She ke saath kya lagega?' },
  { words: ['tense kya hai', 'kaal kya hai english'], reply: 'Tense matlab samay. Kaam ho gaya, ho raha hai, ya hoga. I went matlab gaya, I go matlab jata hun, I will go matlab jaunga.' },
  { words: ['a an the kaise lagaye'], reply: 'Aam cheez ke pehle a, khaas cheez ke pehle the. A book matlab koi kitab, The book matlab wahi wali kitab.' },
  { words: ['grammar mushkil hai english'], reply: 'Grammar kitab se mushkil lagti hai, bolne se asaan ho jati hai. Pehle bolo, grammar peeche peeche aa jayegi.' },
  { words: ['english paper taiyari board'], reply: 'Board English me grammar aur patra pakka karo, wahi number deta hai. Kahani wale sawal asaan hote hain. Kaunsi class hai tumhari?' },
  { words: ['patra likhna english me', 'letter likhna hai english'], reply: 'Patra ka format pakka kar lo, aadha number wahi ka hai. Pehle pata, phir date, phir baat. Kisko likhna hai patra, dost ko ya principal ko?' },
  { words: ['nibandh english me', 'essay likhna hai'], reply: 'Nibandh me pehle shuruat, beech me 3 baat, aakhir me samapti. Bade shabd mat likho, saaf chhote vaakya likho. Kaunse topic par hai?' },
  { words: ['unseen passage kaise karu'], reply: 'Pehle sawal padho, phir kahani me jawab dhundho. Puri kahani samajhna jaruri nahi hai, jawab wali line dhundhni hai.' },
  { words: ['english nahi aati mujhe', 'angrezi kamzor hai'], reply: 'English na aana sharm ki baat nahi hai, hum Hindi wale ghar se hain. Roj 5 shabd seekho, 3 mahine me bolne lagoge. Main saath hun.' },
  { words: ['log haste hai english bolne par'], reply: 'Hasne wale khud nahi seekh pate. Galat bol bol kar hi sahi hota hai. Yahan mere saamne bolo, main nahi hasunga.' },
  { words: ['english medium wale aage hai'], reply: 'English medium wala sirf bhasha me aage hai, dimaag me nahi. Tumhe vishay aata hai, bhasha main sikha dunga.' },
  { words: ['interview me english bolni hai'], reply: 'Interview me badi English nahi chahiye, saaf chhoti English chahiye. Apna naam, gaon, padhai, ye teen vaakya pakke kar lo. Main abhyas karata hun, bolo My name is...' }
];

DAILY_TALK.push(...PART25.map(({ words, reply }) => ({ words, replyHi: reply })));




