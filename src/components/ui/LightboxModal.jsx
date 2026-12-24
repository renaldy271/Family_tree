import React, { useEffect } from 'react';
import { X, ChevronLeft, ChevronRight, Calendar, Tag, Eye } from 'lucide-react';
import { useApp } from '../../context/AppContext.jsx';

export function LightboxModal({ photos = [], index = 0, onClose, onChangeIndex }) {
  const { tr, lang } = useApp();
  const photo = photos[index];

  useEffect(() => {
    if (!photo) return;
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowLeft' && index > 0) onChangeIndex(index - 1);
      if (e.key === 'ArrowRight' && index < photos.length - 1) onChangeIndex(index + 1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [photo, index, photos.length, onClose, onChangeIndex]);

  if (!photo) return null;

  return (
    <div className="fixed inset-0 z-[90] flex flex-col bg-black/92 text-white backdrop-blur-md">
      <div className="flex items-center justify-between px-5 py-3.5 border-b border-white/10">
        <div>
          <h3 className="text-lg font-bold leading-tight">{photo.title}</h3>
          <p className="text-xs text-white/60">
            {index + 1} / {photos.length} {photo.member_name ? `• ${photo.member_name}` : ''}
          </p>
        </div>
        <button
          onClick={onClose}
          className="p-2 rounded-full bg-white/10 hover:bg-white/20 transition-colors"
          aria-label="Tutup"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <div className="relative flex-1 flex items-center justify-center p-4 overflow-hidden">
        {index > 0 && (
          <button
            onClick={() => onChangeIndex(index - 1)}
            className="absolute left-4 z-10 p-3 rounded-full bg-black/55 hover:bg-black/80 border border-white/15 transition-colors"
            aria-label="Sebelumnya"
          >
            <ChevronLeft className="w-6 h-6" />
          </button>
        )}

        <img
          src={photo.optimized_url || photo.original_url}
          alt={photo.title}
          className="max-h-full max-w-full object-contain rounded-lg shadow-2xl"
        />

        {index < photos.length - 1 && (
          <button
            onClick={() => onChangeIndex(index + 1)}
            className="absolute right-4 z-10 p-3 rounded-full bg-black/55 hover:bg-black/80 border border-white/15 transition-colors"
            aria-label="Berikutnya"
          >
            <ChevronRight className="w-6 h-6" />
          </button>
        )}
      </div>

      <div className="px-6 py-4 bg-black/60 border-t border-white/10 flex flex-wrap items-center justify-between gap-3 text-sm">
        <p className="text-white/85 max-w-2xl">{photo.description || photo.extra_notes || tr('Dokumentasi keluarga', 'Family documentation')}</p>
        <div className="flex flex-wrap items-center gap-4 text-xs text-white/70">
          {photo.photo_date && (
            <span className="inline-flex items-center gap-1.5">
              <Calendar className="w-3.5 h-3.5" /> {photo.photo_date}
            </span>
          )}
          {(photo.category_name || photo.category_name_en) && (
            <span className="inline-flex items-center gap-1.5">
              <Tag className="w-3.5 h-3.5" /> {(lang === 'en' ? photo.category_name_en : photo.category_name) || photo.category_name}
            </span>
          )}
          <span className="inline-flex items-center gap-1.5 uppercase tracking-wider">
            <Eye className="w-3.5 h-3.5" /> {photo.visibility}
          </span>
        </div>
      </div>
    </div>
  );
}
