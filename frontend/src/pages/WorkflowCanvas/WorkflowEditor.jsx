import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { NODE_STYLES } from "./nodeStyles";

export const NODE_W = 176;
export const NODE_H = 64;

// The nodes live in a very large logical "world" so the canvas feels
// effectively unlimited. The viewport (the visible box) shows a slice of it;
// users pan by dragging empty space, and the view auto-fits on open. Zoom is
// left to the browser's native zoom, so there are no in-canvas zoom controls.
const WORLD_W = 6000;
const WORLD_H = 6000;
const MIN_SCALE = 0.2;
const MAX_SCALE = 2;
const clampScale = (s) => Math.max(MIN_SCALE, Math.min(MAX_SCALE, s));

// Edge auto-pan: while dragging a node within this many px of an edge, the
// canvas scrolls in that direction so you can drag into off-screen space.
const AUTO_PAN_EDGE = 60;
const AUTO_PAN_MAX = 16;

// Per-node size. Nodes default to NODE_W/NODE_H but users can resize each box
// via its corner handle; the chosen size is stored on the node (width/height).
const MIN_NODE_W = 120;
const MAX_NODE_W = 440;
const MIN_NODE_H = 52;
const MAX_NODE_H = 260;
const nodeW = (n) => n?.width || NODE_W;
const nodeH = (n) => n?.height || NODE_H;
const clampN = (v, min, max) => Math.max(min, Math.min(max, v));

export default function WorkflowEditor({
  nodes,
  connections,
  selectedNodeId,
  onSelectNode,
  onMoveNode,
  onDropNewNode,
  onDeleteNode,
  onAddConnection,
  onDeleteConnection,
  onResizeNode,
  readOnly = false,
}) {
  const containerRef = useRef(null);
  const [isDragOver, setIsDragOver] = useState(false);
  const [dragState, setDragState] = useState(null);
  const [resizeState, setResizeState] = useState(null);
  const [pendingConn, setPendingConn] = useState(null);
  const [hoveredConnIdx, setHoveredConnIdx] = useState(null);
  const [hoverTargetId, setHoverTargetId] = useState(null);

  // view = pan offset (x, y in screen px) + zoom (scale). Zoom is only ever set
  // programmatically by the auto-fit; there are no manual zoom controls.
  const [view, setView] = useState({ scale: 1, x: 24, y: 24 });
  const [isPanning, setIsPanning] = useState(false);
  const panRef = useRef(null); // { lastX, lastY } while panning
  const didPanRef = useRef(false); // suppress the deselect-click after a pan

  // Refs used by the auto-pan loop (needs synchronous, up-to-date values).
  const viewRef = useRef(view);
  useEffect(() => { viewRef.current = view; }, [view]);
  const dragRef = useRef(null); // { id, offsetX, offsetY } while dragging a node
  const pointerRef = useRef(null); // last client pointer position
  const edgeVelRef = useRef({ x: 0, y: 0 }); // auto-pan velocity
  const rafRef = useRef(null);
  const userAdjustedRef = useRef(false); // stop auto-fitting after user interacts

  // Convert pointer (client) coordinates into world coordinates.
  const toWorld = (clientX, clientY, v = view) => {
    const rect = containerRef.current.getBoundingClientRect();
    return {
      x: (clientX - rect.left - v.x) / v.scale,
      y: (clientY - rect.top - v.y) / v.scale,
    };
  };

  // Center + fit every node within the viewport (never zoom past 100%, so a
  // small workflow isn't blown up and there's no wasted whitespace).
  const fitView = useCallback(() => {
    const el = containerRef.current;
    if (!el || !nodes || nodes.length === 0) {
      setView({ scale: 1, x: 32, y: 32 });
      return;
    }
    const rect = el.getBoundingClientRect();
    if (rect.width < 20 || rect.height < 20) return;
    const pad = 64;
    const minX = Math.min(...nodes.map((n) => n.x));
    const minY = Math.min(...nodes.map((n) => n.y));
    const maxX = Math.max(...nodes.map((n) => n.x + nodeW(n)));
    const maxY = Math.max(...nodes.map((n) => n.y + nodeH(n)));
    const w = Math.max(1, maxX - minX);
    const h = Math.max(1, maxY - minY);
    const scale = Math.min(
      1,
      clampScale(Math.min((rect.width - pad * 2) / w, (rect.height - pad * 2) / h))
    );
    setView({
      scale,
      x: (rect.width - w * scale) / 2 - minX * scale,
      y: (rect.height - h * scale) / 2 - minY * scale,
    });
  }, [nodes]);

  // Auto-fit whenever the set of nodes changes (initial open, async load in
  // edit mode, or adding a node) — but stop once the user manually pans/drags,
  // so we never override their arrangement. `nodeSignature` changes only when
  // nodes are added/removed, not on every position tweak.
  const nodeSignature = (nodes || []).map((n) => n.id).join(",");
  useLayoutEffect(() => {
    if (userAdjustedRef.current) return;
    if (!containerRef.current || !nodes || nodes.length === 0) return;
    const rect = containerRef.current.getBoundingClientRect();
    if (rect.width < 20 || rect.height < 20) return;
    fitView();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [nodeSignature]);

  // Re-fit on container resize — but only while the user hasn't manually
  // arranged the view, so we never fight their panning.
  useEffect(() => {
    const el = containerRef.current;
    if (!el || typeof ResizeObserver === "undefined") return undefined;
    const ro = new ResizeObserver(() => {
      if (!userAdjustedRef.current && nodes && nodes.length) fitView();
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [nodes, fitView]);

  // Continuous edge auto-pan while dragging a node. Self-stops when the drag
  // ends. Keeps the dragged node under the cursor as the canvas scrolls.
  const stepAutoPan = useCallback(() => {
    const drag = dragRef.current;
    if (!drag) { rafRef.current = null; return; }
    const vel = edgeVelRef.current;
    if ((vel.x || vel.y) && pointerRef.current && containerRef.current) {
      const v = viewRef.current;
      const nv = { ...v, x: v.x + vel.x, y: v.y + vel.y };
      viewRef.current = nv;
      setView(nv);
      userAdjustedRef.current = true;
      const rect = containerRef.current.getBoundingClientRect();
      const p = pointerRef.current;
      const wx = (p.x - rect.left - nv.x) / nv.scale;
      const wy = (p.y - rect.top - nv.y) / nv.scale;
      const x = Math.max(0, Math.min(WORLD_W - NODE_W, wx - drag.offsetX));
      const y = Math.max(0, Math.min(WORLD_H - NODE_H, wy - drag.offsetY));
      onMoveNode?.(drag.id, x, y);
    }
    rafRef.current = requestAnimationFrame(stepAutoPan);
  }, [onMoveNode]);

  const edgeVelocityFor = (clientX, clientY) => {
    const el = containerRef.current;
    if (!el) return { x: 0, y: 0 };
    const r = el.getBoundingClientRect();
    let vx = 0;
    let vy = 0;
    const left = clientX - r.left;
    const right = r.right - clientX;
    const top = clientY - r.top;
    const bottom = r.bottom - clientY;
    if (left < AUTO_PAN_EDGE) vx = ((AUTO_PAN_EDGE - left) / AUTO_PAN_EDGE) * AUTO_PAN_MAX;
    else if (right < AUTO_PAN_EDGE) vx = -((AUTO_PAN_EDGE - right) / AUTO_PAN_EDGE) * AUTO_PAN_MAX;
    if (top < AUTO_PAN_EDGE) vy = ((AUTO_PAN_EDGE - top) / AUTO_PAN_EDGE) * AUTO_PAN_MAX;
    else if (bottom < AUTO_PAN_EDGE) vy = -((AUTO_PAN_EDGE - bottom) / AUTO_PAN_EDGE) * AUTO_PAN_MAX;
    return { x: vx, y: vy };
  };

  useEffect(() => () => { if (rafRef.current) cancelAnimationFrame(rafRef.current); }, []);

  const handleNodeMouseDown = (e, node) => {
    if (readOnly) return;
    e.stopPropagation();
    onSelectNode?.(node.id);
    const w = toWorld(e.clientX, e.clientY);
    const drag = { id: node.id, offsetX: w.x - node.x, offsetY: w.y - node.y };
    dragRef.current = drag;
    pointerRef.current = { x: e.clientX, y: e.clientY };
    edgeVelRef.current = { x: 0, y: 0 };
    setDragState(drag);
    if (rafRef.current == null) rafRef.current = requestAnimationFrame(stepAutoPan);
  };

  const handleStartConnect = (e, nodeId) => {
    if (readOnly) return;
    e.stopPropagation();
    e.preventDefault();
    const node = nodes.find((n) => n.id === nodeId);
    if (!node) return;
    const w = toWorld(e.clientX, e.clientY);
    setPendingConn({
      fromId: nodeId,
      startX: node.x + nodeW(node) / 2,
      startY: node.y + nodeH(node),
      x: w.x,
      y: w.y,
    });
  };

  // Begin resizing a node from its bottom-right corner handle.
  const handleStartResize = (e, node) => {
    if (readOnly) return;
    e.stopPropagation();
    e.preventDefault();
    onSelectNode?.(node.id);
    setResizeState({
      id: node.id,
      startX: e.clientX,
      startY: e.clientY,
      startW: nodeW(node),
      startH: nodeH(node),
    });
  };

  // Mousedown on empty canvas -> begin panning. Nodes and connection dots call
  // stopPropagation, so this only fires for the background.
  const handleBackgroundMouseDown = (e) => {
    if (dragState || pendingConn) return;
    panRef.current = { lastX: e.clientX, lastY: e.clientY };
    didPanRef.current = false;
    setIsPanning(true);
  };

  const handleMouseMove = (e) => {
    if (resizeState) {
      const dx = (e.clientX - resizeState.startX) / view.scale;
      const dy = (e.clientY - resizeState.startY) / view.scale;
      const w = Math.round(clampN(resizeState.startW + dx, MIN_NODE_W, MAX_NODE_W));
      const h = Math.round(clampN(resizeState.startH + dy, MIN_NODE_H, MAX_NODE_H));
      onResizeNode?.(resizeState.id, w, h);
      return;
    }
    if (dragState) {
      pointerRef.current = { x: e.clientX, y: e.clientY };
      edgeVelRef.current = edgeVelocityFor(e.clientX, e.clientY);
      userAdjustedRef.current = true;
      const node = nodes.find((n) => n.id === dragState.id);
      const w = toWorld(e.clientX, e.clientY);
      const x = Math.max(0, Math.min(WORLD_W - nodeW(node), w.x - dragState.offsetX));
      const y = Math.max(0, Math.min(WORLD_H - nodeH(node), w.y - dragState.offsetY));
      onMoveNode?.(dragState.id, x, y);
      return;
    }
    if (pendingConn) {
      const w = toWorld(e.clientX, e.clientY);
      setPendingConn((prev) => ({ ...prev, x: w.x, y: w.y }));
      const target = nodeAt(w.x, w.y, nodes, pendingConn.fromId);
      setHoverTargetId(target?.id || null);
      return;
    }
    if (panRef.current) {
      const dx = e.clientX - panRef.current.lastX;
      const dy = e.clientY - panRef.current.lastY;
      if (Math.abs(dx) > 2 || Math.abs(dy) > 2) { didPanRef.current = true; userAdjustedRef.current = true; }
      panRef.current = { lastX: e.clientX, lastY: e.clientY };
      setView((v) => ({ ...v, x: v.x + dx, y: v.y + dy }));
    }
  };

  const endInteractions = (e) => {
    if (dragState) setDragState(null);
    if (resizeState) setResizeState(null);
    dragRef.current = null;
    edgeVelRef.current = { x: 0, y: 0 };
    if (pendingConn) {
      const w = toWorld(e.clientX, e.clientY);
      const target = nodeAt(w.x, w.y, nodes, pendingConn.fromId);
      if (target) {
        const exists = connections.some(
          (c) => c.from === pendingConn.fromId && c.to === target.id
        );
        if (!exists) {
          onAddConnection?.({ from: pendingConn.fromId, to: target.id });
        }
      }
      setPendingConn(null);
      setHoverTargetId(null);
    }
    if (panRef.current) {
      panRef.current = null;
      setIsPanning(false);
    }
  };

  const handleBackgroundClick = () => {
    // A drag-pan also fires a click on mouseup — don't let it deselect.
    if (didPanRef.current) {
      didPanRef.current = false;
      return;
    }
    onSelectNode?.(null);
  };

  return (
    <section className="relative flex-1 min-w-0 bg-gray-50/60 flex flex-col">
      <div
        ref={containerRef}
        className={`relative flex-1 min-h-0 overflow-hidden ${
          isPanning ? "cursor-grabbing" : "cursor-grab"
        } ${isDragOver ? "ring-2 ring-inset ring-blue-300" : ""}`}
        onMouseDown={handleBackgroundMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={endInteractions}
        onMouseLeave={endInteractions}
        onClick={handleBackgroundClick}
        onDragOver={(e) => {
          if (readOnly) return;
          e.preventDefault();
          e.dataTransfer.dropEffect = "copy";
          setIsDragOver(true);
        }}
        onDragLeave={() => setIsDragOver(false)}
        onDrop={(e) => {
          if (readOnly) return;
          e.preventDefault();
          setIsDragOver(false);
          const type = e.dataTransfer.getData("application/x-node-type");
          if (!type) return;
          const w = toWorld(e.clientX, e.clientY);
          const x = Math.max(0, Math.min(WORLD_W - NODE_W, w.x - NODE_W / 2));
          const y = Math.max(0, Math.min(WORLD_H - NODE_H, w.y - NODE_H / 2));
          onDropNewNode?.(type, x, y);
        }}
      >
        <div
          className="absolute top-0 left-0 origin-top-left"
          style={{
            width: WORLD_W,
            height: WORLD_H,
            transform: `translate(${view.x}px, ${view.y}px) scale(${view.scale})`,
          }}
        >
          <DottedBackground />

          <svg
            className="absolute inset-0"
            width={WORLD_W}
            height={WORLD_H}
            style={{ pointerEvents: "none" }}
          >
            <defs>
              <marker
                id="arrow"
                viewBox="0 0 10 10"
                refX="8"
                refY="5"
                markerWidth="6"
                markerHeight="6"
                orient="auto-start-reverse"
              >
                <path d="M0 0 L10 5 L0 10 z" fill="#94a3b8" />
              </marker>
              <marker
                id="arrow-dashed"
                viewBox="0 0 10 10"
                refX="8"
                refY="5"
                markerWidth="6"
                markerHeight="6"
                orient="auto-start-reverse"
              >
                <path d="M0 0 L10 5 L0 10 z" fill="#cbd5e1" />
              </marker>
              <marker
                id="arrow-hover"
                viewBox="0 0 10 10"
                refX="8"
                refY="5"
                markerWidth="6"
                markerHeight="6"
                orient="auto-start-reverse"
              >
                <path d="M0 0 L10 5 L0 10 z" fill="#f43f5e" />
              </marker>
              <marker
                id="arrow-approve"
                viewBox="0 0 10 10"
                refX="8"
                refY="5"
                markerWidth="6"
                markerHeight="6"
                orient="auto-start-reverse"
              >
                <path d="M0 0 L10 5 L0 10 z" fill="#10b981" />
              </marker>
              <marker
                id="arrow-reject"
                viewBox="0 0 10 10"
                refX="8"
                refY="5"
                markerWidth="6"
                markerHeight="6"
                orient="auto-start-reverse"
              >
                <path d="M0 0 L10 5 L0 10 z" fill="#ef4444" />
              </marker>
            </defs>

            {connections.map((c, idx) => {
              const from = nodes.find((n) => n.id === c.from);
              const to = nodes.find((n) => n.id === c.to);
              if (!from || !to) return null;
              const d = pathFor(from, to);
              const isHovered = hoveredConnIdx === idx;

              let strokeColor, marker;
              if (isHovered) {
                strokeColor = "#f43f5e";
                marker = "url(#arrow-hover)";
              } else if (c.branch === "approve") {
                strokeColor = "#10b981";
                marker = "url(#arrow-approve)";
              } else if (c.branch === "reject") {
                strokeColor = "#ef4444";
                marker = "url(#arrow-reject)";
              } else if (c.dashed) {
                strokeColor = "#cbd5e1";
                marker = "url(#arrow-dashed)";
              } else {
                strokeColor = "#94a3b8";
                marker = "url(#arrow)";
              }
              return (
                <g key={idx}>
                  {!readOnly && (
                    <path
                      d={d}
                      fill="none"
                      stroke="transparent"
                      strokeWidth={14}
                      style={{ pointerEvents: "stroke", cursor: "pointer" }}
                      onMouseEnter={() => setHoveredConnIdx(idx)}
                      onMouseLeave={() => setHoveredConnIdx(null)}
                      onClick={(e) => {
                        e.stopPropagation();
                        onDeleteConnection?.(idx);
                        setHoveredConnIdx(null);
                      }}
                    >
                      <title>Click to delete connection</title>
                    </path>
                  )}

                  <path
                    d={d}
                    fill="none"
                    stroke={strokeColor}
                    strokeWidth={isHovered ? 2 : 1.6}
                    strokeDasharray={
                      c.dashed || c.branch === "reject" ? "5 4" : undefined
                    }
                    markerEnd={marker}
                    style={{ pointerEvents: "none" }}
                  />
                </g>
              );
            })}

            {pendingConn && (
              <path
                d={`M ${pendingConn.startX} ${pendingConn.startY} L ${pendingConn.x} ${pendingConn.y}`}
                fill="none"
                stroke="#3b82f6"
                strokeWidth={1.8}
                strokeDasharray="4 3"
                style={{ pointerEvents: "none" }}
              />
            )}
          </svg>

          {nodes.map((node) => (
            <WorkflowNode
              key={node.id}
              node={node}
              selected={selectedNodeId === node.id}
              isPendingTarget={hoverTargetId === node.id}
              isPendingSource={pendingConn?.fromId === node.id}
              onMouseDown={(e) => handleNodeMouseDown(e, node)}
              onStartConnect={(e) => handleStartConnect(e, node.id)}
              onStartResize={(e) => handleStartResize(e, node)}
              onDelete={() => onDeleteNode?.(node.id)}
              readOnly={readOnly}
            />
          ))}
        </div>
      </div>

      {!readOnly && (
        <div className="absolute top-3 left-3 z-10 max-w-[70%] flex items-center gap-2 pointer-events-none">
          <p className="inline-block px-3 py-1.5 rounded-full bg-white/90 backdrop-blur border border-gray-200/80 shadow-card text-[11px] text-gray-500 leading-tight">
            Drag a node&rsquo;s bottom dot onto another to connect · drag empty space to pan
          </p>
        </div>
      )}

      {!readOnly && (
        <div className="absolute bottom-3 right-3 z-10">
          <button
            type="button"
            onClick={() => { userAdjustedRef.current = false; fitView(); }}
            className="inline-flex items-center gap-1.5 h-8 px-3 rounded-full bg-white/95 backdrop-blur border border-gray-200/80 shadow-pop text-[11px] font-semibold text-gray-600 hover:bg-gray-50 hover:text-gray-900 transition"
            title="Recenter and fit the whole workflow"
          >
            <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M4 8V4h4M20 8V4h-4M4 16v4h4M20 16v4h-4" />
            </svg>
            Fit view
          </button>
        </div>
      )}
    </section>
  );
}

function WorkflowNode({
  node,
  selected,
  isPendingTarget,
  isPendingSource,
  onMouseDown,
  onStartConnect,
  onStartResize,
  onDelete,
  readOnly = false,
}) {
  const s = NODE_STYLES[node.type] || NODE_STYLES.start;
  const w = nodeW(node);
  const h = nodeH(node);
  const cursorCls = readOnly
    ? "cursor-default"
    : selected
    ? `ring-2 ${s.ring} cursor-grabbing`
    : "cursor-grab hover:-translate-y-0.5";
  return (
    <div
      onMouseDown={readOnly ? undefined : onMouseDown}
      onClick={(e) => e.stopPropagation()}
      className={`group absolute select-none rounded-xl border px-3 py-2 flex flex-col items-center justify-center text-center transition-all duration-150 ${s.card} ${s.glow} ${!readOnly ? s.glowHover : ""} ${cursorCls} ${
        !readOnly && isPendingTarget ? "ring-2 ring-blue-500/70" : ""
      }`}
      style={{ left: node.x, top: node.y, width: w, height: h }}
    >
      <div className={`text-[13px] font-semibold truncate max-w-full ${s.title}`}>{node.title}</div>
      <div className={`text-[11px] mt-0.5 truncate max-w-full ${s.subtitle}`}>{node.subtitle}</div>

      {!readOnly && (
        <div
          className={`absolute left-1/2 -translate-x-1/2 -top-1.5 w-3 h-3 rounded-full bg-white border-2 transition ${
            isPendingTarget
              ? "border-blue-500 scale-125"
              : "border-gray-300 group-hover:border-gray-500"
          }`}
        />
      )}

      {!readOnly && (
        <div
          onMouseDown={onStartConnect}
          title="Drag to connect"
          className={`absolute left-1/2 -translate-x-1/2 -bottom-1.5 w-3 h-3 rounded-full bg-white border-2 transition cursor-crosshair hover:scale-125 hover:bg-blue-50 ${
            isPendingSource
              ? "border-blue-500 scale-125 bg-blue-50"
              : "border-gray-300 hover:border-blue-500"
          }`}
        />
      )}

      {!readOnly && selected && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onDelete();
          }}
          title="Delete node"
          className="absolute -top-2 -right-2 w-5 h-5 rounded-full bg-white border border-gray-200 text-gray-400 hover:text-rose-600 hover:border-rose-300 hover:bg-rose-50 shadow-card text-[11px] leading-none flex items-center justify-center transition"
        >
          ×
        </button>
      )}

      {!readOnly && (
        <div
          onMouseDown={onStartResize}
          title="Drag to resize this box"
          className={`absolute -bottom-1 -right-1 w-3.5 h-3.5 flex items-end justify-end rounded-sm cursor-nwse-resize transition ${
            selected ? "opacity-100" : "opacity-0 group-hover:opacity-100"
          }`}
        >
          <svg viewBox="0 0 10 10" className="w-3 h-3 text-gray-400 hover:text-indigo-500" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
            <path d="M9 3L3 9M9 6.5L6.5 9" />
          </svg>
        </div>
      )}
    </div>
  );
}

function DottedBackground() {
  return (
    <svg
      className="absolute inset-0"
      width="100%"
      height="100%"
      style={{ pointerEvents: "none" }}
    >
      <defs>
        <pattern
          id="dots"
          x="0"
          y="0"
          width="20"
          height="20"
          patternUnits="userSpaceOnUse"
        >
          <circle cx="1" cy="1" r="1" fill="#e5e7eb" />
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill="url(#dots)" />
    </svg>
  );
}

function pathFor(from, to) {
  const fromX = from.x + nodeW(from) / 2;
  const fromY = from.y + nodeH(from);
  const toX = to.x + nodeW(to) / 2;
  const toY = to.y;

  if (Math.abs(fromX - toX) < 4) {
    return `M ${fromX} ${fromY} L ${toX} ${toY}`;
  }
  const midY = fromY + Math.max(20, (toY - fromY) / 2);
  return `M ${fromX} ${fromY} L ${fromX} ${midY} L ${toX} ${midY} L ${toX} ${toY}`;
}

function nodeAt(x, y, nodes, excludeId) {
  return nodes.find(
    (n) =>
      n.id !== excludeId &&
      x >= n.x &&
      x <= n.x + nodeW(n) &&
      y >= n.y &&
      y <= n.y + nodeH(n)
  );
}
