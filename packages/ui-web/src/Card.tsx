import type { HTMLAttributes } from 'react';
import { cn } from './cn';

export function Card({ className, ...rest }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      {...rest}
      className={cn(
        'rounded-card border border-border-subtle bg-surface-primary p-[18px] shadow-mobile-card',
        className,
      )}
    />
  );
}

export function HeroCard({ className, ...rest }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      {...rest}
      className={cn(
        'rounded-hero bg-(image:--tl-gradient-hero) p-6 text-white shadow-hero',
        className,
      )}
    />
  );
}
