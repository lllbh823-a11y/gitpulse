import { CATEGORY_LABELS, type DailyIssue, type RepoItem, type SnapshotPayload } from './types.js';

export interface FeedGeneratorOptions {
  /** Base public URL of the web app, e.g. "https://user.github.io/gitpulse" */
  siteUrl: string;
  /** Feed display title */
  title?: string;
  /** Feed display description */
  description?: string;
  /** Maximum number of repository items included across recent daily issues */
  maxItems?: number;
}

export interface JsonFeedItem {
  id: string;
  url: string;
  external_url: string;
  title: string;
  summary: string;
  content_html: string;
  date_published: string;
  date_modified: string;
  tags: string[];
}

export interface JsonFeedDocument {
  version: 'https://jsonfeed.org/version/1.1';
  title: string;
  home_page_url: string;
  feed_url: string;
  description: string;
  language: string;
  authors: Array<{ name: string; url: string }>;
  items: JsonFeedItem[];
}

function normalizeSiteUrl(rawUrl: string): string {
  const url = new URL(rawUrl.trim());
  if (!['https:', 'http:'].includes(url.protocol) || url.search || url.hash ||
      url.username || url.password) {
    throw new Error('siteUrl must be an HTTP(S) site base URL without credentials, query or fragment');
  }
  return url.href.replace(/\/+$/, '');
}

function escapeXml(value: string): string {
  return value
    .replace(/[^\u0009\u000A\u000D\u0020-\uD7FF\uE000-\uFFFD\u{10000}-\u{10FFFF}]/gu, '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function escapeCdata(value: string): string {
  return value.replace(/]]>/g, ']]]]><![CDATA[>');
}

function formatStarCount(num: number): string {
  if (!Number.isFinite(num) || num < 0) return '0';
  if (num >= 1000) {
    return `${(num / 1000).toFixed(1).replace(/\.0$/, '')}k`;
  }
  return String(num);
}

function toRfc2822(isoOrDate: string): string {
  const ts = Date.parse(isoOrDate);
  if (Number.isNaN(ts)) {
    return new Date().toUTCString();
  }
  return new Date(ts).toUTCString();
}

interface CollectedEntry {
  issue: DailyIssue;
  repo: RepoItem;
  rank: number;
  issueStars?: number;
}

function collectRecentEntries(snapshot: SnapshotPayload, maxItems: number): CollectedEntry[] {
  const dailyIssues = Object.values(snapshot.issues)
    .filter((issue) => issue.period === 'daily')
    .sort((a, b) => b.date.localeCompare(a.date));

  const fallbackIssues =
    dailyIssues.length > 0
      ? dailyIssues
      : Object.values(snapshot.issues).sort((a, b) => b.date.localeCompare(a.date));

  const entries: CollectedEntry[] = [];
  const seenRepoIds = new Set<string>();

  for (const issue of fallbackIssues) {
    for (let i = 0; i < issue.repoIds.length; i += 1) {
      const repoId = issue.repoIds[i];
      if (!repoId || seenRepoIds.has(repoId)) continue;
      const repo = snapshot.repos[repoId];
      if (!repo) continue;
      seenRepoIds.add(repoId);
      const legacyStars = repo.latestDate === issue.date && (
        issue.period === 'daily' || !snapshot.issues[`${issue.date}_daily`]?.repoIds.includes(repoId)
      ) ? repo.starsToday : undefined;
      entries.push({ issue, repo, rank: i + 1, issueStars: issue.starsByRepo?.[repoId] ?? legacyStars });
      if (entries.length >= maxItems) {
        return entries;
      }
    }
  }

  return entries;
}

function buildItemTitle({ issue, repo, issueStars }: CollectedEntry): string {
  const growth = issueStars === undefined ? '' : ` · +${formatStarCount(issueStars)}★`;
  return `[第${issue.issueNo}期${growth}] ${repo.fullName} — ${repo.ai.tagline}`;
}

function buildItemHtml(entry: CollectedEntry, detailUrl: string): string {
  const { issue, repo, rank, issueStars } = entry;
  const catLabel = CATEGORY_LABELS[repo.category] ?? '其他精选';
  const highlightsHtml = repo.ai.highlights
    .map((h) => `<li>${escapeXml(h)}</li>`)
    .join('');
  const growth = issueStars === undefined ? '' : `（本期 +${formatStarCount(issueStars)}）`;

  return [
    `<p><strong>${escapeXml(repo.ai.tagline)}</strong></p>`,
    `<p>${issue.period === 'daily' ? '日榜' : '周榜'}第 ${issue.issueNo} 期（${escapeXml(issue.date)}）#${rank} · ${escapeXml(catLabel)} · ${escapeXml(repo.language)} · 总 Stars：${repo.stars.toLocaleString('en-US')}${growth}</p>`,
    `<p>${repo.ai.aiStatus === 'ok' ? 'AI 辅助生成' : '根据仓库公开信息自动整理'}</p>`,
    `<h3>为什么近期爆火</h3>`,
    `<p>${escapeXml(repo.ai.whyHot)}</p>`,
    `<h3>三大核心亮点</h3>`,
    `<ol>${highlightsHtml}</ol>`,
    `<h3>最适合谁用</h3>`,
    `<p>${escapeXml(repo.ai.targetAudience)}</p>`,
    `<p><a href="${escapeXml(repo.url)}">访问 GitHub 仓库</a> · <a href="${escapeXml(detailUrl)}">在 GitPulse 网页版阅读</a></p>`,
  ].join('\n');
}

export function generateRssXml(
  snapshot: SnapshotPayload,
  options: FeedGeneratorOptions,
): string {
  const baseUrl = normalizeSiteUrl(options.siteUrl);
  const title = options.title?.trim() || 'GitPulse · 开源每日脉搏';
  const description =
    options.description?.trim() ||
    '每天 3 分钟看懂 GitHub 最值得关注的开源突破：每日热门项目与 AI 中文深度速览。';
  const maxItems = Math.max(1, Math.floor(options.maxItems ?? 30) || 30);
  const entries = collectRecentEntries(snapshot, maxItems);
  const lastBuildDate = toRfc2822(snapshot.generatedAt);

  const itemsXml = entries
    .map((entry) => {
      const { issue, repo } = entry;
      const detailUrl = `${baseUrl}/#/pages/detail/index?id=${encodeURIComponent(repo._id)}`;
      const itemTitle = buildItemTitle(entry);
      const html = buildItemHtml(entry, detailUrl);
      const catLabel = CATEGORY_LABELS[repo.category] ?? '其他精选';
      const categoriesXml = [catLabel, ...repo.tags]
        .map((tag) => `      <category>${escapeXml(tag)}</category>`)
        .join('\n');

      return [
        '    <item>',
        `      <title>${escapeXml(itemTitle)}</title>`,
        `      <link>${escapeXml(detailUrl)}</link>`,
        `      <guid isPermaLink="false">${escapeXml(`gitpulse:${issue.date}:${repo._id}`)}</guid>`,
        `      <pubDate>${toRfc2822(issue.publishedAt || repo.updatedAt)}</pubDate>`,
        categoriesXml,
        `      <description><![CDATA[${escapeCdata(html)}]]></description>`,
        '    </item>',
      ].join('\n');
    })
    .join('\n');

  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">',
    '  <channel>',
    `    <title>${escapeXml(title)}</title>`,
    `    <link>${escapeXml(baseUrl)}/</link>`,
    `    <description>${escapeXml(description)}</description>`,
    '    <language>zh-CN</language>',
    `    <lastBuildDate>${lastBuildDate}</lastBuildDate>`,
    `    <atom:link href="${escapeXml(`${baseUrl}/rss.xml`)}" rel="self" type="application/rss+xml" />`,
    itemsXml,
    '  </channel>',
    '</rss>',
    '',
  ].join('\n');
}

export function generateJsonFeed(
  snapshot: SnapshotPayload,
  options: FeedGeneratorOptions,
): JsonFeedDocument {
  const baseUrl = normalizeSiteUrl(options.siteUrl);
  const title = options.title?.trim() || 'GitPulse · 开源每日脉搏';
  const description =
    options.description?.trim() ||
    '每天 3 分钟看懂 GitHub 最值得关注的开源突破：每日热门项目与 AI 中文深度速览。';
  const maxItems = Math.max(1, Math.floor(options.maxItems ?? 30) || 30);
  const entries = collectRecentEntries(snapshot, maxItems);

  const items: JsonFeedItem[] = entries.map((entry) => {
    const { issue, repo } = entry;
    const detailUrl = `${baseUrl}/#/pages/detail/index?id=${encodeURIComponent(repo._id)}`;
    const catLabel = CATEGORY_LABELS[repo.category] ?? '其他精选';

    return {
      id: `gitpulse:${issue.date}:${repo._id}`,
      url: detailUrl,
      external_url: repo.url,
      title: buildItemTitle(entry),
      summary: repo.ai.tagline,
      content_html: buildItemHtml(entry, detailUrl),
      date_published: new Date(issue.publishedAt).toISOString(),
      date_modified: new Date(Math.max(Date.parse(issue.publishedAt), Date.parse(repo.updatedAt))).toISOString(),
      tags: Array.from(new Set([catLabel, repo.language, ...repo.tags].filter(Boolean))),
    };
  });

  return {
    version: 'https://jsonfeed.org/version/1.1',
    title,
    home_page_url: `${baseUrl}/`,
    feed_url: `${baseUrl}/feed.json`,
    description,
    language: 'zh-CN',
    authors: [{ name: 'GitPulse', url: `${baseUrl}/` }],
    items,
  };
}
