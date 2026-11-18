import { createHash } from 'node:crypto';

/**
 * Content-Security-Policy for the built website and dashboard (build-time helpers; Node only, so NOT exported from the package index).
 * The policy tells the browser which addresses a page may load scripts, images and data from, so an injected script cannot run or send data away.
 */
export interface CspOptions {
  /** The API's address (the page may talk to it). Empty means "same address as the page". */
  apiUrl?: string | undefined;
  /** Where uploaded pictures are served from (Supabase storage). */
  imageHosts?: readonly string[];
  /** Extra addresses the page may send data to (the dashboard uploads files straight to storage). */
  connectHosts?: readonly string[];
  /** sha256 hashes of the page's own inline scripts (the "no flash" theme script). */
  scriptHashes?: readonly string[];
  /** Ask the browser to upgrade http to https (production only). */
  upgradeInsecure?: boolean;
}

const origin = (value: string | undefined): string | undefined => {
  if (!value) return undefined;
  try {
    const url = new URL(value);
    return url.protocol === 'https:' || url.protocol === 'http:' ? url.origin : undefined;
  } catch {
    return undefined;
  }
};

/** A host source such as https://*.supabase.co, accepted only in a strict shape (so nothing can be smuggled in). */
const safeSource = (value: string): string | undefined =>
  /^https:\/\/(\*\.)?[a-z0-9.-]+(:\d+)?$/i.test(value) ? value : origin(value);

export function buildCsp(options: CspOptions = {}): string {
  const api = origin(options.apiUrl);
  const images = (options.imageHosts ?? [])
    .map(safeSource)
    .filter((v): v is string => v !== undefined);
  const connects = (options.connectHosts ?? [])
    .map(safeSource)
    .filter((v): v is string => v !== undefined);
  const hashes = (options.scriptHashes ?? [])
    .filter((h) => /^sha256-[A-Za-z0-9+/=]+$/.test(h))
    .map((h) => `'${h}'`);
  const directives: [string, string[]][] = [
    ['default-src', ["'self'"]],
    ['script-src', ["'self'", ...hashes]],
    // Styles may be inline: the UI libraries add small <style> elements (for example the pop-up's scroll lock).
    ['style-src', ["'self'", "'unsafe-inline'"]],
    ['img-src', ["'self'", 'data:', ...images]],
    // Small font files are embedded in the style sheet as data: addresses by the build.
    ['font-src', ["'self'", 'data:']],
    ['connect-src', ["'self'", ...(api ? [api] : []), ...connects]],
    ['media-src', ["'none'"]],
    ['object-src', ["'none'"]],
    ['base-uri', ["'self'"]],
    ['form-action', ["'self'"]],
  ];
  const text = directives.map(([name, values]) => `${name} ${[...new Set(values)].join(' ')}`);
  if (options.upgradeInsecure) text.push('upgrade-insecure-requests');
  return text.join('; ');
}

/** sha256 hashes of every inline (non-module, no `src`) script in an HTML page, in the form the policy needs. */
export function inlineScriptHashes(html: string): string[] {
  const hashes: string[] = [];
  for (const match of html.matchAll(
    /<script(?![^>]*\bsrc=)(?![^>]*type="(?:module|application\/ld\+json)")[^>]*>([\s\S]*?)<\/script>/g,
  )) {
    const content = match[1] ?? '';
    if (content.trim() === '') continue;
    hashes.push(`sha256-${createHash('sha256').update(content).digest('base64')}`);
  }
  return hashes;
}

/** The meta tag form of the policy (put as early in <head> as possible). */
export const cspMetaTag = (csp: string): string =>
  `<meta http-equiv="Content-Security-Policy" content="${csp.replace(/&/g, '&amp;').replace(/"/g, '&quot;')}" />`;

/** Puts the policy right after the character-set tag, with the hashes of the page's own inline scripts added. */
export function withCsp(html: string, options: CspOptions): string {
  const csp = buildCsp({
    ...options,
    scriptHashes: [...(options.scriptHashes ?? []), ...inlineScriptHashes(html)],
  });
  const tag = cspMetaTag(csp);
  return /<meta charset[^>]*>/i.test(html)
    ? html.replace(/(<meta charset[^>]*>)/i, `$1\n    ${tag}`)
    : html.replace('<head>', `<head>\n    ${tag}`);
}
