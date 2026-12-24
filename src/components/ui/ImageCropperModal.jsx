import React, { useEffect, useRef, useState } from 'react';
import { ZoomIn, ZoomOut, RotateCcw, Check, X } from 'lucide-react';
import { useApp } from '../../context/AppContext.jsx';

export function ImageCropperModal({ file, onCancel, onConfirm }) {
  const { tr } = useApp();
  const canvasRef = useRef(null);
  const [imgObj, setImgObj] = useState(null);
  const [zoom, setZoom] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [dragging, setDragging] = useState(false);
  const dragStart = useRef({ x: 0, y: 0 });
  const [saving, setSaving] = useState(false);

  const SIZE = 320;

  useEffect(() => {
    if (!file) return;
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      setImgObj(img);
      const minScale = Math.max(SIZE / img.width, SIZE / img.height);
      setZoom(minScale);
      setOffset({ x: 0, y: 0 });
    };
    img.src = url;
    return () => URL.revokeObjectURL(url);
  }, [file]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !imgObj) return;
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, SIZE, SIZE);
    ctx.fillStyle = '#14201B';
    ctx.fillRect(0, 0, SIZE, SIZE);

    const drawW = imgObj.width * zoom;
    const drawH = imgObj.height * zoom;
    const drawX = (SIZE - drawW) / 2 + offset.x;
    const drawY = (SIZE - drawH) / 2 + offset.y;

    ctx.drawImage(imgObj, drawX, drawY, drawW, drawH);

    // Subtle circular guide overlay
    ctx.save();
    ctx.fillStyle = 'rgba(0, 0, 0, 0.38)';
    ctx.beginPath();
    ctx.rect(0, 0, SIZE, SIZE);
    ctx.arc(SIZE / 2, SIZE / 2, SIZE / 2 - 12, 0, Math.PI * 2, true);
    ctx.fill();

    ctx.strokeStyle = '#D4AE60';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(SIZE / 2, SIZE / 2, SIZE / 2 - 12, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }, [imgObj, zoom, offset]);

  const handlePointerDown = (e) => {
    setDragging(true);
    dragStart.current = { x: e.clientX - offset.x, y: e.clientY - offset.y };
  };

  const handlePointerMove = (e) => {
    if (!dragging) return;
    setOffset({ x: e.clientX - dragStart.current.x, y: e.clientY - dragStart.current.y });
  };

  const handlePointerUp = () => setDragging(false);

  const handleSave = async () => {
    if (!imgObj) return;
    setSaving(true);
    const outCanvas = document.createElement('canvas');
    const OUT_SIZE = 600;
    outCanvas.width = OUT_SIZE;
    outCanvas.height = OUT_SIZE;
    const ctx = outCanvas.getContext('2d');

    const ratio = OUT_SIZE / SIZE;
    const drawW = imgObj.width * zoom * ratio;
    const drawH = imgObj.height * zoom * ratio;
    const drawX = (OUT_SIZE - drawW) / 2 + offset.x * ratio;
    const drawY = (OUT_SIZE - drawH) / 2 + offset.y * ratio;

    ctx.fillStyle = '#FAF7F2';
    ctx.fillRect(0, 0, OUT_SIZE, OUT_SIZE);
    ctx.drawImage(imgObj, drawX, drawY, drawW, drawH);

    outCanvas.toBlob(
      (blob) => {
        setSaving(false);
        if (blob) {
          const croppedFile = new File([blob], file.name.replace(/\.[^.]+$/, '') + '-cropped.png', {
            type: 'image/png',
          });
          onConfirm(croppedFile);
        }
      },
      'image/png',
      0.92
    );
  };

  const minScale = imgObj ? Math.max(SIZE / imgObj.width, SIZE / imgObj.height) * 0.6 : 0.5;
  const maxScale = minScale * 5;

  return (
    <div className="fixed inset-0 z-[85] flex items-center justify-center bg-black/65 backdrop-blur-xs p-4">
      <div className="w-full max-w-md rounded-2xl bg-white dark:bg-[#14201B] border border-[#E4DDD0] dark:border-[#263830] shadow-2xl p-5">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-xl font-bold">{tr('Sesuaikan Foto Profil', 'Adjust Profile Photo')}</h3>
          <button onClick={onCancel} className="p-1.5 rounded-lg hover:bg-black/5 dark:hover:bg-white/10">
            <X className="w-5 h-5" />
          </button>
        </div>
        <p className="text-xs text-[#52615A] dark:text-[#A3B3AC] mb-4">
          {tr('Geser foto untuk memposisikan wajah di tengah lingkaran dan atur zoom sebelum menyimpan.', 'Drag the photo to center the face inside the circle and adjust zoom before saving.')}
        </p>

        <div className="flex justify-center">
          <canvas
            ref={canvasRef}
            width={SIZE}
            height={SIZE}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerLeave={handlePointerUp}
            className="rounded-2xl border border-[#E4DDD0] dark:border-[#263830] cursor-grab active:cursor-grabbing touch-none shadow-inner"
          />
        </div>

        <div className="mt-4 flex items-center gap-3">
          <ZoomOut className="w-4 h-4 text-[#52615A]" />
          <input
            type="range"
            min={minScale}
            max={maxScale}
            step={0.02}
            value={zoom}
            onChange={(e) => setZoom(Number(e.target.value))}
            className="flex-1 accent-[#1B3B2B] dark:accent-[#D4AE60]"
          />
          <ZoomIn className="w-4 h-4 text-[#52615A]" />
          <button
            type="button"
            onClick={() => {
              if (imgObj) setZoom(Math.max(SIZE / imgObj.width, SIZE / imgObj.height));
              setOffset({ x: 0, y: 0 });
            }}
            className="p-1.5 rounded-lg border border-[#E4DDD0] dark:border-[#263830] hover:bg-[#F1ECE1] dark:hover:bg-[#1A2923]"
            title={tr('Reset posisi', 'Reset position')}
          >
            <RotateCcw className="w-4 h-4" />
          </button>
        </div>

        <div className="mt-5 flex justify-end gap-2.5">
          <button
            type="button"
            onClick={onCancel}
            className="px-4 py-2 rounded-xl text-sm font-medium border border-[#E4DDD0] dark:border-[#263830] hover:bg-[#F1ECE1] dark:hover:bg-[#1A2923]"
          >
            {tr('Batal', 'Cancel')}
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={handleSave}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold bg-[#1B3B2B] hover:bg-[#142C20] text-[#FAF7F2] shadow-sm"
          >
            <Check className="w-4 h-4" />
            {saving ? tr('Menyimpan...', 'Saving...') : tr('Gunakan Foto Ini', 'Use This Photo')}
          </button>
        </div>
      </div>
    </div>
  );
}
