import { useEffect, useMemo, useState } from 'react';
import { RichText } from './RichText';

interface TypingTextProps {
  content: string;
  animate?: boolean;
  wordsPerTick?: number;
  intervalMs?: number;
  onDone?: () => void;
  onProgress?: () => void;
}

export function TypingText({
  content,
  animate = false,
  wordsPerTick = 2,
  intervalMs = 34,
  onDone,
  onProgress,
}: TypingTextProps) {
  const tokens = useMemo(() => content.split(/(\s+)/), [content]);
  const reducedMotion =
    typeof window !== 'undefined' &&
    (document.documentElement.classList.contains('piu-reduced-motion') ||
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);

  const shouldAnimate = animate && !reducedMotion && tokens.length > 4;
  const [visibleCount, setVisibleCount] = useState<number>(shouldAnimate ? 2 : tokens.length);
  const [done, setDone] = useState<boolean>(!shouldAnimate);

  useEffect(() => {
    if (!shouldAnimate) {
      setVisibleCount(tokens.length);
      setDone(true);
      return;
    }
    setVisibleCount(2);
    setDone(false);

    const timer = window.setInterval(() => {
      setVisibleCount((curr) => {
        const step = wordsPerTick * 2; // word + whitespace token
        const next = Math.min(tokens.length, curr + step);
        if (next >= tokens.length) {
          window.clearInterval(timer);
          setDone(true);
          onDone?.();
        } else {
          onProgress?.();
        }
        return next;
      });
    }, intervalMs);

    return () => window.clearInterval(timer);
  }, [content, shouldAnimate, tokens.length, wordsPerTick, intervalMs]);

  if (done) {
    return <RichText content={content} />;
  }

  const partialText = tokens.slice(0, visibleCount).join('');

  return (
    <div
      className="cursor-pointer group relative"
      onClick={() => {
        setVisibleCount(tokens.length);
        setDone(true);
        onDone?.();
      }}
      title="Clica per mostrar la resposta completa"
    >
      <RichText content={partialText} />
      <span
        aria-hidden="true"
        className="inline-block w-1.5 h-4 ms-0.5 align-middle rounded-xs bg-[#F5C84C] piu-cursor-blink"
      />
      <span className="sr-only">Escrivint resposta...</span>
    </div>
  );
}
