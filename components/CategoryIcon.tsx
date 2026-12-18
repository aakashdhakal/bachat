'use client';

import React from 'react';
import {
  Utensils,
  Home,
  Car,
  ShoppingBag,
  Zap,
  Gift,
  Film,
  ShoppingCart,
  Plane,
  HeartPulse,
  GraduationCap,
  Tv,
  Briefcase,
  Laptop,
  TrendingUp,
  MoreHorizontal,
  PlusCircle,
  Tag,
  ArrowRightLeft
} from 'lucide-react';

interface CategoryIconProps {
  name?: string;
  className?: string;
  color?: string;
  style?: React.CSSProperties;
}

export function CategoryIcon({ name, className: rawClassName = "h-4 w-4", color, style }: CategoryIconProps) {
  // Icons are muted by default (design system: colour only when it carries meaning).
  // A text-* colour in className wins; the data `color` prop is intentionally not used for the glyph.
  const className = /(^|\s)(dark:)?text-/.test(rawClassName)
    ? rawClassName
    : `${rawClassName} text-zinc-500 dark:text-zinc-400`;
  const iconStyle = style;

  switch (name) {
    case 'Utensils':
      return <Utensils className={className} style={iconStyle} />;
    case 'Home':
      return <Home className={className} style={iconStyle} />;
    case 'Car':
      return <Car className={className} style={iconStyle} />;
    case 'ShoppingBag':
      return <ShoppingBag className={className} style={iconStyle} />;
    case 'Zap':
      return <Zap className={className} style={iconStyle} />;
    case 'Gift':
      return <Gift className={className} style={iconStyle} />;
    case 'Film':
      return <Film className={className} style={iconStyle} />;
    case 'ShoppingCart':
      return <ShoppingCart className={className} style={iconStyle} />;
    case 'Plane':
      return <Plane className={className} style={iconStyle} />;
    case 'HeartPulse':
      return <HeartPulse className={className} style={iconStyle} />;
    case 'GraduationCap':
      return <GraduationCap className={className} style={iconStyle} />;
    case 'Tv':
      return <Tv className={className} style={iconStyle} />;
    case 'Briefcase':
      return <Briefcase className={className} style={iconStyle} />;
    case 'Laptop':
      return <Laptop className={className} style={iconStyle} />;
    case 'TrendingUp':
      return <TrendingUp className={className} style={iconStyle} />;
    case 'PlusCircle':
      return <PlusCircle className={className} style={iconStyle} />;
    case 'MoreHorizontal':
      return <MoreHorizontal className={className} style={iconStyle} />;
    case 'arrow-right-left':
      return <ArrowRightLeft className={className} style={iconStyle} />;
    default:
      return <Tag className={className} style={iconStyle} />;
  }
}
