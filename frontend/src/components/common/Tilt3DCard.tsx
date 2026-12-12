import React, { useRef, useState } from 'react';

interface Tilt3DCardProps {
  children: React.ReactNode;
  className?: string;
  maxTiltDeg?: number;
  liftPx?: number;
  glare?: boolean;
}

/**
 * Interactive 3D perspective card with real-time pointer tracking, Z-space lift,
 * and a warm gold specular spotlight sheen tailored for Hotel Signature Inn.
 */
export const Tilt3DCard: React.FC<Tilt3DCardProps> = ({
  children,
  className = '',
  maxTiltDeg = 7,
  liftPx = 6,
  glare = true,
}) => {
  const cardRef = useRef<HTMLDivElement | null>(null);
  const [transformStyle, setTransformStyle] = useState<string>(
    'perspective(1100px) rotateX(0deg) rotateY(0deg) translate3d(0, 0, 0)'
  );
  const [glarePos, setGlarePos] = useState<{ x: number; y: number; opacity: number }>({
    x: 50,
    y: 50,
    opacity: 0,
  });
  const [isHovering, setIsHovering] = useState(false);

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const el = cardRef.current;
    if (!el) return;

    const rect = el.getBoundingClientRect();
    const relX = (e.clientX - rect.left) / rect.width;
    const relY = (e.clientY - rect.top) / rect.height;

    const rotateY = (relX - 0.5) * 2 * maxTiltDeg;
    const rotateX = (0.5 - relY) * 2 * maxTiltDeg;

    setIsHovering(true);
    setTransformStyle(
      `perspective(1100px) rotateX(${rotateX.toFixed(2)}deg) rotateY(${rotateY.toFixed(
        2
      )}deg) translate3d(0, -${liftPx}px, 8px)`
    );
    setGlarePos({
      x: Math.round(relX * 100),
      y: Math.round(relY * 100),
      opacity: 1,
    });
  };

  const handleMouseLeave = () => {
    setIsHovering(false);
    setTransformStyle('perspective(1100px) rotateX(0deg) rotateY(0deg) translate3d(0, 0, 0)');
    setGlarePos((prev) => ({ ...prev, opacity: 0 }));
  };

  return (
    <div
      ref={cardRef}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      style={{
        transform: transformStyle,
        transformStyle: 'preserve-3d',
        transition: isHovering
          ? 'transform 0.12s ease-out, box-shadow 0.25s ease'
          : 'transform 0.48s cubic-bezier(0.22, 1, 0.36, 1), box-shadow 0.4s ease',
      }}
      className={`group relative ${className}`}
    >
      {glare && (
        <div
          aria-hidden="true"
          style={{
            opacity: glarePos.opacity,
            background: `radial-gradient(circle at ${glarePos.x}% ${glarePos.y}%, rgba(245, 208, 97, 0.22) 0%, rgba(200, 155, 60, 0.06) 42%, transparent 72%)`,
            transition: 'opacity 0.3s ease',
          }}
          className="pointer-events-none absolute inset-0 rounded-[inherit] z-10"
        />
      )}
      {children}
    </div>
  );
};
