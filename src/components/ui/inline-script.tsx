// A script that runs while the page is still loading. From the Next.js guide
// "Preventing flash before hydration": React ignores it on the client.

export function InlineScript({
  html,
  nonce,
}: {
  html: string;
  /** Allows it to run, see lib/security-headers. */
  nonce?: string;
}) {
  return (
    <script
      type={typeof window === "undefined" ? "text/javascript" : "text/plain"}
      nonce={nonce}
      suppressHydrationWarning
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}
