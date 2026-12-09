import {
  Background,
  Controls,
  Edge,
  Handle,
  MarkerType,
  MiniMap,
  Node,
  NodeProps,
  Position,
  ReactFlow,
  useEdgesState,
  useNodesState,
} from '@xyflow/react';
import {
  Calendar,
  ExternalLink,
  Eye,
  GitBranch,
  Orbit,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CategoryBadge } from '../components/CategoryBadge';
import { EmptyState } from '../components/EmptyState';
import { MemoryDetailModal } from '../components/MemoryDetailModal';
import { api } from '../lib/api';
import { CATEGORY_LIST, formatMemoryDate, MEMORY_CATEGORIES } from '../lib/categories';
import { Memory, MemoryConnection } from '../types/memory';

interface GalaxyNodeData extends Record<string, unknown> {
  memory: Memory;
  connectionCount: number;
  dimmed: boolean;
  selected: boolean;
}

function MemoryGalaxyNode({ data }: NodeProps<Node<GalaxyNodeData>>) {
  const { memory, connectionCount, dimmed, selected } = data;
  const cat = MEMORY_CATEGORIES[memory.category] || MEMORY_CATEGORIES.personal_note;
  const Icon = cat.icon;

  return (
    <div
      className={`group relative w-52 rounded-2xl border p-3.5 transition-all duration-200 ${
        selected
          ? 'scale-105 border-white/70 bg-[#161F3B]/95'
          : 'border-white/15 bg-[#10162A]/90 hover:border-white/40'
      } ${dimmed ? 'opacity-25 saturate-50' : 'opacity-100'}`}
      style={{
        boxShadow: selected ? `0 0 34px -4px ${cat.color}` : cat.glowShadow,
      }}
    >
      <Handle type="target" position={Position.Top} className="!h-2 !w-2 !border-0 !bg-[#38BDF8]" />
      <Handle type="source" position={Position.Bottom} className="!h-2 !w-2 !border-0 !bg-[#8B5CF6]" />

      <div className="flex items-center justify-between gap-2">
        <span
          className="inline-flex h-7 w-7 items-center justify-center rounded-xl border border-white/15"
          style={{ backgroundColor: `${cat.color}22`, color: cat.color }}
        >
          <Icon className="h-3.5 w-3.5" />
        </span>
        <span className="rounded-full bg-white/5 px-2 py-0.5 text-[10px] text-slate-300">
          {connectionCount} {connectionCount === 1 ? 'link' : 'links'}
        </span>
      </div>

      <p className="font-display mt-2.5 line-clamp-2 text-xs font-semibold leading-snug text-white">
        {memory.title}
      </p>

      <div className="mt-2 flex items-center justify-between text-[10px] text-slate-400">
        <span>{cat.singular}</span>
        <span>{memory.memoryDate.slice(0, 10)}</span>
      </div>
    </div>
  );
}

const nodeTypes = {
  memoryNode: MemoryGalaxyNode,
};

function computeConstellationLayout(
  memories: Memory[],
  connections: MemoryConnection[]
): Map<string, { x: number; y: number }> {
  const degreeMap = new Map<string, number>();
  for (const m of memories) degreeMap.set(m.id, 0);
  for (const c of connections) {
    degreeMap.set(c.sourceMemoryId, (degreeMap.get(c.sourceMemoryId) || 0) + 1);
    degreeMap.set(c.targetMemoryId, (degreeMap.get(c.targetMemoryId) || 0) + 1);
  }

  // Sort highest degree nodes closer to the galaxy core
  const sorted = [...memories].sort(
    (a, b) => (degreeMap.get(b.id) || 0) - (degreeMap.get(a.id) || 0)
  );

  const positions = new Map<string, { x: number; y: number }>();
  const centerX = 480;
  const centerY = 340;

  sorted.forEach((mem, idx) => {
    if (idx === 0 && sorted.length > 2) {
      positions.set(mem.id, { x: centerX, y: centerY });
      return;
    }
    const ring = idx <= 5 ? 1 : 2;
    const ringIndex = ring === 1 ? idx - 1 : idx - 6;
    const ringTotal = ring === 1 ? Math.min(5, sorted.length - 1) : Math.max(1, sorted.length - 6);
    const radius = ring === 1 ? 265 : 465;
    const angle = (ringIndex / ringTotal) * Math.PI * 2 + (ring === 2 ? 0.45 : -0.35);
    positions.set(mem.id, {
      x: Math.round(centerX + Math.cos(angle) * radius),
      y: Math.round(centerY + Math.sin(angle) * (radius * 0.78)),
    });
  });

  return positions;
}

export function GalaxyPage() {
  const navigate = useNavigate();
  const [memories, setMemories] = useState<Memory[]>([]);
  const [connections, setConnections] = useState<MemoryConnection[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [focusMode, setFocusMode] = useState(true);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [modalMemory, setModalMemory] = useState<Memory | null>(null);
  const [loading, setLoading] = useState(true);

  const [nodes, setNodes, onNodesChange] = useNodesState<Node<GalaxyNodeData>>([]);
  const [edges, setEdges, onEdgesChange] = useEdgesState<Edge>([]);

  const loadGalaxy = async () => {
    setLoading(true);
    try {
      const res = await api.getGalaxy();
      setMemories(res.memories);
      setConnections(res.connections);
      if (res.memories.length > 0 && !selectedId) {
        setSelectedId(res.memories[0].id);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadGalaxy();
  }, []);

  const selectedMemory = useMemo(
    () => memories.find((m) => m.id === selectedId) || null,
    [memories, selectedId]
  );

  const connectedToSelected = useMemo(() => {
    if (!selectedId) return [];
    const memMap = new Map(memories.map((m) => [m.id, m]));
    return connections
      .filter((c) => c.sourceMemoryId === selectedId || c.targetMemoryId === selectedId)
      .map((c) => {
        const peerId = c.sourceMemoryId === selectedId ? c.targetMemoryId : c.sourceMemoryId;
        const peer = memMap.get(peerId);
        return peer ? { connection: c, memory: peer } : null;
      })
      .filter((item): item is { connection: MemoryConnection; memory: Memory } => Boolean(item));
  }, [selectedId, memories, connections]);

  // Rebuild React Flow graph whenever real data or filters change
  useEffect(() => {
    const filteredMemories = memories.filter(
      (m) => categoryFilter === 'all' || m.category === categoryFilter
    );
    const visibleIds = new Set(filteredMemories.map((m) => m.id));
    const visibleConnections = connections.filter(
      (c) => visibleIds.has(c.sourceMemoryId) && visibleIds.has(c.targetMemoryId)
    );

    const degreeMap = new Map<string, number>();
    for (const c of visibleConnections) {
      degreeMap.set(c.sourceMemoryId, (degreeMap.get(c.sourceMemoryId) || 0) + 1);
      degreeMap.set(c.targetMemoryId, (degreeMap.get(c.targetMemoryId) || 0) + 1);
    }

    const neighborIds = new Set<string>();
    if (selectedId) {
      neighborIds.add(selectedId);
      for (const c of visibleConnections) {
        if (c.sourceMemoryId === selectedId) neighborIds.add(c.targetMemoryId);
        if (c.targetMemoryId === selectedId) neighborIds.add(c.sourceMemoryId);
      }
    }

    const q = searchQuery.trim().toLowerCase();
    const positions = computeConstellationLayout(filteredMemories, visibleConnections);

    const nextNodes: Node<GalaxyNodeData>[] = filteredMemories.map((m) => {
      const matchesSearch =
        !q ||
        `${m.title} ${m.description} ${m.aiSummary} ${m.tags.join(' ')} ${m.people.join(' ')} ${m.location || ''}`
          .toLowerCase()
          .includes(q);

      const inFocus = !focusMode || !selectedId || neighborIds.has(m.id);
      const dimmed = !matchesSearch || !inFocus;

      return {
        id: m.id,
        type: 'memoryNode',
        position: positions.get(m.id) || { x: 200, y: 200 },
        data: {
          memory: m,
          connectionCount: degreeMap.get(m.id) || 0,
          dimmed,
          selected: m.id === selectedId,
        },
      };
    });

    const nextEdges: Edge[] = visibleConnections.map((c) => {
      const touchesSelected =
        Boolean(selectedId) &&
        (c.sourceMemoryId === selectedId || c.targetMemoryId === selectedId);
      const dimmed = focusMode && Boolean(selectedId) && !touchesSelected;

      return {
        id: c.id,
        source: c.sourceMemoryId,
        target: c.targetMemoryId,
        animated: touchesSelected,
        label: touchesSelected ? c.relationshipType.replace('_', ' ') : undefined,
        labelStyle: { fill: '#C4B5FD', fontSize: 10, fontWeight: 500 },
        labelBgStyle: { fill: '#080B18', fillOpacity: 0.85 },
        style: {
          stroke: touchesSelected ? '#38BDF8' : '#8B5CF6',
          strokeWidth: touchesSelected ? 2.4 : 1.3,
          opacity: dimmed ? 0.14 : touchesSelected ? 0.95 : 0.45,
        },
        markerEnd: {
          type: MarkerType.ArrowClosed,
          color: touchesSelected ? '#38BDF8' : '#8B5CF6',
          width: 14,
          height: 14,
        },
      };
    });

    setNodes(nextNodes);
    setEdges(nextEdges);
  }, [memories, connections, categoryFilter, searchQuery, focusMode, selectedId, setNodes, setEdges]);

  if (loading) {
    return <div className="glass-panel h-[75vh] animate-pulse rounded-2xl" />;
  }

  if (memories.length === 0) {
    return (
      <EmptyState
        icon={Orbit}
        title="Your Memory Galaxy Is Ready to Form"
        description="Once you capture photos, notes, documents, or voice recordings, each memory becomes a glowing star connected by shared people, topics, and stories."
        actionLabel="Capture First Memory"
        onAction={() => navigate('/app/capture')}
      />
    );
  }

  return (
    <div className="space-y-4">
      {/* Header & Controls */}
      <div className="flex flex-col justify-between gap-3 lg:flex-row lg:items-center">
        <div>
          <div className="flex items-center gap-2">
            <Orbit className="h-5 w-5 text-[#38BDF8]" />
            <h1 className="font-display text-2xl font-bold text-white">Memory Galaxy</h1>
          </div>
          <p className="mt-0.5 text-xs text-slate-300/85">
            {memories.length} real saved memories • {connections.length} meaningful AI connections
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center gap-2 rounded-xl border border-white/15 bg-[#10162A] px-3 py-2">
            <Search className="h-4 w-4 text-[#38BDF8]" />
            <input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search inside galaxy..."
              className="w-44 bg-transparent text-xs text-white placeholder-slate-400 outline-none sm:w-56"
            />
          </div>

          <button
            type="button"
            onClick={() => setFocusMode((v) => !v)}
            className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-medium transition ${
              focusMode
                ? 'border-[#38BDF8]/50 bg-[#38BDF8]/20 text-sky-200'
                : 'border-white/15 bg-white/5 text-slate-300 hover:text-white'
            }`}
          >
            <Eye className="h-3.5 w-3.5" />
            Focus Mode: {focusMode ? 'On' : 'Off'}
          </button>
        </div>
      </div>

      {/* Category Filter Bar */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        <button
          type="button"
          onClick={() => setCategoryFilter('all')}
          className={`shrink-0 rounded-full border px-3 py-1 text-xs font-medium transition ${
            categoryFilter === 'all'
              ? 'border-[#8B5CF6] bg-[#8B5CF6]/25 text-white'
              : 'border-white/10 bg-white/5 text-slate-300 hover:text-white'
          }`}
        >
          All ({memories.length})
        </button>
        {CATEGORY_LIST.map((c) => {
          const count = memories.filter((m) => m.category === c.id).length;
          const Icon = c.icon;
          return (
            <button
              key={c.id}
              type="button"
              onClick={() => setCategoryFilter(c.id)}
              className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition ${
                categoryFilter === c.id
                  ? 'border-white/40 bg-white/15 text-white'
                  : 'border-white/10 bg-white/5 text-slate-300 hover:text-white'
              }`}
            >
              <Icon className="h-3 w-3" style={{ color: c.color }} />
              {c.label} ({count})
            </button>
          );
        })}
      </div>

      {/* Graph + Side Inspector Split */}
      <div className="grid gap-4 lg:grid-cols-12">
        {/* React Flow Canvas */}
        <div
          className={`glass-panel relative h-[520px] overflow-hidden rounded-2xl lg:h-[650px] ${
            selectedMemory ? 'lg:col-span-8' : 'lg:col-span-12'
          }`}
        >
          <ReactFlow
            nodes={nodes}
            edges={edges}
            onNodesChange={onNodesChange}
            onEdgesChange={onEdgesChange}
            nodeTypes={nodeTypes}
            onNodeClick={(_, node) => setSelectedId(node.id)}
            fitView
            minZoom={0.25}
            maxZoom={1.7}
            proOptions={{ hideAttribution: true }}
          >
            <Background color="#8B5CF6" gap={28} size={1.1} />
            <Controls />
            <MiniMap
              nodeColor={(n) => {
                const mem = (n.data as GalaxyNodeData)?.memory;
                return mem ? MEMORY_CATEGORIES[mem.category]?.color || '#8B5CF6' : '#8B5CF6';
              }}
              maskColor="rgba(8, 11, 24, 0.72)"
              className="hidden sm:block"
            />
          </ReactFlow>
        </div>

        {/* Node & Connection Inspector */}
        {selectedMemory && (
          <aside className="glass-panel flex max-h-[650px] flex-col justify-between overflow-y-auto rounded-2xl p-5 lg:col-span-4">
            <div className="space-y-4">
              <div className="flex items-start justify-between gap-2 border-b border-white/10 pb-3">
                <div className="flex flex-wrap items-center gap-2">
                  <CategoryBadge category={selectedMemory.category} size="xs" />
                  {selectedMemory.isSample && (
                    <span className="rounded-full border border-amber-400/30 bg-amber-500/10 px-2 py-0.5 text-[10px] text-amber-300">
                      Sample
                    </span>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedId(null)}
                  className="rounded-lg p-1 text-slate-400 hover:bg-white/10 hover:text-white"
                  aria-label="Close inspector"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div>
                <h2 className="font-display text-lg font-bold text-white">
                  {selectedMemory.title}
                </h2>
                <p className="mt-1 inline-flex items-center gap-1.5 text-xs text-slate-400">
                  <Calendar className="h-3.5 w-3.5 text-[#38BDF8]" />
                  {formatMemoryDate(selectedMemory.memoryDate)}
                  {selectedMemory.location ? ` • ${selectedMemory.location}` : ''}
                </p>
              </div>

              {/* Media Preview if image */}
              {selectedMemory.fileUrl && selectedMemory.fileMime?.startsWith('image/') && (
                <img
                  src={api.authenticatedFileUrl(selectedMemory) || ''}
                  alt={selectedMemory.title}
                  className="max-h-40 w-full rounded-xl border border-white/10 object-cover"
                />
              )}

              <div className="rounded-xl border border-[#8B5CF6]/25 bg-[#8B5CF6]/10 p-3.5">
                <div className="mb-1 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#C4B5FD]">
                  <Sparkles className="h-3 w-3" />
                  Memory Preview & Summary
                </div>
                <p className="text-xs leading-relaxed text-slate-200">
                  {selectedMemory.aiSummary || selectedMemory.description}
                </p>
              </div>

              {/* Extracted AI Tags */}
              {selectedMemory.tags.length > 0 && (
                <div>
                  <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    Extracted AI Tags
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {selectedMemory.tags.map((t) => (
                      <span
                        key={t}
                        className="rounded-md border border-white/10 bg-white/5 px-2 py-0.5 text-[11px] text-[#C4B5FD]"
                      >
                        #{t}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {/* Connected Memories & Why Related */}
              <div className="border-t border-white/10 pt-3">
                <p className="mb-2.5 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#38BDF8]">
                  <GitBranch className="h-3.5 w-3.5" />
                  Connected Memories ({connectedToSelected.length})
                </p>

                {connectedToSelected.length === 0 ? (
                  <p className="text-xs text-slate-400">
                    No direct connections detected for this memory yet.
                  </p>
                ) : (
                  <div className="space-y-2.5">
                    {connectedToSelected.map(({ connection, memory: peer }) => (
                      <button
                        key={connection.id}
                        type="button"
                        onClick={() => setSelectedId(peer.id)}
                        className="w-full rounded-xl border border-white/10 bg-[#080B18]/75 p-3 text-left transition hover:border-[#38BDF8]/50"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <CategoryBadge category={peer.category} size="xs" />
                          <span className="text-[10px] text-[#38BDF8]">
                            {Math.round(connection.strength * 100)}% link
                          </span>
                        </div>
                        <p className="mt-1.5 text-xs font-semibold text-white">{peer.title}</p>
                        <p className="mt-1 text-[11px] leading-relaxed text-slate-300/85">
                          <strong>Why related:</strong> {connection.reason}
                        </p>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <button
              type="button"
              onClick={() => setModalMemory(selectedMemory)}
              className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#8B5CF6] to-[#38BDF8] px-4 py-2.5 text-xs font-semibold text-white"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              Open Full Memory & Edit
            </button>
          </aside>
        )}
      </div>

      <MemoryDetailModal
        memory={modalMemory}
        onClose={() => setModalMemory(null)}
        onUpdated={(updated) => {
          setMemories((prev) => prev.map((m) => (m.id === updated.id ? updated : m)));
          setModalMemory(updated);
        }}
        onDeleted={(id) => {
          setMemories((prev) => prev.filter((m) => m.id !== id));
          setConnections((prev) =>
            prev.filter((c) => c.sourceMemoryId !== id && c.targetMemoryId !== id)
          );
          if (selectedId === id) setSelectedId(null);
          setModalMemory(null);
        }}
        onSelectRelated={(peer) => {
          setSelectedId(peer.id);
          setModalMemory(peer);
        }}
      />
    </div>
  );
}
