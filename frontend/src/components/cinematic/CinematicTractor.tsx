'use client';

import React from 'react';
import { motion } from 'framer-motion';

const DUST_PARTICLES = [
  { delay: 0, size: 36, yOffset: 2, xDrift: 64, duration: 1.5 },
  { delay: 0.35, size: 46, yOffset: -6, xDrift: 88, duration: 1.8 },
  { delay: 0.7, size: 28, yOffset: 5, xDrift: 54, duration: 1.4 },
  { delay: 1.05, size: 52, yOffset: -10, xDrift: 98, duration: 2.0 },
  { delay: 1.4, size: 34, yOffset: 0, xDrift: 72, duration: 1.6 },
];

const EXHAUST_PUFFS = [
  { delay: 0, duration: 1.6 },
  { delay: 0.55, duration: 1.8 },
  { delay: 1.1, duration: 1.7 },
];

/**
 * Realistic multi-part agricultural tractor driving seamlessly across the mid-ground
 * tobacco field rows with synchronized wheel lug rotation, suspension micro-heave,
 * trailing soil cultivator, sunlit dust wake, exhaust puffs, and grounded shadow.
 */
export function CinematicTractor({ contained = false }: { contained?: boolean }) {
  return (
    <div
      className="pointer-events-none select-none overflow-hidden w-full"
      aria-hidden="true"
    >
      {/* Horizon driving lane aligned naturally with mid-ground field furrows */}
      <motion.div
        initial={contained ? { left: '84%', opacity: 0 } : { x: '96vw', opacity: 0 }}
        animate={
          contained
            ? {
                left: ['84%', '58%', '32%', '-16%'],
                opacity: [0, 1, 1, 0],
              }
            : {
                x: ['96vw', '62vw', '28vw', '-18vw'],
                opacity: [0, 1, 1, 0],
              }
        }
        transition={{
          duration: contained ? 28 : 24,
          repeat: Infinity,
          ease: 'linear',
          times: [0, 0.08, 0.9, 1],
        }}
        className={
          contained
            ? 'relative w-[135px] sm:w-[165px] -rotate-[1.1deg]'
            : 'relative w-[170px] sm:w-[215px] lg:w-[250px] -rotate-[1.1deg]'
        }
      >
        {/* Subtle terrain suspension bounce while rolling over furrows */}
        <motion.div
          animate={{
            y: [0, -1.6, 0.6, -1.2, 0],
            rotate: [0, -0.45, 0.3, -0.25, 0],
          }}
          transition={{
            duration: 0.85,
            repeat: Infinity,
            ease: 'easeInOut',
          }}
          className="relative"
        >
          {/* Volumetric warm morning headlight beam cutting left */}
          <div
            className="hidden sm:block absolute -left-24 top-[42%] w-28 h-10 opacity-45 blur-md"
            style={{
              background:
                'radial-gradient(ellipse at right center, rgba(254, 240, 138, 0.85) 0%, rgba(139, 234, 56, 0.15) 45%, transparent 80%)',
            }}
          />

          {/* Trailing sunlit dust plumes kicked up behind rear tire & cultivator */}
          <div className="absolute right-[4%] bottom-[8%] w-28 h-14">
            {DUST_PARTICLES.map((p, i) => (
              <motion.span
                key={i}
                initial={{ opacity: 0, x: 0, y: 0, scale: 0.45 }}
                animate={{
                  opacity: [0, 0.52, 0.28, 0],
                  x: [0, p.xDrift * 0.5, p.xDrift],
                  y: [0, p.yOffset - 6, p.yOffset - 16],
                  scale: [0.45, 1.15, 1.65],
                }}
                transition={{
                  duration: p.duration,
                  delay: p.delay,
                  repeat: Infinity,
                  ease: 'easeOut',
                }}
                style={{ width: p.size, height: p.size * 0.68 }}
                className="absolute left-0 bottom-0 rounded-full blur-[6px] bg-gradient-to-tr from-[#A9844F]/75 via-[#F6D386]/65 to-transparent"
              />
            ))}
          </div>

          {/* Exhaust stack smoke puffs */}
          <div className="absolute left-[31%] top-[6%] w-10 h-12">
            {EXHAUST_PUFFS.map((puff, i) => (
              <motion.span
                key={i}
                initial={{ opacity: 0, x: 0, y: 0, scale: 0.35 }}
                animate={{
                  opacity: [0, 0.4, 0],
                  x: [0, 14, 28],
                  y: [0, -14, -28],
                  scale: [0.35, 0.9, 1.45],
                }}
                transition={{
                  duration: puff.duration,
                  delay: puff.delay,
                  repeat: Infinity,
                  ease: 'easeOut',
                }}
                className="absolute left-0 bottom-0 w-4 h-4 rounded-full bg-white/45 blur-[4px]"
              />
            ))}
          </div>

          {/* Ground-contact shadow anchoring tires & tiller firmly into the crop soil */}
          <div
            className="absolute left-[6%] right-[4%] -bottom-[5px] h-[14px] rounded-full blur-[5px]"
            style={{
              background:
                'radial-gradient(ellipse at center, rgba(4, 22, 13, 0.88) 0%, rgba(5, 46, 36, 0.5) 60%, transparent 100%)',
            }}
          />

          {/* Detailed Agro Tractor + Rear Cultivator (Facing Left into the Field) */}
          <svg
            viewBox="0 0 320 175"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            className="w-full h-auto drop-shadow-[0_6px_12px_rgba(4,24,14,0.45)]"
          >
            <defs>
              <linearGradient id="tractorHood" x1="40" y1="54" x2="140" y2="112" gradientUnits="userSpaceOnUse">
                <stop offset="0" stopColor="#2FA850" />
                <stop offset="0.55" stopColor="#166534" />
                <stop offset="1" stopColor="#093822" />
              </linearGradient>
              <linearGradient id="tractorRoof" x1="120" y1="18" x2="215" y2="34" gradientUnits="userSpaceOnUse">
                <stop stopColor="#4ADE80" />
                <stop offset="1" stopColor="#14532D" />
              </linearGradient>
              <linearGradient id="cabGlass" x1="130" y1="30" x2="195" y2="82" gradientUnits="userSpaceOnUse">
                <stop offset="0" stopColor="#FDE68A" stopOpacity="0.65" />
                <stop offset="0.55" stopColor="#A7F3D0" stopOpacity="0.45" />
                <stop offset="1" stopColor="#052E24" stopOpacity="0.72" />
              </linearGradient>
              <linearGradient id="sunRim" x1="120" y1="15" x2="220" y2="120" gradientUnits="userSpaceOnUse">
                <stop stopColor="#FDE047" stopOpacity="0.8" />
                <stop offset="1" stopColor="#8BEA38" stopOpacity="0.1" />
              </linearGradient>
            </defs>

            {/* Rear Rotary Cultivator / Harrow Attachment */}
            <g>
              <path
                d="M225 112 L274 116 L284 134 L236 134 Z"
                fill="#12372A"
                stroke="#0A2218"
                strokeWidth="2"
              />
              <path d="M232 104 L268 116" stroke="#D4A84B" strokeWidth="3.5" strokeLinecap="round" />
              <path d="M242 134 L238 148 M254 134 L250 149 M266 134 L262 148 M278 134 L274 147" stroke="#E5E9E2" strokeWidth="2.5" strokeLinecap="round" />
              <rect x="240" y="114" width="32" height="5" rx="2" fill="#8BEA38" />
            </g>

            {/* Front Weight Bumper */}
            <rect x="26" y="96" width="16" height="16" rx="3" fill="#0B291C" />
            <rect x="22" y="99" width="6" height="10" rx="1.5" fill="#1E4632" />

            {/* Exhaust Stack */}
            <path d="M98 62 L98 22 C98 18 103 15 107 15" stroke="#1E2B22" strokeWidth="5.5" strokeLinecap="round" />
            <path d="M98 62 L98 24" stroke="#4B5E52" strokeWidth="1.5" strokeLinecap="round" />

            {/* Engine Hood */}
            <path
              d="M42 67 C42 61 48 56 56 56 L136 53 L142 104 L42 106 Z"
              fill="url(#tractorHood)"
              stroke="#072719"
              strokeWidth="1.5"
            />
            {/* Signature Bright Lime Hood Stripe */}
            <path d="M44 74 L138 71 L138 76.5 L44 79.5 Z" fill="#8BEA38" />
            {/* Side Engine Grill Vents */}
            <rect x="74" y="83" width="38" height="15" rx="3" fill="#062517" opacity="0.85" />
            <path d="M78 87 H108 M78 91 H108 M78 95 H108" stroke="#2D6A4A" strokeWidth="1.4" />

            {/* Illuminated Front Amber Headlight */}
            <ellipse cx="43" cy="83" rx="4.5" ry="6" fill="#FEF08A" />
            <ellipse cx="42" cy="83" rx="2.5" ry="3.5" fill="#FFFFFF" />

            {/* Cab Frame & Driver Silhouette */}
            <path
              d="M132 56 L138 24 L208 24 L216 86 L132 86 Z"
              fill="url(#cabGlass)"
              stroke="#0E3824"
              strokeWidth="4"
              strokeLinejoin="round"
            />
            {/* Driver Silhouette inside cab */}
            <circle cx="176" cy="48" r="7.5" fill="#09291B" opacity="0.85" />
            <path d="M164 76 C164 62 188 62 190 78 Z" fill="#09291B" opacity="0.85" />

            {/* Sunlit Cab Roof */}
            <path
              d="M130 24 C132 17 140 15 148 15 L208 16 C214 16 218 20 218 25 L130 25 Z"
              fill="url(#tractorRoof)"
              stroke="url(#sunRim)"
              strokeWidth="1.4"
            />

            {/* Lower Chassis & Steps */}
            <path d="M62 105 L228 102 L228 122 L62 122 Z" fill="#072417" />
            <rect x="134" y="106" width="22" height="18" rx="2" fill="#133D29" stroke="#8BEA38" strokeWidth="0.9" />

            {/* Rear Fender Mudguard */}
            <path
              d="M148 92 C158 67 204 64 228 94 L218 103 C199 81 170 81 157 101 Z"
              fill="#155D32"
              stroke="#072719"
              strokeWidth="1.5"
            />

            {/* FRONT WHEEL (Smaller radius -> proportionally faster rotation) */}
            <g transform="translate(74, 126)">
              <motion.g
                animate={{ rotate: [0, -360] }}
                transition={{ duration: 0.92, repeat: Infinity, ease: 'linear' }}
              >
                <circle cx="0" cy="0" r="24" fill="#111915" stroke="#05130D" strokeWidth="2.5" />
                {/* Agricultural Tire Lugs */}
                {Array.from({ length: 12 }).map((_, i) => (
                  <rect
                    key={i}
                    x="-2.5"
                    y="-25.5"
                    width="5"
                    height="5"
                    rx="1.2"
                    fill="#1F2D25"
                    transform={`rotate(${i * 30})`}
                  />
                ))}
                <circle cx="0" cy="0" r="14" fill="#8BEA38" opacity="0.9" />
                <circle cx="0" cy="0" r="11" fill="#14532D" />
                <circle cx="0" cy="0" r="5" fill="#D4A84B" />
                {/* Lug spokes */}
                {Array.from({ length: 5 }).map((_, i) => (
                  <circle
                    key={i}
                    cx="0"
                    cy="-8"
                    r="1.4"
                    fill="#F4F7F5"
                    transform={`rotate(${i * 72})`}
                  />
                ))}
              </motion.g>
            </g>

            {/* REAR WHEEL (Larger radius -> matched slower angular speed) */}
            <g transform="translate(194, 114)">
              <motion.g
                animate={{ rotate: [0, -360] }}
                transition={{ duration: 1.55, repeat: Infinity, ease: 'linear' }}
              >
                <circle cx="0" cy="0" r="39" fill="#0F1713" stroke="#04110B" strokeWidth="3" />
                {/* Deep Agricultural Chevron Lugs */}
                {Array.from({ length: 16 }).map((_, i) => (
                  <rect
                    key={i}
                    x="-3.5"
                    y="-41.5"
                    width="7"
                    height="7"
                    rx="1.5"
                    fill="#213128"
                    transform={`rotate(${i * 22.5})`}
                  />
                ))}
                <circle cx="0" cy="0" r="23" fill="#8BEA38" opacity="0.92" />
                <circle cx="0" cy="0" r="19" fill="#14532D" />
                <circle cx="0" cy="0" r="8.5" fill="#D4A84B" />
                <circle cx="0" cy="0" r="4" fill="#0B291C" />
                {Array.from({ length: 6 }).map((_, i) => (
                  <circle
                    key={i}
                    cx="0"
                    cy="-13.5"
                    r="2"
                    fill="#F4F7F5"
                    transform={`rotate(${i * 60})`}
                  />
                ))}
              </motion.g>
            </g>
          </svg>
        </motion.div>
      </motion.div>
    </div>
  );
}

