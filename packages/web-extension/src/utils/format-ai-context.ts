interface FormattedAiContextInput {
  componentName: string | null;
  filePath: string | null;
  html: string;
  lineNumber: number | null;
  markdown: string;
  pageTitle: string;
  pageUrl: string;
  stackContext: string;
}

const normalizeStackContext = (stackContext: string): string => {
  return stackContext.trim();
};

const normalizeHtml = (html: string): string => {
  return html.trim();
};

const getSourceLocation = (
  filePath: string | null,
  lineNumber: number | null,
): string | null => {
  if (!filePath) {
    return null;
  }

  if (!lineNumber) {
    return filePath;
  }

  return `${filePath}:${lineNumber}`;
};

export const formatAiContext = (input: FormattedAiContextInput): string => {
  const normalizedStackContext = normalizeStackContext(input.stackContext);
  const normalizedHtml = normalizeHtml(input.html);
  const sourceLocation = getSourceLocation(input.filePath, input.lineNumber);
  const sections = [normalizedHtml];

  if (sourceLocation) {
    sections.push("", `in ${sourceLocation}`);
    return sections.join("\n");
  }

  if (input.componentName) {
    sections.push("", `in ${input.componentName}`);
  }

  if (normalizedStackContext) {
    sections.push("", normalizedStackContext);
  }

  return sections.join("\n");
};
