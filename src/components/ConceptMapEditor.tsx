import { useEffect, useRef, useState } from 'react';
import {
  Download,
  FolderOpen,
  LayoutGrid,
  Link2,
  Loader2,
  Plus,
  Redo2,
  Save,
  Sparkles,
  Trash2,
  Undo2,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type {
  ConceptMapDocument,
  ConceptMapEdge,
  ConceptMapNode,
  SavedConceptMap,
  StudyNote,
  SubjectData,
} from '../types/piu';
import { playUiSound } from '../utils/soundManager';

interface ConceptMapEditorProps {
  subjectId: string;
  subjects: SubjectData[];
  notes: StudyNote[];
  course: string;
  languageName: string;
  initialMap?: ConceptMapDocument | null;
  savedMaps: SavedConceptMap[];
  onSaveMapToCloud: (map: SavedConceptMap) => void;
  onDeleteSavedMap: (mapId: string) => void;
  onSaveAsNote?: (map: ConceptMapDocument) => void;
}

const NODE_COLORS = ['#55B8A7', '#F5C84C', '#2563EB', '#EC4899', '#16A34A', '#7C3AED', '#EA580C'];

const DEFAULT_STARTER_MAP: ConceptMapDocument = {
  title: 'Nou mapa conceptual',
  nodes: [
    { id: 'n-root', label: 'Idea principal', x: 380, y: 110, color: '#F5C84C' },
    { id: 'n-a', label: 'Concepte clau 1', x: 190, y: 270, color: '#55B8A7' },
    { id: 'n-b', label: 'Concepte clau 2', x: 380, y: 310, color: '#2563EB' },
    { id: 'n-c', label: 'Exemple pràctic', x: 570, y: 270, color: '#16A34A' },
  ],
  edges: [
    { id: 'e-1', from: 'n-root', to: 'n-a', label: 'inclou' },
    { id: 'e-2', from: 'n-root', to: 'n-b', label: 'es divideix en' },
    { id: 'e-3', from: 'n-root', to: 'n-c', label: "s'aplica a" },
  ],
};

function autoLayoutNodes(nodes: ConceptMapNode[]): ConceptMapNode[] {
  if (nodes.length === 0) return nodes;
  if (nodes.length === 1) return [{ ...nodes[0], x: 380, y: 220 }];
  const [root, ...rest] = nodes;
  const cx = 380;
  const cy = 220;
  const rx = 250;
  const ry = 145;
  return [
    { ...root, x: cx, y: rest.length <= 4 ? 100 : cy },
    ...rest.map((n, i) => {
      if (rest.length <= 4) {
        const spread = Math.min(540, rest.length * 160);
        const startX = cx - spread / 2 + (spread / rest.length) / 2;
        return {
          ...n,
          x: Math.round(startX + i * (spread / rest.length)),
          y: 290 + (i % 2 === 1 ? 35 : 0),
        };
      }
      const angle = (Math.PI * 2 * i) / rest.length - Math.PI / 2;
      return {
        ...n,
        x: Math.round(Math.max(85, Math.min(675, cx + rx * Math.cos(angle)))),
        y: Math.round(Math.max(55, Math.min(395, cy + ry * Math.sin(angle)))),
      };
    }),
  ];
}

export function ConceptMapEditor({
  subjectId,
  subjects,
  notes,
  course,
  languageName,
  initialMap,
  savedMaps,
  onSaveMapToCloud,
  onDeleteSavedMap,
  onSaveAsNote,
}: ConceptMapEditorProps) {
  const [mapId, setMapId] = useState<string>(() => `map-${Date.now()}`);
  const [mapDoc, setMapDoc] = useState<ConceptMapDocument>(() =>
    initialMap ? JSON.parse(JSON.stringify(initialMap)) : JSON.parse(JSON.stringify(DEFAULT_STARTER_MAP)),
  );
  const [past, setPast] = useState<ConceptMapDocument[]>([]);
  const [future, setFuture] = useState<ConceptMapDocument[]>([]);
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(
    () => (initialMap?.nodes[0]?.id || DEFAULT_STARTER_MAP.nodes[0].id),
  );
  const [selectedEdgeId, setSelectedEdgeId] = useState<string | null>(null);
  const [connectModeFrom, setConnectModeFrom] = useState<string | null>(null);
  const [connectLabel, setConnectLabel] = useState('es relaciona amb');
  const [zoom, setZoom] = useState(1);
  const [aiTopic, setAiTopic] = useState('');
  const [aiBusy, setAiBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ text: string; kind: 'ok' | 'err' } | null>(null);
  const [showLibrary, setShowLibrary] = useState(false);

  const svgRef = useRef<SVGSVGElement | null>(null);
  const dragRef = useRef<{ id: string; moved: boolean } | null>(null);

  useEffect(() => {
    if (initialMap && initialMap.nodes.length > 0) {
      setMapId(`map-${Date.now()}`);
      setMapDoc(JSON.parse(JSON.stringify(initialMap)));
      setSelectedNodeId(initialMap.nodes[0]?.id || null);
      setPast([]);
      setFuture([]);
    }
  }, [initialMap]);

  const flash = (text: string, kind: 'ok' | 'err' = 'ok') => {
    setFeedback({ text, kind });
    window.setTimeout(() => {
      setFeedback((curr) => (curr?.text === text ? null : curr));
    }, 3600);
  };

  const commit = (updater: (prev: ConceptMapDocument) => ConceptMapDocument) => {
    setMapDoc((prev) => {
      const next = updater(prev);
      setPast((p) => [...p.slice(-19), prev]);
      setFuture([]);
      return next;
    });
  };

  const undo = () => {
    setPast((p) => {
      if (p.length === 0) return p;
      const previous = p[p.length - 1];
      setFuture((f) => [mapDoc, ...f.slice(0, 19)]);
      setMapDoc(previous);
      playUiSound('click');
      return p.slice(0, -1);
    });
  };

  const redo = () => {
    setFuture((f) => {
      if (f.length === 0) return f;
      const next = f[0];
      setPast((p) => [...p.slice(-19), mapDoc]);
      setMapDoc(next);
      playUiSound('click');
      return f.slice(1);
    });
  };

  const handleAddNode = () => {
    const id = `n-${Date.now()}`;
    const idx = mapDoc.nodes.length;
    const newNode: ConceptMapNode = {
      id,
      label: `Concepte ${idx + 1}`,
      x: Math.max(90, Math.min(670, 160 + (idx % 4) * 145)),
      y: Math.max(60, Math.min(390, 95 + Math.floor(idx / 4) * 110)),
      color: NODE_COLORS[idx % NODE_COLORS.length],
    };
    commit((prev) => ({ ...prev, nodes: [...prev.nodes, newNode] }));
    setSelectedNodeId(id);
    setSelectedEdgeId(null);
    playUiSound('click');
  };

  const handleDeleteNode = (id: string) => {
    if (mapDoc.nodes.length <= 1) return;
    commit((prev) => ({
      ...prev,
      nodes: prev.nodes.filter((n) => n.id !== id),
      edges: prev.edges.filter((e) => e.from !== id && e.to !== id),
    }));
    setSelectedNodeId(null);
    playUiSound('click');
  };

  const handleConnect = (fromId: string, toId: string) => {
    if (!fromId || !toId || fromId === toId) return;
    const edge: ConceptMapEdge = {
      id: `e-${Date.now()}`,
      from: fromId,
      to: toId,
      label: connectLabel.trim() || 'connecta amb',
    };
    commit((prev) => ({ ...prev, edges: [...prev.edges, edge] }));
    setConnectModeFrom(null);
    setSelectedEdgeId(edge.id);
    playUiSound('click');
  };

  const handleGenerateWithAi = async () => {
    const subj = subjects.find((s) => s.id === subjectId);
    const topicText = aiTopic.trim();
    const subjectNotes = notes.filter((n) => n.subjectId === subjectId).slice(0, 3);
    const sourceContent = topicText
      ? `Tema: ${topicText}\n${
          subjectNotes.length > 0
            ? `Context dels apunts:\n${subjectNotes.map((n) => `- ${n.title}: ${n.content.slice(0, 1000)}`).join('\n')}`
            : `Crea un mapa conceptual complet, clar i educatiu sobre «${topicText}» per a ${course}.`
        }`
      : subjectNotes.length > 0
        ? subjectNotes.map((n) => `## ${n.title}\n${n.content}`).join('\n\n')
        : subj?.summary.sections.map((s) => `## ${s.heading}\n${s.body}`).join('\n\n') || '';

    if (sourceContent.trim().length < 3) {
      flash('Escriu un tema per crear el mapa conceptual amb IA.', 'err');
      return;
    }

    setAiBusy(true);
    try {
      const resp = await fetch('/api/ai/generate-resource', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tool: 'mapa',
          subject: subj?.name || 'General',
          topic: topicText || subj?.topics[0]?.title || 'General',
          course,
          language: languageName,
          difficulty: 'estàndard',
          sourceTitle: topicText || subj?.summary.title || 'Mapa IA',
          sourceContent: sourceContent.slice(0, 10000),
        }),
      });
      const data = await resp.json();
      if (!resp.ok || !data?.data?.nodes?.length) {
        flash(data?.error || "No s'ha pogut generar el mapa conceptual.", 'err');
        playUiSound('error');
        return;
      }
      const nextMap: ConceptMapDocument = {
        title: String(data.data.title || topicText || 'Mapa conceptual IA'),
        nodes: data.data.nodes,
        edges: Array.isArray(data.data.edges) ? data.data.edges : [],
      };
      setPast((p) => [...p.slice(-19), mapDoc]);
      setMapId(`map-ai-${Date.now()}`);
      setMapDoc(nextMap);
      setSelectedNodeId(nextMap.nodes[0]?.id || null);
      setSelectedEdgeId(null);
      playUiSound('success');
      flash('Mapa conceptual creat amb IA!');
    } catch {
      flash('Error de connexió amb el servidor IA.', 'err');
      playUiSound('error');
    } finally {
      setAiBusy(false);
    }
  };

  const handleSaveCloud = () => {
    const now = new Date().toISOString();
    const record: SavedConceptMap = {
      id: mapId,
      title: mapDoc.title.trim() || 'Mapa conceptual',
      subjectId,
      topic: aiTopic.trim() || mapDoc.title,
      nodes: mapDoc.nodes,
      edges: mapDoc.edges,
      createdAt: now,
      updatedAt: now,
    };
    onSaveMapToCloud(record);
    playUiSound('success');
    flash('Mapa desat i sincronitzat al núvol!');
  };

  const buildSvgMarkup = (): string => {
    const edgesSvg = mapDoc.edges
      .map((edge) => {
        const f = mapDoc.nodes.find((n) => n.id === edge.from);
        const t = mapDoc.nodes.find((n) => n.id === edge.to);
        if (!f || !t) return '';
        const mx = (f.x + t.x) / 2;
        const my = (f.y + t.y) / 2;
        const lbl = edge.label
          ? `<rect x="${mx - Math.min(72, edge.label.length * 3.4 + 8)}" y="${my - 10}" width="${Math.min(144, edge.label.length * 6.8 + 16)}" height="20" rx="6" fill="#ffffff" stroke="#cbd5e1"/><text x="${mx}" y="${my + 3.5}" text-anchor="middle" font-family="sans-serif" font-size="10" font-weight="600" fill="#475569">${edge.label.replace(/[<>&]/g, '')}</text>`
          : '';
        return `<line x1="${f.x}" y1="${f.y}" x2="${t.x}" y2="${t.y}" stroke="#55B8A7" stroke-width="2" marker-end="url(#arrow)"/>${lbl}`;
      })
      .join('');
    const nodesSvg = mapDoc.nodes
      .map((n) => {
        const w = Math.max(118, Math.min(185, n.label.length * 7.2 + 28));
        return `<g transform="translate(${n.x},${n.y})"><rect x="${-w / 2}" y="-22" width="${w}" height="44" rx="12" fill="#ffffff" stroke="${n.color || '#55B8A7'}" stroke-width="2.5"/><text x="0" y="4" text-anchor="middle" font-family="sans-serif" font-size="12" font-weight="700" fill="#1E2B3B">${n.label.replace(/[<>&]/g, '')}</text></g>`;
      })
      .join('');
    return `<?xml version="1.0" encoding="UTF-8"?><svg xmlns="http://www.w3.org/2000/svg" width="760" height="440" viewBox="0 0 760 440"><rect width="760" height="440" fill="#FFFDF7"/><defs><marker id="arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M 0 1 L 10 5 L 0 9 z" fill="#55B8A7"/></marker></defs><text x="20" y="28" font-family="sans-serif" font-size="15" font-weight="800" fill="#1E2B3B">${mapDoc.title.replace(/[<>&]/g, '')}</text>${edgesSvg}${nodesSvg}</svg>`;
  };

  const downloadBlob = (blob: Blob, filename: string) => {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const handleExportSvg = () => {
    const svg = buildSvgMarkup();
    downloadBlob(new Blob([svg], { type: 'image/svg+xml' }), `${mapDoc.title.replace(/\s+/g, '_')}.svg`);
    flash('Exportat com a SVG!');
  };

  const handleExportPng = () => {
    const svg = buildSvgMarkup();
    const img = new Image();
    const svgBlob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(svgBlob);
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = 1520;
      canvas.height = 880;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.fillStyle = '#FFFDF7';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        canvas.toBlob((blob) => {
          if (blob) downloadBlob(blob, `${mapDoc.title.replace(/\s+/g, '_')}.png`);
        }, 'image/png');
      }
      URL.revokeObjectURL(url);
      flash('Exportat com a PNG!');
    };
    img.src = url;
  };

  const selectedNode = mapDoc.nodes.find((n) => n.id === selectedNodeId) || null;
  const selectedEdge = mapDoc.edges.find((e) => e.id === selectedEdgeId) || null;

  return (
    <div className="rounded-2xl border border-[var(--piu-border)] bg-[var(--piu-surface)] p-4 sm:p-5 space-y-4">
      {/* Header & AI Generator Bar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <input
          type="text"
          value={mapDoc.title}
          onChange={(e) => setMapDoc((prev) => ({ ...prev, title: e.target.value }))}
          aria-label="Títol del mapa conceptual"
          className="text-base sm:text-lg font-extrabold text-[var(--piu-navy)] bg-transparent border-b border-transparent focus:border-[#55B8A7] outline-none px-1 py-0.5 flex-1 min-w-[200px]"
        />
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setShowLibrary((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--piu-border)] px-3 py-1.5 text-xs font-semibold hover:bg-[var(--piu-surface-muted)] cursor-pointer"
          >
            <FolderOpen className="w-3.5 h-3.5 text-[#55B8A7]" />
            Guardats ({savedMaps.length})
          </button>
          <button
            type="button"
            onClick={handleSaveCloud}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#26364A] dark:bg-[#F5C84C] text-white dark:text-[#1E2B3B] px-3 py-1.5 text-xs font-bold cursor-pointer"
          >
            <Save className="w-3.5 h-3.5" />
            Desar
          </button>
          {onSaveAsNote && (
            <button
              type="button"
              onClick={() => {
                onSaveAsNote(mapDoc);
                flash('Afegit a Apunts!');
              }}
              className="rounded-xl border border-[var(--piu-border)] px-3 py-1.5 text-xs font-semibold hover:bg-[var(--piu-surface-muted)] cursor-pointer"
            >
              A Apunts
            </button>
          )}
        </div>
      </div>

      {/* AI Create from topic */}
      <div className="flex flex-col sm:flex-row gap-2">
        <input
          type="text"
          value={aiTopic}
          onChange={(e) => setAiTopic(e.target.value)}
          placeholder="Tema per generar amb IA (ex. La Revolució Industrial, Fotosíntesi, Polinomis...)"
          className="flex-1 rounded-xl border border-[var(--piu-border)] bg-[var(--piu-canvas)] px-3.5 py-2 text-xs sm:text-sm outline-none focus:border-[#55B8A7]"
        />
        <button
          type="button"
          disabled={aiBusy}
          onClick={() => void handleGenerateWithAi()}
          className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#55B8A7] text-white font-bold text-xs sm:text-sm px-4 py-2 cursor-pointer disabled:opacity-60 whitespace-nowrap"
        >
          {aiBusy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
          Crear amb IA
        </button>
      </div>

      {feedback && (
        <div
          className={`rounded-xl border px-3 py-2 text-xs font-semibold ${
            feedback.kind === 'err'
              ? 'border-red-300 bg-red-50 dark:bg-red-950/30 text-red-700 dark:text-red-300'
              : 'border-[#55B8A7]/50 bg-[var(--piu-teal-soft)] text-[var(--piu-navy)]'
          }`}
        >
          {feedback.text}
        </div>
      )}

      {/* Saved maps drawer */}
      {showLibrary && (
        <div className="rounded-xl border border-[var(--piu-border)] bg-[var(--piu-canvas)] p-3 space-y-2">
          <p className="text-xs font-bold text-[var(--piu-navy)]">Els teus mapes al núvol</p>
          {savedMaps.length === 0 ? (
            <p className="text-xs text-[var(--piu-text-muted)]">Encara no has desat cap mapa conceptual.</p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
              {savedMaps.map((sm) => (
                <div
                  key={sm.id}
                  className="flex items-center justify-between gap-2 rounded-lg border border-[var(--piu-border)] bg-[var(--piu-surface)] px-3 py-2 text-xs"
                >
                  <button
                    type="button"
                    onClick={() => {
                      setMapId(sm.id);
                      setMapDoc({ title: sm.title, nodes: sm.nodes, edges: sm.edges });
                      setSelectedNodeId(sm.nodes[0]?.id || null);
                      setShowLibrary(false);
                      playUiSound('click');
                    }}
                    className="flex-1 text-start min-w-0 cursor-pointer"
                  >
                    <p className="font-bold text-[var(--piu-navy)] truncate">{sm.title}</p>
                    <p className="text-[10px] text-[var(--piu-text-muted)]">
                      {sm.nodes.length} nodes · {sm.edges.length} connexions
                    </p>
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteSavedMap(sm.id)}
                    aria-label={`Elimina ${sm.title}`}
                    className="p-1 text-red-500 hover:bg-red-50 dark:hover:bg-red-950/30 rounded-md cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={handleAddNode}
            className="inline-flex items-center gap-1 rounded-lg bg-[#F5C84C] text-[#1E2B3B] font-bold text-xs px-2.5 py-1.5 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            Node
          </button>
          <button
            type="button"
            onClick={() => {
              if (!selectedNodeId) return;
              setConnectModeFrom((prev) => (prev === selectedNodeId ? null : selectedNodeId));
            }}
            disabled={!selectedNodeId}
            className={`inline-flex items-center gap-1 rounded-lg border text-xs font-semibold px-2.5 py-1.5 cursor-pointer disabled:opacity-40 ${
              connectModeFrom
                ? 'border-[#55B8A7] bg-[#55B8A7] text-white'
                : 'border-[var(--piu-border)] text-[var(--piu-navy)]'
            }`}
          >
            <Link2 className="w-3.5 h-3.5" />
            {connectModeFrom ? 'Tria destí...' : 'Connectar'}
          </button>
          <button
            type="button"
            onClick={() => {
              commit((prev) => ({ ...prev, nodes: autoLayoutNodes(prev.nodes) }));
              playUiSound('click');
            }}
            className="inline-flex items-center gap-1 rounded-lg border border-[var(--piu-border)] px-2.5 py-1.5 text-xs font-semibold cursor-pointer"
          >
            <LayoutGrid className="w-3.5 h-3.5 text-[#55B8A7]" />
            Organitzar
          </button>
          <button
            type="button"
            onClick={undo}
            disabled={past.length === 0}
            aria-label="Desfés"
            className="p-1.5 rounded-lg border border-[var(--piu-border)] cursor-pointer disabled:opacity-40"
          >
            <Undo2 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={redo}
            disabled={future.length === 0}
            aria-label="Refés"
            className="p-1.5 rounded-lg border border-[var(--piu-border)] cursor-pointer disabled:opacity-40"
          >
            <Redo2 className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setZoom((z) => Math.max(0.65, Number((z - 0.15).toFixed(2))))}
            aria-label="Allunya"
            className="p-1.5 rounded-lg border border-[var(--piu-border)] cursor-pointer"
          >
            <ZoomOut className="w-3.5 h-3.5" />
          </button>
          <span className="text-[11px] font-mono tabular-nums w-10 text-center">
            {Math.round(zoom * 100)}%
          </span>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.min(1.6, Number((z + 0.15).toFixed(2))))}
            aria-label="Apropa"
            className="p-1.5 rounded-lg border border-[var(--piu-border)] cursor-pointer"
          >
            <ZoomIn className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={handleExportPng}
            className="inline-flex items-center gap-1 rounded-lg border border-[var(--piu-border)] px-2.5 py-1.5 text-xs font-semibold cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            PNG
          </button>
          <button
            type="button"
            onClick={handleExportSvg}
            className="inline-flex items-center gap-1 rounded-lg border border-[var(--piu-border)] px-2.5 py-1.5 text-xs font-semibold cursor-pointer"
          >
            SVG
          </button>
        </div>
      </div>

      {/* Canvas */}
      <div className="rounded-xl border border-[var(--piu-border)] bg-[var(--piu-canvas)] overflow-auto">
        <svg
          ref={svgRef}
          viewBox="0 0 760 440"
          className="w-full h-[380px] sm:h-[440px] select-none touch-none transition-transform origin-center"
          style={{ transform: `scale(${zoom})` }}
          onPointerMove={(e) => {
            const drag = dragRef.current;
            const svg = svgRef.current;
            if (!drag || !svg) return;
            const rect = svg.getBoundingClientRect();
            const x = Math.max(68, Math.min(692, ((e.clientX - rect.left) / rect.width) * 760));
            const y = Math.max(36, Math.min(404, ((e.clientY - rect.top) / rect.height) * 440));
            drag.moved = true;
            setMapDoc((prev) => ({
              ...prev,
              nodes: prev.nodes.map((n) =>
                n.id === drag.id ? { ...n, x: Math.round(x), y: Math.round(y) } : n,
              ),
            }));
          }}
          onPointerUp={() => {
            dragRef.current = null;
          }}
          onPointerLeave={() => {
            dragRef.current = null;
          }}
        >
          <defs>
            <marker
              id="cmap-arrow"
              viewBox="0 0 10 10"
              refX="9"
              refY="5"
              markerWidth="6"
              markerHeight="6"
              orient="auto-start-reverse"
            >
              <path d="M 0 1 L 10 5 L 0 9 z" fill="#55B8A7" />
            </marker>
          </defs>

          {mapDoc.edges.map((edge) => {
            const fromNode = mapDoc.nodes.find((n) => n.id === edge.from);
            const toNode = mapDoc.nodes.find((n) => n.id === edge.to);
            if (!fromNode || !toNode) return null;
            const midX = (fromNode.x + toNode.x) / 2;
            const midY = (fromNode.y + toNode.y) / 2;
            const isSel = selectedEdgeId === edge.id;
            return (
              <g
                key={edge.id}
                className="cursor-pointer"
                onClick={(e) => {
                  e.stopPropagation();
                  setSelectedEdgeId(edge.id);
                  setSelectedNodeId(null);
                }}
              >
                <line
                  x1={fromNode.x}
                  y1={fromNode.y}
                  x2={toNode.x}
                  y2={toNode.y}
                  stroke={isSel ? '#F5C84C' : '#55B8A7'}
                  strokeWidth={isSel ? '3.5' : '2'}
                  strokeOpacity="0.85"
                  markerEnd="url(#cmap-arrow)"
                />
                {edge.label && (
                  <g>
                    <rect
                      x={midX - Math.min(72, edge.label.length * 3.4 + 8)}
                      y={midY - 10}
                      width={Math.min(144, edge.label.length * 6.8 + 16)}
                      height={20}
                      rx="6"
                      fill="var(--piu-surface)"
                      stroke={isSel ? '#F5C84C' : 'var(--piu-border)'}
                    />
                    <text
                      x={midX}
                      y={midY + 3.5}
                      textAnchor="middle"
                      fontSize="10"
                      fontWeight="600"
                      fill="var(--piu-text-muted)"
                    >
                      {edge.label.slice(0, 22)}
                    </text>
                  </g>
                )}
              </g>
            );
          })}

          {mapDoc.nodes.map((node) => {
            const isSelected = selectedNodeId === node.id;
            const isConnectSrc = connectModeFrom === node.id;
            const width = Math.max(118, Math.min(185, node.label.length * 7.2 + 28));
            return (
              <g
                key={node.id}
                transform={`translate(${node.x}, ${node.y})`}
                className="cursor-grab active:cursor-grabbing"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  if (connectModeFrom && connectModeFrom !== node.id) {
                    handleConnect(connectModeFrom, node.id);
                    return;
                  }
                  setSelectedNodeId(node.id);
                  setSelectedEdgeId(null);
                  dragRef.current = { id: node.id, moved: false };
                }}
              >
                <rect
                  x={-width / 2}
                  y={-22}
                  width={width}
                  height={44}
                  rx="12"
                  fill="var(--piu-surface)"
                  stroke={isConnectSrc ? '#2563EB' : isSelected ? '#F5C84C' : node.color || '#55B8A7'}
                  strokeWidth={isSelected || isConnectSrc ? '3' : '2'}
                />
                <text
                  x="0"
                  y="4"
                  textAnchor="middle"
                  fontSize="12"
                  fontWeight="700"
                  fill="var(--piu-navy)"
                >
                  {node.label.slice(0, 24)}
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      {/* Inspector */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
        {selectedNode ? (
          <div className="rounded-xl border border-[var(--piu-border)] bg-[var(--piu-canvas)] p-3 space-y-2">
            <div className="flex items-center justify-between">
              <span className="font-bold text-[var(--piu-navy)]">Node seleccionat</span>
              {mapDoc.nodes.length > 1 && (
                <button
                  type="button"
                  onClick={() => handleDeleteNode(selectedNode.id)}
                  className="text-red-500 font-semibold hover:underline cursor-pointer"
                >
                  Elimina
                </button>
              )}
            </div>
            <input
              type="text"
              value={selectedNode.label}
              onChange={(e) =>
                setMapDoc((prev) => ({
                  ...prev,
                  nodes: prev.nodes.map((n) =>
                    n.id === selectedNode.id ? { ...n, label: e.target.value } : n,
                  ),
                }))
              }
              className="w-full rounded-lg border border-[var(--piu-border)] bg-[var(--piu-surface)] px-2.5 py-1.5 text-xs font-semibold"
            />
            <div className="flex items-center gap-1.5">
              {NODE_COLORS.map((col) => (
                <button
                  key={col}
                  type="button"
                  onClick={() =>
                    commit((prev) => ({
                      ...prev,
                      nodes: prev.nodes.map((n) =>
                        n.id === selectedNode.id ? { ...n, color: col } : n,
                      ),
                    }))
                  }
                  className={`w-5 h-5 rounded-full border cursor-pointer ${
                    selectedNode.color === col ? 'ring-2 ring-[var(--piu-navy)]' : 'border-black/15'
                  }`}
                  style={{ backgroundColor: col }}
                />
              ))}
            </div>
          </div>
        ) : selectedEdge ? (
          <div className="rounded-xl border border-[var(--piu-border)] bg-[var(--piu-canvas)] p-3 space-y-2">
            <div className="flex items-center justify-between">
              <span className="font-bold text-[var(--piu-navy)]">Connexió seleccionada</span>
              <button
                type="button"
                onClick={() => {
                  commit((prev) => ({
                    ...prev,
                    edges: prev.edges.filter((ed) => ed.id !== selectedEdge.id),
                  }));
                  setSelectedEdgeId(null);
                }}
                className="text-red-500 font-semibold hover:underline cursor-pointer inline-flex items-center gap-1"
              >
                <X className="w-3 h-3" />
                Elimina
              </button>
            </div>
            <input
              type="text"
              value={selectedEdge.label}
              onChange={(e) =>
                setMapDoc((prev) => ({
                  ...prev,
                  edges: prev.edges.map((ed) =>
                    ed.id === selectedEdge.id ? { ...ed, label: e.target.value } : ed,
                  ),
                }))
              }
              className="w-full rounded-lg border border-[var(--piu-border)] bg-[var(--piu-surface)] px-2.5 py-1.5 text-xs font-semibold"
            />
          </div>
        ) : (
          <div className="rounded-xl border border-[var(--piu-border)] bg-[var(--piu-canvas)] p-3 text-[var(--piu-text-muted)]">
            Clica un node o una fletxa per editar-los. Arrossega els nodes per moure&apos;ls.
          </div>
        )}

        <div className="rounded-xl border border-[var(--piu-border)] bg-[var(--piu-canvas)] p-3 space-y-2">
          <p className="font-bold text-[var(--piu-navy)]">Etiqueta per a noves connexions</p>
          <input
            type="text"
            value={connectLabel}
            onChange={(e) => setConnectLabel(e.target.value)}
            placeholder="Ex. provoca, inclou, es divideix en..."
            className="w-full rounded-lg border border-[var(--piu-border)] bg-[var(--piu-surface)] px-2.5 py-1.5 text-xs"
          />
          <p className="text-[11px] text-[var(--piu-text-muted)]">
            Selecciona un node, prem <strong>Connectar</strong> i clica el node destí.
          </p>
        </div>
      </div>
    </div>
  );
}
