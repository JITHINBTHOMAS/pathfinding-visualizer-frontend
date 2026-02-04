import React, { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  PlusIcon,
  MinusIcon,
  PlayIcon,
  ArrowPathIcon,
  ClockIcon,
  CurrencyDollarIcon,
} from "@heroicons/react/24/solid";
import { clsx } from "clsx";
import { twMerge } from "tailwind-merge";

// --- CONSTANTS ---
const MAX_ROWS = 10;
const MAX_COLS = 16;
const MIN_ROWS = 3;
const MIN_COLS = 3;

// --- UTILS ---
function cn(...inputs) {
  return twMerge(clsx(inputs));
}

const CELL_TYPES = {
  EMPTY: 0,
  WALL: 1,
  MUD: 2,
  WATER: 3,
};

export default function App() {
  // --- STATE ---
  const [rows, setRows] = useState(5);
  const [cols, setCols] = useState(5);
  const [grid, setGrid] = useState(
    Array(5)
      .fill()
      .map(() => Array(5).fill(CELL_TYPES.EMPTY))
  );

  // Nodes & Dragging State
  const [startNode, setStartNode] = useState({ r: 0, c: 0 });
  const [endNode, setEndNode] = useState({ r: 4, c: 4 });
  const [isDragging, setIsDragging] = useState(null); // 'start' | 'end' | null

  const [algorithm, setAlgorithm] = useState("bfs");
  const [stats, setStats] = useState({ time: null, cost: null });

  // Animation States
  const [visited, setVisited] = useState(new Set());
  const [path, setPath] = useState(new Set());
  const [isAnimating, setIsAnimating] = useState(false);

  // --- LOGIC ---

  // Handle Grid Resizing
  const updateGridSize = (dRow, dCol) => {
    const newRows = Math.min(MAX_ROWS, Math.max(MIN_ROWS, rows + dRow));
    const newCols = Math.min(MAX_COLS, Math.max(MIN_COLS, cols + dCol));

    if (newRows === rows && newCols === cols) return;

    // Adjust Start/End if they fall out of bounds
    if (startNode.r >= newRows)
      setStartNode((prev) => ({ ...prev, r: newRows - 1 }));
    if (startNode.c >= newCols)
      setStartNode((prev) => ({ ...prev, c: newCols - 1 }));
    if (endNode.r >= newRows)
      setEndNode((prev) => ({ ...prev, r: newRows - 1 }));
    if (endNode.c >= newCols)
      setEndNode((prev) => ({ ...prev, c: newCols - 1 }));

    const newGrid = Array(newRows)
      .fill()
      .map((_, r) =>
        Array(newCols)
          .fill()
          .map((_, c) => {
            if (r < rows && c < cols) return grid[r][c];
            return CELL_TYPES.EMPTY;
          })
      );

    setRows(newRows);
    setCols(newCols);
    setGrid(newGrid);
    resetVisuals();
  };

  // --- DRAG HANDLERS ---
  const handleMouseDown = (r, c) => {
    if (isAnimating) return;

    if (r === startNode.r && c === startNode.c) {
      setIsDragging("start");
    } else if (r === endNode.r && c === endNode.c) {
      setIsDragging("end");
    } else {
      // Normal click to toggle wall/terrain
      toggleCell(r, c);
    }
  };

  const handleMouseEnter = (r, c) => {
    if (!isDragging) return;

    if (isDragging === "start") {
      // Don't drag start on top of end
      if (r !== endNode.r || c !== endNode.c) {
        setStartNode({ r, c });
        resetVisuals();
      }
    } else if (isDragging === "end") {
      // Don't drag end on top of start
      if (r !== startNode.r || c !== startNode.c) {
        setEndNode({ r, c });
        resetVisuals();
      }
    }
  };

  const handleMouseUp = () => {
    setIsDragging(null);
  };

  // --- CELL LOGIC ---
  const toggleCell = (r, c) => {
    // Don't toggle if it's start or end node
    if (
      (r === startNode.r && c === startNode.c) ||
      (r === endNode.r && c === endNode.c)
    )
      return;

    setGrid((prev) => {
      const newGrid = [...prev.map((row) => [...row])];
      newGrid[r][c] = (newGrid[r][c] + 1) % 4;
      return newGrid;
    });
  };

  const resetVisuals = () => {
    setVisited(new Set());
    setPath(new Set());
    setStats({ time: null, cost: null });
  };

  const runPathfinding = async () => {
    if (isAnimating) return;
    resetVisuals();
    setIsAnimating(true);

    try {
      const response = await fetch("http://127.0.0.1:8000/solve", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          grid: grid,
          start: [startNode.r, startNode.c],
          end: [endNode.r, endNode.c],
          algorithm: algorithm,
        }),
      });

      const data = await response.json();
      animateAlgo(data);
    } catch (error) {
      console.error(error);
      setIsAnimating(false);
      alert("Backend not reachable!");
    }
  };

  const animateAlgo = (data) => {
    const { visited_order, path: resultPath, execution_time, path_cost } = data;
    const speed = visited_order.length > 50 ? 15 : 40;

    visited_order.forEach((node, i) => {
      setTimeout(() => {
        setVisited((prev) => new Set(prev).add(`${node[0]},${node[1]}`));
      }, speed * i);
    });

    setTimeout(() => {
      resultPath.forEach((node, i) => {
        setTimeout(() => {
          setPath((prev) => new Set(prev).add(`${node[0]},${node[1]}`));
        }, speed * i);
      });

      setIsAnimating(false);
      setStats({
        time: (execution_time * 1000).toFixed(2),
        cost: path_cost,
      });
    }, speed * visited_order.length);
  };

  return (
    <div
      className="flex h-screen w-screen bg-[#0f1115] text-white overflow-hidden font-sans select-none"
      onMouseUp={handleMouseUp} // Global mouse up to catch drags that end outside grid
    >
      {/* =========================================
          LEFT PANEL: MAZE AREA
      ========================================= */}
      <div className="w-2/3 h-full relative flex items-center justify-center bg-[#161b22] overflow-hidden p-4 border-r border-gray-800">
        <div className="relative">
          {/* THE GRID */}
          <div
            className="grid gap-1 bg-gray-900 p-3 rounded-lg shadow-2xl border border-gray-800 transition-all duration-300"
            style={{
              gridTemplateColumns: `repeat(${cols}, minmax(2.5rem, 1fr))`,
            }}
          >
            {grid.map((row, r) =>
              row.map((cellVal, c) => {
                const isStart = r === startNode.r && c === startNode.c;
                const isEnd = r === endNode.r && c === endNode.c;
                const coord = `${r},${c}`;

                return (
                  <Cell
                    key={`${r}-${c}`}
                    type={cellVal}
                    isStart={isStart}
                    isEnd={isEnd}
                    isVisited={visited.has(coord)}
                    isPath={path.has(coord)}
                    onMouseDown={() => handleMouseDown(r, c)}
                    onMouseEnter={() => handleMouseEnter(r, c)}
                  />
                );
              })
            )}
          </div>

          {/* GRID CONTROLS */}
          <div className="absolute -right-14 top-1/2 -translate-y-1/2 flex flex-col gap-3">
            <span className="text-[10px] text-gray-500 font-mono rotate-90 mb-2 tracking-widest">
              COLS
            </span>
            <ControlButton
              onClick={() => updateGridSize(0, 1)}
              icon={<PlusIcon />}
              disabled={cols >= MAX_COLS}
            />
            <div className="text-center text-xs font-mono text-gray-600">
              {cols}/{MAX_COLS}
            </div>
            <ControlButton
              onClick={() => updateGridSize(0, -1)}
              icon={<MinusIcon />}
              disabled={cols <= MIN_COLS}
            />
          </div>

          <div className="absolute -bottom-14 left-1/2 -translate-x-1/2 flex gap-3 items-center">
            <span className="text-[10px] text-gray-500 font-mono mr-2 tracking-widest">
              ROWS
            </span>
            <ControlButton
              onClick={() => updateGridSize(-1, 0)}
              icon={<MinusIcon />}
              disabled={rows <= MIN_ROWS}
            />
            <div className="text-xs font-mono text-gray-600 w-8 text-center">
              {rows}/{MAX_ROWS}
            </div>
            <ControlButton
              onClick={() => updateGridSize(1, 0)}
              icon={<PlusIcon />}
              disabled={rows >= MAX_ROWS}
            />
          </div>
        </div>
      </div>

      {/* =========================================
          RIGHT PANEL: CONTROLS
      ========================================= */}
      <div className="w-1/3 h-full bg-[#111827] flex flex-col p-8 shadow-2xl z-10 relative">
        {/* HEADER */}
        <div className="mb-8">
          <h1 className="text-3xl font-extrabold text-transparent bg-clip-text bg-linear-to-r from-blue-400 to-emerald-400 mb-2">
            Pathfinder
          </h1>
          <p className="text-gray-400 text-sm">
            Drag <span className="text-white">🚀</span> or{" "}
            <span className="text-white">🏁</span> to move them.
          </p>
        </div>

        {/* ALGORITHM */}
        <div className="space-y-3 mb-6">
          <label className="text-xs font-bold text-gray-500 uppercase tracking-wider">
            Algorithm
          </label>
          <div className="flex gap-2 bg-gray-800/50 p-1 rounded-xl">
            <Tab
              label="BFS"
              isActive={algorithm === "bfs"}
              onClick={() => setAlgorithm("bfs")}
            />
            <Tab
              label="Dijkstra"
              isActive={algorithm === "dijkstra"}
              onClick={() => setAlgorithm("dijkstra")}
            />
          </div>
        </div>

        {/* LEGEND (TERRAIN) */}
        <div className="space-y-3 mb-6">
          <label className="text-xs font-bold text-gray-500 uppercase tracking-wider">
            Terrain
          </label>
          <div className="grid grid-cols-2 gap-3">
            <LegendItem color="bg-gray-800 border-gray-700" label="Road (1x)" />
            <LegendItem color="bg-gray-300" label="Wall (Block)" />
            <LegendItem color="bg-amber-900/80" label="Mud (5x)" />
            <LegendItem color="bg-blue-900/60" label="Water (10x)" />
          </div>
        </div>

        {/* STATS (COMPACT) */}
        <div className="space-y-3 mb-8">
          <label className="text-xs font-bold text-gray-500 uppercase tracking-wider">
            Results
          </label>
          <div className="grid grid-cols-2 gap-3">
            {/* Time Box */}
            <div className="flex items-center justify-between bg-gray-800/50 p-3 rounded-lg border border-gray-700 h-10">
              <div className="flex items-center gap-2 text-gray-400 text-xs uppercase">
                <ClockIcon className="w-4 h-4" /> Time
              </div>
              <span className="font-mono text-emerald-400 text-sm">
                {stats.time ? `${stats.time}ms` : "-"}
              </span>
            </div>

            {/* Cost Box */}
            <div className="flex items-center justify-between bg-gray-800/50 p-3 rounded-lg border border-gray-700 h-10">
              <div className="flex items-center gap-2 text-gray-400 text-xs uppercase">
                <CurrencyDollarIcon className="w-4 h-4" /> Cost
              </div>
              <span className="font-mono text-blue-400 text-sm">
                {stats.cost !== null ? stats.cost : "-"}
              </span>
            </div>
          </div>
        </div>

        {/* ACTION BUTTONS (Bottom Pinned) */}
        <div className="mt-auto flex gap-3">
          <button
            onClick={resetVisuals}
            className="p-4 rounded-xl bg-gray-800 hover:bg-gray-700 text-gray-400 hover:text-white transition-colors border border-gray-700"
            title="Reset"
          >
            <ArrowPathIcon className="w-6 h-6" />
          </button>

          <button
            onClick={runPathfinding}
            disabled={isAnimating}
            className={`flex-1 flex items-center justify-center gap-2 rounded-xl font-bold text-lg transition-all shadow-lg
              ${
                isAnimating
                  ? "bg-gray-700 text-gray-500 cursor-not-allowed"
                  : "bg-linear-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white hover:scale-[1.02]"
              }
            `}
          >
            {isAnimating ? (
              "Running..."
            ) : (
              <>
                {" "}
                <PlayIcon className="w-6 h-6" /> Visualize{" "}
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}

// --- SUBCOMPONENTS ---

function Cell({
  type,
  isStart,
  isEnd,
  isVisited,
  isPath,
  onMouseDown,
  onMouseEnter,
}) {
  let bgClass = "bg-gray-800/80 border-gray-700";
  if (type === CELL_TYPES.WALL)
    bgClass = "bg-gray-300 border-gray-400 shadow-inner";
  if (type === CELL_TYPES.MUD) bgClass = "bg-amber-900/80 border-amber-800";
  if (type === CELL_TYPES.WATER) bgClass = "bg-blue-900/60 border-blue-800";

  const isDraggable = isStart || isEnd;

  return (
    <motion.div
      onMouseDown={onMouseDown}
      onMouseEnter={onMouseEnter}
      layout
      className={cn(
        "w-10 h-10 rounded-md border flex items-center justify-center relative overflow-hidden transition-colors",
        bgClass,
        isDraggable
          ? "cursor-grab active:cursor-grabbing z-20"
          : "cursor-pointer"
      )}
      whileHover={{ scale: 1.05 }}
      whileTap={{ scale: 0.95 }}
    >
      {/* Visited Animation */}
      {isVisited && !isPath && !isStart && !isEnd && (
        <motion.div
          layoutId="visited"
          initial={{ scale: 0 }}
          animate={{ scale: 1 }}
          className="absolute inset-0 bg-purple-500/40"
        />
      )}

      {/* Path Animation */}
      {isPath && !isStart && !isEnd && (
        <motion.div
          initial={{ scale: 0 }}
          animate={{ scale: 1 }}
          className="absolute inset-0 bg-yellow-400 shadow-[0_0_15px_#facc15]"
        />
      )}

      {isStart && (
        <span className="text-xl pointer-events-none select-none">🚀</span>
      )}
      {isEnd && (
        <span className="text-xl pointer-events-none select-none">🏁</span>
      )}

      {!isStart && !isEnd && type === CELL_TYPES.MUD && (
        <span className="text-[10px] opacity-40 select-none">💩</span>
      )}
      {!isStart && !isEnd && type === CELL_TYPES.WATER && (
        <span className="text-[10px] opacity-40 select-none">🌊</span>
      )}
    </motion.div>
  );
}

function ControlButton({ onClick, icon, disabled }) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className={cn(
        "p-2 rounded-lg transition-all text-white shadow-lg border",
        disabled
          ? "bg-gray-800 border-gray-800 text-gray-600 cursor-not-allowed shadow-none"
          : "bg-gray-700 border-gray-600 hover:bg-emerald-500 hover:text-black hover:border-emerald-400"
      )}
    >
      <div className="w-4 h-4">{icon}</div>
    </button>
  );
}

function Tab({ label, isActive, onClick }) {
  return (
    <button
      onClick={onClick}
      className={`flex-1 py-2 rounded-lg text-sm font-semibold transition-all duration-200 ${
        isActive
          ? "bg-gray-700 text-white shadow-md"
          : "text-gray-400 hover:text-white hover:bg-gray-800"
      }`}
    >
      {label}
    </button>
  );
}

function LegendItem({ color, label }) {
  return (
    <div className="flex items-center gap-3 bg-gray-800/30 p-2 rounded-lg border border-gray-800 h-10">
      <div className={`w-4 h-4 rounded ${color}`}></div>
      <span className="text-xs text-gray-300 font-medium">{label}</span>
    </div>
  );
}
