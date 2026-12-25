// Rules for what a student may turn in. Also used by the form in the browser.

export const MAX_FILE_BYTES = 5 * 1024 * 1024;
export const MAX_ANSWER_LENGTH = 5000;

export const FILE_TYPES = [
  "pdf", "doc", "docx", "ppt", "pptx", "xls", "xlsx", "txt", "md", "csv",
  "png", "jpg", "jpeg", "zip", "c", "cpp", "h", "java", "py", "js", "ts",
  "sql", "ipynb",
];

export const FILE_RULE = "One file up to 5 MB: document, image, code or zip.";

/** Why this file cannot be turned in, or null if it can. */
export function fileProblem(file: { name: string; size: number }): string | null {
  const extension = file.name.split(".").pop()?.toLowerCase() ?? "";

  if (!file.name.includes(".") || !FILE_TYPES.includes(extension)) {
    return "That type of file is not allowed.";
  }
  if (file.size > MAX_FILE_BYTES) return "The file is larger than 5 MB.";

  return null;
}

/** The name without folders or characters that could break a header. */
export function safeFileName(name: string): string {
  return (name.split(/[\\/]/).pop() ?? "file")
    .replace(/[\u0000-\u001f\u007f"]/g, "")
    .slice(-120);
}

export function fileSizeText(bytes: number): string {
  return bytes < 1024 * 1024
    ? `${Math.max(1, Math.round(bytes / 1024))} KB`
    : `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
