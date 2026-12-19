import type {
  Study3DSceneSpec,
  StudyDiagramLabelItem,
  StudyDiagramResult,
  StudyDiagramStyle,
} from '../lib/gemini';

export type OfflineDiagramPresetId =
  | 'human_heart'
  | 'plant_cell'
  | 'solar_system'
  | 'water_cycle'
  | 'structure_of_atom'
  | 'electric_motor'
  | 'photosynthesis'
  | 'digestive_system';

export interface OfflineDiagramPresetEntry {
  id: OfflineDiagramPresetId;
  label: string;
  topic: string;
  subject: string;
  keywords: string[];
}

export const OFFLINE_DIAGRAM_PRESETS: OfflineDiagramPresetEntry[] = [
  {
    id: 'human_heart',
    label: 'Human Heart',
    topic: 'Internal Structure of Human Heart with 4 Chambers, Aorta and Vena Cava',
    subject: 'Biology',
    keywords: ['human heart', 'heart', '4 chambers', 'aorta', 'vena cava', 'हृदय', 'दिल'],
  },
  {
    id: 'plant_cell',
    label: 'Plant Cell',
    topic: 'Labeled Plant Cell with Cell Wall, Chloroplast, Vacuole, Nucleus and Mitochondria',
    subject: 'Biology',
    keywords: ['plant cell', 'chloroplast', 'cell wall', 'vacuole', 'पादप कोशिका'],
  },
  {
    id: 'solar_system',
    label: 'Solar System',
    topic: 'Solar System with Sun and 8 Planets in Orbits',
    subject: 'Geography',
    keywords: ['solar system', '8 planets', 'planets in orbits', 'सौरमंडल'],
  },
  {
    id: 'water_cycle',
    label: 'Water Cycle',
    topic: 'Water Cycle showing Evaporation, Condensation, Precipitation and Collection',
    subject: 'Geography',
    keywords: ['water cycle', 'evaporation', 'condensation', 'precipitation', 'जल चक्र'],
  },
  {
    id: 'structure_of_atom',
    label: 'Structure of Atom',
    topic: 'Bohr Atomic Model with Protons, Neutrons in Nucleus and Electron Shells',
    subject: 'Chemistry',
    keywords: ['structure of atom', 'bohr atomic', 'atomic model', 'protons', 'electron shells', 'परमाणु'],
  },
  {
    id: 'electric_motor',
    label: 'Electric Motor',
    topic: 'Simple DC Electric Motor with Magnet Poles, Armature Coil, Split Ring Commutator and Brushes',
    subject: 'Physics',
    keywords: ['electric motor', 'dc motor', 'commutator', 'armature coil', 'विद्युत मोटर'],
  },
  {
    id: 'photosynthesis',
    label: 'Photosynthesis',
    topic: 'Process of Photosynthesis in Green Leaf with Sunlight, CO2, Water and Oxygen',
    subject: 'Biology',
    keywords: ['photosynthesis', 'green leaf', 'sunlight, co2', 'प्रकाश संश्लेषण'],
  },
  {
    id: 'digestive_system',
    label: 'Digestive System',
    topic: 'Human Digestive System from Mouth, Esophagus, Stomach to Intestines',
    subject: 'Biology',
    keywords: ['digestive system', 'esophagus', 'stomach to intestines', 'पाचन तंत्र'],
  },
];

export function matchOfflinePresetId(inputTopic: string): OfflineDiagramPresetId | null {
  const norm = inputTopic.trim().toLowerCase();
  if (!norm) return null;
  for (const preset of OFFLINE_DIAGRAM_PRESETS) {
    if (norm === preset.label.toLowerCase() || norm === preset.topic.toLowerCase()) {
      return preset.id;
    }
    if (preset.keywords.some((kw) => norm.includes(kw))) {
      return preset.id;
    }
  }
  return null;
}

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function wrapDiagramSvg(
  title: string,
  subtitle: string,
  style: 'standard' | 'handwritten',
  bodySvg: string
): string {
  const isHand = style === 'handwritten';
  const bg = isHand ? '#fdfbf3' : '#ffffff';
  const titleColor = isHand ? '#1d4ed8' : '#0f172a';
  const subColor = isHand ? '#475569' : '#64748b';
  const fontFamily = isHand
    ? "'Comic Sans MS', 'Segoe Print', 'Noto Sans Devanagari', cursive, sans-serif"
    : "'Plus Jakarta Sans', 'Noto Sans Devanagari', system-ui, sans-serif";

  const notebookLines = isHand
    ? Array.from({ length: 24 }, (_, idx) => {
        const y = 96 + idx * 30;
        return `<line x1="0" y1="${y}" x2="1200" y2="${y}" stroke="#dbeafe" stroke-width="1.2" />`;
      }).join('') +
      `<line x1="88" y1="0" x2="88" y2="820" stroke="#fca5a5" stroke-width="2" />`
    : `<rect x="18" y="18" width="1164" height="784" rx="22" fill="#f8fafc" stroke="#e2e8f0" stroke-width="2" />`;

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 820" width="1200" height="820">
  <defs>
    <marker id="arrBlue" markerWidth="10" markerHeight="10" refX="8" refY="3.5" orient="auto">
      <polygon points="0 0, 9 3.5, 0 7" fill="#2563eb" />
    </marker>
    <marker id="arrRed" markerWidth="10" markerHeight="10" refX="8" refY="3.5" orient="auto">
      <polygon points="0 0, 9 3.5, 0 7" fill="#dc2626" />
    </marker>
    <marker id="arrGreen" markerWidth="10" markerHeight="10" refX="8" refY="3.5" orient="auto">
      <polygon points="0 0, 9 3.5, 0 7" fill="#16a34a" />
    </marker>
    <marker id="arrDark" markerWidth="10" markerHeight="10" refX="8" refY="3.5" orient="auto">
      <polygon points="0 0, 9 3.5, 0 7" fill="#334155" />
    </marker>
  </defs>
  <rect width="1200" height="820" fill="${bg}" />
  ${notebookLines}
  <g font-family="${fontFamily}">
    <text x="${isHand ? 115 : 54}" y="66" font-size="30" font-weight="800" fill="${titleColor}">${escapeXml(title)}</text>
    ${isHand ? `<line x1="115" y1="74" x2="540" y2="74" stroke="#1d4ed8" stroke-width="2.4" stroke-dasharray="6,3" />` : ''}
    <text x="${isHand ? 115 : 54}" y="94" font-size="14" font-weight="600" fill="${subColor}">${escapeXml(subtitle)}</text>
    ${bodySvg}
    <text x="1156" y="794" text-anchor="end" font-size="12" font-weight="700" fill="#94a3b8">NIRAJ SmartStudy AI · Offline Study Diagram</text>
  </g>
</svg>`;
}

function calloutLine(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  text: string,
  align: 'start' | 'end',
  isHand: boolean
): string {
  const stroke = isHand ? '#1e3a8a' : '#334155';
  const textFill = isHand ? '#1e293b' : '#0f172a';
  const tx = align === 'start' ? x2 + 10 : x2 - 10;
  return `
    <circle cx="${x1}" cy="${y1}" r="5" fill="${isHand ? '#1d4ed8' : '#0f172a'}" />
    <polyline points="${x1},${y1} ${x2},${y2}" fill="none" stroke="${stroke}" stroke-width="2" ${isHand ? 'stroke-dasharray="5,3"' : ''} />
    <text x="${tx}" y="${y2 + 5}" text-anchor="${align}" font-size="16" font-weight="700" fill="${textFill}">${escapeXml(text)}</text>
  `;
}

function buildPresetBodySvg(id: OfflineDiagramPresetId, style: 'standard' | 'handwritten', isHindi: boolean): string {
  const isHand = style === 'handwritten';
  const strokeMain = isHand ? '#1e3a8a' : '#1e293b';

  switch (id) {
    case 'human_heart': {
      const fRight = isHand ? '#eff6ff' : '#93c5fd';
      const fLeft = isHand ? '#fef2f2' : '#fca5a5';
      const fAorta = isHand ? '#fee2e2' : '#ef4444';
      const fVena = isHand ? '#dbeafe' : '#3b82f6';
      return `
        <!-- Superior & Inferior Vena Cava -->
        <path d="M470,175 L470,310 L515,310 L515,175 Z" fill="${fVena}" stroke="${strokeMain}" stroke-width="3" />
        <path d="M482,565 L482,680 L522,680 L522,565 Z" fill="${fVena}" stroke="${strokeMain}" stroke-width="3" />
        <!-- Aorta Arch -->
        <path d="M585,305 C585,170 725,170 725,295 L685,295 C685,220 622,220 622,305 Z" fill="${fAorta}" stroke="${strokeMain}" stroke-width="3" />
        <!-- Pulmonary Artery -->
        <path d="M555,340 C555,250 675,245 735,260 L725,292 C675,282 595,288 595,345 Z" fill="${isHand ? '#e0e7ff' : '#818cf8'}" stroke="${strokeMain}" stroke-width="2.5" />
        <!-- Outer Heart Silhouette -->
        <path d="M600,295 C515,245 425,315 440,425 C455,540 545,635 605,670 C665,635 765,545 775,420 C785,315 695,250 600,295 Z" fill="${isHand ? '#fff7ed' : '#fee2e2'}" stroke="${strokeMain}" stroke-width="4" />
        <!-- 4 Chambers -->
        <ellipse cx="528" cy="390" rx="64" ry="54" fill="${fRight}" stroke="${strokeMain}" stroke-width="2.5" />
        <path d="M474,458 C482,545 538,605 592,632 L592,458 Z" fill="${fRight}" stroke="${strokeMain}" stroke-width="2.5" />
        <ellipse cx="678" cy="392" rx="62" ry="52" fill="${fLeft}" stroke="${strokeMain}" stroke-width="2.5" />
        <path d="M730,458 C722,545 668,608 614,634 L614,458 Z" fill="${fLeft}" stroke="${strokeMain}" stroke-width="2.5" />
        <!-- Septum -->
        <rect x="593" y="340" width="20" height="295" rx="8" fill="${isHand ? '#fed7aa' : '#f87171'}" stroke="${strokeMain}" stroke-width="2" />
        <!-- Flow Arrows -->
        <line x1="492" y1="210" x2="492" y2="295" stroke="#2563eb" stroke-width="3.5" marker-end="url(#arrBlue)" />
        <line x1="530" y1="425" x2="530" y2="485" stroke="#2563eb" stroke-width="3.5" marker-end="url(#arrBlue)" />
        <line x1="678" y1="425" x2="678" y2="485" stroke="#dc2626" stroke-width="3.5" marker-end="url(#arrRed)" />
        <line x1="650" y1="220" x2="695" y2="220" stroke="#dc2626" stroke-width="3.5" marker-end="url(#arrRed)" />
        ${calloutLine(480, 225, 290, 225, isHindi ? 'महाशिरा (Vena Cava)' : 'Superior Vena Cava', 'end', isHand)}
        ${calloutLine(505, 390, 290, 390, isHindi ? 'दायाँ आलिंद (Right Atrium)' : 'Right Atrium', 'end', isHand)}
        ${calloutLine(520, 540, 290, 540, isHindi ? 'दायाँ निलय (Right Ventricle)' : 'Right Ventricle', 'end', isHand)}
        ${calloutLine(603, 625, 290, 665, isHindi ? 'विभाजिका (Septum)' : 'Muscular Septum', 'end', isHand)}
        ${calloutLine(675, 200, 900, 200, isHindi ? 'महाधमनी (Aorta)' : 'Aorta (Main Artery)', 'start', isHand)}
        ${calloutLine(710, 275, 900, 290, isHindi ? 'फुफ्फुस धमनी (Pulmonary Artery)' : 'Pulmonary Artery', 'start', isHand)}
        ${calloutLine(715, 392, 900, 410, isHindi ? 'बायाँ आलिंद (Left Atrium)' : 'Left Atrium', 'start', isHand)}
        ${calloutLine(695, 535, 900, 545, isHindi ? 'बायाँ निलय (Left Ventricle)' : 'Left Ventricle', 'start', isHand)}
      `;
    }

    case 'plant_cell': {
      return `
        <!-- Hexagonal Rigid Cell Wall -->
        <polygon points="410,175 790,175 900,320 900,565 790,710 410,710 300,565 300,320" fill="${isHand ? '#f0fdf4' : '#86efac'}" stroke="${isHand ? '#166534' : '#15803d'}" stroke-width="8" />
        <!-- Cell Membrane -->
        <polygon points="424,198 776,198 876,330 876,555 776,687 424,687 324,555 324,330" fill="${isHand ? '#fefce8' : '#dcfce7'}" stroke="${strokeMain}" stroke-width="2.5" stroke-dasharray="8,4" />
        <!-- Large Central Vacuole -->
        <path d="M440,335 C440,260 720,260 735,365 C750,475 715,610 565,615 C445,620 440,460 440,335 Z" fill="${isHand ? '#e0f2fe' : '#bae6fd'}" stroke="#0284c7" stroke-width="3" />
        <!-- Nucleus -->
        <circle cx="765" cy="340" r="62" fill="${isHand ? '#f3e8ff' : '#c084fc'}" stroke="#6b21a8" stroke-width="3" />
        <circle cx="772" cy="336" r="22" fill="${isHand ? '#d8b4fe' : '#7e22ce'}" />
        <!-- Chloroplasts -->
        <ellipse cx="415" cy="265" rx="44" ry="22" transform="rotate(-18 415 265)" fill="${isHand ? '#dcfce7' : '#22c55e'}" stroke="#166534" stroke-width="2.5" />
        <ellipse cx="775" cy="560" rx="46" ry="22" transform="rotate(24 775 560)" fill="${isHand ? '#dcfce7' : '#22c55e'}" stroke="#166534" stroke-width="2.5" />
        <ellipse cx="415" cy="595" rx="42" ry="20" transform="rotate(15 415 595)" fill="${isHand ? '#dcfce7' : '#22c55e'}" stroke="#166534" stroke-width="2.5" />
        <!-- Mitochondria -->
        <ellipse cx="645" cy="242" rx="40" ry="18" fill="${isHand ? '#ffedd5' : '#fb923c'}" stroke="#c2410c" stroke-width="2.5" />
        <path d="M618,242 Q630,232 642,242 T668,242" fill="none" stroke="#9a3412" stroke-width="2" />
        <ellipse cx="775" cy="465" rx="38" ry="17" transform="rotate(-30 775 465)" fill="${isHand ? '#ffedd5' : '#fb923c'}" stroke="#c2410c" stroke-width="2.5" />
        ${calloutLine(335, 255, 220, 210, isHindi ? 'कोशिका भित्ति (Cell Wall)' : 'Cell Wall', 'end', isHand)}
        ${calloutLine(395, 275, 220, 315, isHindi ? 'हरितलवक (Chloroplast)' : 'Chloroplast', 'end', isHand)}
        ${calloutLine(480, 460, 220, 460, isHindi ? 'बड़ी रिक्तिका (Vacuole)' : 'Large Central Vacuole', 'end', isHand)}
        ${calloutLine(330, 560, 220, 610, isHindi ? 'कोशिका झिल्ली (Cell Membrane)' : 'Cell Membrane', 'end', isHand)}
        ${calloutLine(660, 240, 955, 220, isHindi ? 'माइटोकॉन्ड्रिया (Mitochondria)' : 'Mitochondria', 'start', isHand)}
        ${calloutLine(805, 340, 955, 345, isHindi ? 'केंद्रक (Nucleus)' : 'Nucleus & Nucleolus', 'start', isHand)}
        ${calloutLine(815, 515, 955, 500, isHindi ? 'कोशिकाद्रव्य (Cytoplasm)' : 'Cytoplasm', 'start', isHand)}
        ${calloutLine(795, 575, 955, 625, isHindi ? 'क्लोरोफिल युक्त लवक' : 'Photosynthetic Plastid', 'start', isHand)}
      `;
    }

    case 'solar_system': {
      const spaceBg = isHand
        ? `<rect x="115" y="130" width="1020" height="610" rx="20" fill="#f8fafc" stroke="#1e3a8a" stroke-width="2.5" stroke-dasharray="8,5" />`
        : `<rect x="60" y="128" width="1080" height="620" rx="22" fill="#0f172a" />`;
      const orbitStroke = isHand ? '#94a3b8' : '#334155';
      const labelColor = isHand ? '#0f172a' : '#f8fafc';
      const planets = [
        { name: isHindi ? 'बुध' : 'Mercury', rx: 120, ry: 55, x: 280, y: 410, r: 9, c: '#94a3b8' },
        { name: isHindi ? 'शुक्र' : 'Venus', rx: 180, ry: 80, x: 350, y: 472, r: 14, c: '#f59e0b' },
        { name: isHindi ? 'पृथ्वी' : 'Earth', rx: 250, ry: 112, x: 430, y: 376, r: 16, c: '#2563eb' },
        { name: isHindi ? 'मंगल' : 'Mars', rx: 320, ry: 142, x: 505, y: 486, r: 13, c: '#ef4444' },
        { name: isHindi ? 'बृहस्पति' : 'Jupiter', rx: 415, ry: 185, x: 612, y: 352, r: 30, c: '#d97706' },
        { name: isHindi ? 'शनि' : 'Saturn', rx: 525, ry: 228, x: 748, y: 492, r: 24, c: '#eab308', ring: true },
        { name: isHindi ? 'अरुण' : 'Uranus', rx: 635, ry: 266, x: 878, y: 370, r: 18, c: '#38bdf8' },
        { name: isHindi ? 'वरुण' : 'Neptune', rx: 745, ry: 298, x: 998, y: 465, r: 18, c: '#3b82f6' },
      ];
      const orbitsSvg = planets
        .map(
          (p) =>
            `<ellipse cx="185" cy="438" rx="${p.rx}" ry="${p.ry}" fill="none" stroke="${orbitStroke}" stroke-width="1.6" stroke-dasharray="6,5" />`
        )
        .join('');
      const planetsSvg = planets
        .map(
          (p) => `
            ${p.ring ? `<ellipse cx="${p.x}" cy="${p.y}" rx="${p.r * 1.9}" ry="${p.r * 0.55}" transform="rotate(-18 ${p.x} ${p.y})" fill="none" stroke="#fde047" stroke-width="4.5" />` : ''}
            <circle cx="${p.x}" cy="${p.y}" r="${p.r}" fill="${p.c}" stroke="${isHand ? '#1e3a8a' : '#ffffff'}" stroke-width="1.5" />
            <text x="${p.x}" y="${p.y + p.r + 22}" text-anchor="middle" font-size="14" font-weight="700" fill="${labelColor}">${escapeXml(p.name)}</text>
          `
        )
        .join('');
      return `
        ${spaceBg}
        ${orbitsSvg}
        <!-- Sun -->
        <circle cx="185" cy="438" r="64" fill="#facc15" stroke="#ea580c" stroke-width="5" />
        <text x="185" y="445" text-anchor="middle" font-size="18" font-weight="800" fill="#7c2d12">${isHindi ? 'सूर्य' : 'SUN'}</text>
        ${planetsSvg}
      `;
    }

    case 'water_cycle': {
      return `
        <!-- Sky & Ocean -->
        <rect x="95" y="135" width="1020" height="585" rx="18" fill="${isHand ? '#f8fafc' : '#e0f2fe'}" stroke="${strokeMain}" stroke-width="2" />
        <!-- Sun -->
        <circle cx="965" cy="225" r="52" fill="#facc15" stroke="#ea580c" stroke-width="4" />
        <!-- Mountains -->
        <polygon points="105,605 265,335 425,605" fill="${isHand ? '#e2e8f0' : '#94a3b8'}" stroke="${strokeMain}" stroke-width="3" />
        <polygon points="245,605 405,375 565,605" fill="${isHand ? '#cbd5e1' : '#64748b'}" stroke="${strokeMain}" stroke-width="3" />
        <!-- Land & River -->
        <path d="M95,605 L560,605 L635,640 L1115,640 L1115,720 L95,720 Z" fill="${isHand ? '#dcfce7' : '#86efac'}" stroke="${strokeMain}" stroke-width="2.5" />
        <path d="M565,610 L1115,610 L1115,720 L565,720 Z" fill="${isHand ? '#dbeafe' : '#38bdf8'}" stroke="#0284c7" stroke-width="2.5" />
        <!-- Clouds -->
        <g fill="${isHand ? '#ffffff' : '#cbd5e1'}" stroke="${strokeMain}" stroke-width="2.5">
          <ellipse cx="450" cy="235" rx="80" ry="38" />
          <ellipse cx="520" cy="220" rx="68" ry="34" />
          <ellipse cx="385" cy="245" rx="56" ry="30" />
        </g>
        <!-- Raindrops (Precipitation) -->
        <g stroke="#2563eb" stroke-width="3" stroke-linecap="round">
          <line x1="385" y1="292" x2="375" y2="335" />
          <line x1="435" y1="292" x2="425" y2="345" />
          <line x1="485" y1="292" x2="475" y2="340" />
          <line x1="530" y1="292" x2="520" y2="335" />
        </g>
        <!-- Evaporation Arrows -->
        <path d="M775,585 Q755,485 775,385" fill="none" stroke="#dc2626" stroke-width="4" marker-end="url(#arrRed)" />
        <path d="M865,585 Q845,485 865,385" fill="none" stroke="#dc2626" stroke-width="4" marker-end="url(#arrRed)" />
        <!-- Condensation Arrow -->
        <path d="M815,310 Q690,235 585,235" fill="none" stroke="#2563eb" stroke-width="4" marker-end="url(#arrBlue)" />
        <!-- Runoff Arrow -->
        <path d="M350,485 Q450,555 555,615" fill="none" stroke="#16a34a" stroke-width="4" marker-end="url(#arrGreen)" />
        <!-- Labels -->
        <text x="820" y="510" text-anchor="middle" font-size="18" font-weight="800" fill="#b91c1c">${isHindi ? '1. वाष्पीकरण (Evaporation)' : '1. Evaporation'}</text>
        <text x="515" y="175" text-anchor="middle" font-size="18" font-weight="800" fill="#1d4ed8">${isHindi ? '2. संघनन (Condensation)' : '2. Condensation'}</text>
        <text x="275" y="315" text-anchor="middle" font-size="18" font-weight="800" fill="#1e40af">${isHindi ? '3. वर्षण (Precipitation)' : '3. Precipitation'}</text>
        <text x="840" y="680" text-anchor="middle" font-size="18" font-weight="800" fill="#0c4a6e">${isHindi ? '4. जल संग्रहण (Collection)' : '4. Collection (Ocean / Lake)'}</text>
      `;
    }

    case 'structure_of_atom': {
      return `
        <!-- Electron Shells K, L, M -->
        <circle cx="560" cy="445" r="115" fill="none" stroke="#2563eb" stroke-width="2.5" stroke-dasharray="8,5" />
        <circle cx="560" cy="445" r="195" fill="none" stroke="#7c3aed" stroke-width="2.5" stroke-dasharray="8,5" />
        <circle cx="560" cy="445" r="275" fill="none" stroke="#0891b2" stroke-width="2.5" stroke-dasharray="8,5" />
        <!-- Nucleus Cluster -->
        <circle cx="560" cy="445" r="46" fill="${isHand ? '#fee2e2' : '#fca5a5'}" stroke="#b91c1c" stroke-width="3" />
        <circle cx="545" cy="435" r="13" fill="#ef4444" />
        <circle cx="574" cy="434" r="13" fill="#64748b" />
        <circle cx="558" cy="458" r="13" fill="#ef4444" />
        <circle cx="578" cy="456" r="12" fill="#64748b" />
        <circle cx="540" cy="457" r="12" fill="#64748b" />
        <!-- Electrons -->
        <circle cx="560" cy="330" r="11" fill="#2563eb" />
        <circle cx="560" cy="560" r="11" fill="#2563eb" />
        <circle cx="365" cy="445" r="11" fill="#7c3aed" />
        <circle cx="755" cy="445" r="11" fill="#7c3aed" />
        <circle cx="422" cy="308" r="11" fill="#7c3aed" />
        <circle cx="698" cy="582" r="11" fill="#7c3aed" />
        <circle cx="560" cy="170" r="11" fill="#0891b2" />
        <circle cx="835" cy="445" r="11" fill="#0891b2" />
        ${calloutLine(560, 445, 900, 260, isHindi ? 'नाभिक: प्रोटॉन (+) व न्यूट्रॉन (0)' : 'Nucleus (Protons + & Neutrons 0)', 'start', isHand)}
        ${calloutLine(675, 445, 900, 380, isHindi ? 'K कक्ष (n=1, अधिकतम 2e⁻)' : 'K Shell (n = 1, max 2e-)', 'start', isHand)}
        ${calloutLine(755, 445, 900, 495, isHindi ? 'L कक्ष (n=2, अधिकतम 8e⁻)' : 'L Shell (n = 2, max 8e-)', 'start', isHand)}
        ${calloutLine(835, 445, 900, 610, isHindi ? 'M कक्ष (n=3) व इलेक्ट्रॉन (e⁻)' : 'M Shell (n = 3) & Electron (e-)', 'start', isHand)}
      `;
    }

    case 'electric_motor': {
      return `
        <!-- Magnet Poles N & S -->
        <rect x="190" y="255" width="140" height="230" rx="14" fill="${isHand ? '#fee2e2' : '#ef4444'}" stroke="${strokeMain}" stroke-width="3" />
        <text x="260" y="382" text-anchor="middle" font-size="52" font-weight="900" fill="${isHand ? '#b91c1c' : '#ffffff'}">N</text>
        <rect x="820" y="255" width="140" height="230" rx="14" fill="${isHand ? '#dbeafe' : '#2563eb'}" stroke="${strokeMain}" stroke-width="3" />
        <text x="890" y="382" text-anchor="middle" font-size="52" font-weight="900" fill="${isHand ? '#1d4ed8' : '#ffffff'}">S</text>
        <!-- Magnetic Field Dashed Lines -->
        <line x1="340" y1="310" x2="808" y2="310" stroke="#94a3b8" stroke-width="2" stroke-dasharray="8,6" marker-end="url(#arrDark)" />
        <line x1="340" y1="430" x2="808" y2="430" stroke="#94a3b8" stroke-width="2" stroke-dasharray="8,6" marker-end="url(#arrDark)" />
        <!-- Rotating Armature Coil ABCD -->
        <polygon points="435,280 715,280 685,465 465,465" fill="none" stroke="#ea580c" stroke-width="8" stroke-linejoin="round" />
        <text x="415" y="274" font-size="18" font-weight="800" fill="#c2410c">A</text>
        <text x="724" y="274" font-size="18" font-weight="800" fill="#c2410c">B</text>
        <text x="698" y="485" font-size="18" font-weight="800" fill="#c2410c">C</text>
        <text x="442" y="485" font-size="18" font-weight="800" fill="#c2410c">D</text>
        <!-- Split Ring Commutator -->
        <path d="M535,515 A45,28 0 0,0 568,548" fill="none" stroke="#eab308" stroke-width="12" />
        <path d="M615,515 A45,28 0 0,1 582,548" fill="none" stroke="#eab308" stroke-width="12" />
        <!-- Carbon Brushes -->
        <rect x="492" y="520" width="32" height="44" rx="6" fill="#334155" />
        <rect x="626" y="520" width="32" height="44" rx="6" fill="#334155" />
        <!-- External Circuit & DC Battery -->
        <polyline points="508,564 508,685 555,685" fill="none" stroke="${strokeMain}" stroke-width="4" />
        <polyline points="642,564 642,685 595,685" fill="none" stroke="${strokeMain}" stroke-width="4" />
        <line x1="555" y1="660" x2="555" y2="710" stroke="#dc2626" stroke-width="5" />
        <line x1="572" y1="670" x2="572" y2="700" stroke="#0f172a" stroke-width="7" />
        <line x1="595" y1="660" x2="595" y2="710" stroke="#dc2626" stroke-width="5" />
        ${calloutLine(575, 280, 575, 195, isHindi ? 'आर्मेचर कुंडली (Armature Coil ABCD)' : 'Armature Coil (ABCD)', 'start', isHand)}
        ${calloutLine(575, 540, 880, 540, isHindi ? 'विभक्त वलय (Split Ring Commutator)' : 'Split Ring Commutator', 'start', isHand)}
        ${calloutLine(645, 548, 880, 610, isHindi ? 'कार्बन ब्रश (Carbon Brushes)' : 'Carbon Brushes', 'start', isHand)}
        ${calloutLine(575, 685, 880, 685, isHindi ? 'बैटरी / DC स्रोत (DC Power Source)' : 'DC Battery Source', 'start', isHand)}
      `;
    }

    case 'photosynthesis': {
      return `
        <!-- Sun & Rays -->
        <circle cx="210" cy="215" r="56" fill="#facc15" stroke="#ea580c" stroke-width="4" />
        <line x1="265" y1="260" x2="435" y2="355" stroke="#f59e0b" stroke-width="4" marker-end="url(#arrRed)" />
        <line x1="245" y1="285" x2="415" y2="380" stroke="#f59e0b" stroke-width="4" marker-end="url(#arrRed)" />
        <!-- Stem & Roots -->
        <rect x="572" y="535" width="24" height="175" rx="8" fill="${isHand ? '#dcfce7' : '#15803d'}" stroke="${strokeMain}" stroke-width="2.5" />
        <path d="M584,710 Q520,735 470,760 M584,710 Q645,735 700,760" fill="none" stroke="#92400e" stroke-width="5" />
        <!-- Green Leaf Blade -->
        <path d="M584,545 C395,525 365,310 584,210 C805,310 775,525 584,545 Z" fill="${isHand ? '#dcfce7' : '#22c55e'}" stroke="#166534" stroke-width="4" />
        <line x1="584" y1="225" x2="584" y2="545" stroke="#166534" stroke-width="4" />
        <line x1="584" y1="330" x2="495" y2="295" stroke="#166534" stroke-width="2.5" />
        <line x1="584" y1="395" x2="465" y2="365" stroke="#166534" stroke-width="2.5" />
        <line x1="584" y1="330" x2="675" y2="295" stroke="#166534" stroke-width="2.5" />
        <line x1="584" y1="395" x2="705" y2="365" stroke="#166534" stroke-width="2.5" />
        <!-- CO2 Input Arrow -->
        <line x1="280" y1="450" x2="435" y2="450" stroke="#2563eb" stroke-width="4" marker-end="url(#arrBlue)" />
        <!-- O2 Output Arrow -->
        <line x1="735" y1="365" x2="905" y2="335" stroke="#16a34a" stroke-width="4" marker-end="url(#arrGreen)" />
        <!-- Glucose Output Arrow -->
        <line x1="735" y1="465" x2="905" y2="495" stroke="#ea580c" stroke-width="4" marker-end="url(#arrRed)" />
        <!-- Water Upward Arrow -->
        <line x1="584" y1="685" x2="584" y2="585" stroke="#0284c7" stroke-width="4" marker-end="url(#arrBlue)" />
        <!-- Labels -->
        <text x="210" y="305" text-anchor="middle" font-size="16" font-weight="800" fill="#b45309">${isHindi ? 'सूर्य का प्रकाश' : 'Sunlight Energy'}</text>
        <text x="245" y="455" text-anchor="end" font-size="16" font-weight="800" fill="#1d4ed8">${isHindi ? 'CO₂ (रंध्र द्वारा)' : 'CO2 (via Stomata)'}</text>
        <text x="920" y="340" text-anchor="start" font-size="16" font-weight="800" fill="#15803d">${isHindi ? 'ऑक्सीजन (O₂ मुक्त)' : 'Oxygen (O2 Released)'}</text>
        <text x="920" y="502" text-anchor="start" font-size="16" font-weight="800" fill="#c2410c">${isHindi ? 'ग्लूकोज़ (C₆H₁₂O₆ भोजन)' : 'Glucose (Food C6H12O6)'}</text>
        <text x="625" y="655" text-anchor="start" font-size="16" font-weight="800" fill="#0369a1">${isHindi ? 'जल (H₂O) व खनिज' : 'Water (H2O) from Roots'}</text>
        <rect x="255" y="742" width="690" height="44" rx="12" fill="${isHand ? '#fef9c3' : '#f1f5f9'}" stroke="#cbd5e1" stroke-width="1.5" />
        <text x="600" y="770" text-anchor="middle" font-size="15" font-weight="800" fill="#0f172a">6CO2 + 6H2O + Sunlight  -->  C6H12O6 (Glucose) + 6O2</text>
      `;
    }

    case 'digestive_system': {
      return `
        <!-- Mouth & Esophagus -->
        <ellipse cx="565" cy="175" rx="45" ry="22" fill="${isHand ? '#fee2e2' : '#fca5a5'}" stroke="${strokeMain}" stroke-width="3" />
        <rect x="550" y="197" width="30" height="145" rx="10" fill="${isHand ? '#ffedd5' : '#fdba74'}" stroke="${strokeMain}" stroke-width="3" />
        <!-- Liver -->
        <path d="M430,360 C430,320 535,320 545,380 C520,415 440,415 430,360 Z" fill="${isHand ? '#fee2e2' : '#b91c1c'}" stroke="${strokeMain}" stroke-width="3" />
        <!-- Stomach (J-shaped) -->
        <path d="M565,335 C635,335 680,415 620,468 C575,495 535,455 552,415 C565,390 555,360 565,335 Z" fill="${isHand ? '#fef3c7' : '#fb923c'}" stroke="${strokeMain}" stroke-width="3" />
        <!-- Pancreas -->
        <ellipse cx="628" cy="488" rx="52" ry="14" fill="${isHand ? '#fef9c3' : '#facc15'}" stroke="#a16207" stroke-width="2.5" />
        <!-- Large Intestine Frame -->
        <rect x="448" y="518" width="234" height="175" rx="34" fill="none" stroke="${isHand ? '#a78bfa' : '#8b5cf6'}" stroke-width="28" />
        <!-- Coiled Small Intestine -->
        <path d="M495,555 C540,540 605,555 630,575 C575,595 510,585 495,610 C535,632 615,618 632,642 C585,665 510,655 502,672" fill="none" stroke="#f43f5e" stroke-width="16" stroke-linecap="round" />
        ${calloutLine(525, 175, 305, 175, isHindi ? 'मुख गुहा (Mouth / Buccal Cavity)' : 'Mouth & Salivary Glands', 'end', isHand)}
        ${calloutLine(550, 270, 305, 275, isHindi ? 'ग्रासनली (Esophagus)' : 'Esophagus (Food Pipe)', 'end', isHand)}
        ${calloutLine(465, 375, 305, 385, isHindi ? 'यकृत (Liver)' : 'Liver (Secretes Bile)', 'end', isHand)}
        ${calloutLine(452, 595, 305, 595, isHindi ? 'बड़ी आँत (Large Intestine)' : 'Large Intestine', 'end', isHand)}
        ${calloutLine(638, 405, 865, 380, isHindi ? 'आमाशय (Stomach)' : 'Stomach (Digestive Juices)', 'start', isHand)}
        ${calloutLine(668, 488, 865, 490, isHindi ? 'अग्न्याशय (Pancreas)' : 'Pancreas', 'start', isHand)}
        ${calloutLine(622, 615, 865, 615, isHindi ? 'छोटी आँत (Small Intestine)' : 'Small Intestine (Absorption)', 'start', isHand)}
      `;
    }
  }
}

function buildPreset3DScene(id: OfflineDiagramPresetId): Study3DSceneSpec {
  switch (id) {
    case 'human_heart':
      return {
        backgroundMood: 'bio-lab',
        cameraPosition: [0, 1.3, 6.2],
        cameraTarget: [0, 0.2, 0],
        parts: [
          {
            id: 'right-atrium',
            name: 'Right Atrium',
            description: 'Receives deoxygenated blood from the body via Superior & Inferior Vena Cava.',
            geometry: 'ellipsoid',
            position: [-0.85, 0.75, 0.1],
            rotation: [0, 0, 0.2],
            scale: [0.72, 0.68, 0.62],
            color: '#3b82f6',
            materialType: 'organic',
            explodeOffset: [-1.1, 0.5, 0.2],
          },
          {
            id: 'right-ventricle',
            name: 'Right Ventricle',
            description: 'Pumps deoxygenated blood to the lungs through the pulmonary artery.',
            geometry: 'cone',
            position: [-0.62, -0.55, 0.2],
            rotation: [Math.PI, 0, -0.18],
            scale: [0.82, 1.35, 0.75],
            color: '#2563eb',
            materialType: 'organic',
            explodeOffset: [-1.0, -0.7, 0.3],
          },
          {
            id: 'left-atrium',
            name: 'Left Atrium',
            description: 'Receives oxygen-rich blood returning from the lungs via pulmonary veins.',
            geometry: 'ellipsoid',
            position: [0.85, 0.75, 0.05],
            rotation: [0, 0, -0.2],
            scale: [0.7, 0.66, 0.62],
            color: '#f87171',
            materialType: 'organic',
            explodeOffset: [1.1, 0.5, 0.2],
          },
          {
            id: 'left-ventricle',
            name: 'Left Ventricle',
            description: 'Thick muscular chamber that pumps oxygenated blood to the entire body.',
            geometry: 'cone',
            position: [0.58, -0.62, 0.15],
            rotation: [Math.PI, 0, 0.16],
            scale: [0.92, 1.48, 0.85],
            color: '#dc2626',
            materialType: 'organic',
            explodeOffset: [1.0, -0.75, 0.25],
          },
          {
            id: 'aorta',
            name: 'Aorta Arch',
            description: 'Largest artery in the human body carrying oxygenated blood from left ventricle.',
            geometry: 'tube',
            position: [0, 0, 0],
            rotation: [0, 0, 0],
            scale: [1, 1, 1],
            color: '#ef4444',
            materialType: 'glossy',
            tubeRadius: 0.22,
            curvePoints: [
              [0.35, 0.9, 0.1],
              [0.25, 1.85, 0.05],
              [0.95, 2.05, -0.1],
              [1.35, 1.25, -0.25],
            ],
            explodeOffset: [0.4, 1.2, 0],
          },
          {
            id: 'vena-cava',
            name: 'Superior Vena Cava',
            description: 'Major vein returning deoxygenated blood from upper body into right atrium.',
            geometry: 'cylinder',
            position: [-1.05, 1.65, -0.05],
            rotation: [0, 0, 0.08],
            scale: [0.24, 1.25, 0.24],
            color: '#1d4ed8',
            materialType: 'glossy',
            explodeOffset: [-0.9, 1.1, 0],
          },
          {
            id: 'septum',
            name: 'Muscular Septum',
            description: 'Dividing wall preventing mixing of oxygenated and deoxygenated blood.',
            geometry: 'box',
            position: [0, -0.1, 0],
            rotation: [0, 0, 0],
            scale: [0.2, 1.85, 0.85],
            color: '#b91c1c',
            materialType: 'matte',
            explodeOffset: [0, 0, -0.8],
          },
        ],
      };

    case 'plant_cell':
      return {
        backgroundMood: 'bio-lab',
        cameraPosition: [0, 3.2, 5.6],
        cameraTarget: [0, 0, 0],
        parts: [
          {
            id: 'cell-wall',
            name: 'Cell Wall',
            description: 'Rigid outer cellulose layer providing shape and mechanical protection.',
            geometry: 'box',
            position: [0, -0.35, 0],
            rotation: [0, 0, 0],
            scale: [4.2, 1.1, 3.1],
            color: '#16a34a',
            materialType: 'matte',
            opacity: 0.45,
            explodeOffset: [0, -0.85, 0],
          },
          {
            id: 'vacuole',
            name: 'Central Vacuole',
            description: 'Large fluid-filled sac maintaining turgor pressure and storing water & nutrients.',
            geometry: 'ellipsoid',
            position: [-0.55, 0.1, 0],
            rotation: [0, 0.15, 0],
            scale: [1.35, 0.85, 1.05],
            color: '#38bdf8',
            materialType: 'glass',
            opacity: 0.72,
            explodeOffset: [-1.1, 0.8, 0.2],
          },
          {
            id: 'nucleus',
            name: 'Nucleus',
            description: 'Control center of the cell containing genetic DNA material.',
            geometry: 'sphere',
            position: [1.15, 0.25, -0.45],
            rotation: [0, 0, 0],
            scale: [0.68, 0.68, 0.68],
            color: '#9333ea',
            materialType: 'glossy',
            explodeOffset: [1.1, 0.9, -0.4],
          },
          {
            id: 'chloroplast-1',
            name: 'Chloroplast',
            description: 'Green plastid containing chlorophyll where photosynthesis converts sunlight to glucose.',
            geometry: 'capsule',
            position: [1.05, 0.15, 0.85],
            rotation: [0, 0.5, Math.PI / 2],
            scale: [0.35, 0.65, 0.35],
            color: '#22c55e',
            materialType: 'organic',
            explodeOffset: [0.9, 0.7, 0.9],
          },
          {
            id: 'mitochondria',
            name: 'Mitochondria',
            description: 'Powerhouse of the cell generating ATP energy through cellular respiration.',
            geometry: 'capsule',
            position: [-1.25, 0.15, 0.85],
            rotation: [0, -0.4, Math.PI / 2],
            scale: [0.28, 0.62, 0.28],
            color: '#f97316',
            materialType: 'organic',
            explodeOffset: [-1.0, 0.6, 0.9],
          },
        ],
      };

    case 'solar_system':
      return {
        backgroundMood: 'deep-space',
        cameraPosition: [0, 4.4, 7.6],
        cameraTarget: [0, 0, 0],
        parts: [
          {
            id: 'sun',
            name: 'The Sun',
            description: 'Central star providing gravitational pull, heat, and light to all 8 planets.',
            geometry: 'sphere',
            position: [0, 0, 0],
            rotation: [0, 0, 0],
            scale: [1.05, 1.05, 1.05],
            color: '#facc15',
            materialType: 'emissive',
            explodeOffset: [0, 0.8, 0],
          },
          {
            id: 'mercury',
            name: 'Mercury',
            description: 'Smallest and innermost rocky planet closest to the Sun.',
            geometry: 'sphere',
            position: [1.45, 0, 0.35],
            rotation: [0, 0, 0],
            scale: [0.16, 0.16, 0.16],
            color: '#94a3b8',
            materialType: 'matte',
            explodeOffset: [0.5, 0.3, 0.2],
          },
          {
            id: 'venus',
            name: 'Venus',
            description: 'Hottest planet due to its dense carbon dioxide atmosphere.',
            geometry: 'sphere',
            position: [-1.95, 0, 0.8],
            rotation: [0, 0, 0],
            scale: [0.24, 0.24, 0.24],
            color: '#f59e0b',
            materialType: 'matte',
            explodeOffset: [-0.6, 0.35, 0.3],
          },
          {
            id: 'earth',
            name: 'Earth',
            description: 'Third planet from the Sun with liquid water, oxygen atmosphere, and life.',
            geometry: 'sphere',
            position: [2.4, 0, -1.25],
            rotation: [0, 0, 0.4],
            scale: [0.28, 0.28, 0.28],
            color: '#2563eb',
            materialType: 'glossy',
            explodeOffset: [0.8, 0.45, -0.4],
          },
          {
            id: 'mars',
            name: 'Mars',
            description: 'The Red Planet coated in iron oxide dust with Olympus Mons.',
            geometry: 'sphere',
            position: [-2.85, 0, -1.35],
            rotation: [0, 0, 0],
            scale: [0.22, 0.22, 0.22],
            color: '#ef4444',
            materialType: 'matte',
            explodeOffset: [-0.9, 0.3, -0.5],
          },
          {
            id: 'jupiter',
            name: 'Jupiter',
            description: 'Largest gas giant in the Solar System with the Great Red Spot.',
            geometry: 'sphere',
            position: [3.6, 0, 1.5],
            rotation: [0, 0, 0],
            scale: [0.58, 0.58, 0.58],
            color: '#d97706',
            materialType: 'matte',
            explodeOffset: [1.2, 0.5, 0.6],
          },
          {
            id: 'saturn',
            name: 'Saturn',
            description: 'Gas giant famous for its bright icy ring system.',
            geometry: 'sphere',
            position: [-4.1, 0, 2.0],
            rotation: [0, 0, 0],
            scale: [0.46, 0.46, 0.46],
            color: '#eab308',
            materialType: 'matte',
            explodeOffset: [-1.2, 0.5, 0.7],
          },
          {
            id: 'saturn-rings',
            name: 'Saturn Rings',
            description: 'Vast system of ice and rock particles orbiting Saturn.',
            geometry: 'ring',
            position: [-4.1, 0, 2.0],
            rotation: [1.2, 0.3, 0],
            scale: [0.95, 0.95, 0.95],
            color: '#fde047',
            materialType: 'glossy',
            explodeOffset: [-1.2, 0.9, 0.7],
            callout: false,
          },
          {
            id: 'neptune',
            name: 'Uranus & Neptune',
            description: 'Distant icy giant planets orbiting the outer Solar System.',
            geometry: 'sphere',
            position: [0.6, 0, -4.4],
            rotation: [0, 0, 0],
            scale: [0.36, 0.36, 0.36],
            color: '#38bdf8',
            materialType: 'glossy',
            explodeOffset: [0.3, 0.6, -1.2],
          },
        ],
      };

    case 'water_cycle':
      return {
        backgroundMood: 'earth-sky',
        cameraPosition: [0.5, 3.0, 6.6],
        cameraTarget: [0, 0.2, 0],
        parts: [
          {
            id: 'ocean',
            name: 'Ocean & Collection',
            description: 'Surface water body heated by the Sun to drive evaporation.',
            geometry: 'box',
            position: [1.35, -1.0, 0],
            rotation: [0, 0, 0],
            scale: [3.0, 0.55, 2.8],
            color: '#0ea5e9',
            materialType: 'glass',
            opacity: 0.85,
            explodeOffset: [0.8, -0.6, 0],
          },
          {
            id: 'mountain',
            name: 'Mountain & Runoff',
            description: 'Highland peaks where rain collects and flows back down into rivers and oceans.',
            geometry: 'cone',
            position: [-1.55, -0.1, -0.1],
            rotation: [0, 0, 0],
            scale: [1.55, 2.1, 1.55],
            color: '#64748b',
            materialType: 'matte',
            explodeOffset: [-1.0, -0.4, 0],
          },
          {
            id: 'sun',
            name: 'Solar Heat Source',
            description: 'Supplies thermal energy causing liquid water to evaporate into vapor.',
            geometry: 'sphere',
            position: [2.1, 2.1, -0.8],
            rotation: [0, 0, 0],
            scale: [0.62, 0.62, 0.62],
            color: '#facc15',
            materialType: 'emissive',
            explodeOffset: [0.8, 0.9, -0.4],
          },
          {
            id: 'evaporation',
            name: 'Evaporation Vapor',
            description: 'Water vapor rising upwards from oceans and rivers into the atmosphere.',
            geometry: 'tube',
            position: [0, 0, 0],
            rotation: [0, 0, 0],
            scale: [1, 1, 1],
            color: '#f97316',
            materialType: 'emissive',
            tubeRadius: 0.08,
            curvePoints: [
              [1.35, -0.5, 0],
              [1.15, 0.6, 0.1],
              [0.35, 1.75, 0],
            ],
            explodeOffset: [0.5, 0.7, 0.3],
          },
          {
            id: 'cloud',
            name: 'Condensation Cloud',
            description: 'Cool high-altitude air condenses water vapor into tiny cloud droplets.',
            geometry: 'ellipsoid',
            position: [-0.9, 1.95, 0],
            rotation: [0, 0, 0],
            scale: [1.45, 0.55, 0.9],
            color: '#e2e8f0',
            materialType: 'matte',
            explodeOffset: [-0.6, 1.0, 0],
          },
          {
            id: 'precipitation',
            name: 'Precipitation (Rain)',
            description: 'Heavy water droplets fall back to Earth as rain or snow.',
            geometry: 'cylinder',
            position: [-1.15, 0.95, 0.3],
            rotation: [0, 0, 0.12],
            scale: [0.1, 1.25, 0.1],
            color: '#2563eb',
            materialType: 'glass',
            explodeOffset: [-0.8, 0.4, 0.5],
          },
        ],
      };

    case 'structure_of_atom':
      return {
        backgroundMood: 'physics-lab',
        cameraPosition: [0, 2.2, 6.2],
        cameraTarget: [0, 0, 0],
        parts: [
          {
            id: 'nucleus',
            name: 'Atomic Nucleus',
            description: 'Dense positively charged center containing Protons (+) and Neutrons (0).',
            geometry: 'dodecahedron',
            position: [0, 0, 0],
            rotation: [0.3, 0.5, 0],
            scale: [0.55, 0.55, 0.55],
            color: '#ef4444',
            materialType: 'glossy',
            explodeOffset: [0, 0.5, 0],
          },
          {
            id: 'k-shell',
            name: 'K Shell (n = 1)',
            description: 'Innermost orbit holding up to 2 electrons.',
            geometry: 'torus',
            position: [0, 0, 0],
            rotation: [Math.PI / 2, 0.25, 0],
            scale: [1.3, 1.3, 1.3],
            color: '#38bdf8',
            materialType: 'metallic',
            explodeOffset: [0, 0.9, 0],
          },
          {
            id: 'l-shell',
            name: 'L Shell (n = 2)',
            description: 'Second energy orbit capable of holding up to 8 electrons.',
            geometry: 'torus',
            position: [0, 0, 0],
            rotation: [Math.PI / 2.6, -0.45, 0.3],
            scale: [2.1, 2.1, 2.1],
            color: '#a855f7',
            materialType: 'metallic',
            explodeOffset: [0, -0.8, 0],
          },
          {
            id: 'electron-1',
            name: 'Electron (e⁻)',
            description: 'Negatively charged subatomic particle revolving rapidly around the nucleus.',
            geometry: 'sphere',
            position: [1.3, 0.25, 0],
            rotation: [0, 0, 0],
            scale: [0.18, 0.18, 0.18],
            color: '#06b6d4',
            materialType: 'emissive',
            explodeOffset: [1.1, 0.6, 0.3],
          },
          {
            id: 'electron-2',
            name: 'Valence Electron',
            description: 'Outer-shell electron that participates in chemical bonding.',
            geometry: 'sphere',
            position: [-2.05, -0.45, 0.3],
            rotation: [0, 0, 0],
            scale: [0.18, 0.18, 0.18],
            color: '#c084fc',
            materialType: 'emissive',
            explodeOffset: [-1.1, -0.6, 0.5],
          },
        ],
      };

    case 'electric_motor':
      return {
        backgroundMood: 'physics-lab',
        cameraPosition: [1.4, 2.4, 6.2],
        cameraTarget: [0, 0, 0],
        parts: [
          {
            id: 'north-pole',
            name: 'North Magnet Pole (N)',
            description: 'Permanent magnet producing steady magnetic field lines from North to South.',
            geometry: 'box',
            position: [-2.0, 0.15, 0],
            rotation: [0, 0, 0],
            scale: [0.95, 1.6, 1.5],
            color: '#ef4444',
            materialType: 'metallic',
            explodeOffset: [-1.2, 0, 0],
          },
          {
            id: 'south-pole',
            name: 'South Magnet Pole (S)',
            description: 'Opposing South pole completing the uniform magnetic field across the coil.',
            geometry: 'box',
            position: [2.0, 0.15, 0],
            rotation: [0, 0, 0],
            scale: [0.95, 1.6, 1.5],
            color: '#2563eb',
            materialType: 'metallic',
            explodeOffset: [1.2, 0, 0],
          },
          {
            id: 'armature-coil',
            name: 'Armature Coil (ABCD)',
            description: 'Current-carrying copper loop experiencing torque (Fleming Left-Hand Rule).',
            geometry: 'torus',
            position: [0, 0.25, 0],
            rotation: [0, 0.35, 0],
            scale: [1.05, 0.9, 0.9],
            color: '#ea580c',
            materialType: 'metallic',
            explodeOffset: [0, 1.0, 0],
          },
          {
            id: 'commutator',
            name: 'Split Ring Commutator',
            description: 'Reverses current direction every half rotation so the motor spins continuously.',
            geometry: 'cylinder',
            position: [0, 0.25, 1.35],
            rotation: [Math.PI / 2, 0, 0],
            scale: [0.35, 0.45, 0.35],
            color: '#eab308',
            materialType: 'metallic',
            explodeOffset: [0, 0, 1.1],
          },
          {
            id: 'brushes',
            name: 'Carbon Brushes',
            description: 'Stationary conducting blocks pressing lightly on the split ring to feed DC power.',
            geometry: 'box',
            position: [0, -0.35, 1.35],
            rotation: [0, 0, 0],
            scale: [1.25, 0.28, 0.38],
            color: '#334155',
            materialType: 'matte',
            explodeOffset: [0, -0.9, 0.8],
          },
        ],
      };

    case 'photosynthesis':
      return {
        backgroundMood: 'bio-lab',
        cameraPosition: [0.6, 2.5, 6.0],
        cameraTarget: [0, 0.2, 0],
        parts: [
          {
            id: 'leaf-blade',
            name: 'Green Leaf Blade',
            description: 'Primary photosynthetic organ packed with chlorophyll-rich mesophyll cells.',
            geometry: 'ellipsoid',
            position: [0, 0.35, 0],
            rotation: [0.25, 0, 0.15],
            scale: [2.1, 0.25, 1.25],
            color: '#22c55e',
            materialType: 'organic',
            explodeOffset: [0, 0.2, 0],
          },
          {
            id: 'sunlight',
            name: 'Sunlight Source',
            description: 'Light photons absorbed by chlorophyll to power glucose synthesis.',
            geometry: 'sphere',
            position: [-1.85, 2.0, -0.5],
            rotation: [0, 0, 0],
            scale: [0.58, 0.58, 0.58],
            color: '#facc15',
            materialType: 'emissive',
            explodeOffset: [-0.8, 0.9, -0.4],
          },
          {
            id: 'chloroplast-cluster',
            name: 'Chloroplasts',
            description: 'Microscopic green organelles inside leaf cells that synthesize glucose.',
            geometry: 'capsule',
            position: [0.2, 0.72, 0.15],
            rotation: [0, 0, Math.PI / 2],
            scale: [0.28, 0.65, 0.28],
            color: '#15803d',
            materialType: 'glossy',
            explodeOffset: [0, 1.0, 0.3],
          },
          {
            id: 'water-stem',
            name: 'Xylem Water Transport',
            description: 'Absorbs water and minerals from soil through roots up to the leaf.',
            geometry: 'cylinder',
            position: [0, -0.85, 0],
            rotation: [0, 0, 0],
            scale: [0.24, 1.65, 0.24],
            color: '#0284c7',
            materialType: 'glass',
            explodeOffset: [0, -1.0, 0],
          },
          {
            id: 'oxygen-output',
            name: 'Oxygen (O₂) Output',
            description: 'Clean oxygen gas released back into the atmosphere through stomata.',
            geometry: 'sphere',
            position: [1.85, 1.45, 0.4],
            rotation: [0, 0, 0],
            scale: [0.35, 0.35, 0.35],
            color: '#38bdf8',
            materialType: 'emissive',
            explodeOffset: [1.0, 0.8, 0.5],
          },
        ],
      };

    case 'digestive_system':
      return {
        backgroundMood: 'bio-lab',
        cameraPosition: [0, 0.6, 6.8],
        cameraTarget: [0, 0, 0],
        parts: [
          {
            id: 'esophagus',
            name: 'Esophagus (Food Pipe)',
            description: 'Muscular tube moving chewed food from mouth to stomach via peristalsis.',
            geometry: 'cylinder',
            position: [0, 2.0, 0],
            rotation: [0, 0, 0],
            scale: [0.24, 1.45, 0.24],
            color: '#fb923c',
            materialType: 'organic',
            explodeOffset: [0, 1.0, 0],
          },
          {
            id: 'liver',
            name: 'Liver',
            description: 'Largest internal gland producing bile juice to emulsify fats.',
            geometry: 'ellipsoid',
            position: [-0.95, 0.85, 0.15],
            rotation: [0, 0, -0.25],
            scale: [0.85, 0.55, 0.55],
            color: '#b91c1c',
            materialType: 'organic',
            explodeOffset: [-1.1, 0.5, 0.2],
          },
          {
            id: 'stomach',
            name: 'Stomach',
            description: 'J-shaped muscular sac churning food with HCl acid and pepsin enzyme.',
            geometry: 'capsule',
            position: [0.65, 0.72, 0.1],
            rotation: [0, 0, -0.55],
            scale: [0.55, 0.9, 0.5],
            color: '#f97316',
            materialType: 'organic',
            explodeOffset: [1.1, 0.45, 0.2],
          },
          {
            id: 'small-intestine',
            name: 'Small Intestine',
            description: 'Long coiled tube where complete digestion & nutrient absorption occur via villi.',
            geometry: 'torus',
            position: [0, -0.75, 0.18],
            rotation: [0.2, 0, 0],
            scale: [0.95, 0.85, 0.65],
            color: '#f43f5e',
            materialType: 'organic',
            explodeOffset: [0, -0.5, 1.0],
          },
          {
            id: 'large-intestine',
            name: 'Large Intestine',
            description: 'Absorbs remaining water and salts from undigested food before excretion.',
            geometry: 'torus',
            position: [0, -0.82, -0.1],
            rotation: [0, 0, 0],
            scale: [1.45, 1.25, 0.55],
            color: '#8b5cf6',
            materialType: 'matte',
            explodeOffset: [0, -1.0, -0.7],
          },
        ],
      };
  }
}

interface LocalizedMeta {
  titleEn: string;
  titleHi: string;
  subject: string;
  summaryEn: string;
  summaryHi: string;
  labelsEn: StudyDiagramLabelItem[];
  labelsHi: StudyDiagramLabelItem[];
  keyPointsEn: string[];
  keyPointsHi: string[];
}

const PRESET_METADATA: Record<OfflineDiagramPresetId, LocalizedMeta> = {
  human_heart: {
    titleEn: 'Internal Structure of Human Heart',
    titleHi: 'मानव हृदय की आंतरिक संरचना',
    subject: 'Biology',
    summaryEn:
      'The human heart is a four-chambered muscular pumping organ that maintains double circulation—sending deoxygenated blood to the lungs and oxygenated blood throughout the body.',
    summaryHi:
      'मानव हृदय चार कक्षों वाला मांसपेशीय अंग है जो दोहरे परिसंचरण द्वारा अशुद्ध रक्त को फेफड़ों में और शुद्ध रक्त को पूरे शरीर में पंप करता है।',
    labelsEn: [
      { name: 'Right Atrium', role: 'Receives deoxygenated blood from the body via Vena Cava.' },
      { name: 'Right Ventricle', role: 'Pumps deoxygenated blood to the lungs via Pulmonary Artery.' },
      { name: 'Left Atrium', role: 'Receives oxygen-rich blood from lungs via Pulmonary Veins.' },
      { name: 'Left Ventricle', role: 'Thickest chamber; pumps oxygenated blood to body via Aorta.' },
      { name: 'Aorta & Septum', role: 'Aorta distributes blood; Septum separates oxygen-rich & poor blood.' },
    ],
    labelsHi: [
      { name: 'दायाँ आलिंद (Right Atrium)', role: 'महाशिरा द्वारा शरीर से अशुद्ध रक्त प्राप्त करता है।' },
      { name: 'दायाँ निलय (Right Ventricle)', role: 'अशुद्ध रक्त को फेफड़ों तक पंप करता है।' },
      { name: 'बायाँ आलिंद (Left Atrium)', role: 'फेफड़ों से ऑक्सीजन युक्त शुद्ध रक्त प्राप्त करता है।' },
      { name: 'बायाँ निलय (Left Ventricle)', role: 'महाधमनी द्वारा पूरे शरीर में शुद्ध रक्त भेजता है।' },
      { name: 'विभाजिका (Septum)', role: 'शुद्ध और अशुद्ध रक्त को आपस में मिलने से रोकती है।' },
    ],
    keyPointsEn: [
      '4 chambers: 2 upper atria (receiving) and 2 lower ventricles (pumping).',
      'Left ventricle has the thickest muscular wall to pump blood at high pressure.',
      'Valves ensure unidirectional flow of blood without backflow.',
    ],
    keyPointsHi: [
      'हृदय में 4 कक्ष होते हैं: 2 ऊपरी आलिंद और 2 निचले निलय।',
      'बाएँ निलय की दीवार सबसे मोटी होती है क्योंकि यह पूरे शरीर में रक्त पंप करता है।',
      'वाल्व रक्त को केवल एक ही दिशा में प्रवाहित होने देते हैं।',
    ],
  },
  plant_cell: {
    titleEn: 'Labeled Structure of Plant Cell',
    titleHi: 'पादप कोशिका की नामांकित संरचना',
    subject: 'Biology',
    summaryEn:
      'A eukaryotic plant cell features a rigid cellulose cell wall, chloroplasts for photosynthesis, and a large central vacuole that keeps the cell turgid.',
    summaryHi:
      'पादप कोशिका में सेलुलोज की कठोर कोशिका भित्ति, प्रकाश संश्लेषण के लिए हरितलवक और एक बड़ी केंद्रीय रिक्तिका होती है।',
    labelsEn: [
      { name: 'Cell Wall', role: 'Rigid cellulose outer layer giving shape and protection.' },
      { name: 'Chloroplast', role: 'Contains green chlorophyll to make food by photosynthesis.' },
      { name: 'Large Vacuole', role: 'Stores water, nutrients, and maintains cell turgidity.' },
      { name: 'Nucleus', role: 'Controls all cell functions and holds genetic DNA.' },
      { name: 'Mitochondria', role: 'Powerhouse of the cell releasing ATP energy.' },
    ],
    labelsHi: [
      { name: 'कोशिका भित्ति', role: 'सेलुलोज की मजबूत बाहरी परत जो आकार और सुरक्षा देती है।' },
      { name: 'हरितलवक (Chloroplast)', role: 'क्लोरोफिल की मदद से प्रकाश संश्लेषण द्वारा भोजन बनाता है।' },
      { name: 'केंद्रीय रिक्तिका', role: 'जल व पोषक तत्वों का संग्रहण कर कोशिका को तना हुआ रखती है।' },
      { name: 'केंद्रक (Nucleus)', role: 'कोशिका का नियंत्रण केंद्र जिसमें DNA होता है।' },
      { name: 'माइटोकॉन्ड्रिया', role: 'कोशिका का ऊर्जा गृह (ATP निर्माण)।' },
    ],
    keyPointsEn: [
      'Cell wall and chloroplasts are unique to plant cells (absent in animal cells).',
      'Central vacuole occupies 50%–80% of mature plant cell volume.',
      'Nucleus is pushed toward the periphery due to the large vacuole.',
    ],
    keyPointsHi: [
      'कोशिका भित्ति और हरितलवक केवल पादप कोशिका में पाए जाते हैं।',
      'बड़ी केंद्रीय रिक्तिका कोशिका का अधिकांश भाग घेरती है।',
      'माइटोकॉन्ड्रिया कोशिका को कार्य करने के लिए ऊर्जा देता है।',
    ],
  },
  solar_system: {
    titleEn: 'The Solar System (Sun & 8 Planets)',
    titleHi: 'सौरमंडल (सूर्य और 8 ग्रह)',
    subject: 'Geography',
    summaryEn:
      'Our Solar System consists of the Sun at the center and 8 planets revolving in elliptical orbits: 4 inner rocky planets and 4 outer gas/ice giants.',
    summaryHi:
      'सौरमंडल के केंद्र में सूर्य है और इसके चारों ओर 8 ग्रह अपनी दीर्घवृत्ताकार कक्षाओं में परिक्रमा करते हैं।',
    labelsEn: [
      { name: 'Sun', role: 'Central star containing 99.8% of the Solar System mass.' },
      { name: 'Inner Planets', role: 'Mercury, Venus, Earth, and Mars — rocky terrestrial planets.' },
      { name: 'Jupiter & Saturn', role: 'Largest gas giants; Saturn has iconic icy rings.' },
      { name: 'Uranus & Neptune', role: 'Cold outer ice giants with long orbital periods.' },
    ],
    labelsHi: [
      { name: 'सूर्य (Sun)', role: 'सौरमंडल का केंद्र जो प्रकाश और ऊष्मा प्रदान करता है।' },
      { name: 'आंतरिक ग्रह', role: 'बुध, शुक्र, पृथ्वी और मंगल — चट्टानी ग्रह।' },
      { name: 'बृहस्पति व शनि', role: 'सबसे बड़े गैसीय ग्रह; शनि के चारों ओर सुंदर वलय हैं।' },
      { name: 'अरुण व वरुण', role: 'सूर्य से सबसे दूर स्थित बर्फीले ग्रह।' },
    ],
    keyPointsEn: [
      'Order from Sun: Mercury, Venus, Earth, Mars, Jupiter, Saturn, Uranus, Neptune.',
      'Venus is the hottest planet; Jupiter is the largest planet.',
      'Earth lies in the habitable Goldilocks zone supporting liquid water and life.',
    ],
    keyPointsHi: [
      'सूर्य से क्रम: बुध, शुक्र, पृथ्वी, मंगल, बृहस्पति, शनि, अरुण, वरुण।',
      'शुक्र सबसे गर्म और बृहस्पति सबसे बड़ा ग्रह है।',
      'पृथ्वी एकमात्र ज्ञात ग्रह है जहाँ जीवन और द्रव जल मौजूद है।',
    ],
  },
  water_cycle: {
    titleEn: 'The Water Cycle (Hydrological Cycle)',
    titleHi: 'जल चक्र (Water Cycle)',
    subject: 'Geography',
    summaryEn:
      'The water cycle describes the continuous movement of water on, above, and below Earth’s surface through evaporation, condensation, precipitation, and collection.',
    summaryHi:
      'जल चक्र पृथ्वी पर जल के निरंतर वाष्पीकरण, संघनन, वर्षण और संग्रहण की प्राकृतिक प्रक्रिया है।',
    labelsEn: [
      { name: 'Evaporation', role: 'Solar heat turns liquid ocean/river water into rising vapor.' },
      { name: 'Condensation', role: 'Water vapor cools high in the sky to form clouds.' },
      { name: 'Precipitation', role: 'Heavy droplets fall back as rain, hail, or snow.' },
      { name: 'Collection & Runoff', role: 'Rainwater flows from land/mountains back into oceans.' },
    ],
    labelsHi: [
      { name: 'वाष्पीकरण', role: 'सूर्य की गर्मी से पानी भाप बनकर ऊपर उठता है।' },
      { name: 'संघनन', role: 'ऊपर ठंडी हवा में भाप मिलकर बादल बनाती है।' },
      { name: 'वर्षण', role: 'बादलों से पानी बारिश या बर्फ के रूप में नीचे गिरता है।' },
      { name: 'संग्रहण', role: 'वर्षा का जल नदियों और समुद्रों में वापस एकत्र हो जाता है।' },
    ],
    keyPointsEn: [
      'Driven primarily by solar energy and Earth’s gravity.',
      'Total quantity of water on Earth remains conserved in a closed cycle.',
      'Plants also release water vapor into the air via transpiration.',
    ],
    keyPointsHi: [
      'जल चक्र मुख्य रूप से सौर ऊर्जा और गुरुत्वाकर्षण द्वारा चलता है।',
      'इस चक्र से पृथ्वी पर ताजे जल की निरंतर पूर्ति होती रहती है।',
      'पौधे भी वाष्पोत्सर्जन द्वारा जलवाष्प छोड़ते हैं।',
    ],
  },
  structure_of_atom: {
    titleEn: 'Bohr Atomic Model (Structure of Atom)',
    titleHi: 'परमाणु की संरचना (बोर मॉडल)',
    subject: 'Chemistry',
    summaryEn:
      'An atom has a tiny dense nucleus of positively charged protons and neutral neutrons at the center, surrounded by negatively charged electrons orbiting in discrete shells (K, L, M).',
    summaryHi:
      'परमाणु के केंद्र में धनावेशित प्रोटॉन व उदासीन न्यूट्रॉन वाला नाभिक होता है और चारों ओर निश्चित कक्षों (K, L, M) में ऋणावेशित इलेक्ट्रॉन घूमते हैं।',
    labelsEn: [
      { name: 'Nucleus', role: 'Central core containing protons (+1) and neutrons (0).' },
      { name: 'K Shell (n=1)', role: 'First shell holding a maximum of 2 electrons.' },
      { name: 'L Shell (n=2)', role: 'Second shell holding a maximum of 8 electrons.' },
      { name: 'M Shell (n=3)', role: 'Third shell following the 2n² rule (up to 18 electrons).' },
    ],
    labelsHi: [
      { name: 'नाभिक (Nucleus)', role: 'केंद्र में स्थित प्रोटॉन (+) और न्यूट्रॉन (0) का समूह।' },
      { name: 'K कक्ष (n=1)', role: 'पहला ऊर्जा स्तर, अधिकतम 2 इलेक्ट्रॉन।' },
      { name: 'L कक्ष (n=2)', role: 'दूसरा ऊर्जा स्तर, अधिकतम 8 इलेक्ट्रॉन।' },
      { name: 'M कक्ष (n=3)', role: 'तीसरा ऊर्जा स्तर, 2n² नियम के अनुसार।' },
    ],
    keyPointsEn: [
      'Maximum electrons per shell = 2n² (K=2, L=8, M=18, N=32).',
      'An electrically neutral atom has equal numbers of protons and electrons.',
      'Atomic Number (Z) = Number of protons; Mass Number (A) = Protons + Neutrons.',
    ],
    keyPointsHi: [
      'किसी कक्ष में अधिकतम इलेक्ट्रॉन = 2n² (K=2, L=8, M=18)।',
      'उदासीन परमाणु में प्रोटॉन और इलेक्ट्रॉन की संख्या बराबर होती है।',
      'परमाणु क्रमांक (Z) = प्रोटॉन की संख्या; द्रव्यमान संख्या = प्रोटॉन + न्यूट्रॉन।',
    ],
  },
  electric_motor: {
    titleEn: 'Simple DC Electric Motor',
    titleHi: 'सरल DC विद्युत मोटर',
    subject: 'Physics',
    summaryEn:
      'An electric motor converts electrical energy into mechanical rotational energy using the magnetic force acting on a current-carrying coil placed between magnet poles.',
    summaryHi:
      'विद्युत मोटर विद्युत ऊर्जा को यांत्रिक घूर्णन ऊर्जा में बदलती है। यह चुंबकीय क्षेत्र में धारावाही कुंडली पर लगने वाले बल के सिद्धांत पर काम करती है।',
    labelsEn: [
      { name: 'Magnet Poles (N & S)', role: 'Create a strong uniform magnetic field across the coil.' },
      { name: 'Armature Coil (ABCD)', role: 'Insulated copper coil that rotates when current flows.' },
      { name: 'Split Ring Commutator', role: 'Reverses current every half turn for continuous rotation.' },
      { name: 'Carbon Brushes', role: 'Sliding contacts supplying DC current from battery to rings.' },
    ],
    labelsHi: [
      { name: 'चुंबक ध्रुव (N व S)', role: 'कुंडली के आर-पार समान चुंबकीय क्षेत्र उत्पन्न करते हैं।' },
      { name: 'आर्मेचर कुंडली (ABCD)', role: 'धारा प्रवाहित होने पर बल के कारण घूमती है।' },
      { name: 'विभक्त वलय (Commutator)', role: 'हर आधे चक्कर में धारा की दिशा बदलकर निरंतर घूर्णन कराता है।' },
      { name: 'कार्बन ब्रश', role: 'बैटरी से वलय तक धारा पहुँचाने का कार्य करते हैं।' },
    ],
    keyPointsEn: [
      'Principle: A current-carrying conductor in a magnetic field experiences a force.',
      'Force direction is determined by Fleming’s Left-Hand Rule.',
      'Used in fans, mixers, washing machines, electric vehicles, and pumps.',
    ],
    keyPointsHi: [
      'सिद्धांत: चुंबकीय क्षेत्र में रखे धारावाही चालक पर बल लगता है।',
      'बल की दिशा फ्लेमिंग के वाम-हस्त नियम से ज्ञात की जाती है।',
      'उपयोग: पंखे, मिक्सर, वाशिंग मशीन, पंप और इलेक्ट्रिक वाहनों में।',
    ],
  },
  photosynthesis: {
    titleEn: 'Process of Photosynthesis in Green Leaf',
    titleHi: 'हरे पत्ते में प्रकाश संश्लेषण की प्रक्रिया',
    subject: 'Biology',
    summaryEn:
      'Photosynthesis is the process by which green plants use sunlight, carbon dioxide, and water inside chlorophyll to synthesize glucose food and release oxygen.',
    summaryHi:
      'प्रकाश संश्लेषण वह प्रक्रिया है जिसमें हरे पौधे सूर्य के प्रकाश, कार्बन डाइऑक्साइड और जल की सहायता से क्लोरोफिल में ग्लूकोज़ बनाते हैं और ऑक्सीजन छोड़ते हैं।',
    labelsEn: [
      { name: 'Sunlight & Chlorophyll', role: 'Chlorophyll traps solar energy inside green leaves.' },
      { name: 'CO₂ Intake', role: 'Enters leaf through tiny pores called Stomata.' },
      { name: 'Water (H₂O)', role: 'Absorbed by roots and carried upward through Xylem.' },
      { name: 'Glucose & O₂ Output', role: 'Produces glucose food and releases life-giving oxygen.' },
    ],
    labelsHi: [
      { name: 'सूर्य का प्रकाश व क्लोरोफिल', role: 'पत्ते का क्लोरोफिल सौर ऊर्जा को अवशोषित करता है।' },
      { name: 'CO₂ अवशोषण', role: 'पत्तियों के सूक्ष्म रंध्रों (Stomata) द्वारा प्रवेश करती है।' },
      { name: 'जल (H₂O)', role: 'जड़ों से अवशोषित होकर जाइलम द्वारा पत्ते तक पहुँचता है।' },
      { name: 'ग्लूकोज़ व ऑक्सीजन', role: 'भोजन (C₆H₁₂O₆) बनता है और ऑक्सीजन वायुमंडल में मुक्त होती है।' },
    ],
    keyPointsEn: [
      'Balanced Equation: 6CO₂ + 6H₂O + Sunlight → C₆H₁₂O₆ + 6O₂.',
      'Takes place inside chloroplasts of green plant cells.',
      'Converts light energy into stored chemical energy.',
    ],
    keyPointsHi: [
      'संतुलित समीकरण: 6CO₂ + 6H₂O + सूर्य का प्रकाश → C₆H₁₂O₆ + 6O₂।',
      'यह क्रिया पौधों की कोशिकाओं के हरितलवक (Chloroplast) में होती है।',
      'सौर ऊर्जा रासायनिक ऊर्जा (भोजन) में परिवर्तित होती है।',
    ],
  },
  digestive_system: {
    titleEn: 'Human Digestive System',
    titleHi: 'मानव पाचन तंत्र',
    subject: 'Biology',
    summaryEn:
      'The human digestive system breaks complex food into absorbable nutrients through mechanical chewing and enzymatic digestion from the mouth to the intestines.',
    summaryHi:
      'मानव पाचन तंत्र मुख से लेकर आँतों तक जटिल भोजन को सरल पोषक तत्वों में तोड़कर शरीर द्वारा अवशोषित करने योग्य बनाता है।',
    labelsEn: [
      { name: 'Mouth & Esophagus', role: 'Saliva starts starch digestion; esophagus pushes food to stomach.' },
      { name: 'Stomach', role: 'Secretes HCl acid and pepsin to digest proteins.' },
      { name: 'Liver & Pancreas', role: 'Liver secretes bile for fats; pancreas releases digestive enzymes.' },
      { name: 'Small Intestine', role: 'Site of complete digestion and nutrient absorption via villi.' },
      { name: 'Large Intestine', role: 'Absorbs water and minerals from undigested waste.' },
    ],
    labelsHi: [
      { name: 'मुख व ग्रासनली', role: 'लार स्टार्च का पाचन शुरू करती है और ग्रासनली भोजन को आमाशय तक ले जाती है।' },
      { name: 'आमाशय (Stomach)', role: 'HCl अम्ल और पेप्सिन द्वारा प्रोटीन का पाचन करता है।' },
      { name: 'यकृत व अग्न्याशय', role: 'यकृत पित्त रस और अग्न्याशय पाचक एंजाइम स्रावित करता है।' },
      { name: 'छोटी आँत', role: 'भोजन का पूर्ण पाचन और रसांकुरों द्वारा पोषक तत्वों का अवशोषण।' },
      { name: 'बड़ी आँत', role: 'अपचे भोजन से जल और खनिजों का अवशोषण करती है।' },
    ],
    keyPointsEn: [
      'Digestion begins in the mouth with salivary amylase enzyme.',
      'Small intestine is the longest part of the alimentary canal (~6 meters).',
      'Villi increase surface area massively for rapid nutrient absorption.',
    ],
    keyPointsHi: [
      'पाचन की शुरुआत मुख से ही लार एमाइलेज द्वारा हो जाती है।',
      'छोटी आँत आहार नाल का सबसे लंबा भाग होती है।',
      'रसांकुर (Villi) पोषक तत्वों के अवशोषण की सतह बढ़ाते हैं।',
    ],
  },
};

export function generateOfflinePresetDiagram(params: {
  topic: string;
  style: StudyDiagramStyle;
  language?: string;
}): StudyDiagramResult | null {
  const presetId = matchOfflinePresetId(params.topic);
  if (!presetId) return null;

  const meta = PRESET_METADATA[presetId];
  const lang = params.language || 'English';
  const isHindi = lang.toLowerCase().includes('hindi') || lang.toLowerCase().includes('marathi');

  const title = isHindi ? meta.titleHi : meta.titleEn;
  const summary = isHindi ? meta.summaryHi : meta.summaryEn;
  const labels = isHindi ? meta.labelsHi : meta.labelsEn;
  const keyPoints = isHindi ? meta.keyPointsHi : meta.keyPointsEn;

  if (params.style === '3d') {
    return {
      title,
      subject: meta.subject,
      style: '3d',
      language: lang,
      summary,
      labels,
      keyPoints,
      scene3d: buildPreset3DScene(presetId),
    };
  }

  const subtitle =
    params.style === 'handwritten'
      ? isHindi
        ? 'हस्तलिखित नोटबुक आरेख · ऑफ़लाइन रेडी'
        : 'Handwritten Notebook Sketch · Offline Ready'
      : isHindi
        ? 'एनसीईआरटी मानक पाठ्यपुस्तक आरेख · ऑफ़लाइन रेडी'
        : 'Labeled Textbook Diagram · Offline Ready';

  const body = buildPresetBodySvg(presetId, params.style, isHindi);
  const svg = wrapDiagramSvg(title, subtitle, params.style, body);

  return {
    title,
    subject: meta.subject,
    style: params.style,
    language: lang,
    summary,
    labels,
    keyPoints,
    imageUrl: `/assets/diagrams/${presetId}.jpg`,
    svg,
  };
}
