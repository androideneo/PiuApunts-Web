import { parseInlineFormatting } from '../utils/academicLogic';

interface RichTextProps {
  content: string;
  className?: string;
}

function renderInline(line: string, keyPrefix: string) {
  const tokens = parseInlineFormatting(line);
  return tokens.map((token, idx) => {
    if (token.type === 'bold') {
      return (
        <strong key={`${keyPrefix}-${idx}`} className="font-semibold text-[var(--piu-navy)]">
          {token.value}
        </strong>
      );
    }
    if (token.type === 'code') {
      return (
        <code key={`${keyPrefix}-${idx}`} className="piu-math">
          {token.value}
        </code>
      );
    }
    return <span key={`${keyPrefix}-${idx}`}>{token.value}</span>;
  });
}

export function RichText({ content, className = '' }: RichTextProps) {
  const lines = content.split('\n');

  return (
    <div className={`space-y-2.5 leading-relaxed break-words ${className}`}>
      {lines.map((rawLine, index) => {
        const line = rawLine.trim();
        if (!line) return <div key={index} className="h-1" />;

        if (line.startsWith('### ')) {
          return (
            <h4 key={index} className="text-sm font-bold text-[var(--piu-navy)] pt-2">
              {renderInline(line.slice(4), `h3-${index}`)}
            </h4>
          );
        }
        if (line.startsWith('## ')) {
          return (
            <h3 key={index} className="text-base font-bold text-[var(--piu-navy)] pt-3">
              {renderInline(line.slice(3), `h2-${index}`)}
            </h3>
          );
        }
        if (line.startsWith('# ')) {
          return (
            <h2 key={index} className="text-lg font-bold text-[var(--piu-navy)] pt-3">
              {renderInline(line.slice(2), `h1-${index}`)}
            </h2>
          );
        }
        if (line.startsWith('- ') || line.startsWith('* ')) {
          return (
            <div key={index} className="flex items-start gap-2.5 pl-1 text-sm">
              <span className="mt-2 w-1.5 h-1.5 rounded-full bg-[#55B8A7] shrink-0" aria-hidden="true" />
              <p className="min-w-0 flex-1">{renderInline(line.slice(2), `li-${index}`)}</p>
            </div>
          );
        }
        if (/^\d+\.\s/.test(line)) {
          const match = line.match(/^(\d+\.)\s(.*)$/);
          if (match) {
            return (
              <div key={index} className="flex items-start gap-2 pl-1 text-sm">
                <span className="font-mono text-xs font-semibold text-[#26364A] dark:text-[#F5C84C] mt-0.5 tabular-nums shrink-0">
                  {match[1]}
                </span>
                <p className="min-w-0 flex-1">{renderInline(match[2], `ol-${index}`)}</p>
              </div>
            );
          }
        }
        return (
          <p key={index} className="text-sm">
            {renderInline(line, `p-${index}`)}
          </p>
        );
      })}
    </div>
  );
}
