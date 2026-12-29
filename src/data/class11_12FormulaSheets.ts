export type FormulaSheetSubject = 'Physics' | 'Chemistry' | 'Mathematics';

export interface FormulaRow {
  name: string;
  formula: string;
  note?: string;
}

export interface FormulaSheetSection {
  heading: string;
  points?: string[];
  formulas?: FormulaRow[];
}

export interface FormulaRevisionSheet {
  id: string;
  classLabel: string;
  chapterLabel: string;
  subject: FormulaSheetSubject;
  subjectHi: string;
  title: string;
  titleHi: string;
  coreIdeaHi: string;
  keyTerms: string[];
  sections: FormulaSheetSection[];
  importantFacts: string[];
  mostAskedQuestions: string[];
  goldenLineHi: string;
}

/**
 * 18 Unique Verified Class 11–12 Physics, Chemistry & Mathematics
 * 1-Page Revision Sheets & Formula Charts (stored permanently in system).
 * Includes textbook-verified formulas (typos from source images corrected).
 */
export const CLASS_11_12_FORMULA_SHEETS: FormulaRevisionSheet[] = [
  // =========================================================================
  // PHYSICS (6 SHEETS)
  // =========================================================================
  {
    id: 'phy_12_ch1_electrostatics',
    classLabel: 'Class 12',
    chapterLabel: 'Chapter 1',
    subject: 'Physics',
    subjectHi: 'भौतिक विज्ञान',
    title: 'Electric Charges and Fields',
    titleHi: 'विद्युत आवेश और क्षेत्र',
    coreIdeaHi:
      'पदार्थ में विद्युत आवेश दो प्रकार का होता है — धनात्मक (+) और ऋणात्मक (−)। समान आवेश प्रतिकर्षित और असमान आवेश आकर्षित करते हैं तथा अपने चारों ओर विद्युत क्षेत्र उत्पन्न करते हैं।',
    keyTerms: [
      'Test Charge (परीक्षण आवेश)',
      'Source Charge (स्रोत आवेश)',
      'Electric Field (E)',
      'Permittivity ε₀ = 8.854 × 10⁻¹² C² N⁻¹ m⁻²',
      'Coulomb Constant k = 9 × 10⁹ N m² C⁻²',
      'e = 1.6 × 10⁻¹⁹ C, mₑ = 9.11 × 10⁻³¹ kg',
    ],
    sections: [
      {
        heading: "1. Coulomb's Law, Superposition & Electric Field",
        formulas: [
          { name: "Coulomb's Law (कूलॉम नियम)", formula: 'F = (1 / 4πε₀) · (q₁q₂ / r²) r̂', note: 'q₁q₂ > 0: प्रतिकर्षण | q₁q₂ < 0: आकर्षण' },
          { name: 'Superposition Principle', formula: 'F_net = F₁ + F₂ + F₃ + ...', note: 'सभी बलों का सदिश योग' },
          { name: 'Electric Field (विद्युत क्षेत्र)', formula: 'E = F / q₀', note: 'SI मात्रक: N/C या V/m' },
          { name: 'Point Charge Field', formula: 'E = (1 / 4πε₀) · (q / r²) r̂', note: '+q के लिए बाहर, −q के लिए अंदर' },
        ],
      },
      {
        heading: "2. Electric Field Lines, Flux & Gauss's Law",
        points: [
          'विद्युत क्षेत्र रेखाएँ +q से निकलती हैं और −q पर समाप्त होती हैं।',
          'ये रेखाएँ कभी एक-दूसरे को नहीं काटतीं और बंद लूप नहीं बनातीं।',
          'रेखाओं की सघनता विद्युत क्षेत्र की तीव्रता दर्शाती है।',
        ],
        formulas: [
          { name: 'Electric Flux (विद्युत फ्लक्स)', formula: 'Φ = E · A = E A cos θ', note: 'SI मात्रक: N m²/C' },
          { name: "Gauss's Law (गॉस का नियम)", formula: '∮ E · dA = q_encl / ε₀', note: 'बंद पृष्ठ के भीतर कुल आवेश / ε₀' },
          { name: 'Quantization of Charge', formula: 'q = ± n e', note: 'n = 0, 1, 2, ...' },
        ],
      },
    ],
    importantFacts: [
      'आवेश संरक्षित होता है (न तो बनाया जा सकता है, न नष्ट)।',
      'आवेश क्वांटाइज्ड (Quantized) होता है: q = ne।',
      'बंद पृष्ठ में आवेश होने पर ही नेट फ्लक्स शून्येतर होता है।',
    ],
    mostAskedQuestions: [
      'कूलॉम का नियम लिखिए और समझाइए।',
      'विद्युत क्षेत्र रेखाओं के गुण लिखिए।',
      'गॉस के नियम को लिखिए और इसके अनुप्रयोग बताइए।',
    ],
    goldenLineHi: 'आवेशों के बीच बल और उनके चारों ओर क्षेत्र — यही प्रकृति का अदृश्य विज्ञान है।',
  },
  {
    id: 'phy_12_ch2_potential_capacitance',
    classLabel: 'Class 12',
    chapterLabel: 'Chapter 2',
    subject: 'Physics',
    subjectHi: 'भौतिक विज्ञान',
    title: 'Electrostatic Potential and Capacitance',
    titleHi: 'स्थिर वैद्युत विभव और धारिता',
    coreIdeaHi:
      'एकांक धन आवेश को अनन्त से विद्युत क्षेत्र के किसी बिंदु तक लाने में किया गया कार्य विद्युत विभव कहलाता है। संधारित्र आवेश व विद्युत ऊर्जा संचित करने की युक्ति है।',
    keyTerms: [
      'Electric Potential (V — Volt = J/C)',
      'Potential Difference (V_AB)',
      'Capacitance (C — Farad = C/V)',
      'Dielectric Constant (K ≥ 1)',
    ],
    sections: [
      {
        heading: '1. Electric Potential (विद्युत विभव)',
        formulas: [
          { name: 'Potential Definition', formula: 'V = W / q₀', note: 'अदिश राशि | SI मात्रक: Volt (J/C)' },
          { name: 'Point Charge Potential', formula: 'V = (1 / 4πε₀) · (q / r)', note: 'V_∞ = 0 माना जाता है' },
          { name: 'System of Charges', formula: 'V = V₁ + V₂ + V₃ + ...', note: 'बीजगणितीय योग' },
          { name: 'Potential Difference', formula: 'V_AB = V_A − V_B' },
          { name: 'Relation between E & V', formula: 'E = − dV / dr', note: 'एकसमान क्षेत्र में E = V / d' },
        ],
      },
      {
        heading: '2. Capacitor & Energy Stored (संधारित्र)',
        formulas: [
          { name: 'Capacitance (धारिता)', formula: 'C = Q / V', note: '1 F = 1 C / 1 V | केवल ज्यामिति व माध्यम पर निर्भर' },
          { name: 'Parallel Plate Capacitor', formula: 'C = ε₀ A / d', note: 'A = क्षेत्रफल, d = प्लेटों की दूरी' },
          { name: 'Effect of Dielectric', formula: "C' = K C = K ε₀ A / d", note: 'K = परावैद्युतांक (K ≥ 1)' },
          { name: 'Energy Stored in Capacitor', formula: 'U = ½ CV² = ½ QV = Q² / (2C)', note: 'SI मात्रक: Joule (J)' },
        ],
      },
    ],
    importantFacts: [
      'चालक के अंदर विद्युत क्षेत्र E = 0 तथा विभव सर्वत्र समान होता है।',
      'किसी बिंदु पर विभव पथ (मार्ग) पर निर्भर नहीं करता।',
      'परावैद्युत रखने पर समांतर प्लेट संधारित्र की धारिता K गुना हो जाती है।',
    ],
    mostAskedQuestions: [
      'विभव और विभवांतर में अंतर बताइए।',
      'बिंदु आवेश के कारण विद्युत विभव का सूत्र व्युत्पन्न कीजिए।',
      'समांतर प्लेट संधारित्र की धारिता और संग्रहित ऊर्जा का व्यंजक लिखिए।',
    ],
    goldenLineHi: 'विभव ऊर्जा प्रति इकाई आवेश है और धारिता आवेश संचित करने की क्षमता है।',
  },
  {
    id: 'phy_12_ch3_current_electricity',
    classLabel: 'Class 12',
    chapterLabel: 'Chapter 3',
    subject: 'Physics',
    subjectHi: 'भौतिक विज्ञान',
    title: 'Current Electricity',
    titleHi: 'धारा विद्युत',
    coreIdeaHi:
      'किसी चालक के अनुप्रस्थ काट से प्रति सेकंड प्रवाहित आवेश की मात्रा विद्युत धारा कहलाती है। धारा के कारण विद्युत ऊर्जा का स्थानांतरण होता है।',
    keyTerms: [
      'Current (I — Ampere = C/s)',
      'Resistance (R — Ohm Ω)',
      'Resistivity (ρ — Ω·m)',
      'EMF (ε — Volt)',
      'Terminal Voltage (V = ε − Ir)',
    ],
    sections: [
      {
        heading: "1. Current, Ohm's Law, Resistance & Resistivity",
        formulas: [
          { name: 'Electric Current', formula: 'I = dQ / dt = Q / t', note: 'SI: Ampere (A) = 1 C/s | अदिश राशि' },
          { name: "Ohm's Law", formula: 'V = I R', note: 'नियत ताप पर V ∝ I (सीधी रेखा V–I ग्राफ)' },
          { name: 'Resistance', formula: 'R = V / I = ρ L / A', note: 'SI: Ohm (Ω)' },
          { name: 'Temperature Dependence', formula: 'R_t = R₀ [1 + α(t − t₀)]', note: 'α = प्रतिरोध ताप गुणांक' },
          { name: 'Resistivity', formula: 'ρ = R A / L', note: 'SI: Ω·m' },
        ],
      },
      {
        heading: "2. EMF, Resistor Combinations, Kirchhoff's Laws & Power",
        formulas: [
          { name: 'EMF & Terminal Voltage', formula: 'ε = W / q  |  V = ε − I r', note: 'r = आंतरिक प्रतिरोध' },
          { name: 'Series Combination', formula: 'R_s = R₁ + R₂ + R₃ + ...', note: 'धारा I समान, विभव V विभाजित' },
          { name: 'Parallel Combination', formula: '1/R_p = 1/R₁ + 1/R₂ + 1/R₃ + ...', note: 'विभव V समान, धारा I विभाजित' },
          { name: 'KCL (Kirchhoff Current Law)', formula: 'Σ I_in = Σ I_out', note: 'आवेश संरक्षण पर आधारित' },
          { name: 'KVL (Kirchhoff Voltage Law)', formula: 'Σ V_rises = Σ V_drops', note: 'ऊर्जा संरक्षण पर आधारित' },
          { name: 'Electric Power', formula: 'P = V I = I² R = V² / R', note: 'SI: Watt (J/s)' },
        ],
      },
    ],
    importantFacts: [
      'धारा की परंपरागत दिशा धनात्मक (+) से ऋणात्मक (−) की ओर होती है।',
      'ओमिक चालकों के लिए V–I ग्राफ मूल बिंदु से गुजरने वाली सीधी रेखा है।',
      'KCL आवेश संरक्षण और KVL ऊर्जा संरक्षण का पालन करता है।',
    ],
    mostAskedQuestions: [
      'ओम का नियम लिखिए तथा V–I ग्राफ बनाइए।',
      'श्रेणीक्रम व समांतर क्रम में तुल्य प्रतिरोध ज्ञात कीजिए।',
      'किरचॉफ के दोनों नियम (KCL व KVL) लिखिए।',
    ],
    goldenLineHi: 'धारा, विभवांतर और प्रतिरोध के बीच संबंध समझना ही धारा विद्युत को समझने की कुंजी है।',
  },
  {
    id: 'phy_12_ch4_moving_charges_magnetism',
    classLabel: 'Class 12',
    chapterLabel: 'Chapter 4',
    subject: 'Physics',
    subjectHi: 'भौतिक विज्ञान',
    title: 'Moving Charges and Magnetism',
    titleHi: 'गतिमान आवेश और चुंबकत्व',
    coreIdeaHi:
      'गतिमान आवेश या विद्युत धारा अपने चारों ओर चुंबकीय क्षेत्र उत्पन्न करती है। चुंबकीय बल सदैव आवेश के वेग और चुंबकीय क्षेत्र दोनों के लंबवत कार्य करता है।',
    keyTerms: [
      'Magnetic Field B (Tesla = Wb/m² = N/A·m)',
      'Magnetic Flux Φ (Weber)',
      'μ₀ = 4π × 10⁻⁷ T·m/A',
      'Lorentz Force',
      'Biot–Savart Law',
      "Ampere's Circuital Law",
    ],
    sections: [
      {
        heading: "1. Lorentz Force, Biot–Savart Law & Ampere's Law",
        formulas: [
          { name: 'Magnetic Field Definition', formula: 'B = F / (q v sin θ)', note: '1 T = 1 N / (1 A·m)' },
          { name: 'Magnetic Lorentz Force', formula: 'F = q (v × B)', note: 'v ⊥ B ⇒ F_max = qvB | v ∥ B ⇒ F = 0' },
          { name: 'Biot–Savart Law', formula: 'dB = (μ₀ / 4π) · (I dl × r̂) / r²' },
          { name: 'Long Straight Wire', formula: 'B = μ₀ I / (2π r)', note: 'दाहिने हाथ के अंगूठे के नियम से दिशा' },
          { name: 'Center of Circular Loop', formula: 'B = μ₀ N I / (2 R)', note: 'N = फेरों की संख्या' },
          { name: 'Inside Long Solenoid', formula: 'B = μ₀ n I', note: 'n = प्रति इकाई लंबाई फेरों की संख्या' },
          { name: "Ampere's Circuital Law", formula: '∮ B · dl = μ₀ I_enc' },
        ],
      },
      {
        heading: '2. Magnetic Materials Quick Table',
        points: [
          'प्रतिचुंबकीय (Diamagnetic): χ < 0, μ_r < 1 — Bi, Cu, Ag, H₂O, Benzene',
          'अनुचुंबकीय (Paramagnetic): χ > 0 (बहुत छोटा), μ_r > 1 — Al, Pt, O₂, Mn, Mg',
          'लौहचुंबकीय (Ferromagnetic): χ >> 1, μ_r >> 1 — Fe, Co, Ni, Gd',
        ],
      },
    ],
    importantFacts: [
      'चुंबकीय क्षेत्र रेखाएँ सदैव बंद वक्र बनाती हैं।',
      'फ्लेमिंग बाएँ हाथ नियम (चालक/बल) और दाएँ हाथ अंगूठा नियम (धारा से B की दिशा)।',
    ],
    mostAskedQuestions: [
      'लॉरेंज बल का सूत्र व दिशा नियम लिखिए।',
      'बायो–सेवर्ट नियम तथा ऐम्पियर का परिपथीय नियम लिखिए।',
      'सोलैनॉइड के भीतर चुंबकीय क्षेत्र का व्यंजक लिखिए।',
    ],
    goldenLineHi: 'गतिमान आवेशों से ही चुंबकत्व की उत्पत्ति होती है।',
  },
  {
    id: 'phy_12_ch5_magnetism_matter',
    classLabel: 'Class 12',
    chapterLabel: 'Chapter 5',
    subject: 'Physics',
    subjectHi: 'भौतिक विज्ञान',
    title: 'Magnetism and Matter',
    titleHi: 'चुंबकत्व एवं द्रव्य',
    coreIdeaHi:
      'प्रत्येक परमाणु में इलेक्ट्रॉनों की कक्षीय व स्पिन गति के कारण सूक्ष्म चुंबकीय द्विध्रुव होता है; इन्हीं के व्यवहार से पदार्थ के चुंबकीय गुण निर्धारित होते हैं।',
    keyTerms: [
      'Magnetic Dipole Moment μ (A·m²)',
      'Magnetic Susceptibility χ (विमाहीन)',
      'Relative Permeability μ_r (विमाहीन)',
      'Hysteresis (Retentivity B_r, Coercivity H_c)',
    ],
    sections: [
      {
        heading: '1. Fundamental Relations & Classification',
        formulas: [
          { name: 'Magnetic Dipole Moment', formula: 'μ = I A', note: 'SI: A·m²' },
          { name: 'Magnetic Susceptibility', formula: 'χ = M / H', note: 'विमाहीन राशि' },
          { name: 'Relative Permeability', formula: 'μ_r = μ / μ₀ = 1 + χ' },
          { name: 'Relation between B, H & M', formula: 'B = μ₀ (H + M) = μ H', note: 'μ = μ₀ μ_r' },
        ],
      },
      {
        heading: '2. Five Types of Magnetic Materials',
        points: [
          'डायमैग्नेटिक: χ < 0, μ_r < 1 — विपरीत दुर्बल चुंबकन (Bi, Cu, Au, H₂O)।',
          'पैरामैग्नेटिक: χ > 0 (छोटा), μ_r > 1 — क्षेत्र दिशा में दुर्बल (Al, O₂, Pt)।',
          'फेरोमैग्नेटिक: χ >> 1, μ_r >> 1 — प्रबल चुंबकन, हिस्टेरेसिस दर्शाते हैं (Fe, Co, Ni)।',
          'एंटीफेरोमैग्नेटिक: समान व विपरीत द्विध्रुव, नेट M = 0 (MnO, NiO, Cr₂O₃)।',
          'फेरीमैग्नेटिक: असमान व विपरीत द्विध्रुव, नेट M ≠ 0 (Fe₃O₄ मैग्नेटाइट)।',
        ],
      },
    ],
    importantFacts: [
      'हिस्टेरेसिस लूप केवल फेरोमैग्नेटिक पदार्थों का गुण है (ट्रांसफार्मर कोर व मोटर में महत्वपूर्ण)।',
      'B_r = अवशिष्ट चुंबकन (Retentivity) तथा H_c = निग्राहिता (Coercivity)।',
    ],
    mostAskedQuestions: [
      'डाय, पैरा व फेरोमैग्नेटिक पदार्थों की तुलना कीजिए।',
      'B, H और M के बीच संबंध स्थापित कीजिए।',
      'चुंबकीय सुग्राहिता (χ) व आपेक्षिक पारगम्यता (μ_r) को परिभाषित कीजिए।',
    ],
    goldenLineHi: 'पदार्थों के चुंबकीय गुण उनके सूक्ष्म द्विध्रुवों के व्यवहार से निर्धारित होते हैं।',
  },
  {
    id: 'phy_electricity_formulas_examples',
    classLabel: 'Class 10–12',
    chapterLabel: 'Quick Sheet',
    subject: 'Physics',
    subjectHi: 'भौतिक विज्ञान',
    title: '10 Electricity Formulas with Solved Examples',
    titleHi: 'विद्युत में प्रयोग होने वाले 10 प्रमुख सूत्र (हल सहित)',
    coreIdeaHi:
      'बोर्ड परीक्षा और न्यूमेरिकल हल करने के लिए विद्युत के 10 सबसे अधिक उपयोगी सूत्र तथा उनके सीधे हल किए गए उदाहरण।',
    keyTerms: ['Ohm Law', 'Electric Power', 'kWh Energy', 'AC Power Factor', 'Transformer Ratio'],
    sections: [
      {
        heading: 'All 10 Core Formulas & Worked Examples',
        formulas: [
          { name: '1. ओम का नियम', formula: 'V = I R', note: 'उदा: R=10Ω, I=2A ⇒ V = 20 V' },
          { name: '2. विद्युत शक्ति', formula: 'P = V I', note: 'उदा: V=220V, I=5A ⇒ P = 1100 W' },
          { name: '3. प्रतिरोध द्वारा शक्ति', formula: 'P = I² R', note: 'उदा: I=3A, R=4Ω ⇒ P = 36 W' },
          { name: '4. वोल्टेज द्वारा शक्ति', formula: 'P = V² / R', note: 'उदा: V=12V, R=6Ω ⇒ P = 24 W' },
          { name: '5. विद्युत ऊर्जा', formula: 'E = P × t', note: 'उदा: P=1000W, t=2hr ⇒ E = 2 kWh' },
          { name: '6. धारा का सूत्र', formula: 'I = Q / t', note: 'उदा: Q=10C, t=2s ⇒ I = 5 A' },
          { name: '7. प्रतिरोध (लंबाई/क्षेत्रफल)', formula: 'R = ρ L / A', note: 'उदा: ρ=1.68×10⁻⁸ Ω·m, L=2m, A=1mm² ⇒ 0.0336 Ω' },
          { name: '8. AC शक्ति सूत्र', formula: 'P = V I cos φ', note: 'उदा: V=220V, I=10A, cosφ=0.8 ⇒ P = 1760 W' },
          { name: '9. आवृत्ति सूत्र', formula: 'f = 1 / T', note: 'उदा: T=0.02s ⇒ f = 50 Hz' },
          { name: '10. ट्रांसफार्मर अनुपात', formula: 'V₁ / V₂ = N₁ / N₂', note: 'उदा: N₁=1000, N₂=100 ⇒ अनुपात = 10:1' },
        ],
      },
    ],
    importantFacts: [
      '1 kWh (1 यूनिट) = 3.6 × 10⁶ Joule।',
      'भारत में घरेलू AC आवृत्ति 50 Hz और RMS वोल्टेज 220 V होता है।',
    ],
    mostAskedQuestions: [
      'विद्युत शक्ति व ऊर्जा पर आधारित आंकिक प्रश्न।',
      'ट्रांसफार्मर के फेरों व वोल्टेज अनुपात के प्रश्न।',
    ],
    goldenLineHi: 'सही सूत्र + सही मात्रक (Unit) = न्यूमेरिकल में पूरे अंक।',
  },

  // =========================================================================
  // CHEMISTRY (3 SHEETS)
  // =========================================================================
  {
    id: 'chem_11_ch1_mole_concept',
    classLabel: 'Class 11',
    chapterLabel: 'Chapter 1',
    subject: 'Chemistry',
    subjectHi: 'रसायन विज्ञान',
    title: 'Mole Concept (Stoichiometry)',
    titleHi: 'मोल संकल्पना (रासायनिक मात्राओं का आधार)',
    coreIdeaHi:
      'मोल किसी पदार्थ की वह मात्रा है जिसमें 6.022 × 10²³ कण (परमाणु, अणु या आयन) होते हैं। इसे एवोगाड्रो संख्या (N_A) कहते हैं।',
    keyTerms: [
      'N_A = 6.022 × 10²³ mol⁻¹',
      'STP Molar Volume = 22.4 L mol⁻¹ (0°C, 1 atm)',
      'R = 0.0821 L·atm·K⁻¹·mol⁻¹',
      'k_B = 1.38 × 10⁻²³ J·K⁻¹',
      'Faraday F = 96485 C·mol⁻¹',
    ],
    sections: [
      {
        heading: '1. Calculating Moles (n)',
        formulas: [
          { name: 'From Mass (द्रव्यमान से)', formula: 'n = Mass / Molar Mass (M)' },
          { name: 'From Particles (कणों से)', formula: 'n = N / N_A', note: 'N_A = 6.022 × 10²³' },
          { name: 'From Gas Vol at STP', formula: 'n = V(L) / 22.4', note: 'STP: T = 273 K, P = 1 atm' },
          { name: 'Ideal Gas Law', formula: 'P V = n R T' },
        ],
      },
      {
        heading: '2. Composition, Formulas & Limiting Reagent',
        formulas: [
          { name: '% Composition', formula: '% = (तत्व का द्रव्यमान / यौगिक का कुल द्रव्यमान) × 100' },
          { name: 'Molecular Formula', formula: '(Empirical Formula)_n', note: 'n = आणविक द्रव्यमान / मूलानुपाती सूत्र द्रव्यमान' },
          { name: '% Purity / Yield', formula: '% = (वास्तविक प्राप्त द्रव्यमान / सैद्धांतिक द्रव्यमान) × 100' },
        ],
        points: [
          'सीमित अभिकारक (Limiting Reagent): जो अभिकारक पहले पूर्णतः समाप्त होता है, वही उत्पाद की अधिकतम मात्रा तय करता है।',
          'इकाई रूपांतरण: 1 mL = 1 cm³, 1 L = 1000 mL, 1 mmol = 10⁻³ mol, 1 μmol = 10⁻⁶ mol, 1 nmol = 10⁻⁹ mol।',
        ],
      },
    ],
    importantFacts: [
      'परमाणु द्रव्यमान (u) और मोलर द्रव्यमान (g/mol) का संख्यात्मक मान समान होता है।',
      '1 मोल He या 1 मोल N₂ — STP पर दोनों का आयतन 22.4 L होता है।',
    ],
    mostAskedQuestions: [
      'मोल, मोलर द्रव्यमान व एवोगाड्रो संख्या के सूत्र।',
      'मूलानुपाती व आणविक सूत्र तथा सीमांत अभिकारक पर न्यूमेरिकल।',
    ],
    goldenLineHi: 'मोल संकल्पना रासायनिक गणनाओं की नींव है — इसे मजबूत बनाओ, सफलता पाओ।',
  },
  {
    id: 'chem_12_ch1_solutions_notes',
    classLabel: 'Class 12',
    chapterLabel: 'Chapter 1 (Notes)',
    subject: 'Chemistry',
    subjectHi: 'रसायन विज्ञान',
    title: 'Solutions — Complete 4-Page Handwritten Notes',
    titleHi: 'विलयन — संपूर्ण 4-पृष्ठीय रिवीज़न नोट्स',
    coreIdeaHi:
      'दो या दो से अधिक पदार्थों का समांग मिश्रण विलयन कहलाता है। कम मात्रा वाला घटक विलेय (Solute) और अधिक मात्रा वाला विलायक (Solvent) होता है। भौतिक अवस्था के आधार पर विलयन के 9 प्रकार होते हैं।',
    keyTerms: [
      'Solute & Solvent',
      '9 Types of Solutions',
      "Henry's Law",
      "Raoult's Law",
      'Ideal vs Non-Ideal (+ve / −ve Deviation)',
      'Osmosis (Hypertonic / Hypotonic / Isotonic)',
    ],
    sections: [
      {
        heading: "1. Henry's Law, Raoult's Law & Deviation",
        formulas: [
          { name: "Henry's Law", formula: 'p = K_H · x', note: 'अनुप्रयोग: कोल्ड ड्रिंक (CO₂), स्कूबा डाइविंग | सीमा: कम दाब, उच्च ताप नहीं, अभिक्रिया नहीं' },
          { name: "Raoult's Law", formula: 'P_A = P_A° · X_A  |  P_total = P_A + P_B = P_A°X_A + P_B°X_B' },
        ],
        points: [
          'आदर्श विलयन (Ideal): राउल्ट नियम का पालन, ΔH_mix = 0, ΔV_mix = 0, A–B = A–A या B–B (उदा: बेंजीन + टॉल्यूईन, हेप्टेन + ऑक्टेन)।',
          'अनादर्श धनात्मक विचलन (+ve): A–B < A–A, B–B (वाष्प दाब अधिक, ΔH_mix > 0, ΔV_mix > 0)।',
          'अनादर्श ऋणात्मक विचलन (−ve): A–B > A–A, B–B (वाष्प दाब कम, ΔH_mix < 0, ΔV_mix < 0, उदा: एसिटोन + क्लोरोफॉर्म)।',
        ],
      },
      {
        heading: "2. Colligative Properties, Osmosis & Van't Hoff Factor (i)",
        points: [
          'अतिपरासरी (Hypertonic): अधिक सांद्रता — कोशिका से पानी बाहर जाता है।',
          'अल्पपरासरी (Hypotonic): कम सांद्रता — कोशिका में पानी अंदर जाता है।',
          'समपरासरी (Isotonic): समान परासरण दाब — कोई शुद्ध प्रवाह नहीं।',
          'परासरण (Osmosis): अर्धपारगम्य झिल्ली द्वारा विलायक का कम सांद्रता से अधिक सांद्रता की ओर प्रवाह।',
        ],
        formulas: [
          { name: "Van't Hoff Factor (सही सूत्र)", formula: 'i = प्रेक्षित अणुसंख्य गुण / सामान्य गुण = सामान्य मोलर द्रव्यमान / प्रेक्षित मोलर द्रव्यमान' },
          { name: 'Dissociation (विघटन)', formula: 'i = 1 + (n − 1)α', note: 'i > 1 (जैसे NaCl, K₂SO₄)' },
          { name: 'Association (संयोजन)', formula: 'i = 1 − α + α/n = 1 − (1 − 1/n)α', note: 'i < 1 (जैसे बेन्जोइक अम्ल बेंजीन में)' },
        ],
      },
    ],
    importantFacts: [
      'अणुसंख्य गुणधर्म केवल विलेय के कणों की संख्या पर निर्भर करते हैं, प्रकृति पर नहीं।',
      'i = 1 ⇒ न विघटन न संयोजन; i > 1 ⇒ विघटन; i < 1 ⇒ संयोजन।',
    ],
    mostAskedQuestions: [
      'हेनरी का नियम व राउल्ट का नियम लिखिए एवं सीमाएँ बताइए।',
      'आदर्श व अनादर्श विलयन तथा धनात्मक/ऋणात्मक विचलन में अंतर।',
      "वांट हॉफ गुणांक (i) के साथ परासरण दाब (π = iCRT) के न्यूमेरिकल।",
    ],
    goldenLineHi: 'कणों की संख्या बदली तो अणुसंख्य गुण बदला — यही विलयन के न्यूमेरिकल का मूल मंत्र है।',
  },
  {
    id: 'chem_12_ch1_solutions_formulas_poster',
    classLabel: 'Class 12',
    chapterLabel: 'Chapter 1 (15 Formulas)',
    subject: 'Chemistry',
    subjectHi: 'रसायन विज्ञान',
    title: 'Solutions — All 15 Important Formulas Poster',
    titleHi: 'विलयन — सभी 15 महत्वपूर्ण सूत्र एक साथ',
    coreIdeaHi:
      'विलयन अध्याय के न्यूमेरिकल सीधे इन 15 सूत्रों से पूछे जाते हैं — खासकर मोलरता, मोललता, राउल्ट नियम, हिमांक अवनमन और परासरण दाब।',
    keyTerms: ['Molarity', 'Molality', 'ppm', 'RLVP', 'ΔT_b & ΔT_f', 'Abnormal Molar Mass', 'π = iCRT'],
    sections: [
      {
        heading: 'All 15 Exam-Ready Formulas',
        formulas: [
          { name: '1. मोलरता (Molarity, M)', formula: 'M = n / V(L)', note: 'SI: mol L⁻¹' },
          { name: '2. मोललता (Molality, m)', formula: 'm = n / W(kg विलायक)', note: 'ताप से अप्रभावित | mol kg⁻¹' },
          { name: '3. मोल भिन्न (Mole Fraction)', formula: 'X_A = n_A / (n_A + n_B)  |  X_A + X_B = 1' },
          { name: '4. द्रव्यमान प्रतिशत (Mass %)', formula: '(विलेय का द्रव्यमान / विलयन का द्रव्यमान) × 100' },
          { name: '5. आयतन प्रतिशत (Volume %)', formula: '(विलेय का आयतन / विलयन का आयतन) × 100' },
          { name: '6. ppm (Parts per million)', formula: '(Mass of solute / Mass of solution) × 10⁶' },
          { name: '7. हेनरी का नियम', formula: 'p = K_H · x' },
          { name: '8. राउल्ट का नियम', formula: 'p_A = p_A° · x_A  |  p_total = p_A + p_B' },
          { name: '9. सापेक्ष वाष्प दाब ह्रास (RLVP)', formula: '(p° − p) / p° = x_solute' },
          { name: '10. क्वथनांक उन्नयन', formula: 'ΔT_b = K_b · m', note: 'ΔT_b = T_b − T_b°' },
          { name: '11. हिमांक अवनमन', formula: 'ΔT_f = K_f · m', note: 'ΔT_f = T_f° − T_f' },
          { name: '12. वांट हॉफ गुणांक (i)', formula: 'i = सामान्य मोलर द्रव्यमान / असामान्य मोलर द्रव्यमान' },
          { name: '13. असामान्य मोलर द्रव्यमान', formula: 'M₂ = (K × w₂ × 1000) / (ΔT × w₁)', note: 'K = K_b या K_f' },
          { name: '14. परासरण दाब', formula: 'π = C R T = (n R T) / V' },
          { name: '15. i के साथ परासरण दाब', formula: 'π = i C R T' },
        ],
      },
    ],
    importantFacts: [
      'मोललता (m) और मोल अंश (X) तापमान पर निर्भर नहीं करते।',
      'वाष्प दाब ह्रास, ΔT_b, ΔT_f और π चारों अणुसंख्य गुणधर्म हैं।',
    ],
    mostAskedQuestions: [
      '5g NaOH को 450 mL विलयन में घोलने पर मोलरता ज्ञात कीजिए (UP Board 2024)।',
      'परासरण दाब व हिमांक अवनमन पर प्रत्यक्ष सूत्र आधारित प्रश्न।',
    ],
    goldenLineHi: 'स्मार्ट बनो — Hard Work के साथ-साथ Smart Work भी करो!',
  },

  // =========================================================================
  // MATHEMATICS (9 SHEETS)
  // =========================================================================
  {
    id: 'math_12_ch1_relations_functions',
    classLabel: 'Class 12',
    chapterLabel: 'Chapter 1',
    subject: 'Mathematics',
    subjectHi: 'गणित',
    title: 'Relations and Functions',
    titleHi: 'संबंध एवं फलन',
    coreIdeaHi:
      'A से B में संबंध R, कार्तितीय गुणन A × B का उपसमुच्चय है। फलन वह विशेष संबंध है जिसमें प्रांत (A) के प्रत्येक अवयव का सह-प्रांत (B) में केवल एक ही प्रतिबिम्ब हो।',
    keyTerms: ['Domain', 'Codomain', 'Range', 'Reflexive', 'Symmetric', 'Transitive', 'Equivalence', 'Bijective'],
    sections: [
      {
        heading: '1. Relations & Equivalence',
        formulas: [
          { name: 'Total Relations (A → B)', formula: '2^(m·n)', note: 'यदि n(A)=m, n(B)=n' },
          { name: 'Total Functions (A → B)', formula: 'n^m', note: 'प्रत्येक अवयव के लिए n विकल्प' },
          { name: 'Reflexive (स्वतुल्य)', formula: '(a, a) ∈ R  ∀ a ∈ A' },
          { name: 'Symmetric (सममित)', formula: '(a, b) ∈ R ⇒ (b, a) ∈ R' },
          { name: 'Transitive (संक्रामक)', formula: '(a, b) ∈ R व (b, c) ∈ R ⇒ (a, c) ∈ R' },
        ],
      },
      {
        heading: '2. Functions, Composition & Inverse',
        formulas: [
          { name: 'One-One (Injective)', formula: 'f(a₁) = f(a₂) ⇒ a₁ = a₂' },
          { name: 'Onto (Surjective)', formula: 'Range = Codomain' },
          { name: 'Composition', formula: '(g ∘ f)(x) = g(f(x))' },
          { name: 'Inverse Properties', formula: '(f⁻¹)⁻¹ = f  |  (g ∘ f)⁻¹ = f⁻¹ ∘ g⁻¹' },
        ],
        points: [
          'Vertical Line Test: कोई ऊर्ध्वाधर रेखा ग्राफ को अधिकतम 1 बिंदु पर काटे तभी वह फलन है।',
          'व्युत्क्रम फलन f⁻¹ केवल Bijective (एकैकी + आच्छादक) फलन का ही अस्तित्व रखता है।',
        ],
      },
    ],
    importantFacts: [
      'हर फलन एक संबंध होता है, परन्तु हर संबंध फलन नहीं होता।',
      'उदा: f: R→R, f(x)=2x+3 (Bijective) | f(x)=x² (Many-One व न Onto)।',
    ],
    mostAskedQuestions: [
      'सिद्ध कीजिए कि R एक तुल्यता संबंध है।',
      'जाँचिए कि दिया गया फलन एकैकी, आच्छादक या Bijective है।',
    ],
    goldenLineHi: 'हर फलन एक संबंध है, लेकिन हर संबंध फलन नहीं होता।',
  },
  {
    id: 'math_12_ch2_inverse_trig',
    classLabel: 'Class 12',
    chapterLabel: 'Chapter 2',
    subject: 'Mathematics',
    subjectHi: 'गणित',
    title: 'Inverse Trigonometric Functions',
    titleHi: 'प्रतिलोम त्रिकोणमितीय फलन',
    coreIdeaHi:
      'त्रिकोणमितीय फलन अपने पूर्ण प्रांत पर एकैकी नहीं होते, अतः उनके प्रांत को सीमित कर प्रतिलोम फलन बनाए जाते हैं जिनका परिसर मुख्य मान (Principal Value) कहलाता है।',
    keyTerms: ['Principal Value Branch', 'Domain & Range', 'Negative Angle Property', 'sin⁻¹x + cos⁻¹x = π/2'],
    sections: [
      {
        heading: '1. Principal Value Branches (मुख्य मान शाखा)',
        formulas: [
          { name: 'sin⁻¹x', formula: 'Domain: [−1, 1]  |  Range: [−π/2, π/2]' },
          { name: 'cos⁻¹x', formula: 'Domain: [−1, 1]  |  Range: [0, π]' },
          { name: 'tan⁻¹x', formula: 'Domain: R  |  Range: (−π/2, π/2)' },
          { name: 'cot⁻¹x', formula: 'Domain: R  |  Range: (0, π)' },
          { name: 'sec⁻¹x', formula: 'Domain: R − (−1, 1)  |  Range: [0, π] − {π/2}' },
          { name: 'cosec⁻¹x', formula: 'Domain: R − (−1, 1)  |  Range: [−π/2, π/2] − {0}' },
        ],
      },
      {
        heading: '2. Key Identities & Negative Properties',
        formulas: [
          { name: 'Complementary Pairs', formula: 'sin⁻¹x + cos⁻¹x = π/2  |  tan⁻¹x + cot⁻¹x = π/2  |  sec⁻¹x + cosec⁻¹x = π/2' },
          { name: 'Reciprocal', formula: 'tan⁻¹x + tan⁻¹(1/x) = π/2  (x > 0)' },
          { name: 'Negative (−x)', formula: 'sin⁻¹(−x) = −sin⁻¹x  |  tan⁻¹(−x) = −tan⁻¹x  |  cosec⁻¹(−x) = −cosec⁻¹x' },
          { name: 'Negative π −', formula: 'cos⁻¹(−x) = π − cos⁻¹x  |  cot⁻¹(−x) = π − cot⁻¹x  |  sec⁻¹(−x) = π − sec⁻¹x' },
          { name: 'Conversion', formula: 'tan⁻¹x = sin⁻¹(x/√(1+x²))  |  sin⁻¹x = tan⁻¹(x/√(1−x²))' },
        ],
      },
    ],
    importantFacts: [
      'प्रतिलोम फलन का ग्राफ y = x रेखा के सापेक्ष मूल फलन का दर्पण प्रतिबिम्ब होता है।',
      'cot⁻¹(−1/√3) = π − π/3 = 2π/3 (UP Board 2022 PYQ)।',
    ],
    mostAskedQuestions: [
      'मुख्य मान ज्ञात कीजिए (जैसे sin⁻¹(−1/2), cos⁻¹(−1/√2), cot⁻¹(−1/√3))।',
      'सर्वसमिकाएँ सिद्ध कीजिए।',
    ],
    goldenLineHi: 'प्रतिलोम त्रिकोणमितीय फलनों में सबसे महत्वपूर्ण हैं — मुख्य मान परिसर और सर्वसमिकाओं का सही प्रयोग।',
  },
  {
    id: 'math_12_ch3_matrices',
    classLabel: 'Class 12',
    chapterLabel: 'Chapter 3',
    subject: 'Mathematics',
    subjectHi: 'गणित',
    title: 'Matrices',
    titleHi: 'आव्यूह (Matrices)',
    coreIdeaHi:
      'आव्यूह संख्याओं या फलनों का m × n क्रम का आयताकार समूह है। केवल समान क्रम के आव्यूहों का ही योग व घटाव संभव है।',
    keyTerms: ['Order (m × n)', 'Square / Identity / Zero Matrix', 'Transpose Aᵀ', 'Inverse A⁻¹', 'Skew/Symmetric'],
    sections: [
      {
        heading: '1. Matrix Operations & Properties',
        formulas: [
          { name: 'Matrix Multiplication', formula: 'A_(m×n) · B_(n×p) = C_(m×p)', note: 'AB ≠ BA (सामान्यतः क्रम-विनिमेय नहीं)' },
          { name: 'Transpose Laws', formula: '(Aᵀ)ᵀ = A  |  (A+B)ᵀ = Aᵀ+Bᵀ  |  (AB)ᵀ = Bᵀ Aᵀ' },
          { name: '2×2 Inverse', formula: 'A⁻¹ = [1/(ad−bc)] · [[d, −b], [−c, a]]', note: 'ad − bc ≠ 0 होने पर' },
          { name: 'Inverse Condition', formula: 'A A⁻¹ = A⁻¹ A = I_n' },
          { name: 'Symmetric / Skew-Symmetric', formula: 'Aᵀ = A (सममित)  |  Aᵀ = −A (विषम सममित)' },
        ],
      },
    ],
    importantFacts: [
      'यदि A की कोटि m × n है तो कुल अवयवों की संख्या m·n होती है।',
      'किसी भी वर्ग आव्यूह को सममित व विषम-सममित आव्यूहों के योग के रूप में लिखा जा सकता है: A = ½(A+Aᵀ) + ½(A−Aᵀ)।',
    ],
    mostAskedQuestions: [
      'यदि 2X + Y = A और Y = B तो X ज्ञात कीजिए (UP Board 2025)।',
      'आव्यूह गुणन, परिवर्त (Transpose) व व्युत्क्रम (Inverse) ज्ञात कीजिए।',
    ],
    goldenLineHi: 'आव्यूह संख्याओं का केवल समूह नहीं, बल्कि व्यवस्थित रूप में गणनाओं की शक्ति है।',
  },
  {
    id: 'math_12_ch4_determinants',
    classLabel: 'Class 12',
    chapterLabel: 'Chapter 4',
    subject: 'Mathematics',
    subjectHi: 'गणित',
    title: 'Determinants',
    titleHi: 'सारणिक (Determinants)',
    coreIdeaHi:
      'सारणिक केवल वर्ग आव्यूह (n × n) से संबद्ध एक अदिश संख्या है, जिसका उपयोग आव्यूह की व्युत्क्रमणीयता जाँचने व रैखिक समीकरण हल करने में होता है।',
    keyTerms: ['Singular (|A|=0)', 'Minor M_ij', 'Cofactor A_ij', 'Adjoint Adj(A)', "Cramer's Rule"],
    sections: [
      {
        heading: '1. Expansion, Adjoint, Inverse & Properties',
        formulas: [
          { name: '2×2 Determinant', formula: '|[[a,b],[c,d]]| = ad − bc' },
          { name: 'Cofactor Sign', formula: 'A_ij = (−1)^(i+j) · M_ij' },
          { name: 'Adjoint', formula: 'Adj(A) = [A_ij]ᵀ' },
          { name: 'Inverse Formula', formula: 'A⁻¹ = Adj(A) / |A|', note: '|A| ≠ 0 (Non-singular)' },
          { name: 'Key Properties', formula: '|Aᵀ| = |A|  |  |AB| = |A||B|  |  |kA| = kⁿ |A|  |  |A⁻¹| = 1/|A|' },
          { name: "Cramer's Rule", formula: 'x = D_x / D,  y = D_y / D,  z = D_z / D', note: 'D ≠ 0 होने पर अद्वितीय हल' },
        ],
      },
    ],
    importantFacts: [
      'दो समान/समानुपाती पंक्तियों या स्तंभों वाले सारणिक का मान शून्य होता है।',
      'Upper/Lower Triangular Matrix का सारणिक मुख्य विकर्ण अवयवों का गुणनफल होता है।',
    ],
    mostAskedQuestions: [
      'Adj(A) व A⁻¹ ज्ञात कीजिए।',
      'आव्यूह विधि या क्रेमर नियम से 3-चर वाले रैखिक समीकरण हल कीजिए।',
    ],
    goldenLineHi: 'सारणिक आव्यूह के गुणधर्म, समीकरण हल करने और व्युत्क्रम निकालने की कुंजी है।',
  },
  {
    id: 'math_derivatives_integrals_table',
    classLabel: 'Class 11–12',
    chapterLabel: 'Calculus Table',
    subject: 'Mathematics',
    subjectHi: 'गणित',
    title: 'Derivatives & Integrals Side-by-Side Table',
    titleHi: 'अवकलन एवं समाकलन तुलनात्मक सूत्र सारणी (17 जोड़े)',
    coreIdeaHi:
      'समाकलन अवकलन की विपरीत प्रक्रिया (Anti-derivative) है। दोनों को एक साथ याद रखने से कभी चिह्न (+/−) की गलती नहीं होती।',
    keyTerms: ['Power Rule', 'Trig Derivatives', 'Inverse Trig', 'Exponential & Log', 'Constant +C'],
    sections: [
      {
        heading: 'All 17 Derivative ↔ Integral Pairs',
        formulas: [
          { name: '1. Power Rule', formula: 'd/dx [x^(n+1)/(n+1)] = xⁿ  ↔  ∫ xⁿ dx = x^(n+1)/(n+1) + C  (n ≠ −1)' },
          { name: '2. Constant 1', formula: 'd/dx (x) = 1  ↔  ∫ dx = x + C' },
          { name: '3. Sine / Cosine', formula: 'd/dx (sin x) = cos x  ↔  ∫ cos x dx = sin x + C' },
          { name: '4. Cosine / Sine', formula: 'd/dx (−cos x) = sin x  ↔  ∫ sin x dx = −cos x + C' },
          { name: '5. tan x', formula: 'd/dx (tan x) = sec²x  ↔  ∫ sec²x dx = tan x + C' },
          { name: '6. cot x', formula: 'd/dx (−cot x) = cosec²x  ↔  ∫ cosec²x dx = −cot x + C' },
          { name: '7. sec x', formula: 'd/dx (sec x) = sec x tan x  ↔  ∫ sec x tan x dx = sec x + C' },
          { name: '8. cosec x', formula: 'd/dx (−cosec x) = cosec x cot x  ↔  ∫ cosec x cot x dx = −cosec x + C' },
          { name: '9. sin⁻¹x', formula: 'd/dx (sin⁻¹x) = 1/√(1−x²)  ↔  ∫ dx/√(1−x²) = sin⁻¹x + C' },
          { name: '10. cos⁻¹x', formula: 'd/dx (cos⁻¹x) = −1/√(1−x²)  ↔  ∫ −dx/√(1−x²) = cos⁻¹x + C' },
          { name: '11. tan⁻¹x', formula: 'd/dx (tan⁻¹x) = 1/(1+x²)  ↔  ∫ dx/(1+x²) = tan⁻¹x + C' },
          { name: '12. cot⁻¹x', formula: 'd/dx (cot⁻¹x) = −1/(1+x²)  ↔  ∫ −dx/(1+x²) = cot⁻¹x + C' },
          { name: '13. sec⁻¹x', formula: 'd/dx (sec⁻¹x) = 1/(|x|√(x²−1))  ↔  ∫ dx/(|x|√(x²−1)) = sec⁻¹x + C' },
          { name: '14. cosec⁻¹x', formula: 'd/dx (cosec⁻¹x) = −1/(|x|√(x²−1))  ↔  ∫ −dx/(|x|√(x²−1)) = cosec⁻¹x + C' },
          { name: '15. Exponential', formula: 'd/dx (eˣ) = eˣ  ↔  ∫ eˣ dx = eˣ + C' },
          { name: '16. Logarithm', formula: 'd/dx (ln|x|) = 1/x  ↔  ∫ (1/x) dx = ln|x| + C' },
          { name: '17. Base a', formula: 'd/dx (aˣ / ln a) = aˣ  ↔  ∫ aˣ dx = aˣ / ln a + C' },
        ],
      },
    ],
    importantFacts: [
      'हर "co-" फलन (cos, cot, cosec, cos⁻¹, cot⁻¹, cosec⁻¹) के अवकलज में ऋणात्मक चिह्न (−) आता है।',
    ],
    mostAskedQuestions: [
      'निश्चित व अनिश्चित समाकलन तथा श्रृंखला नियम (Chain Rule) के प्रश्न।',
    ],
    goldenLineHi: 'यदि अवकलन पक्का है, तो आधा समाकलन अपने आप हल हो जाता है!',
  },
  {
    id: 'math_11_12_integration_complete',
    classLabel: 'Class 11–12',
    chapterLabel: 'Integration Sheet',
    subject: 'Mathematics',
    subjectHi: 'गणित',
    title: 'Integration — Complete Formula Sheet',
    titleHi: 'समाकलन — संपूर्ण सूत्र सारणी (10 खंड)',
    coreIdeaHi:
      'प्रतिस्थापन (Substitution), खंडशः समाकलन (Integration by Parts), आंशिक भिन्न (Partial Fractions) और निश्चित समाकल के सभी प्रमुख सूत्र एक पृष्ठ पर।',
    keyTerms: ['ILATE Rule', 'King Property', 'Special Integrals', 'Partial Fractions', 'Odd/Even Property'],
    sections: [
      {
        heading: '1. Special Function & Trigonometric Integrals',
        formulas: [
          { name: 'tan x / cot x', formula: '∫ tan x dx = ln|sec x| + C  |  ∫ cot x dx = ln|sin x| + C' },
          { name: 'sec x / cosec x', formula: '∫ sec x dx = ln|sec x + tan x| + C  |  ∫ cosec x dx = ln|cosec x − cot x| + C' },
          { name: 'f′(x)/f(x)', formula: '∫ [f′(x)/f(x)] dx = ln|f(x)| + C' },
          { name: 'dx/(x² + a²)', formula: '(1/a) tan⁻¹(x/a) + C' },
          { name: 'dx/(x² − a²)', formula: '(1/2a) ln|(x−a)/(x+a)| + C' },
          { name: 'dx/(a² − x²)', formula: '(1/2a) ln|(a+x)/(a−x)| + C' },
          { name: 'dx/√(a² − x²)', formula: 'sin⁻¹(x/a) + C' },
          { name: 'dx/√(x² ± a²)', formula: 'ln|x + √(x² ± a²)| + C' },
          { name: '∫ ln x dx', formula: 'x ln x − x + C' },
        ],
      },
      {
        heading: '2. Methods & Definite Integral Properties',
        formulas: [
          { name: 'Integration by Parts', formula: '∫ u v dx = u ∫ v dx − ∫ [u′ · ∫ v dx] dx', note: 'ILATE नियम से u चुनें' },
          { name: 'King Property', formula: '∫₀ᵃ f(x) dx = ∫₀ᵃ f(a − x) dx', note: 'UP Board का सबसे अधिक पूछा जाने वाला प्रगुण' },
          { name: 'Odd Function (−a to a)', formula: '∫₋ₐᵃ f(x) dx = 0  यदि f(−x) = −f(x)' },
          { name: 'Even Function (−a to a)', formula: '∫₋ₐᵃ f(x) dx = 2 ∫₀ᵃ f(x) dx  यदि f(−x) = f(x)' },
        ],
      },
    ],
    importantFacts: [
      '∫₀^(π/2) dx / (1 + √tan x) = π/4 (King Property से 2I = π/2 — UP Board 2022 PYQ)।',
    ],
    mostAskedQuestions: [
      'आंशिक भिन्न व खंडशः समाकलन से हल कीजिए।',
      'निश्चित समाकलन प्रगुणों का उपयोग कर मान ज्ञात कीजिए।',
    ],
    goldenLineHi: 'समाकलन मेहनत मांगता है, अभ्यास सफलता दिलाता है।',
  },
  {
    id: 'math_11_12_trigonometry_complete',
    classLabel: 'Class 11–12',
    chapterLabel: 'Trigonometry Sheet',
    subject: 'Mathematics',
    subjectHi: 'गणित',
    title: 'Trigonometry — Complete Formula Sheet (13 Sections)',
    titleHi: 'त्रिकोणमिति — संपूर्ण सूत्र सारणी',
    coreIdeaHi:
      'त्रिकोणमिति कक्षा 11–12 के गणित, भौतिक विज्ञान (Projectile, SHM, Waves, Optics, AC) और रसायन विज्ञान की आधारशिला है।',
    keyTerms: ['ASTC Quadrant Rule', 'Sum & Difference', 'Double/Half/Triple Angle', 'Product ↔ Sum', '0°–90° Values'],
    sections: [
      {
        heading: '1. Identities, Sum/Difference & Multiple Angles',
        formulas: [
          { name: 'Pythagorean Identities', formula: 'sin²θ + cos²θ = 1  |  1 + tan²θ = sec²θ  |  1 + cot²θ = cosec²θ' },
          { name: 'Sum & Difference', formula: 'sin(A±B) = sinA cosB ± cosA sinB  |  cos(A±B) = cosA cosB ∓ sinA sinB' },
          { name: 'tan(A ± B)', formula: '(tan A ± tan B) / (1 ∓ tan A tan B)' },
          { name: 'Double Angle', formula: 'sin 2θ = 2 sinθ cosθ  |  cos 2θ = cos²θ − sin²θ = 1 − 2sin²θ = 2cos²θ − 1' },
          { name: 'Half Angle', formula: 'sin²(θ/2) = (1 − cosθ)/2  |  cos²(θ/2) = (1 + cosθ)/2' },
          { name: 'Triple Angle', formula: 'sin 3θ = 3sinθ − 4sin³θ  |  cos 3θ = 4cos³θ − 3cosθ' },
        ],
      },
      {
        heading: '2. Quadrant Signs (ASTC) & Standard Values',
        points: [
          'चतुर्थांश I (0°–90°): All +ve | II (90°–180°): sin, cosec +ve | III (180°–270°): tan, cot +ve | IV (270°–360°): cos, sec +ve।',
          'sin: 0°→0, 30°→1/2, 45°→1/√2, 60°→√3/2, 90°→1 (cos इसका विपरीत क्रम है)।',
          'Product↔Sum: 2 sinA cosB = sin(A+B) + sin(A−B) | 2 cosA cosB = cos(A+B) + cos(A−B)।',
        ],
      },
    ],
    importantFacts: [
      'sin(90° ± θ) और cos(90° ± θ) में फलन बदलता है, जबकि 180°/360° में फलन नहीं बदलता।',
    ],
    mostAskedQuestions: [
      'ASTC नियम से 120°, 135°, 150°, 210°, 315° के मान निकालना।',
      '1−cos 2θ = 2 sin²θ व 1+cos 2θ = 2 cos²θ का समाकलन में उपयोग।',
    ],
    goldenLineHi: 'त्रिकोणमिति 11th–12th Physics और Maths दोनों की आधारशिला है।',
  },
  {
    id: 'math_12_ch3_trig_revision',
    classLabel: 'Class 12',
    chapterLabel: 'Revision Sheet',
    subject: 'Mathematics',
    subjectHi: 'गणित',
    title: 'Trigonometry Ratios, Angles & Elevation/Depression',
    titleHi: 'त्रिकोणमिति — अनुपात, पूरक कोण एवं ऊँचाई-दूरी',
    coreIdeaHi:
      'समकोण त्रिभुज के भुजा अनुपात, पूरक/संपूरक कोण रूपांतरण, ASTC चिह्न और उन्नयन/अवनमन कोण का त्वरित रिवीज़न।',
    keyTerms: ['लम्ब/कर्ण/आधार', 'Complementary 90°', 'Supplementary 180°', 'Angle of Elevation & Depression'],
    sections: [
      {
        heading: 'Core Ratios & Angle Transformations',
        formulas: [
          { name: 'SOH–CAH–TOA', formula: 'sinθ = लम्ब/कर्ण  |  cosθ = आधार/कर्ण  |  tanθ = लम्ब/आधार' },
          { name: 'Negative Angle', formula: 'sin(−θ) = −sinθ  |  cos(−θ) = +cosθ  |  tan(−θ) = −tanθ' },
          { name: 'Complementary (90°)', formula: 'sin(90°−θ) = cosθ  |  sin(90°+θ) = cosθ  |  cos(90°+θ) = −sinθ' },
          { name: 'Supplementary (180°)', formula: 'sin(180°−θ) = sinθ  |  cos(180°−θ) = −cosθ  |  tan(180°−θ) = −tanθ' },
        ],
      },
    ],
    importantFacts: [
      'क्षैतिज रेखा से ऊपर देखने पर उन्नयन कोण (Elevation) और नीचे देखने पर अवनमन कोण (Depression) बनता है।',
    ],
    mostAskedQuestions: [
      'sin²θ + cos²θ = 1 सिद्ध कीजिए।',
      'उन्नयन व अवनमन कोण पर आधारित ऊँचाई-दूरी प्रश्न।',
    ],
    goldenLineHi: 'त्रिकोणमिति केवल सूत्र नहीं, समस्याएँ हल करने की कला है।',
  },
  {
    id: 'math_basic_for_phy_chem_1',
    classLabel: 'Class 11–12',
    chapterLabel: 'Foundation 1',
    subject: 'Mathematics',
    subjectHi: 'गणित',
    title: 'Basic Maths for Physics & Chemistry',
    titleHi: 'भौतिकी व रसायन के लिए महत्वपूर्ण गणित (Part 1)',
    coreIdeaHi:
      'Physics और Chemistry के न्यूमेरिकल तेज़ी से हल करने के लिए बीजगणित, घातांक, सदिश, सरल ग्राफ, कलन, लॉग और मूल स्थिरांक।',
    keyTerms: ['Algebra', 'Vector Resultant', 'Straight Line & Parabola', 'Basic Calculus', 'Logarithm', 'Constants'],
    sections: [
      {
        heading: 'Algebra, Powers, Vectors & Calculus Basics',
        formulas: [
          { name: 'Algebra Identities', formula: '(a+b)² = a²+2ab+b²  |  (a−b)² = a²−2ab+b²  |  a²−b² = (a+b)(a−b)' },
          { name: 'Laws of Indices', formula: 'aᵐ·aⁿ = a^(m+n)  |  aᵐ/aⁿ = a^(m−n)  |  a⁰ = 1  |  a⁻ⁿ = 1/aⁿ' },
          { name: 'Perpendicular Vectors', formula: 'R = √(A² + B²)  |  tan θ = B / A' },
          { name: 'Kinematics Calculus', formula: 'v = dx / dt  |  a = dv / dt' },
          { name: 'Logarithm Laws', formula: 'log(ab) = log a + log b  |  log(a/b) = log a − log b  |  log(aⁿ) = n log a' },
          { name: 'Gas & Density', formula: 'PV = nRT (R = 8.314 J mol⁻¹ K⁻¹)  |  ρ = m / V' },
        ],
      },
    ],
    importantFacts: [
      'π = 3.1416 | 180° = π rad | g ≈ 9.8 m/s² | 1 Å = 10⁻¹⁰ m | 1 atm = 1.013 × 10⁵ Pa | N_A = 6.022 × 10²³।',
    ],
    mostAskedQuestions: [
      'सदिश का परिणामी व दिशा कोण निकालना।',
      'pH व रासायनिक साम्य में log नियमों का प्रयोग।',
    ],
    goldenLineHi: 'मजबूत गणित ही भौतिकी और रसायन की सफलता की कुंजी है।',
  },
  {
    id: 'math_basic_for_phy_chem_2',
    classLabel: 'Class 11–12',
    chapterLabel: 'Foundation 2',
    subject: 'Mathematics',
    subjectHi: 'गणित',
    title: 'Basic Maths: Trigonometry, Logarithm & Graphs',
    titleHi: 'महत्वपूर्ण गणित — त्रिकोणमिति, लॉग एवं ग्राफ (Part 2)',
    coreIdeaHi:
      'रासायनिक pH गणना, समयावधि तरंगों, परवलयिक प्रक्षेप्य पथ और सरल रेखा ढाल (slope) के लिए आवश्यक त्वरित चार्ट।',
    keyTerms: ['Log Rules', 'pH = −log[H⁺]', 'Straight Line y = mx + c', 'Parabola Vertex', 'Sine Wave', 'Hyperbola 1/x'],
    sections: [
      {
        heading: 'Logarithm Laws & Chemistry Uses',
        formulas: [
          { name: 'Definition', formula: 'aˣ = N  ⇔  x = log_a N  (a > 0, a ≠ 1)' },
          { name: 'Standard Values', formula: 'log 1 = 0  |  log_a a = 1  |  log(1/N) = −log N' },
          { name: 'Change of Base', formula: 'log_a N = ln N / ln a' },
          { name: 'Acid-Base pH', formula: 'pH = −log[H⁺]  |  pOH = −log[OH⁻]  |  pH + pOH = 14' },
        ],
      },
      {
        heading: '4 Essential Graphs for Physics & Chemistry',
        points: [
          'सीधी रेखा (y = mx + c): m = ढाल (slope), c = y-अंतःखंड (intercept)।',
          'परवलय (y = ax² + bx + c): a > 0 ऊपर खुला, a < 0 नीचे खुला; शीर्ष (−b/2a, f(−b/2a))।',
          'तरंग ग्राफ (y = sin x, cos x): आवर्तकाल = 2π, आयाम = 1, परिसर = [−1, 1]।',
          'आयताकार अतिपरवलय (y = 1/x): x ≠ 0, बॉयल नियम (P ∝ 1/V) में प्रयुक्त।',
        ],
      },
    ],
    importantFacts: [
      'सही Concept + सही Formula + ज्यादा Practice = पूरा नंबर पक्का!',
    ],
    mostAskedQuestions: [
      'सीधी रेखा के ढाल व y-अंतःखंड का अर्थ।',
      'pH + pOH = 14 एवं लॉग रूपांतरण।',
    ],
    goldenLineHi: 'सही Concept + सही Formula + ज्यादा Practice = पूरा नंबर पक्का!',
  },
];
