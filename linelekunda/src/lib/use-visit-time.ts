import { useState } from 'react';

import { pickedToIst } from './format';
import { visitTimeError } from './validate';

function tomorrowAtTen() {
  const d = new Date();
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1, 10, 0);
}

/** The date and time a patient asks for. Give `field` to DateTimeField, and call `check` before sending. */
export function useVisitTime() {
  const [value, setValue] = useState(tomorrowAtTen);
  const [error, setError] = useState<string>();
  const onChange = (d: Date) => {
    setValue(d);
    setError(visitTimeError(d));
  };
  /** The time to send, or null when it is not allowed. Checked again here, as it may have passed meanwhile. */
  const check = () => {
    const problem = visitTimeError(value);
    setError(problem);
    return problem ? null : pickedToIst(value);
  };
  return { field: { value, onChange, error }, check };
}
