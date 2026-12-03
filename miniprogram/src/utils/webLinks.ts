export const PROJECT_ISSUES_URL = 'https://github.com/lllbh823-a11y/gitpulse/issues';

export const FEEDS = [
  { file: 'rss.xml', label: 'RSS 2.0' },
  { file: 'feed.json', label: 'JSON Feed 1.1' },
] as const;

export function getPublicSiteUrl(): string {
  return `${__PUBLIC_SITE_URL__.trim().replace(/\/+$/, '')}/`;
}

export function getFeedUrl(file: (typeof FEEDS)[number]['file']): string {
  return new URL(file, window.location.href).href;
}

export function getGitHubRepoUrl(url: string): string | undefined {
  if (/^https:\/\/github\.com\/[\w.-]+\/[\w.-]+\/?$/i.test(url)) {
    return url;
  }
}
