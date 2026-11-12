import { cn } from "@/lib/utils";

/** Simple monochrome glyphs (currentColor). Lucide no longer ships brand icons. */
function GithubGlyph(p: React.SVGProps<SVGSVGElement>) {
  return <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden {...p}><path d="M12 .5a11.5 11.5 0 0 0-3.64 22.41c.58.1.79-.25.79-.56v-2c-3.2.7-3.88-1.37-3.88-1.37-.52-1.33-1.28-1.69-1.28-1.69-1.05-.72.08-.7.08-.7 1.16.08 1.77 1.19 1.77 1.19 1.03 1.77 2.7 1.26 3.36.96.1-.75.4-1.26.73-1.55-2.55-.29-5.24-1.28-5.24-5.69 0-1.26.45-2.29 1.19-3.1-.12-.29-.52-1.46.11-3.05 0 0 .97-.31 3.17 1.18a10.9 10.9 0 0 1 5.77 0c2.2-1.49 3.17-1.18 3.17-1.18.63 1.59.23 2.76.11 3.05.74.81 1.19 1.84 1.19 3.1 0 4.42-2.7 5.39-5.26 5.68.41.36.78 1.06.78 2.14v3.17c0 .31.21.67.8.56A11.5 11.5 0 0 0 12 .5Z" /></svg>;
}
function XGlyph(p: React.SVGProps<SVGSVGElement>) {
  return <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden {...p}><path d="M17.75 2.5h3.1l-6.77 7.74L22 21.5h-6.24l-4.88-6.39-5.59 6.39H2.18l7.24-8.28L1.8 2.5h6.4l4.41 5.83 5.14-5.83Zm-1.09 17.13h1.72L7.4 4.27H5.55l11.11 15.36Z" /></svg>;
}
function LinkedinGlyph(p: React.SVGProps<SVGSVGElement>) {
  return <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden {...p}><path d="M20.45 20.45h-3.56v-5.57c0-1.33-.03-3.04-1.85-3.04-1.85 0-2.14 1.45-2.14 2.94v5.67H9.35V9h3.41v1.56h.05c.48-.9 1.64-1.85 3.37-1.85 3.6 0 4.27 2.37 4.27 5.46v6.28ZM5.34 7.43a2.06 2.06 0 1 1 0-4.13 2.06 2.06 0 0 1 0 4.13ZM7.12 20.45H3.56V9h3.56v11.45ZM22.22 0H1.77C.79 0 0 .77 0 1.73v20.54C0 23.23.79 24 1.77 24h20.45c.98 0 1.78-.77 1.78-1.73V1.73C24 .77 23.2 0 22.22 0Z" /></svg>;
}

export const SOCIAL = [
  { label: "GitHub", handle: "thearnabsaha", href: "https://github.com/thearnabsaha", Icon: GithubGlyph },
  { label: "X", handle: "@TheArnabSaha", href: "https://x.com/TheArnabSaha", Icon: XGlyph },
  { label: "LinkedIn", handle: "in/thearnabsaha", href: "https://www.linkedin.com/in/thearnabsaha", Icon: LinkedinGlyph },
];

/** Icon-only links (footer). */
export function SocialIcons({ className }: { className?: string }) {
  return (
    <span className={cn("flex items-center gap-1", className)}>
      {SOCIAL.map(({ label, href, Icon }) => (
        <a key={label} href={href} target="_blank" rel="noopener noreferrer" aria-label={`Arnab Saha on ${label}`} data-tap className="grid size-8 place-items-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground">
          <Icon className="size-3.5" />
        </a>
      ))}
    </span>
  );
}

/** Labelled pill links (About section). */
export function SocialPills() {
  return (
    <ul className="flex flex-wrap gap-2">
      {SOCIAL.map(({ label, handle, href, Icon }) => (
        <li key={label}>
          <a href={href} target="_blank" rel="noopener noreferrer" className="lp-card inline-flex h-11 items-center gap-2.5 rounded-full border bg-background px-4 text-sm">
            <Icon className="size-4" />
            <span className="font-medium">{label}</span>
            <span className="font-mono text-xs text-muted-foreground">{handle}</span>
          </a>
        </li>
      ))}
    </ul>
  );
}
