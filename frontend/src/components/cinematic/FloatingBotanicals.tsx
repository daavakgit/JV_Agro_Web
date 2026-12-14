'use client';

import React from 'react';
import { motion } from 'framer-motion';

const LIGHT_MOTES = [
  { left: '14%', top: '26%', size: 5, delay: 0, duration: 5.5 },
  { left: '34%', top: '18%', size: 4, delay: 1.2, duration: 6.4 },
  { left: '58%', top: '22%', size: 6, delay: 0.6, duration: 5.8 },
  { left: '72%', top: '34%', size: 4, delay: 1.8, duration: 6.8 },
  { left: '84%', top: '20%', size: 5, delay: 0.9, duration: 6.0 },
  { left: '46%', top: '42%', size: 4, delay: 2.1, duration: 7.0 },
];

/**
 * Ambient foreground swaying tobacco leaves and floating sunlight motes
 * for atmospheric depth across the Hero and Login stages.
 */
export function FloatingBotanicals({ variant = 'hero' }: { variant?: 'hero' | 'login' }) {
  return (
    <div className="pointer-events-none select-none overflow-hidden" aria-hidden="true">
      {/* Golden-lime sunlight motes */}
      {LIGHT_MOTES.map((m, i) => (
        <motion.span
          key={i}
          style={{ left: m.left, top: m.top, width: m.size, height: m.size }}
          animate={{
            y: [0, -18, 0],
            x: [0, 8, -4, 0],
            opacity: [0.15, 0.7, 0.15],
            scale: [0.9, 1.25, 0.9],
          }}
          transition={{
            duration: m.duration,
            delay: m.delay,
            repeat: Infinity,
            ease: 'easeInOut',
          }}
          className="absolute rounded-full bg-[#8BEA38] blur-[1px]"
        />
      ))}

      {/* Foreground swaying lush tobacco leaf cluster (Bottom Right for hero; perimeter leaves for login) */}
      {variant === 'hero' ? (
        <motion.svg
          animate={{ rotate: [-1.5, 2, -1.5], y: [0, -4, 0] }}
          transition={{ duration: 7.5, repeat: Infinity, ease: 'easeInOut' }}
          viewBox="0 0 260 220"
          fill="none"
          className="hidden md:block absolute -right-8 -bottom-6 w-52 lg:w-64 opacity-85 drop-shadow-[0_12px_24px_rgba(0,0,0,0.45)]"
        >
          <defs>
            <linearGradient id="fgLeafA" x1="20" y1="200" x2="230" y2="20" gradientUnits="userSpaceOnUse">
              <stop stopColor="#052E24" />
              <stop offset="0.55" stopColor="#1A6E3C" />
              <stop offset="1" stopColor="#8BEA38" />
            </linearGradient>
            <linearGradient id="fgLeafB" x1="70" y1="220" x2="240" y2="95" gradientUnits="userSpaceOnUse">
              <stop stopColor="#082E20" />
              <stop offset="0.6" stopColor="#00A663" />
              <stop offset="1" stopColor="#69F042" />
            </linearGradient>
          </defs>
          <path
            d="M250 10C185 18 118 72 86 155C72 192 75 215 75 215C75 215 142 190 185 140C230 88 250 10 250 10Z"
            fill="url(#fgLeafA)"
          />
          <path
            d="M238 22C175 74 122 142 82 208"
            stroke="#BDFC99"
            strokeOpacity="0.45"
            strokeWidth="2.5"
            strokeLinecap="round"
          />
          <path
            d="M256 96C205 94 148 128 118 188C105 212 108 220 108 220C108 220 175 214 218 175C255 140 256 96 256 96Z"
            fill="url(#fgLeafB)"
            opacity="0.92"
          />
        </motion.svg>
      ) : (
        <>
          {/* Top-left backlit drifting leaf */}
          <motion.svg
            animate={{ y: [0, 8, -4, 0], rotate: [16, 22, 13, 16] }}
            transition={{ duration: 8.5, repeat: Infinity, ease: 'easeInOut' }}
            viewBox="0 0 120 120"
            fill="none"
            className="hidden sm:block absolute left-3 sm:left-8 top-14 w-20 lg:w-28 opacity-85 drop-shadow-[0_10px_22px_rgba(139,234,56,0.28)]"
          >
            <defs>
              <linearGradient id="loginLeafTL" x1="10" y1="15" x2="105" y2="105" gradientUnits="userSpaceOnUse">
                <stop stopColor="#A3F74E" />
                <stop offset="0.6" stopColor="#2FB350" />
                <stop offset="1" stopColor="#0C4A2B" />
              </linearGradient>
            </defs>
            <path d="M10 14C54 14 92 48 106 104C58 96 22 62 10 14Z" fill="url(#loginLeafTL)" />
            <path d="M16 20C50 48 76 74 100 98" stroke="#E2FFD0" strokeOpacity="0.6" strokeWidth="2.2" strokeLinecap="round" />
          </motion.svg>

          {/* Mid-left glowing leaf */}
          <motion.svg
            animate={{ y: [0, -10, 5, 0], rotate: [-12, -5, -15, -12] }}
            transition={{ duration: 9.5, repeat: Infinity, ease: 'easeInOut' }}
            viewBox="0 0 120 120"
            fill="none"
            className="hidden md:block absolute -left-4 top-[42%] w-24 lg:w-32 opacity-80 drop-shadow-[0_8px_18px_rgba(139,234,56,0.25)]"
          >
            <path d="M12 18C62 24 98 62 106 108C58 98 20 66 12 18Z" fill="url(#loginLeafTL)" />
            <path d="M20 26C52 54 78 78 100 102" stroke="#D9FFC2" strokeOpacity="0.55" strokeWidth="2" strokeLinecap="round" />
          </motion.svg>

          {/* Top-right sunlit leaf */}
          <motion.svg
            animate={{ y: [0, 10, -6, 0], rotate: [-18, -11, -22, -18] }}
            transition={{ duration: 8, repeat: Infinity, ease: 'easeInOut' }}
            viewBox="0 0 120 120"
            fill="none"
            className="hidden sm:block absolute right-4 sm:right-10 top-10 w-24 lg:w-32 opacity-85 drop-shadow-[0_10px_22px_rgba(139,234,56,0.3)]"
          >
            <path d="M108 14C62 16 26 48 14 104C62 96 98 64 108 14Z" fill="url(#loginLeafTL)" />
            <path d="M100 20C68 48 42 74 18 98" stroke="#E7FFD9" strokeOpacity="0.6" strokeWidth="2.2" strokeLinecap="round" />
          </motion.svg>
        </>
      )}

      {/* Drifting sunlit leaf accent near upper-right (hero only; login has framed perimeter leaves) */}
      {variant === 'hero' && (
        <motion.svg
          animate={{
            y: [0, 14, -6, 0],
            x: [0, -10, 6, 0],
            rotate: [-18, -6, -24, -18],
          }}
          transition={{ duration: 9, repeat: Infinity, ease: 'easeInOut' }}
          viewBox="0 0 64 64"
          fill="none"
          className="hidden lg:block absolute right-[18%] top-[28%] w-10 h-10 opacity-75 drop-shadow-[0_6px_14px_rgba(139,234,56,0.35)]"
        >
          <path
            d="M54 8C34 10 14 26 10 48C10 48 34 48 48 32C58 20 54 8 54 8Z"
            fill="#8BEA38"
          />
          <path d="M50 12C35 24 22 36 13 46" stroke="#F4F7F5" strokeOpacity="0.6" strokeWidth="1.6" />
        </motion.svg>
      )}
    </div>
  );
}

