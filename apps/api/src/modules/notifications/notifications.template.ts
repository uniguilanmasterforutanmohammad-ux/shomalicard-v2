/** Replaces `{{key}}` placeholders with values from `variables`. */
export function renderTemplate(
  template: string,
  variables: Record<string, unknown>,
): string {
  return template.replace(/\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g, (_, key) => {
    const value = variables[key];
    return value === undefined || value === null ? "" : String(value);
  });
}

/** Replaces positional `{0}`, `{1}` … placeholders (MeliPayamak style). */
export function renderPositional(template: string, args: string[]): string {
  return template.replace(/\{\s*(\d+)\s*\}/g, (_, index) => {
    const value = args[Number(index)];
    return value === undefined || value === null ? "" : String(value);
  });
}

/**
 * Resolves one entry of `template.variables` to a string:
 * - `{{key}}` → rendered template
 * - quoted text (`"..."`, `'...'`, `«...»`) → literal without quotes
 * - known context key → its value
 * - other non-identifier text → literal (admin typed arbitrary text)
 * - unknown identifier → empty string
 */
export function resolveTemplateArg(
  key: string,
  variables: Record<string, unknown>,
): string {
  if (key.includes("{{")) {
    return renderTemplate(key, variables);
  }
  const quoted = key.match(/^["'«](.*)["'»]$/);
  if (quoted) {
    return quoted[1];
  }
  if (Object.prototype.hasOwnProperty.call(variables, key)) {
    const value = variables[key];
    return value === undefined || value === null ? "" : String(value);
  }
  return /^[a-zA-Z0-9_]+$/.test(key) ? "" : key;
}
