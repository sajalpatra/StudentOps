// A script that runs while the page is still loading. From the Next.js guide
// "Preventing flash before hydration": React ignores it on the client.

export function InlineScript({ html }: { html: string }) {
  return (
    <script
      type={typeof window === "undefined" ? "text/javascript" : "text/plain"}
      suppressHydrationWarning
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}
