import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Maximize2, Minus, Plus, RotateCcw, X } from 'lucide-react';
import { Button } from '@/components/ui/button';

const MIN = 1;
const MAX = 8;
const clamp = (n: number) => Math.min(MAX, Math.max(MIN, n));

/**
 * Full-screen image with zoom: buttons, mouse wheel, double click, drag to pan and
 * pinch on touch screens. Esc or a click outside the image closes it.
 */
function Lightbox({ src, alt, onClose }: { src: string; alt: string; onClose: () => void }) {
  const [scale, setScale] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  // Only to turn the CSS transition off while the finger/mouse is moving the image.
  const [touching, setTouching] = useState(false);
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const pinch = useRef<{ distance: number; scale: number } | null>(null);
  const drag = useRef<{ x: number; y: number; moved: boolean } | null>(null);

  const zoomTo = (next: number) => {
    const s = clamp(next);
    setScale(s);
    if (s === 1) setOffset({ x: 0, y: 0 });
  };
  const reset = () => zoomTo(1);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === '+' || e.key === '=') setScale((s) => clamp(s * 1.25));
      if (e.key === '-') setScale((s) => clamp(s / 1.25));
      if (e.key === '0') {
        setScale(1);
        setOffset({ x: 0, y: 0 });
      }
    };
    window.addEventListener('keydown', onKey);
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = previous;
    };
  }, [onClose]);

  const distance = () => {
    const [a, b] = [...pointers.current.values()];
    return Math.hypot(a.x - b.x, a.y - b.y);
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[100] flex flex-col bg-black/90"
      role="dialog"
      aria-modal="true"
      aria-label={`Imagem: ${alt}`}
    >
      <div className="flex items-center justify-between gap-2 p-3 text-white">
        <span className="truncate text-sm">{alt}</span>
        <div className="flex items-center gap-1">
          <Button
            variant="ghost"
            size="icon"
            className="text-white"
            onClick={() => zoomTo(scale / 1.5)}
          >
            <Minus />
            <span className="sr-only">Diminuir</span>
          </Button>
          <span className="w-12 text-center text-sm tabular-nums">{Math.round(scale * 100)}%</span>
          <Button
            variant="ghost"
            size="icon"
            className="text-white"
            onClick={() => zoomTo(scale * 1.5)}
          >
            <Plus />
            <span className="sr-only">Aumentar</span>
          </Button>
          <Button variant="ghost" size="icon" className="text-white" onClick={reset}>
            <RotateCcw />
            <span className="sr-only">Tamanho original da tela</span>
          </Button>
          <Button variant="ghost" size="icon" className="text-white" onClick={onClose}>
            <X />
            <span className="sr-only">Fechar</span>
          </Button>
        </div>
      </div>

      <div
        className="flex min-h-0 flex-1 touch-none items-center justify-center overflow-hidden"
        style={{ cursor: scale > 1 ? 'grab' : 'zoom-in' }}
        onClick={(e) => {
          // Click on the dark area (not on the image) closes.
          if (e.target === e.currentTarget) onClose();
        }}
        onWheel={(e) => zoomTo(scale * (e.deltaY < 0 ? 1.15 : 1 / 1.15))}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
          setTouching(true);
          if (pointers.current.size === 2) pinch.current = { distance: distance(), scale };
          else drag.current = { x: e.clientX, y: e.clientY, moved: false };
        }}
        onPointerMove={(e) => {
          if (!pointers.current.has(e.pointerId)) return;
          pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
          if (pointers.current.size === 2 && pinch.current) {
            zoomTo(pinch.current.scale * (distance() / pinch.current.distance));
            return;
          }
          if (drag.current && scale > 1) {
            const dx = e.clientX - drag.current.x;
            const dy = e.clientY - drag.current.y;
            if (Math.abs(dx) + Math.abs(dy) > 2) drag.current.moved = true;
            drag.current.x = e.clientX;
            drag.current.y = e.clientY;
            setOffset((o) => ({ x: o.x + dx, y: o.y + dy }));
          }
        }}
        onPointerUp={(e) => {
          pointers.current.delete(e.pointerId);
          pinch.current = null;
          drag.current = null;
          setTouching(false);
        }}
        onPointerCancel={(e) => {
          pointers.current.delete(e.pointerId);
          pinch.current = null;
          drag.current = null;
          setTouching(false);
        }}
        onDoubleClick={() => zoomTo(scale > 1 ? 1 : 2.5)}
      >
        <img
          src={src}
          alt={alt}
          draggable={false}
          className="max-h-full max-w-full select-none"
          style={{
            transform: `translate(${offset.x}px, ${offset.y}px) scale(${scale})`,
            transition: touching ? 'none' : 'transform 0.12s ease-out',
          }}
        />
      </div>
      <p className="p-2 text-center text-xs text-white/60">
        Roda do mouse ou +/− para o zoom, arraste para mover, clique duas vezes para ampliar. Esc
        fecha.
      </p>
    </div>,
    document.body,
  );
}

/** Thumbnail that opens the image in full screen with zoom. */
export function ZoomableImage({
  src,
  alt,
  onError,
}: {
  src: string;
  alt: string;
  onError: () => void;
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        className="group relative block w-full cursor-zoom-in"
        onClick={() => setOpen(true)}
        aria-label="Abrir imagem em tela cheia"
      >
        <img
          src={src}
          alt={alt}
          className="max-h-72 w-full rounded-md border object-contain"
          onError={onError}
        />
        <span className="absolute top-2 right-2 rounded-md bg-black/60 p-1.5 text-white opacity-80 group-hover:opacity-100">
          <Maximize2 className="size-4" />
        </span>
      </button>
      {open && <Lightbox src={src} alt={alt} onClose={() => setOpen(false)} />}
    </>
  );
}
