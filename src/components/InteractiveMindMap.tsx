import React, { useEffect, useMemo, useState } from 'react';
import {
  BookmarkPlus,
  CheckCircle2,
  GitBranch,
  Lightbulb,
  Loader2,
  Minus,
  Plus,
  RotateCcw,
  Volume2,
} from 'lucide-react';
import { useAuth } from '../lib/AuthContext';
import { useLanguage } from '../lib/LanguageContext';
import { useVoiceStudio } from '../lib/VoiceStudioContext';
import {
  fetchInteractiveMindMap,
  type MindMapNode,
  type MindMapResult,
} from '../lib/studyFeaturesApi';
import { addAutoFlashcards } from '../lib/flashcardsStore';
import { consumeStudyBridge } from '../lib/studyBridge';

interface PositionedNode extends MindMapNode {
  x: number;
  y: number;
}

export const InteractiveMindMap: React.FC = () => {
  const { user } = useAuth();
  const { aiLanguage } = useLanguage();
  const { speakText, stopSpeaking } = useVoiceStudio();

  const [inputText, setInputText] = useState('');
  const [topicTitle, setTopicTitle] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [mapData, setMapData] = useState<MindMapResult | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [expandedIds, setExpandedIds] = useState<Set<string>>(new Set());
  const [showHindi, setShowHindi] = useState<boolean>(aiLanguage === 'Hindi');
  const [showExample, setShowExample] = useState(true);
  const [zoom, setZoom] = useState(1);
  const [toast, setToast] = useState<string | null>(null);

  const handleGenerate = async (overrideText?: string, overrideTopic?: string) => {
    const src = (overrideText ?? inputText).trim();
    const t = (overrideTopic ?? topicTitle).trim();
    if (!src && !t) {
      setError('Enter a topic or paste a chapter summary to build your interactive mind map.');
      return;
    }
    setLoading(true);
    setError(null);
    stopSpeaking();
    try {
      const data = await fetchInteractiveMindMap({
        sourceText: src || t,
        topic: t || undefined,
        language: aiLanguage || 'English',
      });
      setMapData(data);
      const root = data.nodes[0];
      setSelectedId(root?.id || null);
      setExpandedIds(new Set(data.nodes.filter((n) => n.level <= 1).map((n) => n.id)));
      setZoom(1);
    } catch (err: any) {
      setError(err?.message || 'Could not generate mind map right now.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const bridge = consumeStudyBridge('mindmap');
    if (bridge) {
      if (bridge.topic) setTopicTitle(bridge.topic);
      if (bridge.text) setInputText(bridge.text);
      if (bridge.autoSubmit) {
        void handleGenerate(bridge.text || bridge.topic, bridge.topic);
      }
    }
  }, []);

  const layout = useMemo(() => {
    if (!mapData || mapData.nodes.length === 0) return { nodes: [] as PositionedNode[], visibleIds: new Set<string>() };
    const root = mapData.nodes.find((n) => n.level === 0) || mapData.nodes[0];
    const branches = mapData.nodes.filter((n) => n.id !== root.id && n.level === 1);
    const children = mapData.nodes.filter((n) => n.level === 2);

    const cx = 400;
    const cy = 240;
    const positioned: PositionedNode[] = [{ ...root, x: cx, y: cy }];
    const visibleIds = new Set<string>([root.id]);

    branches.forEach((b, i) => {
      const angle = (2 * Math.PI * i) / Math.max(1, branches.length) - Math.PI / 2;
      const bx = cx + Math.cos(angle) * 180;
      const by = cy + Math.sin(angle) * 145;
      positioned.push({ ...b, x: bx, y: by });
      visibleIds.add(b.id);

      if (expandedIds.has(b.id)) {
        const kids = children.filter((c) => c.parentId === b.id);
        kids.forEach((k, ki) => {
          const spread = (ki - (kids.length - 1) / 2) * 0.42;
          const ka = angle + spread;
          positioned.push({
            ...k,
            x: Math.max(76, Math.min(724, cx + Math.cos(ka) * 305)),
            y: Math.max(48, Math.min(432, cy + Math.sin(ka) * 205)),
          });
          visibleIds.add(k.id);
        });
      }
    });

    return { nodes: positioned, visibleIds };
  }, [mapData, expandedIds]);

  const selectedNode = mapData?.nodes.find((n) => n.id === selectedId) || mapData?.nodes[0] || null;
  const nodeById = useMemo(() => {
    const m = new Map<string, PositionedNode>();
    layout.nodes.forEach((n) => m.set(n.id, n));
    return m;
  }, [layout.nodes]);

  const handleTapNode = (node: PositionedNode) => {
    setSelectedId(node.id);
    if (node.level === 1) {
      setExpandedIds((prev) => {
        const next = new Set(prev);
        if (next.has(node.id)) next.delete(node.id);
        else next.add(node.id);
        return next;
      });
    }
  };

  const handleSpeakNode = () => {
    if (!selectedNode) return;
    const label = showHindi ? selectedNode.labelHi : selectedNode.label;
    const summary = showHindi ? selectedNode.summaryHi : selectedNode.summary;
    const text = showExample && selectedNode.realWorldExample
      ? `${label}. ${summary} Example: ${selectedNode.realWorldExample}`
      : `${label}. ${summary}`;
    void speakText(text, { language: showHindi ? 'Hindi' : 'English' });
  };

  const handleSaveNodeFlashcard = () => {
    if (!selectedNode || !mapData) return;
    const { added } = addAutoFlashcards({
      sourceType: 'mind_map',
      user,
      cards: [
        {
          subject: mapData.subject,
          front: `${selectedNode.label} (${mapData.title})`,
          frontHi: `${selectedNode.labelHi} (${mapData.title})`,
          back: selectedNode.summary,
          backHi: selectedNode.summaryHi,
          example: selectedNode.realWorldExample || selectedNode.formula,
        },
      ],
    });
    setToast(added > 0 ? 'Node saved as a bilingual flashcard!' : 'Already saved in your flashcards.');
    window.setTimeout(() => setToast(null), 3000);
  };

  return (
    <div className="space-y-4">
      {toast && (
        <div className="px-4 py-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-xs font-semibold text-emerald-700 dark:text-emerald-300 flex items-center gap-2">
          <CheckCircle2 size={15} />
          <span>{toast}</span>
        </div>
      )}

      {/* Input Bar */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-base font-bold text-slate-900 dark:text-white inline-flex items-center gap-2">
              <GitBranch size={17} className="text-sky-500" />
              Interactive Mind-Map Explorer
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Tap any concept node to expand sub-branches, hear a voice explanation, or view a real-world example
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowHindi((v) => !v)}
            className="min-h-[36px] px-3 py-1 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200"
          >
            {showHindi ? 'Showing: हिंदी' : 'Showing: English'}
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5">
          <input
            type="text"
            value={topicTitle}
            onChange={(e) => setTopicTitle(e.target.value)}
            placeholder="Chapter / Topic (e.g., Photosynthesis, Newton's Laws)"
            className="md:col-span-4 px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs sm:text-sm"
          />
          <input
            type="text"
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
            placeholder="Optional: paste summarized chapter notes..."
            className="md:col-span-5 px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs sm:text-sm"
          />
          <button
            type="button"
            disabled={loading}
            onClick={() => void handleGenerate()}
            className="md:col-span-3 min-h-[44px] px-4 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-2 disabled:opacity-60"
          >
            {loading ? <Loader2 size={15} className="animate-spin" /> : <GitBranch size={15} />}
            <span>{loading ? 'Building...' : 'Build Mind Map'}</span>
          </button>
        </div>
        {error && <p className="text-xs font-semibold text-red-600 dark:text-red-400">{error}</p>}
      </div>

      {/* Two-Zone Sandbox Layout */}
      {mapData && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          {/* Interactive SVG Stage (8 cols / ~66%) */}
          <div className="lg:col-span-8 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0B1220] p-3 flex flex-col gap-2">
            <div className="flex items-center justify-between px-1">
              <span className="text-xs font-bold text-slate-700 dark:text-slate-200 truncate">
                {mapData.title} · {mapData.nodes.length} nodes
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  aria-label="Zoom out"
                  onClick={() => setZoom((z) => Math.max(0.7, Number((z - 0.15).toFixed(2))))}
                  className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                >
                  <Minus size={14} />
                </button>
                <span className="text-[11px] font-mono tabular-nums w-10 text-center">
                  {Math.round(zoom * 100)}%
                </span>
                <button
                  type="button"
                  aria-label="Zoom in"
                  onClick={() => setZoom((z) => Math.min(1.5, Number((z + 0.15).toFixed(2))))}
                  className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                >
                  <Plus size={14} />
                </button>
                <button
                  type="button"
                  aria-label="Reset view"
                  onClick={() => {
                    setZoom(1);
                    setExpandedIds(new Set(mapData.nodes.filter((n) => n.level <= 1).map((n) => n.id)));
                  }}
                  className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                >
                  <RotateCcw size={14} />
                </button>
              </div>
            </div>

            <div className="overflow-auto rounded-xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-[#0F172A]">
              <svg
                viewBox="0 0 800 480"
                className="w-full h-[360px] sm:h-[420px] select-none"
                style={{ transform: `scale(${zoom})`, transformOrigin: 'center center', transition: 'transform 160ms ease' }}
              >
                <defs>
                  <marker id="mm-arrow" markerWidth="8" markerHeight="8" refX="7" refY="3" orient="auto">
                    <path d="M0,0 L0,6 L7,3 z" fill="#0284C7" fillOpacity="0.65" />
                  </marker>
                </defs>
                {/* Directional Flow Edges */}
                {mapData.edges.map((edge, idx) => {
                  const a = nodeById.get(edge.from);
                  const b = nodeById.get(edge.to);
                  if (!a || !b) return null;
                  const activeEdge = selectedId === edge.from || selectedId === edge.to;
                  return (
                    <line
                      key={idx}
                      x1={a.x}
                      y1={a.y}
                      x2={b.x}
                      y2={b.y}
                      stroke={activeEdge ? '#0284C7' : '#94A3B8'}
                      strokeOpacity={activeEdge ? 0.95 : 0.45}
                      strokeWidth={activeEdge ? 2.5 : 1.5}
                      markerEnd="url(#mm-arrow)"
                    />
                  );
                })}
                {/* Interactive Nodes */}
                {layout.nodes.map((node) => {
                  const active = selectedId === node.id;
                  const hasKids = mapData.nodes.some((c) => c.parentId === node.id && c.level === 2);
                  const label = (showHindi ? node.labelHi : node.label).slice(0, 20);
                  const w = node.level === 0 ? 156 : node.level === 1 ? 132 : 114;
                  const h = node.level === 0 ? 48 : 38;
                  const fill =
                    node.level === 0
                      ? '#0284C7'
                      : active
                        ? '#059669'
                        : node.level === 1
                          ? '#1E293B'
                          : '#334155';
                  return (
                    <g
                      key={node.id}
                      onClick={() => handleTapNode(node)}
                      className="cursor-pointer"
                    >
                      <rect
                        x={node.x - w / 2}
                        y={node.y - h / 2}
                        width={w}
                        height={h}
                        rx={12}
                        fill={fill}
                        stroke={active ? '#FACC15' : 'rgba(255,255,255,0.22)'}
                        strokeWidth={active ? 2.5 : 1}
                      />
                      <text
                        x={node.x}
                        y={node.y + 4}
                        textAnchor="middle"
                        fill="#FFFFFF"
                        fontSize={node.level === 0 ? 12 : 10.5}
                        fontWeight={node.level === 0 ? 700 : 600}
                      >
                        {label}{hasKids && node.level === 1 ? (expandedIds.has(node.id) ? ' −' : ' +') : ''}
                      </text>
                    </g>
                  );
                })}
              </svg>
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 px-1">
              Tip: Tap any branch node with <span className="font-bold">+</span> to reveal sub-concepts.
            </p>
          </div>

          {/* Node Detail & Voice Deck (4 cols / ~33%) */}
          <div className="lg:col-span-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 flex flex-col justify-between gap-4">
            {selectedNode ? (
              <div className="space-y-3">
                <div className="text-[11px] font-bold uppercase tracking-wider text-sky-600 dark:text-sky-400">
                  {selectedNode.level === 0 ? '● Core Concept' : selectedNode.level === 1 ? '◆ Main Branch' : '↳ Sub-Concept'}
                </div>
                <h4 data-no-translate="true" translate="no" className="notranslate text-base font-bold text-slate-900 dark:text-white">
                  {showHindi ? selectedNode.labelHi : selectedNode.label}
                </h4>
                {selectedNode.formula && (
                  <div className="px-3 py-2 rounded-lg bg-slate-100 dark:bg-slate-800 font-mono text-xs font-semibold text-sky-700 dark:text-sky-300">
                    {selectedNode.formula}
                  </div>
                )}
                <p data-no-translate="true" translate="no" className="notranslate text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                  {showHindi ? selectedNode.summaryHi : selectedNode.summary}
                </p>
                {selectedNode.realWorldExample && (
                  <div className="rounded-xl border border-amber-200 dark:border-amber-800/60 bg-amber-50/70 dark:bg-amber-950/30 p-3 space-y-1">
                    <button
                      type="button"
                      onClick={() => setShowExample((v) => !v)}
                      className="w-full flex items-center justify-between text-xs font-bold text-amber-800 dark:text-amber-200"
                    >
                      <span className="inline-flex items-center gap-1.5">
                        <Lightbulb size={13} />
                        Real-World Example
                      </span>
                      <span>{showExample ? 'Hide' : 'Show'}</span>
                    </button>
                    {showExample && (
                      <p data-no-translate="true" translate="no" className="notranslate text-xs text-amber-900 dark:text-amber-100 leading-relaxed">
                        {selectedNode.realWorldExample}
                      </p>
                    )}
                  </div>
                )}
              </div>
            ) : null}

            <div className="space-y-2">
              <button
                type="button"
                onClick={handleSpeakNode}
                className="min-h-[44px] w-full inline-flex items-center justify-center gap-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-bold"
              >
                <Volume2 size={15} />
                <span>Play Voice Explanation</span>
              </button>
              <button
                type="button"
                onClick={handleSaveNodeFlashcard}
                className="min-h-[42px] w-full inline-flex items-center justify-center gap-2 rounded-xl border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 text-xs font-bold"
              >
                <BookmarkPlus size={14} />
                <span>Save Node as Flashcard</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
