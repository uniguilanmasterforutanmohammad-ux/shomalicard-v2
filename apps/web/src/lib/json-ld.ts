/**
 * Safe serialization for JSON-LD embedded in `<script type="application/ld+json">`.
 *
 * Security best practice (OWASP XSS / React `dangerouslySetInnerHTML`): plain
 * `JSON.stringify` does NOT escape `<` or `>`, so an attacker-controlled value
 * such as `</script><script>…</script>` (e.g. a business name or post body)
 * would break out of the `<script>` tag and execute on the page (stored XSS).
 *
 * Escaping these characters keeps the JSON inert inside a `<script>` element
 * while remaining byte-identical JSON-LD once the browser parses it.
 */
export function jsonLdScript(value: unknown): string {
  return JSON.stringify(value)
    .replace(/</g, "\\u003c")
    .replace(/>/g, "\\u003e")
    .replace(/&/g, "\\u0026")
    .replace(/\u2028/g, "\\u2028")
    .replace(/\u2029/g, "\\u2029");
}
