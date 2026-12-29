import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { Zap } from 'lucide-react';

const POSITION_STORAGE_KEY = 'niraj_floating_ai_pos_v1';
const BUTTON_SIZE = 56;
const EDGE_PADDING = 12;
const DRAG_THRESHOLD_PX = 6;

interface Position {
  x: number;
  y: number;
}

function clampPosition(pos: Position): Position {
  if (typeof window === 'undefined') return pos;
  const maxX = Math.max(EDGE_PADDING, window.innerWidth - BUTTON_SIZE - EDGE_PADDING);
  const maxY = Math.max(EDGE_PADDING, window.innerHeight - BUTTON_SIZE - EDGE_PADDING);
  return {
    x: Math.min(maxX, Math.max(EDGE_PADDING, Math.round(pos.x))),
    y: Math.min(maxY, Math.max(EDGE_PADDING, Math.round(pos.y))),
  };
}

function getDefaultPosition(): Position {
  if (typeof window === 'undefined') return { x: 24, y: 24 };
  const isDesktop = window.innerWidth >= 1024;
  return clampPosition({
    x: window.innerWidth - BUTTON_SIZE - 24,
    y: window.innerHeight - BUTTON_SIZE - (isDesktop ? 24 : 84),
  });
}

function loadSavedPosition(): Position {
  if (typeof window === 'undefined') return { x: 24, y: 24 };
  try {
    const raw = localStorage.getItem(POSITION_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (typeof parsed?.x === 'number' && typeof parsed?.y === 'number') {
        return clampPosition({ x: parsed.x, y: parsed.y });
      }
    }
  } catch {
    // Ignore storage read issues
  }
  return getDefaultPosition();
}

export const DraggableAiButton: React.FC = () => {
  const navigate = useNavigate();
  const [position, setPosition] = useState<Position>(() => loadSavedPosition());
  const [isDragging, setIsDragging] = useState(false);

  const dragStateRef = useRef<{
    pointerId: number | null;
    startPointerX: number;
    startPointerY: number;
    startBtnX: number;
    startBtnY: number;
    moved: boolean;
  }>({
    pointerId: null,
    startPointerX: 0,
    startPointerY: 0,
    startBtnX: 0,
    startBtnY: 0,
    moved: false,
  });

  // Keep button inside viewport when window resizes or rotates
  useEffect(() => {
    const handleResize = () => {
      setPosition((prev) => clampPosition(prev));
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const handlePointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    e.currentTarget.setPointerCapture(e.pointerId);
    dragStateRef.current = {
      pointerId: e.pointerId,
      startPointerX: e.clientX,
      startPointerY: e.clientY,
      startBtnX: position.x,
      startBtnY: position.y,
      moved: false,
    };
    setIsDragging(true);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    const drag = dragStateRef.current;
    if (drag.pointerId !== e.pointerId) return;

    const dx = e.clientX - drag.startPointerX;
    const dy = e.clientY - drag.startPointerY;

    if (!drag.moved && Math.hypot(dx, dy) > DRAG_THRESHOLD_PX) {
      drag.moved = true;
    }

    if (drag.moved) {
      const clamped = clampPosition({
        x: drag.startBtnX + dx,
        y: drag.startBtnY + dy,
      });
      setPosition(clamped);
    }
  };

  const finishDrag = (e: React.PointerEvent<HTMLButtonElement>, cancelled = false) => {
    const drag = dragStateRef.current;
    if (drag.pointerId !== e.pointerId) return;

    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }

    const wasDragged = drag.moved;
    dragStateRef.current.pointerId = null;
    dragStateRef.current.moved = false;
    setIsDragging(false);

    if (wasDragged) {
      const clamped = clampPosition({
        x: drag.startBtnX + (e.clientX - drag.startPointerX),
        y: drag.startBtnY + (e.clientY - drag.startPointerY),
      });
      setPosition(clamped);
      try {
        localStorage.setItem(POSITION_STORAGE_KEY, JSON.stringify(clamped));
      } catch {
        // Ignore storage write issues
      }
    } else if (!cancelled) {
      navigate('/voice-assistant');
    }
  };

  return (
    <button
      type="button"
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={(e) => finishDrag(e, false)}
      onPointerCancel={(e) => finishDrag(e, true)}
      aria-label="Open AI Voice Assistant (drag to reposition)"
      title="Tap to open AI Assistant · Drag to move"
      style={{
        transform: `translate3d(${position.x}px, ${position.y}px, 0) scale(${isDragging ? 1.08 : 1})`,
      }}
      className={`fixed top-0 left-0 w-14 h-14 bg-gradient-to-br from-blue-600 to-purple-600 text-white rounded-full shadow-2xl shadow-blue-500/40 hidden lg:flex items-center justify-center z-50 border-2 border-white/25 touch-none select-none ${
        isDragging
          ? 'cursor-grabbing shadow-blue-500/60 ring-4 ring-blue-500/25'
          : 'cursor-grab hover:brightness-110 transition-shadow'
      }`}
    >
      <Zap size={24} fill="currentColor" className="pointer-events-none" />
    </button>
  );
};
