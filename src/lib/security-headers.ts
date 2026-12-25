// The Content Security Policy: what a page may load and run. If someone ever
// managed to put a script into a page, the browser would refuse to run it.

/**
 * The nonce is a random value made for one page view. Only scripts that carry
 * it run, plus the ones they load themselves ('strict-dynamic').
 */
export function contentSecurityPolicy(nonce: string, isDevelopment: boolean) {
  return [
    "default-src 'self'",
    // React uses eval while developing, to show better error messages.
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${isDevelopment ? " 'unsafe-eval'" : ""}`,
    // While developing, styles are added to the page as you save a file.
    isDevelopment
      ? "style-src 'self' 'unsafe-inline'"
      : `style-src 'self' 'nonce-${nonce}'`,
    // style="..." attributes, such as the width of an attendance bar.
    "style-src-attr 'unsafe-inline'",
    "img-src 'self' data: blob:",
    "font-src 'self'",
    "connect-src 'self'",
    "object-src 'none'",
    "base-uri 'none'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ].join("; ");
}
