import React from 'react';

export const FloatingShapes: React.FC = () => {
  return (
    <div className="pointer-events-none fixed inset-0 overflow-hidden z-0" aria-hidden="true">
      <div className="absolute -top-10 -left-10 w-44 h-44 rounded-full bg-sunny/35 border-[2.5px] border-ink/15 animate-float-slow" />
      <div className="absolute top-28 right-8 w-20 h-20 rounded-2xl bg-sky/40 border-[2.5px] border-ink/15 rotate-12 animate-float-medium" />
      <div className="absolute bottom-20 left-10 w-24 h-24 rounded-3xl bg-mint/45 border-[2.5px] border-ink/15 -rotate-12 animate-float-medium" />
      <div className="absolute bottom-10 right-14 w-36 h-36 rounded-full bg-lavender/35 border-[2.5px] border-ink/15 animate-float-slow" />
    </div>
  );
};
