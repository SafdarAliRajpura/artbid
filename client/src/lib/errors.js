/** Server validation details → { fieldName: message } for form inputs. */
export function toFieldErrors(error) {
  const fields = {};
  for (const detail of error?.details ?? []) {
    if (detail.field && !fields[detail.field]) fields[detail.field] = detail.message;
  }
  return fields;
}
