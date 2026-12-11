import { memo, startTransition, useEffect, useState } from 'react';

interface DebouncedSearchInputProps {
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  className: string;
  onFocus?: () => void;
  onBlur?: () => void;
}

export const DebouncedSearchInput = memo(function DebouncedSearchInput({
  value,
  onChange,
  placeholder,
  className,
  onFocus,
  onBlur,
}: DebouncedSearchInputProps) {
  const [draft, setDraft] = useState(value);

  useEffect(() => {
    setDraft(value);
  }, [value]);

  useEffect(() => {
    if (draft === value) return;
    const timer = window.setTimeout(() => startTransition(() => onChange(draft)), 250);
    return () => window.clearTimeout(timer);
  }, [draft, value, onChange]);

  return (
    <input
      type="search"
      value={draft}
      onChange={(event) => setDraft(event.target.value)}
      onFocus={onFocus}
      onBlur={() => {
        if (draft !== value) startTransition(() => onChange(draft));
        onBlur?.();
      }}
      placeholder={placeholder}
      className={className}
      autoComplete="off"
      enterKeyHint="search"
    />
  );
});
