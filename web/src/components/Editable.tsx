import { createElement, type ReactNode } from 'react';

/** A contentEditable element that commits its text on blur (uncontrolled). */
export function Editable({
  text,
  onCommit,
  className,
  as = 'div',
  children,
}: {
  text: string;
  onCommit: (text: string) => void;
  className?: string;
  as?: keyof JSX.IntrinsicElements;
  children?: ReactNode;
}) {
  return createElement(
    as,
    {
      className,
      contentEditable: true,
      suppressContentEditableWarning: true,
      spellCheck: false,
      onBlur: (e: React.FocusEvent<HTMLElement>) => onCommit(e.currentTarget.textContent ?? ''),
    },
    children ?? text,
  );
}
