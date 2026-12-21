import React, { useEffect, useState } from 'react';

interface NumberInputProps {
  value: number;
  onChange: (value: number) => void;
  min?: number;
  max?: number;
  allowDecimal?: boolean;
  emptyFallback?: number;
  placeholder?: string;
  className?: string;
}

/**
 * Mobile-friendly numeric input: allows clearing all digits freely while typing,
 * shows numeric/decimal keypad on mobile, and clamps cleanly on blur.
 */
export const NumberInput: React.FC<NumberInputProps> = ({
  value,
  onChange,
  min,
  max,
  allowDecimal = false,
  emptyFallback = 0,
  placeholder,
  className
}) => {
  const [focused, setFocused] = useState(false);
  const [text, setText] = useState<string>(String(value));

  useEffect(() => {
    if (!focused) {
      setText(String(value));
    }
  }, [value, focused]);

  const clamp = (n: number) => {
    let out = n;
    if (min !== undefined && out < min) out = min;
    if (max !== undefined && out > max) out = max;
    return out;
  };

  return (
    <input
      type="text"
      inputMode={allowDecimal ? 'decimal' : 'numeric'}
      value={focused ? text : String(value)}
      placeholder={placeholder}
      className={className}
      onFocus={(e) => {
        setFocused(true);
        setText(value === 0 && emptyFallback === 0 ? '' : String(value));
        e.target.select();
      }}
      onChange={(e) => {
        const raw = e.target.value;
        const pattern = allowDecimal ? /^\d*\.?\d*$/ : /^\d*$/;
        if (!pattern.test(raw)) return;
        setText(raw);
        if (raw === '' || raw === '.') return;
        const parsed = allowDecimal ? parseFloat(raw) : parseInt(raw, 10);
        if (!Number.isNaN(parsed)) {
          onChange(parsed);
        }
      }}
      onBlur={() => {
        setFocused(false);
        const parsed = allowDecimal ? parseFloat(text) : parseInt(text, 10);
        const finalVal = Number.isNaN(parsed) ? clamp(emptyFallback) : clamp(parsed);
        onChange(finalVal);
        setText(String(finalVal));
      }}
    />
  );
};
