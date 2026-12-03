import { Button, View, Text } from '@tarojs/components';
import type { RepoItem } from '@/types/gitpulse';
import { copyTextWithToast, formatCount, getCategoryLabel, isH5Env } from '@/utils/format';
import { getGitHubRepoUrl } from '@/utils/webLinks';
import './index.scss';

interface RepoCardProps {
  repo: RepoItem;
  rank?: number;
  periodLabel?: string;
  issueStars?: number | null;
  bookmarked: boolean;
  onSelect: (repo: RepoItem) => void;
  onToggleBookmark: (repo: RepoItem) => void;
}

export default function RepoCard({
  repo,
  rank,
  periodLabel = '今日',
  issueStars = repo.starsToday,
  bookmarked,
  onSelect,
  onToggleBookmark,
}: RepoCardProps) {
  const isTopThree = typeof rank === 'number' && rank >= 1 && rank <= 3;
  const isWeb = isH5Env();
  const githubUrl = isWeb ? getGitHubRepoUrl(repo.url) : undefined;
  const cardClass = `gp-card ${isTopThree ? 'gp-card--featured' : ''}`;
  const name = (
    <>
      <Text className='gp-card__owner'>{repo.owner} /</Text>
      <Text className='gp-card__name'>{repo.name}</Text>
    </>
  );

  const content = (
    <>
      <View className='gp-card__top'>
        <View className='gp-card__identity'>
          {typeof rank === 'number' && (
            <View className={`gp-card__rank gp-tabular ${isTopThree ? 'gp-card__rank--top' : ''}`}>
              <Text>{String(rank).padStart(2, '0')}</Text>
            </View>
          )}
          {isWeb ? (
            <button
              type='button'
              className='gp-card__name-wrap gp-card__detail-link'
              onClick={() => onSelect(repo)}
            >
              {name}
            </button>
          ) : <View className='gp-card__name-wrap'>{name}</View>}
        </View>

        {issueStars !== null && (
          <View className='gp-card__delta gp-tabular'>
            <Text className='gp-card__delta-value'>+{formatCount(issueStars)}</Text>
            <Text className='gp-card__delta-unit'>★ {periodLabel}</Text>
          </View>
        )}
      </View>

      <View className='gp-card__summary-row'>
        <Text className='gp-card__tagline'>{repo.ai.tagline}</Text>
      </View>

      <View className='gp-card__tags'>
        <View className='gp-card__cat-tag'>
          <Text>{getCategoryLabel(repo.category)}</Text>
        </View>
        {repo.tags.slice(0, 3).map((tag) => (
          <View key={tag} className='gp-card__tag'>
            <Text>{tag}</Text>
          </View>
        ))}
        {repo.ai.aiStatus === 'fallback' ? (
          <View className='gp-card__fallback-tag'>
            <Text>基础速览</Text>
          </View>
        ) : (
          <View className='gp-card__ai-tag'>
            <Text>AI 辅助生成</Text>
          </View>
        )}
      </View>

      <View className='gp-card__footer'>
        <View className='gp-card__meta'>
          <View className='gp-card__meta-item'>
            <View
              className='gp-card__lang-dot'
              style={{ backgroundColor: repo.languageColor || '#767F88' }}
            />
            <Text className='gp-card__meta-text'>{repo.language === 'Unknown' || !repo.language ? '语言未标注' : repo.language}</Text>
          </View>
          <Text className='gp-card__meta-sep'>·</Text>
          <Text className='gp-card__meta-text gp-tabular'>★ {formatCount(repo.stars)}</Text>
          <Text className='gp-card__meta-sep'>·</Text>
          <Text className='gp-card__meta-text gp-tabular'>⑂ {formatCount(repo.forks)}</Text>
        </View>

        {githubUrl && (
          <View className='gp-card__web-links'>
            <a className='gp-web-action gp-web-action--quiet' href={githubUrl} target='_blank'
              rel='noopener noreferrer' aria-label={`在 GitHub 打开 ${repo.fullName}`}
            >
              GitHub ↗
            </a>
            <button type='button' className='gp-web-action' aria-label={`复制 ${repo.fullName} 链接`}
              onClick={() => copyTextWithToast(githubUrl)}
            >
              复制链接
            </button>
          </View>
        )}

        <Button
          className={`gp-card__bookmark ${bookmarked ? 'gp-card__bookmark--saved' : ''}`}
          hoverClass='gp-card__bookmark--active'
          aria-pressed={bookmarked}
          aria-label={bookmarked ? `取消收藏 ${repo.fullName}` : `收藏 ${repo.fullName}`}
          onClick={(e) => {
            e.stopPropagation();
            onToggleBookmark(repo);
          }}
        >
          <Text className='gp-card__bookmark-icon'>{bookmarked ? '★' : '☆'}</Text>
          <Text className='gp-card__bookmark-text'>{bookmarked ? '已藏' : '收藏'}</Text>
        </Button>
      </View>

    </>
  );

  if (isWeb) {
    return (
      <article className={cardClass} onClick={(event) => {
        if (event.target instanceof Element && event.target.closest('button, a, taro-button-core')) return;
        onSelect(repo);
      }}>
        {content}
      </article>
    );
  }

  return (
    <View className={cardClass} hoverClass='gp-card--pressed' onClick={() => onSelect(repo)}>
      {content}
    </View>
  );
}
