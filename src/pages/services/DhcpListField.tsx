import { useState } from 'react';
import { TextField } from '@mui/material';

const splitList = (text: string) => text.split(/[\s,;]+/).filter(Boolean);

/** One input for a list. It keeps what was typed as long as that still means the same list. */
export function ListField({ value, onChange, label, helperText, placeholder }: {
  value: string[];
  onChange: (next: string[]) => void;
  label: string;
  helperText?: string;
  placeholder?: string;
}) {
  const [text, setText] = useState('');
  const shown = splitList(text).join() === value.join() ? text : value.join(', ');
  return (
    <TextField
      label={label}
      helperText={helperText}
      placeholder={placeholder}
      value={shown}
      onChange={(e) => {
        setText(e.target.value);
        onChange(splitList(e.target.value));
      }}
      sx={{ flex: 1, minWidth: 240 }}
    />
  );
}
