import React, { useState, useEffect } from 'react';
import { TextInput, TextInputProps } from 'react-native';

type Props = Omit<TextInputProps, 'value' | 'onChangeText' | 'keyboardType'> & {
  /** The numeric value from parent state. */
  value: number | undefined | null;
  /** Fires with the parsed number whenever the user types a valid value. Sends 0 on empty. */
  onChangeValue: (value: number) => void;
  /** Restrict to whole numbers. Default false. */
  integerOnly?: boolean;
};

/**
 * TextInput that keeps a local string so trailing decimal points (like "1.")
 * don't get stripped when the parent state is a number.
 *
 * Fixes SPT-19: previously every numeric input in the app had the pattern
 *   value={thing.field?.toString() ?? ''}
 *   onChangeText={(v) => updateThing(...parseFloat(v) || 0)}
 * That's broken because typing "1." → parseFloat("1.") === 1 → re-renders
 * with value "1" → decimal point silently disappears. Now the local string
 * is kept as-is, and we only sync from the parent when the parent's numeric
 * value *differs* from whatever the local string already represents.
 */
export default function NumericTextInput({
  value,
  onChangeValue,
  integerOnly = false,
  ...rest
}: Props) {
  const initial = value != null && value !== 0 ? value.toString() : '';
  const [text, setText] = useState(initial);

  // Sync from parent only when the parent's numeric value differs from what
  // the local text currently parses to. This preserves in-flight strings like
  // "1." while still catching external updates (e.g. voice parser).
  useEffect(() => {
    const localParsed = integerOnly ? parseInt(text, 10) : parseFloat(text);
    const effectiveLocal = isNaN(localParsed) ? 0 : localParsed;
    const effectiveParent = value ?? 0;
    if (effectiveLocal === effectiveParent) return;
    setText(effectiveParent !== 0 ? effectiveParent.toString() : '');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);

  const handleChange = (v: string) => {
    setText(v);
    if (v === '' || v === '.' || v === '-' || v === '-.') {
      onChangeValue(0);
      return;
    }
    const parsed = integerOnly ? parseInt(v, 10) : parseFloat(v);
    if (isNaN(parsed)) {
      onChangeValue(0);
      return;
    }
    onChangeValue(parsed);
  };

  return (
    <TextInput
      {...rest}
      value={text}
      onChangeText={handleChange}
      keyboardType={integerOnly ? 'number-pad' : 'decimal-pad'}
    />
  );
}
