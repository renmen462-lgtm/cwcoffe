'use client';

import React, { useEffect, useMemo, useState } from 'react';

interface HeroTypingTextProps {
  phrases: string[];
  className?: string;
}

export function HeroTypingText({
  phrases,
  className = '',
}: HeroTypingTextProps) {
  const serialized = phrases
    .map((p) => p.trim())
    .filter(Boolean)
    .join('\n');

  const list = useMemo(
    () => (serialized ? serialized.split('\n') : ['Better Productivity']),
    [serialized]
  );

  const [phraseIndex, setPhraseIndex] = useState(0);
  const [charIndex, setCharIndex] = useState(list[0].length);
  const [isDeleting, setIsDeleting] = useState(false);

  useEffect(() => {
    const activePhrase = list[phraseIndex % list.length] ?? '';
    let delay = 62;

    if (!isDeleting && charIndex >= activePhrase.length) {
      delay = 1950;
    } else if (isDeleting && charIndex <= 0) {
      delay = 280;
    } else if (isDeleting) {
      delay = 32;
    }

    const timer = setTimeout(() => {
      if (!isDeleting) {
        if (charIndex < activePhrase.length) {
          setCharIndex((prev) => prev + 1);
        } else {
          setIsDeleting(true);
        }
      } else if (charIndex > 0) {
        setCharIndex((prev) => prev - 1);
      } else {
        setIsDeleting(false);
        setPhraseIndex((prev) => (prev + 1) % list.length);
      }
    }, delay);

    return () => clearTimeout(timer);
  }, [charIndex, isDeleting, phraseIndex, list]);

  const currentPhrase = list[phraseIndex % list.length] ?? '';
  const visibleText = currentPhrase.slice(0, charIndex);

  return (
    <span className={`inline-flex items-center flex-wrap ${className}`}>
      <span>{visibleText}</span>
      <span
        aria-hidden="true"
        className="inline-block w-[3px] sm:w-[4px] h-[0.9em] ml-1.5 rounded-full bg-[#F3C969] shadow-[0_0_12px_rgba(243,201,105,0.75)] animate-[cw-caret-blink_0.95s_step-end_infinite]"
      />
    </span>
  );
}
