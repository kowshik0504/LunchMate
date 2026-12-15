import { useState, useCallback } from 'react';

/**
 * Shared 3D perspective tilt state and pointer handlers for hero visual cards.
 * Automatically disables motion when the user prefers reduced motion.
 * @param {number} [maxTiltDeg]
 */
export function useCardTilt(maxTiltDeg = 6) {
  const [tilt, setTilt] = useState({ x: 0, y: 0 });

  const handleMouseMove = useCallback(
    (e) => {
      if (
        typeof window !== 'undefined' &&
        window.matchMedia &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches
      ) {
        return;
      }
      const rect = e.currentTarget.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const x = ((e.clientX - rect.left) / rect.width - 0.5) * maxTiltDeg;
      const y = ((e.clientY - rect.top) / rect.height - 0.5) * -maxTiltDeg;
      setTilt({ x, y });
    },
    [maxTiltDeg]
  );

  const handleMouseLeave = useCallback(() => {
    setTilt({ x: 0, y: 0 });
  }, []);

  const tiltStyle = {
    transform: `perspective(1000px) rotateX(${tilt.y}deg) rotateY(${tilt.x}deg)`,
    transition: 'transform 0.25s cubic-bezier(0.22, 1, 0.36, 1)',
  };

  return { tilt, tiltStyle, handleMouseMove, handleMouseLeave };
}
