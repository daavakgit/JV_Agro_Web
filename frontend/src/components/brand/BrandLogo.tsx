'use client';

import React from 'react';
import { cn } from '@/lib/utils';

export function BrandLogo({
  variant = 'light',
  size = 'md',
  iconOnly = false,
  animated = false,
  className,
}: {
  variant?: 'light' | 'dark';
  size?: 'sm' | 'md' | 'lg';
  iconOnly?: boolean;
  animated?: boolean;
  className?: string;
}) {
  const iconDim =
    size === 'lg' ? 'w-12 h-12' : size === 'sm' ? 'w-8 h-8' : 'w-10 h-10';
  const titleSize =
    size === 'lg' ? 'text-2xl' : size === 'sm' ? 'text-base' : 'text-lg';
  const subSize =
    size === 'lg' ? 'text-xs' : size === 'sm' ? 'text-[10px]' : 'text-[11px]';

  const isLightText = variant === 'light';

  return (
    <div className={cn('inline-flex items-center gap-2.5 select-none', className)}>
      <svg
        viewBox="0 0 64 64"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className={cn(
          iconDim,
          'shrink-0 drop-shadow-sm',
          animated && 'animate-[pulse_4s_ease-in-out_infinite] drop-shadow-[0_0_10px_rgba(139,234,56,0.45)]'
        )}
        aria-hidden="true"
      >
        {/* Left glowing lime-emerald tobacco leaf */}
        <path
          d="M11 19C11 19 28 18 33 34C35 40 31 50 31 50C31 50 18 46 13 35C9 26 11 19 11 19Z"
          fill="url(#jvLeafLeft)"
        />
        <path
          d="M15 24C21 31 27 40 30 49"
          stroke="#E7FFD9"
          strokeOpacity="0.65"
          strokeWidth="1.8"
          strokeLinecap="round"
        />
        {/* Tall center sprout leaf */}
        <path
          d="M36 9C36 9 46 21 43 35C41 44 33 52 33 52C33 52 29 41 31 29C33 18 36 9 36 9Z"
          fill="url(#jvLeafCenter)"
        />
        {/* Right overlapping emerald leaf */}
        <path
          d="M55 21C55 21 51 35 43 43C38 48 33 52 33 52C33 52 34 40 41 32C47 24 55 21 55 21Z"
          fill="url(#jvLeafRight)"
        />
        <path
          d="M51 25C45 32 39 40 34 50"
          stroke="#B9FBC0"
          strokeOpacity="0.55"
          strokeWidth="1.6"
          strokeLinecap="round"
        />
        <defs>
          <linearGradient id="jvLeafLeft" x1="11" y1="18" x2="32" y2="50" gradientUnits="userSpaceOnUse">
            <stop stopColor="#86EF3C" />
            <stop offset="1" stopColor="#22A84D" />
          </linearGradient>
          <linearGradient id="jvLeafCenter" x1="36" y1="9" x2="34" y2="52" gradientUnits="userSpaceOnUse">
            <stop stopColor="#4ADE80" />
            <stop offset="1" stopColor="#166534" />
          </linearGradient>
          <linearGradient id="jvLeafRight" x1="55" y1="21" x2="33" y2="52" gradientUnits="userSpaceOnUse">
            <stop stopColor="#34D399" />
            <stop offset="1" stopColor="#0F5132" />
          </linearGradient>
        </defs>
      </svg>

      {!iconOnly && (
        <div className="leading-none">
          <span
            className={cn(
              'block font-extrabold tracking-tight',
              titleSize,
              isLightText ? 'text-white' : 'text-[#144329]'
            )}
          >
            J&amp;V
          </span>
          <span
            className={cn(
              'block font-semibold tracking-tight -mt-0.5',
              subSize,
              isLightText ? 'text-white/95' : 'text-[#1F5938]'
            )}
          >
            Agro Industries
          </span>
        </div>
      )}
    </div>
  );
}

