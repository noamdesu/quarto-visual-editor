/** Leaves out the line breaks a template is laid out with. WebKitGTK crashes when a screen reader asks about a flex group that starts with blank text. */
export const compact = (html: string): string => html.replace(/\s*\n\s*/g, '');
