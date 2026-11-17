/** Review-only page (development and previews with the style guide enabled): throws on purpose to show the error page. */
export function CrashTest(): never {
  throw new Error('Deliberate test crash from /crash-test');
}
