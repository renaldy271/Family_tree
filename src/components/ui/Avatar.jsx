import React from 'react';

export function Avatar({ src, name = '', gender = 'M', size = 'md', className = '' }) {
  const sizes = {
    xs: 'w-7 h-7 text-xs',
    sm: 'w-9 h-9 text-xs',
    md: 'w-11 h-11 text-sm',
    lg: 'w-16 h-16 text-lg',
    xl: 'w-24 h-24 text-2xl',
    '2xl': 'w-32 h-32 text-3xl',
  };

  const initials = (name || '?')
    .replace(/^(R\.M\.|R\.Ay\.|Ir\.|Dra\.|Prof\. Dr\.|Hj\.|Dr\.|Drs\.|drg\.|dr\.|Raden)\s+/i, '')
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('');

  if (src) {
    return (
      <img
        src={src}
        alt={name}
        loading="lazy"
        className={`${sizes[size] || sizes.md} rounded-full object-cover border-2 ${
          gender === 'F' ? 'border-[#C59B43]/70' : 'border-[#1B3B2B]/60 dark:border-emerald-400/40'
        } shadow-sm shrink-0 ${className}`}
      />
    );
  }

  return (
    <div
      className={`${sizes[size] || sizes.md} rounded-full flex items-center justify-center font-serif-display font-bold shrink-0 shadow-sm border-2 ${
        gender === 'F'
          ? 'bg-[#EAE2D3] text-[#7A541C] border-[#C59B43]/60 dark:bg-[#2F281D] dark:text-[#E5C57B]'
          : 'bg-[#1B3B2B] text-[#FAF7F2] border-[#B0893E]/60 dark:bg-[#224735]'
      } ${className}`}
    >
      {initials || '?'}
    </div>
  );
}
