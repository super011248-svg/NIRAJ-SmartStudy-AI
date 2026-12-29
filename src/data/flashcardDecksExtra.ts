import type { FlashcardItem } from './flashcardDecks';

/**
 * Full textbook-style definitions (Paribhasha) & practical examples
 * mapped to the original 72 built-in flashcards so every card explains
 * the concept clearly in both English and Hindi completely offline.
 */
export const EXTRA_DEFINITION_MAP: Record<
  string,
  { definition: string; definitionHi: string; example?: string }
> = {
  // Class 12 Physics
  'phy-1': {
    definition:
      'Electrostatic force between two stationary point charges is directly proportional to the product of their magnitudes and inversely proportional to the square of the distance between them, acting along the line joining them.',
    definitionHi:
      'दो स्थिर बिंदु आवेशों के बीच लगने वाला आकर्षण या प्रतिकर्षण बल दोनों आवेशों के परिमाणों के गुणनफल के समानुपाती तथा उनके बीच की दूरी के वर्ग के व्युत्क्रमानुपाती होता है।',
    example: 'Doubling the distance r reduces the force F to 1/4th of its original value.',
  },
  'phy-2': {
    definition:
      'Electric flux measures the total number of electric field lines passing perpendicular to a surface. For any closed Gaussian surface, total flux depends solely on the net enclosed charge.',
    definitionHi:
      'किसी भी बंद काल्पनिक पृष्ठ (गॉसियन पृष्ठ) से बाहर निकलने वाला कुल विद्युत फ्लक्स उस पृष्ठ के भीतर स्थित कुल आवेश को ε₀ से भाग देने पर प्राप्त होता है।',
    example: 'If net enclosed charge is zero (like an electric dipole inside a box), total flux is zero.',
  },
  'phy-3': {
    definition:
      'Current density J is the electric current flowing per unit cross-sectional area perpendicular to flow. In ohmic conductors, J increases linearly with applied electric field E.',
    definitionHi:
      'किसी चालक के प्रति एकांक अनुप्रस्थ काट क्षेत्रफल से बहने वाली धारा (धारा घनत्व J) उस बिंदु पर लगाए गए विद्युत क्षेत्र (E) के समानुपाती होती है।',
    example: 'Higher conductivity σ (like copper or silver) yields greater current density for the same field E.',
  },
  'phy-4': {
    definition:
      'Mechanical work must be done against the opposing magnetic force to maintain the induced current, and that exact mechanical work converts into electrical energy.',
    definitionHi:
      'जब चुंबकीय फ्लक्स बदलता है तो प्रेरित धारा ऐसी दिशा में बनती है कि वह इस परिवर्तन का विरोध करे। इसी विरोध के विरुद्ध किया गया कार्य विद्युत ऊर्जा में बदलता है।',
    example: 'Moving a magnet North pole toward a coil induces a North face on the coil to repel it.',
  },
  'phy-5': {
    definition:
      'One kilowatt-hour (1 kWh) is the energy consumed by an electrical appliance rated at 1000 watts operating continuously for 1 hour (3600 seconds).',
    definitionHi:
      'जब 1000 वाट (1 किलोवाट) शक्ति वाला कोई उपकरण लगातार 1 घंटे (3600 सेकंड) तक चलता है, तो वह 1 यूनिट या 3.6 × 10⁶ जूल ऊर्जा खर्च करता है।',
    example: 'A 100 W bulb running for 10 hours consumes exactly 1 kWh (1 electricity bill unit).',
  },
  'phy-6': {
    definition:
      'Relates a thin lens focal length to its material refractive index and the radii of curvature of its two spherical surfaces. Used to design spectacles and camera lenses.',
    definitionHi:
      'यह सूत्र किसी पतले लेंस की फोकस दूरी को उसके पदार्थ के अपवर्तनांक और दोनों गोलीय पृष्ठों की वक्रता त्रिज्याओं (R₁, R₂) से जोड़ता है।',
    example: 'For an equiconvex glass lens in air, R₁ = +R and R₂ = −R.',
  },
  'phy-7': {
    definition:
      'When light of frequency greater than threshold frequency hits a metal, one photon transfers its entire energy hν to one electron. Part goes to escaping (Φ₀) and the rest becomes kinetic energy.',
    definitionHi:
      'जब निश्चित आवृत्ति से अधिक का प्रकाश धातु पर पड़ता है, तो एक फोटॉन अपनी पूरी ऊर्जा इलेक्ट्रॉन को दे देता है। कार्य फलन (Φ₀) से बची ऊर्जा गतिज ऊर्जा बन जाती है।',
    example: 'Explains why light intensity increases current while frequency increases electron speed.',
  },
  'phy-8': {
    definition:
      'Every moving particle exhibits wave-like properties with wavelength inversely proportional to its linear momentum p = mv.',
    definitionHi:
      'हर गतिशील कण (जैसे इलेक्ट्रॉन) के साथ एक तरंग जुड़ी होती है जिसे द्रव्य तरंग कहते हैं। कण का संवेग जितना अधिक होगा, तरंगदैर्ध्य उतना ही कम होगा।',
    example: 'Basis of electron microscopes, which achieve much higher resolution than optical microscopes.',
  },
  'phy-9': {
    definition:
      'A p-n junction allows electric current to flow easily in forward bias and blocks it strongly in reverse bias, making it ideal for turning alternating current into pulsating direct current.',
    definitionHi:
      'p-n संधि डायोड अग्र अभिनति (Forward Bias) में धारा को बहने देता है और पश्च अभिनति में रोकता है, इसलिए यह AC को DC में बदलने के काम आता है।',
    example: 'Every mobile phone charger uses a bridge rectifier made of 4 diodes.',
  },
  'phy-10': {
    definition:
      'Gives the magnitude and direction of the tiny magnetic field produced by a very short segment of wire carrying electric current at distance r.',
    definitionHi:
      'किसी धारावाही चालक के छोटे से टुकड़े के कारण r दूरी पर उत्पन्न चुंबकीय क्षेत्र धारा (I), लंबाई (dl) और कोण के sine के समानुपाती तथा दूरी के वर्ग के व्युत्क्रमानुपाती होता है।',
    example: 'Magnetic field is zero along the axis of the wire (θ = 0° or 180°) and maximum at θ = 90°.',
  },

  // Class 12 Chemistry
  'chem-1': {
    definition:
      'In a solution of volatile liquids, escaping tendency of each component depends purely on its mole fraction. No heat is absorbed/released and total volume equals sum of individual volumes.',
    definitionHi:
      'दो वाष्पशील द्रवों के आदर्श विलयन में किसी घटक का वाष्प दाब उसके मोल अंश के समानुपाती होता है। मिलाने पर न ऊष्मा निकलती है और न आयतन बदलता है।',
    example: 'Benzene + Toluene and n-Hexane + n-Heptane behave almost as ideal solutions.',
  },
  'chem-2': {
    definition:
      'Properties of a dilute solution that depend strictly on the total number of solute particles present—not on the chemical identity or nature of the solute.',
    definitionHi:
      'वे गुण जो केवल विलेय के कणों (अणु या आयन) की संख्या पर निर्भर करते हैं, उनकी रासायनिक प्रकृति पर नहीं, अणुसंख्य गुणधर्म कहलाते हैं।',
    example: 'Adding salt to icy roads lowers the freezing point (ΔTf) so ice melts faster.',
  },
  'chem-3': {
    definition:
      'Accounts for abnormal molar mass when an electrolyte dissociates into multiple ions or molecules associate into dimers/polymers in solution.',
    definitionHi:
      'जब विलेय विलयन में आयनों में टूटता (वियोजन) या आपस में जुड़ता (संयोजन) है, तो अणुसंख्य गुणों को सही निकालने के लिए वांट हॉफ गुणांक (i) का उपयोग होता है।',
    example: 'For complete dissociation of NaCl → Na⁺ + Cl⁻, i = 2.',
  },
  'chem-4': {
    definition:
      'Allows calculating the electrode potential or cell EMF under non-standard concentrations and temperatures using standard reduction potential E°.',
    definitionHi:
      'मानक अवस्था से भिन्न सांद्रता या ताप पर किसी इलेक्ट्रोड या सेल का विद्युत वाहक बल (EMF) ज्ञात करने के लिए नेर्नस्ट समीकरण का प्रयोग किया जाता है।',
    example: 'At equilibrium, E_cell = 0 and log K_c = (n · E°_cell) / 0.0591.',
  },
  'chem-5': {
    definition:
      'Half-life is the time taken for a reactant concentration to reduce to exactly 50% of its initial value. In first-order kinetics, half-life remains strictly constant throughout the reaction.',
    definitionHi:
      'वह समय जिसमें किसी अभिकारक की मात्रा घटकर अपनी प्रारंभिक मात्रा की आधी रह जाती है, अर्ध-आयु कहलाती है। प्रथम कोटि अभिक्रिया में यह स्थिर रहती है।',
    example: 'All radioactive decay processes follow first-order kinetics.',
  },
  'chem-6': {
    definition:
      'Describes how gas solubility inside a liquid increases proportionally when external partial pressure of that gas is raised at constant temperature.',
    definitionHi:
      'स्थिर ताप पर किसी द्रव के भीतर घुलने वाली गैस की मात्रा उस गैस द्वारा द्रव की सतह पर लगाए गए आंशिक दाब के समानुपाती होती है।',
    example: 'Cold drink bottles are sealed under high CO₂ pressure to keep them fizzy.',
  },
  'chem-7': {
    definition:
      'Molarity uses volume of solution in litres (which expands with heat), whereas molality uses mass of solvent in kilograms (which never changes with temperature).',
    definitionHi:
      'मोलरता प्रति लीटर विलयन में घुले मोलों की संख्या है (ताप बदलने पर बदलती है), जबकि मोललता प्रति किलोग्राम विलायक में घुले मोल हैं (ताप से अप्रभावित)।',
    example: 'In boiling/freezing point problems, molality is always preferred over molarity.',
  },
  'chem-8': {
    definition:
      'Benzene is an aromatic hydrocarbon with 6 identical C–C bonds of intermediate length (1.39 Å) due to resonance of 6 π-electrons.',
    definitionHi:
      'बेंजीन एक समतलीय षट्कोणीय एरोमैटिक वलय है जिसमें सभी कार्बन sp² संकरित होते हैं और 6 π-इलेक्ट्रॉन पूरी वलय में समान रूप से फैले रहते हैं।',
    example: 'Follows Huckel rule (4n + 2)π electrons with n = 1 (6 π-electrons).',
  },
  'chem-9': {
    definition:
      'At infinite dilution, all inter-ionic attractions disappear, so each ion contributes its own fixed conductivity independently of the counter-ion.',
    definitionHi:
      'अनंत तनुता पर आयन एक-दूसरे से बहुत दूर होते हैं, इसलिए किसी विद्युत-अपघट्य की सीमांत मोलर चालकता उसके सभी धनायनों व ऋणायनों की स्वतंत्र चालकता का योग होती है।',
    example: 'Used to find Λ°_m for weak electrolytes like acetic acid (CH₃COOH).',
  },
  'chem-10': {
    definition:
      'pH is the negative base-10 logarithm of hydrogen ion concentration: pH = −log₁₀[H⁺]. Pure water at 25°C has [H⁺] = 10⁻⁷ M, giving pH = 7.',
    definitionHi:
      'किसी विलयन के हाइड्रोजन आयन सांद्रता के ऋणात्मक लघुगणक को pH कहते हैं। शुद्ध जल में [H⁺] = 10⁻⁷ M होता है, इसलिए उसका pH ठीक 7 (उदासीन) होता है।',
    example: 'Lemon juice ≈ pH 2.2 · Human blood ≈ pH 7.4 · Baking soda ≈ pH 8.4.',
  },

  // Class 12 Maths
  'math-1': {
    definition:
      'Inverse sine differentiation produces an algebraic fraction valid on (−1, 1). Conversely, integrating that fraction returns the principal inverse sine value.',
    definitionHi:
      'sin⁻¹x का अवकलन 1/√(1−x²) होता है। समाकलन अवकलन की विपरीत क्रिया है, इसलिए 1/√(1−x²) का समाकलन वापस sin⁻¹x + C देता है।',
    example: 'Remember domain constraint: −1 < x < 1 so denominator remains real and non-zero.',
  },
  'math-2': {
    definition:
      'Derivative of tan⁻¹x is defined and positive for all real x, showing tan⁻¹x is strictly increasing across (−∞, ∞).',
    definitionHi:
      'tan⁻¹x का अवकलन प्रत्येक वास्तविक संख्या x के लिए परिभाषित और धनात्मक है, जिसका मान 1/(1+x²) होता है।',
    example: '∫₀¹ dx/(1+x²) = tan⁻¹(1) − tan⁻¹(0) = π/4.',
  },
  'math-3': {
    definition:
      'Used to integrate a product of two functions. Choose first function u using ILATE priority so it simplifies cleanly after differentiation.',
    definitionHi:
      'दो फलनों के गुणनफल का समाकलन करने की विधि। ILATE नियम के अनुसार पहला फलन (u) चुनते हैं ताकि उसका अवकलन आसान हो जाए।',
    example: 'In ∫ x·eˣ dx, choose u = x (Algebraic) and v = eˣ (Exponential).',
  },
  'math-4': {
    definition:
      'Exponential growth with arbitrary positive base a introduces a scaling factor ln(a) on differentiation and divides by ln(a) on integration.',
    definitionHi:
      'जब आधार e के बजाय कोई धनात्मक संख्या a हो, तो अवकलन में logₑa का गुणा और समाकलन में logₑa का भाग किया जाता है।',
    example: 'd/dx (2ˣ) = 2ˣ ln 2.',
  },
  'math-5': {
    definition:
      'A matrix has a multiplicative inverse A⁻¹ (so A·A⁻¹ = I) if and only if its determinant is non-zero, meaning its rows/columns are linearly independent.',
    definitionHi:
      'किसी वर्ग आव्यूह A का व्युत्क्रम (A⁻¹) केवल तभी संभव है जब उसका सारणिक (det A) शून्य न हो (अर्थात वह अव्युत्क्रमणीय न हो)।',
    example: 'Used to solve linear systems AX = B via X = A⁻¹B.',
  },
  'math-6': {
    definition:
      'Computes the reverse (posterior) probability of a prior cause Eᵢ after observing an outcome event A.',
    definitionHi:
      'जब कोई परिणाम (A) पहले ही घट चुका हो, तब यह ज्ञात करने की प्रमेय कि वह परिणाम किस विशिष्ट कारण (Eᵢ) से हुआ।',
    example: 'Commonly asked in bag/ball selection and medical test accuracy problems.',
  },
  'math-7': {
    definition:
      'Dot product equals |a||b|cosθ (vanishes at θ = 90°). Cross product magnitude equals |a||b|sinθ (vanishes at θ = 0° or 180°).',
    definitionHi:
      'अदिश गुणनफल (a·b) में cosθ आता है इसलिए 90° पर शून्य होता है; सदिश गुणनफल (a×b) में sinθ आता है इसलिए समांतर होने पर शून्य होता है।',
    example: 'i·j = 0 (perpendicular), i×i = 0 (parallel).',
  },
  'math-8': {
    definition:
      'Standard logarithmic integrals derived by writing tan x = sin x / cos x and substituting denominator u = cos x.',
    definitionHi:
      'tan x को sin x / cos x लिखकर प्रतिस्थापन विधि से समाकलन करने पर log|sec x| + C प्राप्त होता है।',
    example: 'Also remember ∫ cot x dx = log|sin x| + C.',
  },
  'math-9': {
    definition:
      'Multiplying the entire linear differential equation by the integrating factor IF turns the left-hand side into an exact derivative d/dx(y·IF).',
    definitionHi:
      'समाकलन गुणांक (IF) से गुणा करने पर समीकरण का बायाँ पक्ष एक पूर्ण अवकलज बन जाता है, जिसे सीधे समाकलित करके हल निकाला जाता है।',
    example: 'If P = 2/x, then IF = e^(∫2/x dx) = e^(2 ln x) = x².',
  },
  'math-10': {
    definition:
      'Natural logarithm derivative equals the reciprocal 1/x for all non-zero real x. Its integral requires absolute value bars because log is defined for positive values.',
    definitionHi:
      'प्राकृतिक लघुगणक log|x| का अवकलन 1/x होता है। इसी कारण 1/x के समाकलन में ऋणात्मक x के लिए भी मापांक |x| लगाया जाता है।',
    example: 'Note: Power rule xⁿ⁺¹/(n+1) fails specifically when n = −1.',
  },

  // Class 12 Biology
  'bio-1': {
    definition:
      'In RNA (usually single-stranded), Adenine pairs with Uracil instead of Thymine, which lowers the energy needed for short-lived mRNA synthesis.',
    definitionHi:
      'RNA एकल रज्जुकी होता है और इसमें थायमिन (T) की जगह यूरेसिल (U) पाया जाता है, जो एडेनिन (A) के साथ बंध बनाता है।',
    example: 'Base pairing in DNA: A=T, G≡C · In RNA: A=U, G≡C.',
  },
  'bio-2': {
    definition:
      'Using Rosalind Franklin’s X-ray diffraction data and Chargaff’s rule, they showed DNA consists of two antiparallel sugar-phosphate strands wound in a right-handed helix.',
    definitionHi:
      'वॉटसन और क्रिक ने सिद्ध किया कि DNA की दो समांतर-विपरीत रज्जुएँ सर्पिलाकार सीढ़ी की तरह एक-दूसरे से लिपटी रहती हैं।',
    example: 'One full helical turn measures 3.4 nm and contains 10 base pairs.',
  },
  'bio-3': {
    definition:
      'A chromosomal disorder caused by non-disjunction of sex chromosomes during gamete formation, resulting in 44 autosomes + XXY.',
    definitionHi:
      'युग्मक निर्माण के दौरान एक अतिरिक्त X गुणसूत्र आ जाने से पुरुष में कुल 47 (44+XXY) गुणसूत्र हो जाते हैं, इसे क्लाइनफेल्टर सिंड्रोम कहते हैं।',
    example: 'Compare with Turner syndrome (45, XO) and Down syndrome (Trisomy 21).',
  },
  'bio-4': {
    definition:
      'Located in the interstitial spaces outside the seminiferous tubules of the testis; stimulated by LH hormone from the pituitary gland.',
    definitionHi:
      'वृषण की शुक्रजनक नलिकाओं के बीच स्थित लीडिग (अंतराली) कोशिकाएं LH हार्मोन के प्रभाव में नर लिंग हार्मोन टेस्टोस्टेरोन बनाती हैं।',
    example: 'Testosterone triggers secondary sexual characters during puberty.',
  },
  'bio-5': {
    definition:
      'Agrobacterium naturally injects its T-DNA into dicot plant cells. Scientists disarm the tumor-causing genes and insert desired crop-improvement genes.',
    definitionHi:
      'यह जीवाणु प्राकृतिक रूप से पौधों में अपना DNA पहुँचा देता है। वैज्ञानिक इसके हानिकारक जीन हटाकर इसे उपयोगी जीन स्थानांतरण संवाहक बनाते हैं।',
    example: 'For animal cells, disarmed retroviruses are used as cloning vectors.',
  },
  'bio-6': {
    definition:
      'Mendel discovered the Laws of Dominance, Segregation, and Independent Assortment by statistically tracking 7 contrasting traits in garden peas (Pisum sativum).',
    definitionHi:
      'मेंडल ने मटर के पौधे पर 7 विपरीत लक्षणों का अध्ययन करके वंशागति के तीन मूल नियम दिए, जिससे आधुनिक आनुवंशिकी की नींव पड़ी।',
    example: 'Monohybrid F₂ phenotypic ratio = 3:1; Dihybrid = 9:3:3:1.',
  },
  'bio-7': {
    definition:
      'Insulin is a peptide hormone that lowers elevated blood glucose by helping cells absorb glucose and converting excess glucose into glycogen in the liver.',
    definitionHi:
      'इंसुलिन रक्त में बढ़ी हुई शर्करा (ग्लूकोज़) को कम करता है। इसकी कमी से मधुमेह (Diabetes Mellitus) रोग हो जाता है।',
    example: 'Glucagon (from Alpha cells) acts opposite to insulin by raising blood sugar.',
  },
  'bio-8': {
    definition:
      'Each somatic cell contains a diploid (2n) set of chromosomes—half inherited from mother and half from father. Gametes carry the haploid (n) set.',
    definitionHi:
      'शरीर की सामान्य कोशिकाओं में द्विगुणित (2n) गुणसूत्र होते हैं—मनुष्य में 46 (23 जोड़े) और युग्मकों (शुक्राणु/अंडाणु) में अगुणित (23)।',
    example: '22 pairs are autosomes and 1 pair determines biological sex (XX or XY).',
  },
  'bio-9': {
    definition:
      'DNA is the hereditary genetic molecule storing instructions for life. Each nucleotide contains a deoxyribose sugar, a phosphate group, and a nitrogen base.',
    definitionHi:
      'DNA जीवों का आनुवंशिक पदार्थ है जो लक्षणों को एक पीढ़ी से दूसरी पीढ़ी में ले जाता है। प्रत्येक न्यूक्लियोटाइड शर्करा, फॉस्फेट और क्षार से बनता है।',
    example: 'Full DNA length inside a single human cell is roughly 2.2 meters.',
  },
  'bio-10': {
    definition:
      'Part of the forebrain divided into left and right cerebral hemispheres joined by the corpus callosum; handles intelligence, sensory perception, and conscious movement.',
    definitionHi:
      'प्रमस्तिष्क अग्रमस्तिष्क का मुख्य भाग है जो सोचने, समझने, याददाश्त, भाषा और ऐच्छिक क्रियाओं को नियंत्रित करता है।',
    example: 'Cerebellum (अनुमस्तिष्क) maintains body balance and posture.',
  },

  // Class 10 Science
  'c10s-1': {
    definition:
      'The ratio V/I remains constant for a metallic conductor at constant physical conditions (like temperature). That constant is called electrical resistance R.',
    definitionHi:
      'यदि किसी चालक की भौतिक अवस्था (विशेषकर ताप) न बदले, तो उसके सिरों के बीच विभवांतर (V) और उसमें बहने वाली धारा (I) का अनुपात सदैव स्थिर रहता है।',
    example: 'If V = 12 V and R = 4 Ω, then current I = 12 / 4 = 3 A.',
  },
  'c10s-2': {
    definition:
      'Connects object distance (u), image distance (v), and focal length (f) of a spherical mirror using the New Cartesian Sign Convention.',
    definitionHi:
      'गोलीय दर्पण के ध्रुव से वस्तु की दूरी (u), प्रतिबिंब की दूरी (v) और फोकस दूरी (f) के बीच का संबंध दर्पण सूत्र कहलाता है।',
    example: 'Negative magnification m means real & inverted image; positive means virtual & erect.',
  },
  'c10s-3': {
    definition:
      'Autotrophic process by which green plants convert sunlight energy into chemical energy stored in glucose while releasing oxygen gas.',
    definitionHi:
      'वह प्रक्रिया जिसके द्वारा हरे पौधे सूर्य के प्रकाश और क्लोरोफिल की उपस्थिति में CO₂ और पानी से अपना भोजन (ग्लूकोज़) बनाते हैं तथा ऑक्सीजन छोड़ते हैं।',
    example: 'Takes place inside chloroplasts present mostly in leaf mesophyll cells.',
  },
  'c10s-4': {
    definition:
      'Baking soda (sodium hydrogen carbonate) is a mild non-corrosive base used in cooking and antacids. POP sets hard on mixing with water to form gypsum.',
    definitionHi:
      'बेकिंग सोडा एक हल्का क्षार है जो केक फुलाने और एसिडिटी मिटाने में काम आता है। POP पानी मिलाने पर जमकर जिप्सम बन जाता है।',
    example: 'POP + 1½ H₂O → CaSO₄·2H₂O (Gypsum).',
  },
  'c10s-5': {
    definition:
      'Degree of convergence or divergence of light rays produced by a lens. Smaller focal length means stronger bending power.',
    definitionHi:
      'किसी लेंस द्वारा प्रकाश किरणों को मोड़ने (अभिसरित या अपसरित करने) की क्षमता को लेंस की क्षमता कहते हैं। इसका मात्रक डायोप्टर (D) है।',
    example: 'A lens with focal length +50 cm (+0.5 m) has power P = +2.0 D.',
  },
  'c10s-6': {
    definition:
      'CO₂ reacts with aqueous calcium hydroxide (lime water) to form insoluble white calcium carbonate precipitate, turning the solution milky.',
    definitionHi:
      'जब CO₂ गैस को चूने के पानी से गुजारा जाता है तो सफेद अघुलनशील कैल्शियम कार्बोनेट (CaCO₃) बनने से पानी दूधिया हो जाता है।',
    example: 'Standard school lab confirmation test for CO₂ gas.',
  },
  'c10s-7': {
    definition:
      'Each kidney contains over one million microscopic nephrons that perform ultrafiltration, selective reabsorption of glucose/water, and tubular secretion.',
    definitionHi:
      'प्रत्येक गुर्दे (वृक्क) में लगभग 10 लाख सूक्ष्म नेफ्रॉन होते हैं जो रक्त से यूरिया और अपशिष्ट छानकर मूत्र का निर्माण करते हैं।',
    example: 'Healthy kidneys filter about 180 litres of filtrate per day.',
  },
  'c10s-8': {
    definition:
      'Rate at which electrical energy is transferred or dissipated in a circuit (1 Watt = 1 Joule per second).',
    definitionHi:
      'किसी विद्युत परिपथ में ऊर्जा खर्च होने की दर को विद्युत शक्ति कहते हैं। 1 वाट = 1 जूल प्रति सेकंड।',
    example: 'Use P = V²/R for parallel appliances (same voltage) and P = I²R for series.',
  },

  // Class 10 Maths
  'c10m-1': {
    definition:
      'Discriminant D determines the nature of roots of ax² + bx + c = 0: D > 0 gives two distinct real roots, D = 0 gives equal real roots, D < 0 gives no real roots.',
    definitionHi:
      'विविक्तकर (D = b² − 4ac) बताता है कि द्विघात समीकरण के मूल कैसे होंगे: D > 0 पर दो अलग वास्तविक मूल, D = 0 पर समान मूल और D < 0 पर काल्पनिक मूल।',
    example: 'For x² − 5x + 6 = 0, D = 25 − 24 = 1 > 0 (roots: 2 and 3).',
  },
  'c10m-2': {
    definition:
      'Derived directly from the Pythagoras theorem (Perpendicular² + Base² = Hypotenuse²) divided by each side squared.',
    definitionHi:
      'पाइथागोरस प्रमेय से प्राप्त तीन मौलिक सूत्र जो प्रत्येक कोण θ के लिए हमेशा सत्य होते हैं।',
    example: 'If sinθ = 3/5, then cosθ = √(1 − 9/25) = 4/5.',
  },
  'c10m-3': {
    definition:
      'An Arithmetic Progression (AP) has a constant common difference d between consecutive terms. a is the first term and l is the last term.',
    definitionHi:
      'ऐसी संख्या श्रृंखला जिसमें दो लगातार पदों का अंतर (d) सदैव समान रहे, समांतर श्रेणी (AP) कहलाती है।',
    example: 'Sum of first 10 natural numbers: S₁₀ = (10/2)(1 + 10) = 55.',
  },
  'c10m-4': {
    definition:
      'A cone occupies exactly one-third the volume of a cylinder having the same radius and height. A sphere depends purely on radius cubed.',
    definitionHi:
      'समान त्रिज्या और ऊँचाई वाले शंकु का आयतन बेलन के आयतन का ठीक एक-तिहाई (1/3) होता है।',
    example: 'Hemisphere volume = (2/3)πr³.',
  },
  'c10m-5': {
    definition:
      'Computes straight-line Euclidean distance between two points on a coordinate plane using the Pythagoras theorem on Δx and Δy.',
    definitionHi:
      'कार्तीय तल पर किन्हीं दो बिंदुओं के बीच सीधी दूरी निकालने का सूत्र, जो पाइथागोरस प्रमेय पर आधारित है।',
    example: 'Distance from origin (0,0) to (3,4) = √(9+16) = 5 units.',
  },
  'c10m-6': {
    definition:
      'Fundamental arithmetic property valid strictly for two positive integers (note: it does NOT generalize directly to three numbers).',
    definitionHi:
      'किन्हीं दो धनात्मक पूर्णांकों के म.स.प. (HCF) और ल.स.प. (LCM) का गुणनफल सदैव उन दोनों संख्याओं के गुणनफल के बराबर होता है।',
    example: 'For 6 and 20: HCF = 2, LCM = 60, and 2 × 60 = 120 = 6 × 20.',
  },

  // Class 10 SST & English
  'c10sst-1': {
    definition:
      'A nationwide peaceful mass movement encouraging Indians to boycott British schools, courts, titles, and foreign cloth to achieve Swaraj.',
    definitionHi:
      'ब्रिटिश शासन से स्वराज पाने हेतु गांधीजी द्वारा चलाया गया आंदोलन जिसमें विदेशी वस्तुओं, स्कूलों व सरकारी पदों का बहिष्कार किया गया।',
    example: 'Withdrawn after violence at Chauri Chaura (Gorakhpur, UP) in Feb 1922.',
  },
  'c10sst-2': {
    definition:
      'Launched the Civil Disobedience Movement by peacefully breaking the unfair British salt monopoly tax at the Gujarat coast.',
    definitionHi:
      'सविनय अवज्ञा आंदोलन की शुरुआत करते हुए गांधीजी ने 78 साथियों संग पैदल यात्रा कर दांडी में समुद्र से नमक बनाकर कानून तोड़ा।',
    example: 'Distance covered was about 240 miles (~385 km) in 24 days.',
  },
  'c10sst-3': {
    definition:
      'Formed from weathered volcanic lava rocks in the Deccan Plateau (Maharashtra, Gujarat, MP). Develops deep cracks in summer allowing natural aeration.',
    definitionHi:
      'दक्कन के पठार में लावा चट्टानों से बनी काली मिट्टी नमी को लंबे समय तक रोकती है, इसलिए इसे कपास वाली काली मिट्टी (रेगुर) कहते हैं।',
    example: 'Also good for sugarcane and groundnut cultivation.',
  },
  'c10sst-4': {
    definition:
      'Schedule 7 divides law-making powers cleanly between Union and State governments to preserve cooperative federalism in India.',
    definitionHi:
      'सातवीं अनुसूची के अनुसार केंद्र और राज्यों के बीच कानून बनाने के अधिकारों को तीन सूचियों में बांटा गया है।',
    example: 'Defence = Union · Police = State · Education & Forests = Concurrent.',
  },
  'c10e-1': {
    definition:
      'In Passive Voice, the receiver of the action becomes the subject. "being + V³" preserves the continuous (ongoing) meaning of the original sentence.',
    definitionHi:
      'Passive Voice में कर्म (Object) को कर्ता की जगह रखते हैं और काम जारी रहने का भाव दिखाने के लिए "being + क्रिया का तीसरा रूप" लगाते हैं।',
    example: 'He is reading books → Books are being read by him.',
  },
  'c10e-2': {
    definition:
      'Use "since" when naming a specific moment or date on a clock/calendar, and "for" when measuring a total length of time.',
    definitionHi:
      'यदि काम शुरू होने का पक्का समय/तारीख दिया हो तो "since" और यदि कुल समय की गिनती (2 घंटे, 5 दिन) दी हो तो "for" प्रयोग होता है।',
    example: 'Since Monday / Since 8 AM · For 3 days / For 2 hours.',
  },
  'c10e-3': {
    definition:
      'Scientific facts, proverbs, and permanent truths stay true forever, so converting them into Indirect Speech leaves the verb tense unchanged.',
    definitionHi:
      'जो बात कल, आज और कल हमेशा सच रहे (जैसे सूर्य पूर्व में उगता है), उसका Indirect बनाते समय tense बिल्कुल नहीं बदलते।',
    example: 'He said, "Honesty is the best policy." → He said that honesty is the best policy.',
  },
  'c10e-4': {
    definition:
      'Latin-origin comparative adjectives ending in "-ior" (junior, senior, superior, inferior, prior) always take preposition "to" rather than "than".',
    definitionHi:
      'अंग्रेजी व्याकरण में "-ior" से समाप्त होने वाले तुलनात्मक शब्दों (junior, senior, superior, inferior, prefer) के साथ हमेशा "to" का प्रयोग होता है।',
    example: 'I prefer tea to coffee (NOT than coffee).',
  },

  // Competitive GK
  'gk-1': {
    definition:
      'Ozone (O₃) forms a protective shield roughly 15–35 km above Earth, blocking harmful UV-B and UV-C radiation that causes skin cancer.',
    definitionHi:
      'ओजोन (O₃) परत समताप मंडल में पाई जाती है और सूर्य से आने वाली हानिकारक पराबैंगनी (UV) किरणों से जीवों की रक्षा करती है।',
    example: 'World Ozone Day is observed every year on 16 September.',
  },
  'gk-2': {
    definition:
      'Highest dam measures vertical height from foundation; longest dam measures total horizontal crest length across the river valley.',
    definitionHi:
      'ऊँचाई की दृष्टि से टिहरी बांध (उत्तराखंड, 260.5 मीटर) सबसे बड़ा है जबकि लंबाई की दृष्टि से हीराकुंड बांध (ओडिशा) सबसे लंबा है।',
    example: 'Bhakra Nangal stands on the Sutlej River in Himachal/Punjab.',
  },
  'gk-3': {
    definition:
      'Empowers citizens to approach the Supreme Court directly whenever a Fundamental Right is violated, issuing 5 writs including Habeas Corpus & Mandamus.',
    definitionHi:
      'अनुच्छेद 32 नागरिकों को मौलिक अधिकारों की रक्षा हेतु सीधे सर्वोच्च न्यायालय जाने का अधिकार देता है, इसलिए इसे संविधान की आत्मा कहते हैं।',
    example: 'High Courts issue similar writs under Article 226.',
  },
  'gk-4': {
    definition:
      'The Constituent Assembly adopted the Constitution on 26 Nov 1949 (Constitution Day) and enforced it fully on 26 Jan 1950 (Republic Day).',
    definitionHi:
      'संविधान बनने में 2 वर्ष 11 माह 18 दिन लगे। 26 नवंबर को संविधान दिवस और 26 जनवरी को गणतंत्र दिवस मनाया जाता है।',
    example: '26 Jan commemorates the 1930 Purna Swaraj declaration.',
  },
  'gk-5': {
    definition:
      'Added by the 42nd Amendment (1976) on Swaran Singh Committee recommendations (originally 10; 11th duty for children’s education added by 86th Amendment 2002).',
    definitionHi:
      '42वें संविधान संशोधन (1976) द्वारा 10 कर्तव्य जोड़े गए तथा 86वें संशोधन (2002) द्वारा 11वाँ कर्तव्य (शिक्षा) जोड़ा गया।',
    example: 'Inspired by the Constitution of the former USSR.',
  },
  'gk-6': {
    definition:
      'Standard international units used uniformly in physics and engineering calculations across all competitive exams.',
    definitionHi:
      'मापन की अंतरराष्ट्रीय प्रणाली (SI) में विद्युत धारा, शक्ति, प्रतिरोध और विभवांतर के मानक मात्रक।',
    example: 'Charge = Coulomb (C) · Energy = Joule (J) · Capacitance = Farad (F).',
  },
  'gk-7': {
    definition:
      'Four-chambered heart ensures complete separation of oxygen-rich and oxygen-poor blood (double circulation), enabling warm-blooded metabolism.',
    definitionHi:
      'चार कक्ष होने से शुद्ध (ऑक्सीजनयुक्त) और अशुद्ध रक्त आपस में नहीं मिलते, इसे दोहरा परिसंचरण (Double Circulation) कहते हैं।',
    example: 'Fish = 2 chambers · Amphibians/Most reptiles = 3 chambers · Birds/Mammals = 4.',
  },
  'gk-8': {
    definition:
      'India’s central bank established under the RBI Act 1934 following the Hilton Young Commission recommendation; controls monetary policy and rupee issuance.',
    definitionHi:
      'हिल्टन यंग आयोग की सिफारिश पर RBI एक्ट 1934 के तहत स्थापित भारत का केंद्रीय बैंक, जो मौद्रिक नीति और मुद्रा नियंत्रण करता है।',
    example: 'Headquarters: Mumbai (initially opened in Kolkata).',
  },
  'gk-9': {
    definition:
      'Universal physical constant c representing the maximum speed at which electromagnetic radiation and information can travel in vacuum.',
    definitionHi:
      'निर्वात में प्रकाश सबसे तेज चलता है। काँच, पानी या हीरे जैसे सघन माध्यम में प्रकाश की गति कम हो जाती है।',
    example: 'Sunlight takes ~8 minutes 20 seconds to reach Earth.',
  },
  'gk-10': {
    definition:
      'Chloroplasts carry green chlorophyll pigment that captures sunlight photons. Light-dependent reactions split water in thylakoids; glucose builds in stroma.',
    definitionHi:
      'हरितलवक में क्लोरोफिल होता है। प्रकाश अभिक्रिया ग्रैना (थाइलेकॉइड) में और अप्रकाश अभिक्रिया स्ट्रोमा में होती है।',
    example: 'Often called the "Kitchen of the Plant Cell".',
  },
};

/**
 * 72 brand-new high-yield flashcards across Class 12, Class 10 & Competitive
 * — every card includes a complete Paribhasha (definition) & example.
 */
export const EXTRA_BUILTIN_FLASHCARDS: FlashcardItem[] = [
  // ============ EXTRA CLASS 12: PHYSICS (6) ============
  {
    id: 'phy-11',
    classLevel: 'class_12',
    deck: 'physics',
    subject: 'Physics',
    examTag: 'Class 12 · JEE · NEET',
    front: "State Kirchhoff's First Law (KCL) and Second Law (KVL).",
    frontHi: 'किरचॉफ का प्रथम नियम (KCL) और द्वितीय नियम (KVL) लिखें।',
    back: 'KCL: ΣI_in = ΣI_out (Charge conservation). KVL: ΣV = 0 around a closed loop (Energy conservation).',
    backHi: 'प्रथम नियम: संधि पर कुल धारा = 0 (आवेश संरक्षण)। द्वितीय नियम: बंद परिपथ में ΣIR = ΣE (ऊर्जा संरक्षण)।',
    definition:
      'Kirchhoff’s Current Law states that total electric current entering a junction equals total current leaving it. Voltage Law states that the algebraic sum of all potential rises and drops around any closed loop equals zero.',
    definitionHi:
      'किसी विद्युत संधि पर आने वाली कुल धाराओं का योग जाने वाली कुल धाराओं के बराबर होता है। किसी बंद लूप में सभी विभवांतरों का बीजगणितीय योग शून्य होता है।',
    example: 'If 3 A and 2 A enter a node, exactly 5 A must exit it.',
  },
  {
    id: 'phy-12',
    classLevel: 'class_12',
    deck: 'physics',
    subject: 'Physics',
    examTag: 'Class 12 Board',
    front: "What is Total Internal Reflection (TIR)? State its 2 conditions.",
    frontHi: 'पूर्ण आंतरिक परावर्तन (TIR) क्या है? इसकी दोनों शर्तें लिखें।',
    back: 'Light reflects 100% inside denser medium when (1) ray travels denser → rarer, and (2) i > critical angle θ_c.',
    backHi: 'जब प्रकाश सघन से विरल माध्यम में जाते हुए क्रांतिक कोण से अधिक कोण पर आपतित हो और पूरा लौट आए।',
    definition:
      'When a light ray travels from an optically denser medium toward a rarer medium at an angle of incidence greater than the critical angle (sin θ_c = 1/n), no refraction occurs and the entire light energy reflects back.',
    definitionHi:
      'जब प्रकाश सघन माध्यम से विरल माध्यम में जाता है और आपतन कोण क्रांतिक कोण (θ_c) से बड़ा होता है, तो प्रकाश अपवर्तित होने के बजाय पूरी तरह उसी माध्यम में परावर्तित हो जाता है।',
    example: 'Optical fibers, mirage formation, and sparkling of diamonds.',
  },
  {
    id: 'phy-13',
    classLevel: 'class_12',
    deck: 'physics',
    subject: 'Physics',
    examTag: 'Class 12 · JEE',
    front: 'Write the formula for Capacitance of a Parallel Plate Capacitor.',
    frontHi: 'समांतर प्लेट संधारित्र की धारिता का सूत्र लिखें।',
    back: 'C = K · ε₀ · A / d (K = dielectric constant, A = plate area, d = separation).',
    backHi: 'C = Kε₀A / d (जहाँ K परावैद्युतांक, A क्षेत्रफल, d दूरी है)।',
    definition:
      'Capacitance measures a device’s ability to store electric charge per unit potential difference (C = Q/V). Inserting a dielectric slab multiplies capacitance by K.',
    definitionHi:
      'किसी संधारित्र द्वारा प्रति एकांक विभवांतर पर आवेश संचित करने की क्षमता को धारिता कहते हैं। प्लेटों के बीच परावैद्युत भरने पर धारिता K गुना बढ़ जाती है।',
    example: 'Stored electrical energy U = ½CV² = Q²/(2C).',
  },
  {
    id: 'phy-14',
    classLevel: 'class_12',
    deck: 'physics',
    subject: 'Physics',
    examTag: 'Class 12 · NEET',
    front: 'What is the working principle of a Transformer?',
    frontHi: 'ट्रांसफार्मर किस सिद्धांत पर कार्य करता है?',
    back: 'Mutual Induction (अन्योन्य प्रेरण). Works ONLY on AC, never on steady DC.',
    backHi: 'अन्योन्य प्रेरण (Mutual Induction) के सिद्धांत पर। यह केवल AC पर काम करता है।',
    definition:
      'A changing alternating current in the primary coil creates a changing magnetic flux inside the laminated soft-iron core, inducing a stepped-up or stepped-down alternating voltage in the secondary coil.',
    definitionHi:
      'प्राथमिक कुंडली में प्रत्यावर्ती धारा (AC) के बदलने से क्रोड का चुंबकीय फ्लक्स बदलता है, जिससे द्वितीयक कुंडली में प्रेरित वोल्टेज उत्पन्न होता है।',
    example: 'Voltage ratio: Vs / Vp = Ns / Np (Step-up has Ns > Np).',
  },
  {
    id: 'phy-15',
    classLevel: 'class_12',
    deck: 'physics',
    subject: 'Physics',
    examTag: 'Class 12 · JEE',
    front: "State Faraday's Second Law of Electromagnetic Induction.",
    frontHi: 'फैराडे का विद्युत चुंबकीय प्रेरण का द्वितीय नियम लिखें।',
    back: 'Induced EMF ε = −N · (dΦ_B / dt).',
    backHi: 'प्रेरित विद्युत वाहक बल ε = −N (dΦ / dt)।',
    definition:
      'The magnitude of induced electromotive force in a closed coil is directly proportional to the rate of change of magnetic flux linked with the coil. The negative sign represents Lenz’s law.',
    definitionHi:
      'किसी कुंडली में उत्पन्न प्रेरित विद्युत वाहक बल का परिमाण उससे जुड़े चुंबकीय फ्लक्स के परिवर्तन की दर के समानुपाती होता है। ऋणात्मक चिह्न विरोध दर्शाता है।',
    example: 'If flux drops by 2 Wb in 0.5 s through a 10-turn coil, |ε| = 40 V.',
  },
  {
    id: 'phy-16',
    classLevel: 'class_12',
    deck: 'physics',
    subject: 'Physics',
    examTag: 'Class 12 Board',
    front: 'Define Drift Velocity (v_d) and its relation with Electric Current.',
    frontHi: 'अनुगमन वेग (Drift Velocity) और विद्युत धारा से इसका संबंध लिखें।',
    back: 'I = n · e · A · v_d (n = free electron density, e = 1.6×10⁻¹⁹ C).',
    backHi: 'I = neAv_d (मुक्त इलेक्ट्रॉनों के औसत नियत वेग को अनुगमन वेग कहते हैं)।',
    definition:
      'Drift velocity is the tiny average constant velocity gained by free electrons in a metallic conductor opposite to the applied electric field, despite continuous thermal collisions.',
    definitionHi:
      'बाह्य विद्युत क्षेत्र लगाने पर चालक के मुक्त इलेक्ट्रॉन टक्करों के बावजूद जिस छोटे से औसत नियत वेग से धनात्मक सिरे की ओर खिसकते हैं, उसे अनुगमन वेग कहते हैं।',
    example: 'Typical drift velocity in copper wire is only ~10⁻⁴ m/s (0.1 mm/s).',
  },

  // ============ EXTRA CLASS 12: CHEMISTRY (6) ============
  {
    id: 'chem-11',
    classLevel: 'class_12',
    deck: 'chemistry',
    subject: 'Chemistry',
    examTag: 'Class 12 · NEET',
    front: 'Define Osmosis and Osmotic Pressure (π).',
    frontHi: 'परासरण (Osmosis) और परासरण दाब (π) की परिभाषा दें।',
    back: 'π = i · C · R · T. Solvent flows through a semipermeable membrane from dilute → concentrated side.',
    backHi: 'π = iCRT। अर्धपारगम्य झिल्ली से विलायक का कम सांद्रता से अधिक सांद्रता की ओर प्रवाह।',
    definition:
      'Osmosis is the spontaneous flow of pure solvent molecules through a semipermeable membrane into a solution. Osmotic pressure is the minimum excess hydrostatic pressure required to just stop osmosis.',
    definitionHi:
      'अर्धपारगम्य झिल्ली से होकर विलायक के कणों का तनु विलयन से सांद्र विलयन की ओर स्वतः प्रवाह परासरण है। इसे रोकने के लिए लगाया जाने वाला न्यूनतम दाब परासरण दाब कहलाता है।',
    example: 'Reverse Osmosis (RO) water purifiers apply pressure greater than π.',
  },
  {
    id: 'chem-12',
    classLevel: 'class_12',
    deck: 'chemistry',
    subject: 'Chemistry',
    examTag: 'Class 12 Board',
    front: "State Faraday's First Law of Electrolysis.",
    frontHi: 'फैराडे का विद्युत-अपघटन का प्रथम नियम लिखें।',
    back: 'm = Z · I · t (mass deposited ∝ total electric charge Q = I·t).',
    backHi: 'm = ZIt (जमा पदार्थ का द्रव्यमान प्रवाहित आवेश के समानुपाती होता है)।',
    definition:
      'The mass of any chemical substance deposited or liberated at an electrode during electrolysis is directly proportional to the quantity of electricity (Q = I × t) passed through the electrolyte.',
    definitionHi:
      'विद्युत-अपघटन में किसी इलेक्ट्रोड पर मुक्त या जमा हुए पदार्थ का द्रव्यमान उस विलयन में प्रवाहित कुल विद्युत आवेश के समानुपाती होता है।',
    example: '1 Faraday (96,487 C) deposits 1 gram-equivalent of any substance.',
  },
  {
    id: 'chem-13',
    classLevel: 'class_12',
    deck: 'chemistry',
    subject: 'Chemistry',
    examTag: 'Class 12 · JEE',
    front: 'Define Activation Energy (E_a) and effect of a Catalyst.',
    frontHi: 'सक्रियण ऊर्जा (Activation Energy) और उत्प्रेरक का प्रभाव बताएं।',
    back: 'Minimum extra energy needed to reach transition state. Catalyst lowers E_a and speeds up reaction.',
    backHi: 'अभिक्रिया शुरू होने के लिए आवश्यक न्यूनतम अतिरिक्त ऊर्जा। उत्प्रेरक E_a को कम कर देता है।',
    definition:
      'Activation energy is the energy barrier reactants must overcome to transform into products. A positive catalyst provides an alternate reaction pathway with lower activation energy without getting consumed.',
    definitionHi:
      'अभिकारक अणुओं को उत्पाद में बदलने के लिए जिस न्यूनतम ऊर्जा अवरोध को पार करना पड़ता है, उसे सक्रियण ऊर्जा कहते हैं। उत्प्रेरक स्वयं खर्च हुए बिना इसे कम करता है।',
    example: 'Enzymes act as biological catalysts in human digestion.',
  },
  {
    id: 'chem-14',
    classLevel: 'class_12',
    deck: 'chemistry',
    subject: 'Chemistry',
    examTag: 'Class 12 Board',
    front: 'What is Lanthanoid Contraction? Give one major consequence.',
    frontHi: 'लैंथेनाइड संकुचन क्या है? इसका एक प्रमुख परिणाम लिखें।',
    back: 'Steady decrease in atomic/ionic radii across La → Lu due to poor 4f shielding.',
    backHi: '4f इलेक्ट्रॉनों के कमजोर परिरक्षण प्रभाव के कारण परमाणु आकार में लगातार कमी।',
    definition:
      'Across the lanthanoid series (57–71), nuclear charge increases while newly added 4f electrons poorly shield outer electrons. This pulls outer shells inward, shrinking atomic size steadily.',
    definitionHi:
      'लैंथेनाइड श्रेणी में बाएं से दाएं बढ़ने पर 4f इलेक्ट्रॉनों के दुर्बल परिरक्षण के कारण प्रभावी नाभिकीय आवेश बढ़ता है और परमाणु त्रिज्या घटती जाती है।',
    example: 'Causes Zr (4d) and Hf (5d) to have almost identical atomic radii.',
  },
  {
    id: 'chem-15',
    classLevel: 'class_12',
    deck: 'chemistry',
    subject: 'Chemistry',
    examTag: 'Class 12 · NEET',
    front: 'State the difference between SN1 and SN2 nucleophilic substitution.',
    frontHi: 'SN1 और SN2 अभिक्रिया में मुख्य अंतर क्या है?',
    back: 'SN1: 2 steps, carbocation, racemization (3° fastest). SN2: 1 step, inversion (1° fastest).',
    backHi: 'SN1 दो चरण में (3° तेज, रेसिमीकरण)। SN2 एक चरण में (1° तेज, विन्यास व्युत्क्रमण)।',
    definition:
      'SN1 (Unimolecular) depends only on substrate concentration and forms a planar carbocation intermediate. SN2 (Bimolecular) depends on both substrate and nucleophile with backside attack.',
    definitionHi:
      'SN1 अभिक्रिया की दर केवल एल्किल हैलाइड पर निर्भर करती है और कार्बोकैटायन बनता है। SN2 एक ही चरण में पीछे से आक्रमण द्वारा पूरी होती है।',
    example: 'Polar aprotic solvents (like acetone, DMSO) favor SN2.',
  },
  {
    id: 'chem-16',
    classLevel: 'class_12',
    deck: 'chemistry',
    subject: 'Chemistry',
    examTag: 'Class 12 Board',
    front: 'What is Tollen’s Reagent test used for?',
    frontHi: 'टॉलेन अभिकर्मक परीक्षण का उपयोग किसकी पहचान के लिए होता है?',
    back: 'Distinguishes Aldehydes (give Silver Mirror) from Ketones (no reaction).',
    backHi: 'एल्डिहाइड (रजत दर्पण बनता है) को कीटोन से अलग करने के लिए।',
    definition:
      'Tollen’s reagent is freshly prepared ammoniacal silver nitrate [Ag(NH₃)₂]⁺. Aldehydes reduce Ag⁺ ions to metallic silver coating the test tube wall like a shiny mirror.',
    definitionHi:
      'अमोनियामय सिल्वर नाइट्रेट विलयन को टॉलेन अभिकर्मक कहते हैं। एल्डिहाइड इसे अपचयित करके परखनली की दीवार पर चमकदार चाँदी की परत (रजत दर्पण) जमा देते हैं।',
    example: 'R–CHO + 2[Ag(NH₃)₂]⁺ + 3OH⁻ → R–COO⁻ + 2Ag↓ + 4NH₃ + 2H₂O.',
  },

  // ============ EXTRA CLASS 12: MATHEMATICS (6) ============
  {
    id: 'math-11',
    classLevel: 'class_12',
    deck: 'maths',
    subject: 'Mathematics',
    examTag: 'Class 12 Board',
    front: 'Define Equivalence Relation on a set A.',
    frontHi: 'तुल्यता संबंध (Equivalence Relation) की परिभाषा लिखें।',
    back: 'A relation R that is (1) Reflexive, (2) Symmetric, and (3) Transitive.',
    backHi: 'ऐसा संबंध जो स्वतुल्य, सममित और संक्रामक—तीनों हो।',
    definition:
      'Reflexive means (a,a) ∈ R for every a ∈ A. Symmetric means (a,b) ∈ R implies (b,a) ∈ R. Transitive means (a,b) and (b,c) ∈ R imply (a,c) ∈ R.',
    definitionHi:
      'स्वतुल्य: प्रत्येक अवयव स्वयं से संबंधित हो। सममित: यदि a का b से संबंध है तो b का a से भी हो। संक्रामक: यदि a→b और b→c हों तो a→c भी हो।',
    example: 'Equality (=) and congruence of triangles (≅) are equivalence relations.',
  },
  {
    id: 'math-12',
    classLevel: 'class_12',
    deck: 'maths',
    subject: 'Mathematics',
    examTag: 'Class 12 · JEE',
    front: 'What is the condition for Continuity of f(x) at x = c?',
    frontHi: 'किसी बिंदु x = c पर फलन f(x) के संतत होने की शर्त क्या है?',
    back: 'LHL = RHL = f(c), i.e., lim(x→c⁻) f(x) = lim(x→c⁺) f(x) = f(c).',
    backHi: 'बायाँ सीमा मान (LHL) = दायाँ सीमा मान (RHL) = फलन का मान f(c)।',
    definition:
      'Geometrically, a function is continuous at a point if you can trace its graph across that point smoothly without lifting your pen.',
    definitionHi:
      'यदि किसी फलन का ग्राफ x = c पर बिना टूटे और बिना पेन उठाए लगातार खींचा जा सके, तो वह संतत फलन कहलाता है।',
    example: '|x| is continuous everywhere including x = 0, but NOT differentiable at x = 0.',
  },
  {
    id: 'math-13',
    classLevel: 'class_12',
    deck: 'maths',
    subject: 'Mathematics',
    examTag: 'Class 12 · JEE',
    front: 'Write the Second Derivative Test for Local Maxima & Minima.',
    frontHi: 'स्थानीय उच्चिष्ठ और निम्निष्ठ के लिए द्वितीय अवकलज परीक्षण लिखें।',
    back: 'At f′(c) = 0: if f″(c) < 0 → Local Maximum; if f″(c) > 0 → Local Minimum.',
    backHi: 'जहाँ f′(c) = 0 हो: f″(c) < 0 होने पर उच्चिष्ठ और f″(c) > 0 होने पर निम्निष्ठ।',
    definition:
      'A negative second derivative means the curve bends downward like a hill peak (maximum). A positive second derivative bends upward like a valley bottom (minimum).',
    definitionHi:
      'द्वितीय अवकलज वक्र की मुड़ने की दिशा बताता है। ऋणात्मक मान पर चोटी (उच्चिष्ठ) और धनात्मक मान पर घाटी (निम्निष्ठ) बनती है।',
    example: 'If f″(c) = 0, test fails and we check sign change of f′(x).',
  },
  {
    id: 'math-14',
    classLevel: 'class_12',
    deck: 'maths',
    subject: 'Mathematics',
    examTag: 'Class 12 Board',
    front: 'State the formula for Independent Events in Probability.',
    frontHi: 'प्रायिकता में स्वतंत्र घटनाओं की शर्त लिखें।',
    back: 'P(A ∩ B) = P(A) · P(B), and P(A | B) = P(A).',
    backHi: 'P(A ∩ B) = P(A) × P(B) (एक घटना का प्रभाव दूसरी पर न पड़े)।',
    definition:
      'Two events are statistically independent when the occurrence or non-occurrence of one event does not alter the probability of the other occurring.',
    definitionHi:
      'जब एक घटना के होने या न होने से दूसरी घटना की प्रायिकता पर कोई असर न पड़े, तो वे स्वतंत्र घटनाएं कहलाती हैं।',
    example: 'Tossing a coin and rolling a die simultaneously are independent events.',
  },
  {
    id: 'math-15',
    classLevel: 'class_12',
    deck: 'maths',
    subject: 'Mathematics',
    examTag: 'Class 12 · JEE',
    front: 'Write the shortest distance formula between two skew lines in 3D.',
    frontHi: '3D में दो विषम-तलीय (skew) रेखाओं के बीच न्यूनतम दूरी का सूत्र लिखें।',
    back: 'd = | (a₂ − a₁) · (b₁ × b₂) | / | b₁ × b₂ |.',
    backHi: 'न्यूनतम दूरी d = | (a₂ − a₁) · (b₁ × b₂) | / | b₁ × b₂ |।',
    definition:
      'Skew lines are non-parallel, non-intersecting lines in three-dimensional space. Their shortest distance lies along the unique line perpendicular to both direction vectors.',
    definitionHi:
      'त्रिविमीय अंतरिक्ष में ऐसी दो रेखाएँ जो न समांतर हों और न ही एक-दूसरे को काटें, विषम-तलीय रेखाएँ कहलाती हैं।',
    example: 'If shortest distance d = 0, the two lines intersect.',
  },
  {
    id: 'math-16',
    classLevel: 'class_12',
    deck: 'maths',
    subject: 'Mathematics',
    examTag: 'Class 12 Board',
    front: 'What is the property of King’s Rule in Definite Integrals?',
    frontHi: 'निश्चित समाकलन में प्रगुण-4 (King’s Rule) क्या है?',
    back: '∫₀ᵃ f(x) dx = ∫₀ᵃ f(a − x) dx.',
    backHi: '∫₀ᵃ f(x) dx = ∫₀ᵃ f(a − x) dx।',
    definition:
      'Replacing variable x with (upper limit + lower limit − x) preserves the exact area under the curve while often simplifying trigonometric integrands drastically.',
    definitionHi:
      'किसी निश्चित समाकलन में x के स्थान पर (a − x) रखने पर मान नहीं बदलता। इसे जोड़कर कठिन त्रिकोणमितीय प्रश्न तुरंत हल हो जाते हैं।',
    example: 'Classic use: ∫₀^(π/2) sin x / (sin x + cos x) dx = π/4.',
  },

  // ============ EXTRA CLASS 12: BIOLOGY (6) ============
  {
    id: 'bio-11',
    classLevel: 'class_12',
    deck: 'biology',
    subject: 'Biology',
    examTag: 'Class 12 · NEET',
    front: 'Define Central Dogma of Molecular Biology.',
    frontHi: 'आणविक जीव विज्ञान का सेंट्रल डोग्मा (Central Dogma) क्या है?',
    back: 'DNA —(Transcription)→ mRNA —(Translation)→ Protein.',
    backHi: 'DNA से mRNA (अनुलेखन) और mRNA से प्रोटीन (अनुवादन) बनने का प्रवाह।',
    definition:
      'Proposed by Francis Crick, it states that genetic information flows unidirectionally from DNA to RNA via transcription and then into functional proteins via translation.',
    definitionHi:
      'आनुवंशिक सूचना एक दिशा में DNA से mRNA तथा फिर प्रोटीन संश्लेषण की ओर प्रवाहित होती है।',
    example: 'Retroviruses like HIV reverse this flow using Reverse Transcriptase.',
  },
  {
    id: 'bio-12',
    classLevel: 'class_12',
    deck: 'biology',
    subject: 'Biology',
    examTag: 'Class 12 Board',
    front: 'What is Double Fertilization in flowering plants (Angiosperms)?',
    frontHi: 'आवृतबीजी पौधों में दोहरा निषेचन (Double Fertilization) क्या है?',
    back: 'Syngamy (egg + male gamete → 2n zygote) + Triple Fusion (2 polar nuclei + male gamete → 3n endosperm).',
    backHi: 'युग्मक संलयन (2n युग्मनज) + त्रिसंलयन (3n भ्रूणपोष)।',
    definition:
      'A unique defining feature of flowering plants where one pollen tube delivers two male gametes: one forms the diploid embryo and the other forms nutritive triploid endosperm.',
    definitionHi:
      'फूल वाले पौधों में एक नर युग्मक अंड कोशिका से मिलकर भ्रूण और दूसरा ध्रुवीय केंद्रकों से मिलकर भ्रूणपोष (भोजन) बनाता है।',
    example: 'Discovered by S.G. Nawaschin in 1898.',
  },
  {
    id: 'bio-13',
    classLevel: 'class_12',
    deck: 'biology',
    subject: 'Biology',
    examTag: 'Class 12 · NEET',
    front: 'Define PCR and name its 3 thermal steps.',
    frontHi: 'PCR का पूरा नाम और इसके 3 मुख्य चरण लिखें।',
    back: 'Polymerase Chain Reaction: (1) Denaturation (~94°C), (2) Annealing (~55°C), (3) Extension (~72°C).',
    backHi: 'निष्क्रियकरण (Denaturation), तापानुशीलन (Annealing) और प्रसार (Extension)।',
    definition:
      'A laboratory technique developed by Kary Mullis to amplify a single DNA segment into billions of identical copies within hours using heat-stable Taq polymerase.',
    definitionHi:
      'एक छोटे DNA खंड की कुछ ही घंटों में करोड़ों प्रतियाँ बनाने की तकनीक। इसमें उच्च ताप सहने वाले Taq पॉलीमरेज़ एंजाइम का उपयोग होता है।',
    example: 'Extensively used in RT-PCR diagnostics and forensic DNA testing.',
  },
  {
    id: 'bio-14',
    classLevel: 'class_12',
    deck: 'biology',
    subject: 'Biology',
    examTag: 'Class 12 · NEET',
    front: 'Difference between Active Immunity and Passive Immunity?',
    frontHi: 'सक्रिय प्रतिरक्षा और निष्क्रिय प्रतिरक्षा में अंतर बताएं।',
    back: 'Active: body makes its own antibodies (slow, long-lasting). Passive: ready-made antibodies given (fast, short).',
    backHi: 'सक्रिय: शरीर स्वयं एंटीबॉडी बनाता है (स्थायी)। निष्क्रिय: तैयार एंटीबॉडी दी जाती हैं (तुरंत राहत)।',
    definition:
      'Vaccines trigger active immunity with lasting memory cells. Colostrum (mother’s first milk with IgA) and anti-venom injections supply rapid passive protection.',
    definitionHi:
      'टीकाकरण से सक्रिय प्रतिरक्षा मिलती है जो वर्षों चलती है। माँ के पहले दूध (कोलोस्ट्रम) और टिटनेस/साँप के विषरोधी इंजेक्शन से निष्क्रिय प्रतिरक्षा मिलती है।',
    example: 'IgG crosses the placenta to protect the unborn baby.',
  },
  {
    id: 'bio-15',
    classLevel: 'class_12',
    deck: 'biology',
    subject: 'Biology',
    examTag: 'Class 12 Board',
    front: 'Define Biodiversity Hotspot and name 2 in India.',
    frontHi: 'जैव-विविधता हॉटस्पॉट क्या है? भारत के दो प्रमुख उदाहरण दें।',
    back: 'High species richness + high endemism + threat. India: Western Ghats & Eastern Himalayas.',
    backHi: 'जहाँ दुर्लभ व स्थानीय प्रजातियाँ अधिक हों और संकट में हों: पश्चिमी घाट व पूर्वी हिमालय।',
    definition:
      'Regions with exceptionally high levels of endemic species (found nowhere else on Earth) experiencing rapid habitat loss, prioritized for urgent conservation.',
    definitionHi:
      'वे भौगोलिक क्षेत्र जहाँ बहुत अधिक संख्या में स्थानिक प्रजातियाँ पाई जाती हैं लेकिन मानव गतिविधियों से उन्हें खतरा है।',
    example: 'India hosts 4 global hotspots: Himalaya, Indo-Burma, Sundaland & Western Ghats.',
  },
  {
    id: 'bio-16',
    classLevel: 'class_12',
    deck: 'biology',
    subject: 'Biology',
    examTag: 'Class 12 · NEET',
    front: 'Name the Start Codon and 3 Stop Codons in Genetic Code.',
    frontHi: 'आनुवंशिक कूट में प्रारंभ (Start) और समापन (Stop) कोडॉन कौन से हैं?',
    back: 'Start: AUG (Methionine). Stop: UAA, UAG, UGA.',
    backHi: 'प्रारंभ: AUG (मेथियोनिन)। समापन: UAA, UAG, UGA।',
    definition:
      'The genetic code is read in non-overlapping triplets called codons on mRNA. AUG begins translation, while stop codons terminate protein synthesis without coding any amino acid.',
    definitionHi:
      'mRNA पर तीन-तीन क्षारों के समूह को कोडॉन कहते हैं। AUG प्रोटीन निर्माण शुरू करता है और UAA, UAG, UGA निर्माण रोकते हैं।',
    example: 'Genetic code is nearly universal across bacteria, plants, and humans.',
  },

  // ============ EXTRA CLASS 10: SCIENCE (6) ============
  {
    id: 'c10s-9',
    classLevel: 'class_10',
    deck: 'c10_science',
    subject: 'Science',
    examTag: 'Class 10 Board',
    front: 'Define Dispersion of Light and name the prism spectrum order.',
    frontHi: 'प्रकाश का वर्ण-विक्षेपण क्या है? प्रिज्म से बने सात रंगों का क्रम लिखें।',
    back: 'Splitting of white light into 7 colors: VIBGYOR (Red bends least, Violet bends most).',
    backHi: 'श्वेत प्रकाश का 7 रंगों में बंटना (VIBGYOR)। लाल सबसे कम और बैंगनी सबसे अधिक मुड़ता है।',
    definition:
      'Different colors of light travel at slightly different speeds inside glass, causing each color to refract at a distinct angle through a triangular prism.',
    definitionHi:
      'काँच के प्रिज्म में अलग-अलग रंगों के प्रकाश की चाल अलग होने के कारण वे अलग-अलग कोणों पर मुड़ते हैं और सात रंगों की पट्टी (स्पेक्ट्रम) बनाते हैं।',
    example: 'Rainbows form by dispersion, refraction, and internal reflection inside raindrops.',
  },
  {
    id: 'c10s-10',
    classLevel: 'class_10',
    deck: 'c10_science',
    subject: 'Science',
    examTag: 'Class 10 Board',
    front: 'What is the difference between Myopia and Hypermetropia?',
    frontHi: 'निकट दृष्टि दोष (Myopia) और दूर दृष्टि दोष में क्या अंतर है?',
    back: 'Myopia: far objects blurry (fixed by Concave lens). Hypermetropia: near objects blurry (Convex lens).',
    backHi: 'निकट दोष: पास साफ, दूर धुंधला (अवतल लेंस)। दूर दोष: दूर साफ, पास धुंधला (उत्तल लेंस)।',
    definition:
      'In myopia, the image forms in front of the retina so a diverging concave lens pushes it back. In hypermetropia, the image forms behind the retina so a converging convex lens pulls it forward.',
    definitionHi:
      'निकट दृष्टि दोष में प्रतिबिंब रेटिना के आगे बनता है इसलिए अवतल लेंस लगता है। दूर दृष्टि दोष में प्रतिबिंब रेटिना के पीछे बनता है इसलिए उत्तल लेंस लगता है।',
    example: 'Normal human eye clear vision distance = 25 cm to infinity.',
  },
  {
    id: 'c10s-11',
    classLevel: 'class_10',
    deck: 'c10_science',
    subject: 'Science',
    examTag: 'Class 10 Board',
    front: 'Define Exothermic and Endothermic reactions with one example each.',
    frontHi: 'ऊष्माक्षेपी और ऊष्माशोषी अभिक्रिया किसे कहते हैं? उदाहरण दें।',
    back: 'Exothermic releases heat (Respiration). Endothermic absorbs heat (Photosynthesis).',
    backHi: 'ऊष्माक्षेपी में ऊष्मा निकलती है (श्वसन)। ऊष्माशोषी में ऊष्मा अवशोषित होती है (प्रकाश संश्लेषण)।',
    definition:
      'Reactions that release thermal energy into the surroundings warm the vessel (exothermic). Reactions that continuously require heat or light energy to proceed are endothermic.',
    definitionHi:
      'जिस अभिक्रिया में उत्पाद के साथ ऊष्मा भी उत्पन्न हो उसे ऊष्माक्षेपी और जिसे पूरा होने के लिए ऊष्मा या प्रकाश देना पड़े उसे ऊष्माशोषी कहते हैं।',
    example: 'CaO + H₂O → Ca(OH)₂ + Heat (Exothermic slaking of lime).',
  },
  {
    id: 'c10s-12',
    classLevel: 'class_10',
    deck: 'c10_science',
    subject: 'Science',
    examTag: 'Class 10 Board',
    front: 'State the difference between Arteries and Veins.',
    frontHi: 'धमनी (Artery) और शिरा (Vein) में मुख्य अंतर लिखें।',
    back: 'Arteries carry blood away from heart (thick walls, mostly O₂-rich). Veins carry blood to heart (valves present).',
    backHi: 'धमनी हृदय से रक्त ले जाती है (मोटी दीवार)। शिरा हृदय को रक्त लौटाती है (कपाट/वाल्व होते हैं)।',
    definition:
      'Arteries withstand high pumping pressure from the heart with elastic thick walls. Veins return low-pressure blood back to the heart and carry one-way valves preventing backflow.',
    definitionHi:
      'धमनियाँ मोटी व लचीली होती हैं क्योंकि उनमें उच्च दाब पर रक्त बहता है। शिराओं की दीवार पतली होती है और रक्त को वापस लौटने से रोकने के लिए वाल्व होते हैं।',
    example: 'Exception: Pulmonary Artery carries deoxygenated blood to the lungs.',
  },
  {
    id: 'c10s-13',
    classLevel: 'class_10',
    deck: 'c10_science',
    subject: 'Science',
    examTag: 'Class 10 Board',
    front: 'What is a Homologous Series in Carbon Compounds?',
    frontHi: 'कार्बनिक यौगिकों में सजातीय श्रेणी (Homologous Series) क्या है?',
    back: 'Organic family with same functional group, differing by −CH₂− (14 u mass).',
    backHi: 'समान क्रियात्मक समूह वाले यौगिक जिनमें लगातार −CH₂− (14 u) का अंतर हो।',
    definition:
      'A sequence of organic compounds having identical functional groups and similar chemical properties, where each successive member differs by one −CH₂− unit.',
    definitionHi:
      'समान रासायनिक गुण और एक ही क्रियात्मक समूह वाले कार्बनिक यौगिकों की ऐसी श्रृंखला जिसमें हर अगला सदस्य −CH₂− इकाई बड़ा होता है।',
    example: 'Alkanes: CH₄ (Methane), C₂H₆ (Ethane), C₃H₈ (Propane).',
  },
  {
    id: 'c10s-14',
    classLevel: 'class_10',
    deck: 'c10_science',
    subject: 'Science',
    examTag: 'Class 10 Board',
    front: 'State the 10% Law of Energy Transfer in a Food Chain.',
    frontHi: 'आहार श्रृंखला में ऊर्जा प्रवाह का 10% नियम क्या है?',
    back: 'Only 10% of energy moves to the next trophic level; 90% is lost as heat.',
    backHi: 'एक पोषी स्तर से अगले स्तर तक केवल 10% ऊर्जा ही पहुँचती है; 90% ऊष्मा रूप में नष्ट होती है।',
    definition:
      'Proposed by Raymond Lindeman, this law explains why food chains rarely exceed 4–5 trophic levels—available energy drops tenfold at every step.',
    definitionHi:
      'हरे पौधे जो ऊर्जा बनाते हैं, उसका केवल 10% ही शाकाहारी को और उसका 10% माँसाहारी को मिलता है। इसी कारण आहार श्रृंखलाएँ छोटी होती हैं।',
    example: 'If grass holds 1000 J, deer gets 100 J and lion gets only 10 J.',
  },

  // ============ EXTRA CLASS 10: MATHS (6) ============
  {
    id: 'c10m-7',
    classLevel: 'class_10',
    deck: 'c10_maths',
    subject: 'Maths',
    examTag: 'Class 10 Board',
    front: 'State the Basic Proportionality Theorem (Thales Theorem).',
    frontHi: 'थेल्स प्रमेय (आधारभूत समानुपातिकता प्रमेय) क्या है?',
    back: 'If line DE ∥ BC cuts AB & AC, then AD / DB = AE / EC.',
    backHi: 'त्रिभुज की एक भुजा के समांतर खींची गई रेखा अन्य दो भुजाओं को समान अनुपात में बांटती है।',
    definition:
      'A straight line drawn parallel to one side of a triangle intersecting the other two sides at distinct points divides those two sides in the exact same ratio.',
    definitionHi:
      'यदि किसी त्रिभुज ABC में DE ∥ BC हो, तो वह रेखा AB और AC को बराबर अनुपात में विभाजित करती है: AD/DB = AE/EC।',
    example: 'If AD = 2, DB = 4, AE = 3, then EC = 6.',
  },
  {
    id: 'c10m-8',
    classLevel: 'class_10',
    deck: 'c10_maths',
    subject: 'Maths',
    examTag: 'Class 10 Board',
    front: 'Write the Midpoint Formula and Section Formula.',
    frontHi: 'मध्य बिंदु सूत्र और विभाजन सूत्र (Section Formula) लिखें।',
    back: 'Midpoint: ((x₁+x₂)/2, (y₁+y₂)/2). Section (m₁:m₂): ((m₁x₂+m₂x₁)/(m₁+m₂), (m₁y₂+m₂y₁)/(m₁+m₂)).',
    backHi: 'मध्य बिंदु दोनों निर्देशांकों का औसत होता है।',
    definition:
      'Finds the exact coordinates of a point dividing the line segment joining two points internally in a given ratio m₁ : m₂.',
    definitionHi:
      'दो बिंदुओं को मिलाने वाले रेखाखंड को m₁ : m₂ अनुपात में आंतरिक रूप से बांटने वाले बिंदु के निर्देशांक ज्ञात करने का सूत्र।',
    example: 'When m₁ = m₂ = 1, the section formula reduces to the midpoint formula.',
  },
  {
    id: 'c10m-9',
    classLevel: 'class_10',
    deck: 'c10_maths',
    subject: 'Maths',
    examTag: 'Class 10 Board',
    front: 'Formula for Area of a Sector and Length of an Arc of a Circle?',
    frontHi: 'वृत्त के त्रिज्यखंड का क्षेत्रफल और चाप की लंबाई का सूत्र लिखें।',
    back: 'Sector Area = (θ/360°) × πr² · Arc Length = (θ/360°) × 2πr.',
    backHi: 'क्षेत्रफल = (θ/360°)·πr², चाप लंबाई = (θ/360°)·2πr।',
    definition:
      'A sector is a pizza-slice portion of a circle bounded by two radii and an arc subtending central angle θ in degrees.',
    definitionHi:
      'दो त्रिज्याओं और उनके बीच के चाप से घिरा वृत्त का भाग त्रिज्यखंड कहलाता है। केंद्रीय कोण θ के अनुपात में पूरा क्षेत्रफल बंटता है।',
    example: 'For a semicircle (θ = 180°), Sector Area = ½πr².',
  },
  {
    id: 'c10m-10',
    classLevel: 'class_10',
    deck: 'c10_maths',
    subject: 'Maths',
    examTag: 'Class 10 Board',
    front: 'Write the empirical relationship between Mean, Median, and Mode.',
    frontHi: 'माध्य (Mean), माध्यिका (Median) और बहुलक (Mode) में संबंध लिखें।',
    back: 'Mode = 3 Median − 2 Mean.',
    backHi: 'बहुलक = 3 × माध्यिका − 2 × माध्य।',
    definition:
      'Connects the three measures of central tendency in moderately skewed statistical distributions—allowing quick calculation of the third if any two are known.',
    definitionHi:
      'सांख्यिकी में यदि माध्य, माध्यिका और बहुलक में से कोई दो मान ज्ञात हों, तो इस सूत्र से तीसरा मान आसानी से निकल जाता है।',
    example: 'If Mean = 10 and Median = 12, then Mode = 36 − 20 = 16.',
  },
  {
    id: 'c10m-11',
    classLevel: 'class_10',
    deck: 'c10_maths',
    subject: 'Maths',
    examTag: 'Class 10 Board',
    front: 'Sum and Product of zeroes of quadratic polynomial ax² + bx + c?',
    frontHi: 'द्विघात बहुपद ax² + bx + c के शून्यकों का योग और गुणनफल लिखें।',
    back: 'Sum (α + β) = −b/a · Product (α · β) = c/a.',
    backHi: 'योगफल α + β = −b/a और गुणनफल αβ = c/a।',
    definition:
      'Vieta’s formulas link a polynomial’s roots directly to its coefficients without even factorizing the equation.',
    definitionHi:
      'बिना गुणनखंड निकाले ही द्विघात समीकरण के मूलों का योग और गुणनफल सीधे गुणांकों (a, b, c) से ज्ञात किया जा सकता है।',
    example: 'For x² − 7x + 12 = 0: α + β = 7, αβ = 12.',
  },
  {
    id: 'c10m-12',
    classLevel: 'class_10',
    deck: 'c10_maths',
    subject: 'Maths',
    examTag: 'Class 10 Board',
    front: 'Standard trigonometric values of sin 30°, cos 60°, tan 45°?',
    frontHi: 'sin 30°, cos 60° और tan 45° के मान लिखें।',
    back: 'sin 30° = 1/2 · cos 60° = 1/2 · tan 45° = 1.',
    backHi: 'sin 30° = 1/2, cos 60° = 1/2, tan 45° = 1।',
    definition:
      'Because sin θ = cos(90° − θ) for acute angles, complementary angle pairs always share identical numerical values.',
    definitionHi:
      'पूरक कोणों के कारण sin θ का मान सदैव cos(90° − θ) के बराबर होता है, जैसे sin 30° = cos 60° = 1/2।',
    example: 'Also remember sin 0° = 0, sin 45° = 1/√2, sin 60° = √3/2, sin 90° = 1.',
  },

  // ============ EXTRA CLASS 10: SST (6) ============
  {
    id: 'c10sst-5',
    classLevel: 'class_10',
    deck: 'c10_sst',
    subject: 'Social Science',
    examTag: 'Class 10 Board',
    front: 'What was the Jallianwala Bagh Massacre and when did it happen?',
    frontHi: 'जलियांवाला बाग हत्याकांड कब और कहाँ हुआ था?',
    back: '13 April 1919, Amritsar (Punjab). General Dyer opened fire on peaceful crowd.',
    backHi: '13 अप्रैल 1919 को अमृतसर (पंजाब) में जनरल डायर ने निहत्थी भीड़ पर गोलियाँ चलवाईं।',
    definition:
      'On Baisakhi day, villagers gathered peacefully inside Jallianwala Bagh to protest the Rowlatt Act and arrests of local leaders. Blocking the single exit, General Dyer fired without warning.',
    definitionHi:
      'बैसाखी के दिन रौलट एक्ट के विरोध में जमा शांतिपूर्ण लोगों पर जनरल डायर ने बिना चेतावनी गोलियाँ चलाईं। इसके विरोध में गांधीजी ने असहयोग आंदोलन शुरू किया।',
    example: 'Rabindranath Tagore renounced his Knighthood title in protest.',
  },
  {
    id: 'c10sst-6',
    classLevel: 'class_10',
    deck: 'c10_sst',
    subject: 'Social Science',
    examTag: 'Class 10 Board',
    front: 'Define Secularism in the Indian Constitution.',
    frontHi: 'भारतीय संविधान में धर्मनिरपेक्षता (Secularism) का क्या अर्थ है?',
    back: 'The State has no official religion and treats all religions equally.',
    backHi: 'भारत का कोई राजधर्म नहीं है; सभी धर्मों को समान सम्मान और स्वतंत्रता है।',
    definition:
      'Indian secularism guarantees freedom of conscience, practice, and propagation of any religion while prohibiting religious discrimination by the government.',
    definitionHi:
      'धर्मनिरपेक्ष राज्य में सरकार सभी नागरिकों को किसी भी धर्म को मानने की पूरी आज़ादी देती है और धर्म के आधार पर कोई भेदभाव नहीं करती।',
    example: 'Guaranteed under Fundamental Rights (Articles 25–28).',
  },
  {
    id: 'c10sst-7',
    classLevel: 'class_10',
    deck: 'c10_sst',
    subject: 'Social Science',
    examTag: 'Class 10 Board',
    front: 'Difference between Kharif and Rabi crops with examples?',
    frontHi: 'खरीफ और रबी की फसलों में अंतर और उदाहरण लिखें।',
    back: 'Kharif (monsoon: June–Oct) — Paddy, Maize. Rabi (winter: Nov–Apr) — Wheat, Mustard.',
    backHi: 'खरीफ (वर्षा ऋतु): धान, मक्का, कपास। रबी (शीत ऋतु): गेहूँ, चना, सरसों।',
    definition:
      'Indian agriculture operates across three main cropping seasons: Kharif (sown with monsoon onset), Rabi (cool winter growing season), and Zaid (short summer season like watermelon).',
    definitionHi:
      'भारत में वर्षा में बोई जाने वाली फसलें खरीफ और सर्दी में बोई जाने वाली फसलें रबी कहलाती हैं। बीच के छोटे गर्मी के मौसम में जायद (तरबूज, खीरा) उगाई जाती हैं।',
    example: 'Remember: Wheat = Rabi · Rice/Paddy = Kharif.',
  },
  {
    id: 'c10sst-8',
    classLevel: 'class_10',
    deck: 'c10_sst',
    subject: 'Social Science',
    examTag: 'Class 10 Board',
    front: 'What are the 3 Sectors of the Indian Economy?',
    frontHi: 'भारतीय अर्थव्यवस्था के तीन प्रमुख क्षेत्रक कौन से हैं?',
    back: 'Primary (Agriculture), Secondary (Manufacturing), Tertiary (Services).',
    backHi: 'प्राथमिक (कृषि), द्वितीयक (उद्योग/निर्माण) और तृतीयक (सेवा क्षेत्र)।',
    definition:
      'Primary extracts natural resources; Secondary processes raw materials into finished goods; Tertiary provides supporting services like banking, transport, IT, and education.',
    definitionHi:
      'प्राथमिक क्षेत्र प्रकृति से संसाधन लेता है, द्वितीयक उनसे वस्तुएँ बनाता है और तृतीयक क्षेत्र सेवाएँ (बैंक, परिवहन, शिक्षा) प्रदान करता है।',
    example: 'Tertiary sector currently contributes the largest share to India’s GDP.',
  },
  {
    id: 'c10sst-9',
    classLevel: 'class_10',
    deck: 'c10_sst',
    subject: 'Social Science',
    examTag: 'Class 10 Board',
    front: 'What is Sustainable Development?',
    frontHi: 'सतत पोषणीय विकास (Sustainable Development) की परिभाषा दें।',
    back: 'Development meeting present needs without harming future generations’ ability to meet theirs.',
    backHi: 'पर्यावरण को नुकसान पहुँचाए बिना वर्तमान और भविष्य की पीढ़ियों का संतुलित विकास।',
    definition:
      'Balances economic growth with environmental protection and wise resource conservation so coal, clean water, soil, and forests remain healthy for future citizens.',
    definitionHi:
      'संसाधनों का ऐसा समझदारी भरा उपयोग जिससे आज की आवश्यकताएँ भी पूरी हों और आने वाली पीढ़ियों के लिए भी प्रकृति सुरक्षित रहे।',
    example: 'Using solar/wind energy and rainwater harvesting.',
  },
  {
    id: 'c10sst-10',
    classLevel: 'class_10',
    deck: 'c10_sst',
    subject: 'Social Science',
    examTag: 'Class 10 Board',
    front: 'Define GDP (Gross Domestic Product).',
    frontHi: 'सकल घरेलू उत्पाद (GDP) क्या होता है?',
    back: 'Total value of all FINAL goods and services produced inside a country in one year.',
    backHi: 'एक वर्ष में देश की सीमा के भीतर उत्पादित सभी अंतिम वस्तुओं और सेवाओं का कुल मूल्य।',
    definition:
      'Counts only final goods (avoiding double counting of intermediate materials like flour used inside bread) to measure the overall economic size and output of a nation.',
    definitionHi:
      'इसमें केवल अंतिम वस्तुएँ शामिल होती हैं ताकि दोहरी गणना न हो। यह किसी देश की अर्थव्यवस्था के आकार और विकास को मापने का प्रमुख पैमाना है।',
    example: 'GDP growth rate shows how fast production expanded compared to last year.',
  },

  // ============ EXTRA CLASS 10: ENGLISH (6) ============
  {
    id: 'c10e-5',
    classLevel: 'class_10',
    deck: 'c10_english',
    subject: 'English Grammar',
    examTag: 'Class 10 Board',
    front: 'Difference between "a / an" (Indefinite Articles)?',
    frontHi: '"a" और "an" के प्रयोग का सही नियम क्या है?',
    back: '"an" before vowel SOUND (a,e,i,o,u sound); "a" before consonant SOUND.',
    backHi: 'स्वर की ध्वनि (अ, आ, इ, उ, ए...) से पहले "an" और व्यंजन की ध्वनि से पहले "a"।',
    definition:
      'Choice depends on pronunciation sound—NOT merely the first written letter. Words starting with silent "h" take "an", while "yu" sound takes "a".',
    definitionHi:
      'नियम अक्षर पर नहीं बल्कि बोलने की ध्वनि (उच्चारण) पर लागू होता है। "honest" में h मौन है इसलिए "an honest man" होता है।',
    example: 'An MLA, an hour, an umbrella · A university, a European, a one-rupee note.',
  },
  {
    id: 'c10e-6',
    classLevel: 'class_10',
    deck: 'c10_english',
    subject: 'English Grammar',
    examTag: 'Class 10 Board',
    front: 'Rule for "Neither...nor" / "Either...or" subject-verb agreement?',
    frontHi: '"Neither...nor" और "Either...or" के साथ क्रिया (verb) कैसे चुनते हैं?',
    back: 'Verb agrees with the SUBJECT CLOSEST to it.',
    backHi: 'क्रिया हमेशा अपने सबसे नजदीक वाले कर्ता (Subject) के अनुसार लगती है।',
    definition:
      'When two subjects are joined by "either...or" or "neither...nor", examine only the noun/pronoun placed immediately after "or/nor" to pick singular or plural verb.',
    definitionHi:
      'जब दो कर्ता either...or या neither...nor से जुड़े हों, तो or/nor के ठीक बाद आने वाले कर्ता के वचन (एकवचन/बहुवचन) के अनुसार क्रिया लगाएं।',
    example: 'Neither the teacher nor the students WERE present.',
  },
  {
    id: 'c10e-7',
    classLevel: 'class_10',
    deck: 'c10_english',
    subject: 'English Grammar',
    examTag: 'Class 10 Board',
    front: 'Active → Passive rule for Simple Past Tense?',
    frontHi: 'Simple Past Tense का Passive Voice सूत्र क्या है?',
    back: 'Object + was / were + V³ + by + Subject.',
    backHi: 'कर्म + was/were + क्रिया का तीसरा रूप + by + कर्ता।',
    definition:
      'Past indefinite verbs (V² or did + V¹) shift to "was/were + past participle (V³)" in passive voice to keep the past-time meaning intact.',
    definitionHi:
      'Simple Past में कर्ता के स्थान पर कर्म आता है और एकवचन के साथ was तथा बहुवचन के साथ were + V³ लगता है।',
    example: 'Rohan broke the window → The window was broken by Rohan.',
  },
  {
    id: 'c10e-8',
    classLevel: 'class_10',
    deck: 'c10_english',
    subject: 'English Grammar',
    examTag: 'Class 10 Board',
    front: 'When do we use "whose" vs "who" in Relative Clauses?',
    frontHi: 'वाक्य जोड़ने में "who" और "whose" में क्या अंतर है?',
    back: '"who" = subject person (performing action). "whose" = shows ownership/possession.',
    backHi: '"who" व्यक्ति (जो/जिसने) के लिए और "whose" स्वामित्व (जिसका/जिसकी) के लिए।',
    definition:
      'Use "who" when a verb follows directly, and "whose" when a noun belonging to that person follows directly.',
    definitionHi:
      'यदि आगे क्रिया (verb) आए तो "who" और यदि संबंध दिखाते हुए संज्ञा (noun) आए तो "whose" प्रयोग करें।',
    example: 'The boy who won · The boy whose bag was lost.',
  },
  {
    id: 'c10e-9',
    classLevel: 'class_10',
    deck: 'c10_english',
    subject: 'English Grammar',
    examTag: 'Class 10 Board',
    front: 'Change: "If I were a bird, I ___ fly." (Type-2 Conditional)',
    frontHi: 'Type-2 काल्पनिक शर्त वाक्य (Conditional) का नियम क्या है?',
    back: 'If + Subject + were / V², Subject + would + V¹.',
    backHi: 'काल्पनिक इच्छा के लिए सभी कर्ताओं के साथ "were" और दूसरे भाग में "would + V¹"।',
    definition:
      'Used for imaginary or unlikely present/future situations. Grammatically, "were" is used with singular subjects like I/he/she in formal English.',
    definitionHi:
      'ऐसी कल्पना जो वर्तमान में संभव न हो (जैसे "यदि मैं पक्षी होता..."), उसमें हमेशा were और would + V¹ लगता है।',
    example: 'If I were rich, I would help every poor student.',
  },
  {
    id: 'c10e-10',
    classLevel: 'class_10',
    deck: 'c10_english',
    subject: 'English Grammar',
    examTag: 'Class 10 Board',
    front: 'Difference between "few", "a few", and "the few"?',
    frontHi: '"few", "a few" और "the few" में क्या अंतर है?',
    back: 'few = almost none (negative) · a few = some (positive) · the few = all that exist.',
    backHi: 'few = न के बराबर · a few = थोड़े (सकारात्मक) · the few = जो थोड़े बहुत हैं वे सब।',
    definition:
      'Used strictly before plural countable nouns (books, students, coins). Adding "a" turns the meaning from scarce/almost zero into a modest positive number.',
    definitionHi:
      'ये सभी गिनी जाने वाली बहुवचन संज्ञाओं के आगे लगते हैं। uncountable (पानी, दूध) के लिए little, a little, the little प्रयोग होता है।',
    example: 'A few students attended (some did). Few students attended (hardly any).',
  },

  // ============ EXTRA COMPETITIVE: GK & POLITY (12) ============
  {
    id: 'gk-11',
    classLevel: 'competitive',
    deck: 'gk_polity',
    subject: 'GK & Polity',
    examTag: 'UPSC · SSC',
    front: 'What is the minimum age for Lok Sabha, Rajya Sabha, and President?',
    frontHi: 'लोकसभा, राज्यसभा और राष्ट्रपति बनने की न्यूनतम आयु क्या है?',
    back: 'Lok Sabha: 25 yrs · Rajya Sabha: 30 yrs · President / Governor: 35 yrs.',
    backHi: 'लोकसभा: 25 वर्ष · राज्यसभा: 30 वर्ष · राष्ट्रपति/राज्यपाल: 35 वर्ष।',
    definition:
      'Constitutional eligibility ages ensure maturity matching legislative vs constitutional responsibilities. Panchayat election minimum age is 21 years; voting age is 18 years (61st Amendment).',
    definitionHi:
      'भारत में मतदान आयु 18 वर्ष (61वाँ संशोधन), पंचायत चुनाव 21 वर्ष, लोकसभा/विधानसभा 25 वर्ष, राज्यसभा 30 वर्ष और राष्ट्रपति/राज्यपाल 35 वर्ष है।',
    example: 'Prime Minister is usually from Lok Sabha (min 25) or Rajya Sabha (min 30).',
  },
  {
    id: 'gk-12',
    classLevel: 'competitive',
    deck: 'gk_polity',
    subject: 'GK & Polity',
    examTag: 'SSC · UPSC',
    front: 'Which Amendment added "Socialist, Secular, Integrity" to the Preamble?',
    frontHi: 'प्रस्तावना में "समाजवादी, पंथनिरपेक्ष, अखंडता" किस संशोधन से जोड़े गए?',
    back: '42nd Constitutional Amendment Act, 1976 (Mini-Constitution).',
    backHi: '42वाँ संविधान संशोधन अधिनियम, 1976 (इसे लघु संविधान भी कहते हैं)।',
    definition:
      'The Preamble has been amended ONLY ONCE in Indian history—by the 42nd Amendment during 1976—inserting Socialist, Secular, and Integrity.',
    definitionHi:
      'भारत के संविधान की प्रस्तावना में आज तक केवल एक बार संशोधन हुआ है (1976 में)।',
    example: 'Kesavananda Bharati case (1973) established the Basic Structure Doctrine.',
  },
  {
    id: 'gk-13',
    classLevel: 'competitive',
    deck: 'gk_polity',
    subject: 'GK & Polity',
    examTag: 'SSC · RRB',
    front: 'Which Articles cover the 3 Emergency Provisions of India?',
    frontHi: 'भारत के संविधान में 3 आपातकाल किस अनुच्छेद में हैं?',
    back: 'Article 352 (National) · Article 356 (President’s Rule) · Article 360 (Financial).',
    backHi: 'अनुच्छेद 352 (राष्ट्रीय), 356 (राष्ट्रपति शासन), 360 (वित्तीय आपातकाल)।',
    definition:
      'Emergency provisions allow the Union Government to safeguard national security, constitutional breakdown in states, or severe economic instability.',
    definitionHi:
      'भारत में राष्ट्रीय आपातकाल 3 बार लगा है, राष्ट्रपति शासन अनेक बार, जबकि वित्तीय आपातकाल (360) अभी तक एक बार भी नहीं लगा है।',
    example: 'Articles 20 & 21 can NEVER be suspended even during National Emergency.',
  },
  {
    id: 'gk-14',
    classLevel: 'competitive',
    deck: 'gk_polity',
    subject: 'GK & Polity',
    examTag: 'SSC · Banking',
    front: 'Who is the Chairman of NITI Aayog and when was it formed?',
    frontHi: 'नीति (NITI) आयोग की स्थापना कब हुई और इसके अध्यक्ष कौन होते हैं?',
    back: '1 January 2015 (replaced Planning Commission). Chairman: Prime Minister of India.',
    backHi: '1 जनवरी 2015 (योजना आयोग के स्थान पर)। अध्यक्ष: भारत के प्रधानमंत्री।',
    definition:
      'NITI stands for National Institution for Transforming India—the premier public policy think tank driving cooperative federalism across states.',
    definitionHi:
      'NITI का पूरा नाम नेशनल इंस्टीट्यूशन फॉर ट्रांसफॉर्मिंग इंडिया है। यह भारत सरकार का सर्वोच्च नीति-निर्माण थिंक टैंक है।',
    example: 'Planning Commission originally started in 1950.',
  },
  {
    id: 'gk-15',
    classLevel: 'competitive',
    deck: 'gk_polity',
    subject: 'GK & Polity',
    examTag: 'SSC · UPSC',
    front: 'Name the 4 Vedas in chronological order and the oldest Veda.',
    frontHi: 'चारों वेदों के नाम क्रम से लिखें तथा सबसे प्राचीन वेद बताएं।',
    back: 'Rigveda (oldest), Yajurveda, Samaveda (music), Atharvaveda (medicine/spells).',
    backHi: 'ऋग्वेद (सबसे प्राचीन), यजुर्वेद, सामवेद (संगीत), अथर्ववेद।',
    definition:
      'Rigveda contains 1028 hymns (suktas) divided into 10 Mandalas; the famous Gayatri Mantra appears in its 3rd Mandala.',
    definitionHi:
      'ऋग्वेद में 10 मंडल और 1028 सूक्त हैं। प्रसिद्ध गायत्री मंत्र ऋग्वेद के तीसरे मंडल से लिया गया है।',
    example: 'Satyameva Jayate comes from the Mundaka Upanishad.',
  },
  {
    id: 'gk-16',
    classLevel: 'competitive',
    deck: 'gk_polity',
    subject: 'GK & Polity',
    examTag: 'SSC · RRB',
    front: 'Tropic of Cancer passes through how many Indian states?',
    frontHi: 'कर्क रेखा (Tropic of Cancer) भारत के कितने राज्यों से गुजरती है?',
    back: '8 States: Gujarat, Rajasthan, MP, Chhattisgarh, Jharkhand, West Bengal, Tripura, Mizoram.',
    backHi: '8 राज्य (ट्रिक: मित्र पर गमछा झार)।',
    definition:
      'The Tropic of Cancer (23.5° N latitude) divides India almost into two equal climatic halves—tropical south and subtropical north.',
    definitionHi:
      '23.5° उत्तरी अक्षांश (कर्क रेखा) भारत को लगभग दो बराबर हिस्सों में बांटती है।',
    example: 'Ranchi (capital of Jharkhand) lies very close to the Tropic of Cancer.',
  },

  // ============ NEW COMPETITIVE DECK: GENERAL SCIENCE & GS (12) ============
  {
    id: 'gs-1',
    classLevel: 'competitive',
    deck: 'gk_science_gs',
    subject: 'General Science',
    examTag: 'SSC · RRB · NEET',
    front: 'Which Vitamin deficiency causes Scurvy, Rickets, and Night Blindness?',
    frontHi: 'स्कर्वी, रिकेट्स और रतौंधी किस विटामिन की कमी से होते हैं?',
    back: 'Scurvy: Vit C · Rickets: Vit D · Night Blindness: Vit A · Beriberi: Vit B₁.',
    backHi: 'स्कर्वी: विटामिन C · रिकेट्स: विटामिन D · रतौंधी: विटामिन A · बेरीबेरी: B₁।',
    definition:
      'Fat-soluble vitamins are A, D, E, K (stored in liver/fat). Water-soluble vitamins are B-complex and C (must be replenished daily in diet).',
    definitionHi:
      'वसा में घुलनशील विटामिन: A, D, E, K। जल में घुलनशील विटामिन: B और C।',
    example: 'Citrus fruits (amla, lemon, orange) are richest in Vitamin C.',
  },
  {
    id: 'gs-2',
    classLevel: 'competitive',
    deck: 'gk_science_gs',
    subject: 'General Science',
    examTag: 'SSC · RRB',
    front: 'Why is Mitochondria called the "Powerhouse of the Cell"?',
    frontHi: 'माइटोकॉन्ड्रिया को कोशिका का "ऊर्जा गृह" क्यों कहते हैं?',
    back: 'It produces ATP (Adenosine Triphosphate) energy via cellular respiration.',
    backHi: 'यह कोशिकीय श्वसन द्वारा ATP के रूप में ऊर्जा उत्पन्न करता है।',
    definition:
      'Double-membrane organelle containing its own circular DNA and ribosomes. It breaks down glucose derivatives inside the Krebs cycle to generate usable ATP fuel.',
    definitionHi:
      'माइटोकॉन्ड्रिया का अपना DNA होता है और यह ऑक्सीजन की मदद से भोजन से ATP ऊर्जा (ऊर्जा मुद्रा) बनाता है।',
    example: 'Muscle cells contain thousands of mitochondria for continuous movement.',
  },
  {
    id: 'gs-3',
    classLevel: 'competitive',
    deck: 'gk_science_gs',
    subject: 'General Science',
    examTag: 'SSC · RRB',
    front: 'Universal Donor and Universal Recipient Blood Groups?',
    frontHi: 'सर्वदाता (Universal Donor) और सर्वग्राही रक्त समूह कौन से हैं?',
    back: 'Donor: O negative (O−) · Recipient: AB positive (AB+).',
    backHi: 'सर्वदाता: O− (ओ नेगेटिव) · सर्वग्राही: AB+ (एबी पॉजिटिव)।',
    definition:
      'O− RBCs carry zero A, B, or Rh surface antigens, preventing immune rejection. AB+ plasma carries no anti-A, anti-B, or anti-Rh antibodies.',
    definitionHi:
      'O− रक्त में कोई एंटीजन नहीं होता इसलिए सबको दिया जा सकता है। AB+ में कोई एंटीबॉडी नहीं होती इसलिए सबसे लिया जा सकता है।',
    example: 'Blood groups were discovered by Karl Landsteiner (1900).',
  },
  {
    id: 'gs-4',
    classLevel: 'competitive',
    deck: 'gk_science_gs',
    subject: 'General Science',
    examTag: 'SSC · Railway',
    front: 'Chemical name of Common Salt, Laughing Gas & Bleaching Powder?',
    frontHi: 'साधारण नमक, हँसाने वाली गैस और ब्लीचिंग पाउडर के सूत्र लिखें।',
    back: 'Salt: NaCl · Laughing Gas: N₂O (Nitrous Oxide) · Bleaching Powder: CaOCl₂.',
    backHi: 'नमक: NaCl · लाफिंग गैस: N₂O · ब्लीचिंग पाउडर: CaOCl₂।',
    definition:
      'Everyday industrial chemical names are among the most frequently repeated factual questions in SSC CGL, CHSL, and Railway NTPC exams.',
    definitionHi:
      'प्रतियोगी परीक्षाओं में दैनिक रसायनों के सामान्य नाम और रासायनिक सूत्र बार-बार पूछे जाते हैं।',
    example: 'Vinegar = Acetic Acid (CH₃COOH) · Dry Ice = Solid CO₂.',
  },
  {
    id: 'gs-5',
    classLevel: 'competitive',
    deck: 'gk_science_gs',
    subject: 'General Science',
    examTag: 'SSC · Railway',
    front: 'Define Newton’s 3 Laws of Motion briefly.',
    frontHi: 'न्यूटन के गति के तीनों नियम संक्षेप में लिखें।',
    back: '1st: Inertia · 2nd: F = m·a (momentum rate) · 3rd: Equal & opposite action-reaction.',
    backHi: 'प्रथम: जड़त्व · द्वितीय: F = ma · तृतीय: क्रिया-प्रतिक्रिया बराबर व विपरीत।',
    definition:
      'The 1st law defines force/inertia; 2nd law measures force magnitude (F = dp/dt = ma); 3rd law states forces always occur in matched pairs on two different bodies.',
    definitionHi:
      'पहला नियम जड़त्व की परिभाषा देता है, दूसरा नियम बल का सूत्र (F = ma) देता है और तीसरा नियम बताता है कि हर क्रिया की बराबर विपरीत प्रतिक्रिया होती है।',
    example: 'Rocket propulsion works on Newton’s 3rd law & conservation of momentum.',
  },
  {
    id: 'gs-6',
    classLevel: 'competitive',
    deck: 'gk_science_gs',
    subject: 'General Science',
    examTag: 'SSC · RRB',
    front: 'Normal lifespan of RBC and WBC in human blood?',
    frontHi: 'मनुष्य में RBC और WBC का जीवनकाल कितना होता है?',
    back: 'RBC: ~120 days · WBC: ~2–5 days (some memory cells longer).',
    backHi: 'RBC: 120 दिन (कब्रिस्तान: प्लीहा/Spleen) · WBC: 2–5 दिन।',
    definition:
      'Red Blood Cells (Erythrocytes) carry oxygen via iron-rich Haemoglobin and are recycled in the spleen. White Blood Cells (Leucocytes) fight infections.',
    definitionHi:
      'लाल रक्त कणिकाएँ हीमोग्लोबिन की मदद से ऑक्सीजन ढोती हैं और प्लीहा (Spleen) में नष्ट होती हैं। श्वेत कणिकाएँ रोगों से रक्षा करती हैं।',
    example: 'Platelets help blood clot during cuts and injuries.',
  },
  {
    id: 'gs-7',
    classLevel: 'competitive',
    deck: 'gk_science_gs',
    subject: 'General Science',
    examTag: 'SSC · UPSC',
    front: 'Hardest natural substance & best conductor of electricity?',
    frontHi: 'प्रकृति का सबसे कठोर पदार्थ और विद्युत का सर्वोत्तम चालक कौन है?',
    back: 'Hardest: Diamond (allotrope of Carbon). Best conductor: Silver (Ag).',
    backHi: 'सबसे कठोर: हीरा (कार्बन का अपरूप)। सर्वोत्तम चालक: चाँदी (Ag)।',
    definition:
      'Diamond forms a rigid 3D tetrahedral carbon crystal making it ultra-hard and non-conducting, whereas Graphite conducts electricity due to free π-electrons.',
    definitionHi:
      'हीरे में हर कार्बन चार अन्य कार्बन से मजबूती से जुड़ा होता है इसलिए वह सबसे कठोर है। चाँदी की प्रतिरोधकता सबसे कम होने के कारण वह सर्वश्रेष्ठ चालक है।',
    example: 'Mercury (Hg) is the only metal liquid at room temperature.',
  },
  {
    id: 'gs-8',
    classLevel: 'competitive',
    deck: 'gk_science_gs',
    subject: 'General Science',
    examTag: 'SSC · Banking · RRB',
    front: 'SI Unit of Pressure, Frequency, Sound Loudness & Work?',
    frontHi: 'दाब, आवृत्ति, ध्वनि की तीव्रता और कार्य के मात्रक बताएं।',
    back: 'Pressure: Pascal (Pa) · Frequency: Hertz (Hz) · Sound: Decibel (dB) · Work: Joule (J).',
    backHi: 'दाब: पास्कल · आवृत्ति: हर्ट्ज · ध्वनि: डेसीबल (dB) · कार्य: जूल।',
    definition:
      'Matching physical quantities to their SI units ensures quick accurate scoring across physics, railway, and defense examinations.',
    definitionHi:
      'विभिन्न भौतिक राशियों के मानक SI मात्रक याद रखना परीक्षा में सीधे अंक दिलाता है।',
    example: 'Human ear safely hears frequencies from 20 Hz to 20,000 Hz.',
  },
  {
    id: 'gs-9',
    classLevel: 'competitive',
    deck: 'gk_science_gs',
    subject: 'General Science',
    examTag: 'SSC · UPSC',
    front: 'Which gas is used in fire extinguishers and which causes acid rain?',
    frontHi: 'अग्निशामक में कौन सी गैस काम आती है और अम्लीय वर्षा किन गैसों से होती है?',
    back: 'Extinguisher: CO₂ · Acid rain: SO₂ and NO₂.',
    backHi: 'अग्निशामक: CO₂ · अम्लीय वर्षा: सल्फर डाइऑक्साइड (SO₂) व नाइट्रोजन ऑक्साइड (NO₂)।',
    definition:
      'CO₂ is denser than air and cuts off oxygen supply to smother flames. SO₂ and NO₂ react with rainwater to form weak sulfuric and nitric acids.',
    definitionHi:
      'CO₂ आग तक ऑक्सीजन पहुँचने से रोककर उसे बुझा देती है। उद्योगों/वाहनों से निकली SO₂ और NO₂ वर्षा के जल से मिलकर अम्लीय वर्षा करती हैं।',
    example: 'Acid rain damages marble monuments like the Taj Mahal (stone cancer).',
  },
  {
    id: 'gs-10',
    classLevel: 'competitive',
    deck: 'gk_science_gs',
    subject: 'General Science',
    examTag: 'SSC · RRB',
    front: 'What is the Master Gland of the human endocrine system?',
    frontHi: 'मानव शरीर की "मास्टर ग्रंथि" किसे कहते हैं?',
    back: 'Pituitary Gland (पीयूष ग्रंथि) — located at the base of the brain.',
    backHi: 'पीयूष ग्रंथि (Pituitary Gland) — मस्तिष्क के आधार में स्थित।',
    definition:
      'Though pea-sized, the pituitary gland secretes hormones (GH, TSH, LH, FSH) that regulate nearly every other endocrine gland in the body.',
    definitionHi:
      'यह मटर के दाने जैसी छोटी ग्रंथि है लेकिन यह अन्य सभी अंतःस्रावी ग्रंथियों के कामकाज को नियंत्रित करती है, इसलिए इसे मास्टर ग्रंथि कहते हैं।',
    example: 'Controlled directly by the Hypothalamus.',
  },
  {
    id: 'gs-11',
    classLevel: 'competitive',
    deck: 'gk_science_gs',
    subject: 'General Science',
    examTag: 'SSC · RRB',
    front: 'Why does the sky appear blue during the day?',
    frontHi: 'दिन के समय आकाश नीला क्यों दिखाई देता है?',
    back: 'Scattering of sunlight (Rayleigh scattering) — shorter blue wavelength scatters most.',
    backHi: 'प्रकाश के प्रकीर्णन (Scattering) के कारण — नीला रंग सबसे अधिक फैलता है।',
    definition:
      'Fine atmospheric gas molecules scatter shorter wavelengths (blue/violet) roughly 16 times more strongly than longer red wavelengths, coloring the daytime sky blue.',
    definitionHi:
      'वायुमंडल के सूक्ष्म कण कम तरंगदैर्ध्य वाले नीले प्रकाश को अधिक फैलाते हैं, इसलिए आकाश नीला दिखता है। अंतरिक्ष में वायुमंडल न होने से आकाश काला दिखता है।',
    example: 'Danger signals are red because red scatters the least and travels farthest.',
  },
  {
    id: 'gs-12',
    classLevel: 'competitive',
    deck: 'gk_science_gs',
    subject: 'General Science',
    examTag: 'SSC · Railway',
    front: 'What is the formula of Ohm’s Law and SI unit of Resistivity?',
    frontHi: 'ओम का नियम सूत्र और प्रतिरोधकता का SI मात्रक क्या है?',
    back: 'V = I · R · Resistivity (ρ) SI unit: Ohm-meter (Ω·m).',
    backHi: 'V = IR · प्रतिरोधकता (ρ) का मात्रक: ओम-मीटर (Ω·m)।',
    definition:
      'Resistance depends on wire length and thickness (R = ρL/A), while resistivity ρ is an intrinsic property of the material and temperature only.',
    definitionHi:
      'प्रतिरोध तार की लंबाई व मोटाई पर निर्भर करता है, जबकि प्रतिरोधकता केवल पदार्थ की प्रकृति और ताप पर निर्भर करती है।',
    example: 'Nichrome has high resistivity, making it ideal for heater coils.',
  },
];
