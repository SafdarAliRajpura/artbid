/**
 * What to tell someone a request failed with. For a validation error the server's own words
 * (e.g. "Use at most 2 decimal places") rather than the generic "Validation failed".
 */
export function errorMessage(error, fallback = 'Something went wrong. Please try again.') {
  const detail = error?.details?.find((d) => d?.message)?.message;
  if (detail && (!error.message || error.message === 'Validation failed')) return detail;
  return error?.message || fallback;
}

/** Server validation details → { fieldName: message } for form inputs. */
export function toFieldErrors(error) {
  const fields = {};
  for (const detail of error?.details ?? []) {
    if (detail.field && !fields[detail.field]) fields[detail.field] = detail.message;
  }
  return fields;
}
