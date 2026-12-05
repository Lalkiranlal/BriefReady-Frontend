'use client';

export type FigmaIconName =
  | 'alarm'
  | 'calendar'
  | 'check'
  | 'close'
  | 'code'
  | 'copy'
  | 'edit'
  | 'eye'
  | 'file'
  | 'history'
  | 'layers'
  | 'list'
  | 'lock'
  | 'mail'
  | 'menu'
  | 'message'
  | 'play'
  | 'plus'
  | 'question'
  | 'server'
  | 'settings'
  | 'star';

interface FigmaIconProps {
  name: FigmaIconName;
  className?: string;
}

/**
 * Renders an exported SVG icon from /public/icons/*.svg (sourced from Figma)
 * using CSS mask-image so it cleanly inherits `currentColor`.
 */
export function FigmaIcon({ name, className = 'w-4 h-4' }: FigmaIconProps) {
  return (
    <span
      aria-hidden="true"
      className={`inline-block shrink-0 bg-current ${className}`}
      style={{
        maskImage: `url(/icons/${name}.svg)`,
        WebkitMaskImage: `url(/icons/${name}.svg)`,
        maskRepeat: 'no-repeat',
        WebkitMaskRepeat: 'no-repeat',
        maskPosition: 'center',
        WebkitMaskPosition: 'center',
        maskSize: 'contain',
        WebkitMaskSize: 'contain',
      }}
    />
  );
}
