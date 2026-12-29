import type { CSSProperties, ReactNode, RefObject } from 'react';

export interface GlassMaterialProps {
  refraction?: number;
  depth?: number;
  zoom?: number;
  dispersion?: number;
  frost?: number;
  saturation?: number;
  brightness?: number;
  shine?: number;
  lightAngle?: number;
  shadow?: number;
  followPointer?: boolean;
  backdrop?: RefObject<HTMLElement | null>;
  cutout?: boolean;
  showFps?: boolean;
}

export interface GlassSurfaceProps extends GlassMaterialProps {
  children?: ReactNode;
  width?: number | string;
  height?: number | string;
  borderRadius?: number;
  shape?: string;
  tint?: string;
  tintOpacity?: number;
  elasticity?: number;
  interactive?: boolean;
  adaptive?: boolean;
  intro?: boolean;
  introDelay?: number;
  bare?: boolean;
  className?: string;
  style?: CSSProperties;
}

export interface GlassGroupProps extends GlassMaterialProps {
  children?: ReactNode;
  merge?: number;
  className?: string;
  style?: CSSProperties;
}

export interface GlassLensProps {
  children?: ReactNode;
  control?: 'tabs' | 'segments' | 'slider' | 'switch';
  value?: number;
  onChange?: (value: number) => void;
  width?: number;
  height?: number;
  inset?: number;
  tint?: string;
  vibrant?: boolean;
}

export const GlassGroup: React.ForwardRefExoticComponent<
  GlassGroupProps & React.RefAttributes<HTMLDivElement>
>;

export const GlassLens: React.FC<GlassLensProps>;

declare const GlassSurface: React.ForwardRefExoticComponent<
  GlassSurfaceProps & React.RefAttributes<HTMLDivElement>
>;

export default GlassSurface;
