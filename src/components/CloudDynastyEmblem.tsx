import React from "react";

interface CloudDynastyEmblemProps {
  size?: number;
  className?: string;
}

/**
 * Original geometric Cloud Dynasty emblem:
 * Sovereign celestial diamond crowned by an ascending horizon arc
 * and intersecting infinity meridian.
 */
export function CloudDynastyEmblem({ size = 24, className = "" }: CloudDynastyEmblemProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 36 36"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`cd-emblem-breathe shrink-0 ${className}`}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="cd-emblem-silver" x1="4" y1="4" x2="32" y2="32" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#F4F3EF" />
          <stop offset="55%" stopColor="#D9E0E8" />
          <stop offset="100%" stopColor="#AAB7C8" />
        </linearGradient>
        <linearGradient id="cd-emblem-gold" x1="10" y1="8" x2="26" y2="28" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#C8A96B" />
          <stop offset="100%" stopColor="#8E7647" />
        </linearGradient>
      </defs>
      {/* Outer sovereign rhomb */}
      <path
        d="M18 3L33 18L18 33L3 18L18 3Z"
        stroke="url(#cd-emblem-silver)"
        strokeWidth="1.15"
      />
      {/* Inner infinity diamond */}
      <path
        d="M18 9.5L26.5 18L18 26.5L9.5 18L18 9.5Z"
        stroke="url(#cd-emblem-gold)"
        strokeWidth="1"
      />
      {/* Celestial cloud horizon arc */}
      <path
        d="M7.5 18C11.5 14.5 14.8 14.5 18 18C21.2 21.5 24.5 21.5 28.5 18"
        stroke="url(#cd-emblem-silver)"
        strokeWidth="1.1"
        strokeLinecap="round"
      />
      {/* Meridian zenith */}
      <line x1="18" y1="3" x2="18" y2="11" stroke="url(#cd-emblem-gold)" strokeWidth="0.9" />
      <line x1="18" y1="25" x2="18" y2="33" stroke="url(#cd-emblem-gold)" strokeWidth="0.9" />
    </svg>
  );
}
