/**
 * Shared animation utilities
 * Eliminates duplicated `animStyle` across Dashboard, Resources, LearningPath, Evaluation
 */

import React from 'react';

/** Staggered fade-in-up entrance animation for page sections */
export function animStyle(mounted: boolean, delay: number): React.CSSProperties {
  return {
    opacity: mounted ? 1 : 0,
    transform: mounted ? 'translateY(0)' : 'translateY(10px)',
    transition: `all 0.5s cubic-bezier(0.16, 1, 0.3, 1) ${delay}s`,
  };
}

/** Pulse animation for loading indicators */
export const pulseKeyframes = `
  @keyframes appPulse {
    0%, 100% { opacity: 0.4; transform: scale(1); }
    50% { opacity: 1; transform: scale(1.08); }
  }
`;

/** Message slide-in animation */
export const msgSlideKeyframes = `
  @keyframes msgSlideIn {
    from { opacity: 0; transform: translateY(8px); }
    to { opacity: 1; transform: translateY(0); }
  }
`;

/** Inject keyframes once into document head */
let keyframesInjected = false;
export function injectKeyframes(id: string, css: string): void {
  if (typeof document === 'undefined' || keyframesInjected) return;
  if (document.getElementById(id)) return;
  const style = document.createElement('style');
  style.id = id;
  style.textContent = css;
  document.head.appendChild(style);
  keyframesInjected = true;
}
