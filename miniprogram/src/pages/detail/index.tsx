import { useCallback, useEffect, useState } from 'react';
import { Button, Text, View } from '@tarojs/components';
import Taro, { useRouter, useShareAppMessage } from '@tarojs/taro';
import NavBar from '@/components/NavBar';
import WeappPaused from '@/components/WeappPaused';
import SkeletonCard from '@/components/SkeletonCard';
import StateView from '@/components/StateView';
import { getRepoById, isWeappServicePaused, toggleBookmark } from '@/services/api';
import type { RepoItem } from '@/types/gitpulse';
import {
  copyTextWithToast,
  formatCount,
  formatDateChinese,
  formatExactNumber,
  getCategoryLabel,
  isH5Env,
} from '@/utils/format';
import { getGitHubRepoUrl } from '@/utils/webLinks';
import './index.scss';

export default function DetailPage() {
  return isWeappServicePaused() ? <WeappPaused /> : <DetailContent />;
}

function DetailContent() {
  const router = useRouter();
  const repoId = router.params?.id || '';
  const isWeb = isH5Env();

  const [repo, setRepo] = useState<RepoItem | null>(null);
  const [bookmarked, setBookmarked] = useState<boolean>(false);
  const [loading, setLoading] = useState<boolean>(true);
  const [errorMsg, setErrorMsg] = useState<string>('');
  const [saving, setSaving] = useState(false);
  const githubUrl = repo && isWeb ? getGitHubRepoUrl(repo.url) : undefined;

  const loadDetail = useCallback(async () => {
    setLoading(true);
    setErrorMsg('');
    try {
      const res = await getRepoById(repoId);
      setRepo(res.repo);
      setBookmarked(res.bookmarked);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : '加载项目详情失败');
    } finally {
      setLoading(false);
    }
  }, [repoId]);

  useEffect(() => {
    loadDetail();
  }, [loadDetail]);

  useShareAppMessage(() => ({
    title: repo
      ? `${repo.fullName} · ${repo.ai.tagline}`
      : 'GitPulse 开源每日脉搏',
    path: `/pages/detail/index?id=${encodeURIComponent(repoId)}`,
  }));

  const handleToggleBookmark = async () => {
    if (!repo || saving) return;
    setSaving(true);
    try {
      const res = await toggleBookmark(repo._id);
      setBookmarked(res.bookmarked);
      Taro.showToast({
        title: res.bookmarked ? '已加入收藏夹' : '已取消收藏',
        icon: 'none',
        duration: 1400,
      });
    } catch {
      Taro.showToast({ title: '收藏操作失败', icon: 'none' });
    } finally {
      setSaving(false);
    }
  };

  const handleCopyUrl = () => {
    if (!repo) return;
    copyTextWithToast(repo.url, '仓库链接已复制，可在浏览器打开');
  };

  const handleH5Share = () => {
    if (!repo || !isH5Env()) return;
    copyTextWithToast(
      `【GitPulse 开源精选】${repo.fullName}：${repo.ai.tagline}\n${repo.url}`,
      '分享文案已复制到剪贴板',
    );
  };

  return (
    <View className='gp-detail'>
      <NavBar
        showBack
        title='项目深度速览'
        subtitle={repo ? repo.owner : undefined}
      />

      <View className='gp-detail__body'>
        {loading ? (
          <SkeletonCard count={2} />
        ) : errorMsg ? (
          <StateView
            variant='error'
            title='项目详情读取失败'
            description={errorMsg}
            actionText='重新加载'
            onAction={loadDetail}
          />
        ) : !repo ? (
          <StateView
            variant='empty'
            title='未找到该开源项目'
            description='该项目可能尚未收录或链接参数不完整，可以返回今日热榜浏览最新项目。'
            actionText='返回今日热榜'
            onAction={() => Taro.switchTab({ url: '/pages/today/index' })}
          />
        ) : (
          <View className='gp-detail__content'>
            {/* Hero Masthead Card */}
            <View className='gp-detail-hero'>
              <View className='gp-detail-hero__badges'>
                <View className='gp-detail-hero__cat'>
                  <Text>{getCategoryLabel(repo.category)}</Text>
                </View>
                <View className='gp-detail-hero__lang'>
                  <View
                    className='gp-detail-hero__lang-dot'
                    style={{ backgroundColor: repo.languageColor || '#767F88' }}
                  />
                  <Text>{repo.language === 'Unknown' || !repo.language ? '语言未标注' : repo.language}</Text>
                </View>
                <View className='gp-detail-hero__license gp-tabular'>
                  <Text>{repo.license === 'Unknown' || !repo.license ? '许可未标注' : repo.license}</Text>
                </View>
              </View>

              <Text className='gp-detail-hero__fullname'>{repo.fullName}</Text>
              <Text className='gp-detail-hero__tagline'>{repo.ai.tagline}</Text>

              <View className='gp-detail-hero__tags'>
                {repo.tags.map((tag) => (
                  <View key={tag} className='gp-detail-hero__tag'>
                    <Text>#{tag}</Text>
                  </View>
                ))}
              </View>

              <View className='gp-metrics-grid'>
                <View className='gp-metrics-grid__cell'>
                  <Text className='gp-metrics-grid__val gp-tabular'>
                    {formatExactNumber(repo.stars)}
                  </Text>
                  <Text className='gp-metrics-grid__label'>总 Star 数</Text>
                </View>
                <View className='gp-metrics-grid__cell gp-metrics-grid__cell--accent'>
                  <Text className='gp-metrics-grid__val gp-metrics-grid__val--accent gp-tabular'>
                    +{formatCount(repo.starsToday)}
                  </Text>
                  <Text className='gp-metrics-grid__label'>最近上榜新增 ★</Text>
                </View>
                <View className='gp-metrics-grid__cell'>
                  <Text className='gp-metrics-grid__val gp-tabular'>
                    {formatExactNumber(repo.forks)}
                  </Text>
                  <Text className='gp-metrics-grid__label'>Forks</Text>
                </View>
              </View>
            </View>

            {/* AI Generated Content Disclosure */}
            <View className='gp-ai-disclosure'>
              <Text className='gp-ai-disclosure__badge'>
                {repo.ai.aiStatus === 'ok' ? 'AI 辅助生成' : '自动整理'}
              </Text>
              <Text className='gp-ai-disclosure__text'>
                {repo.ai.aiStatus === 'ok'
                  ? '以下中文速览与技术亮点由 AI 辅助生成，仅供参考，请以原仓库文档与开源协议为准。'
                  : '以下基础速览基于仓库公开元数据自动整理，仅供参考，请以原仓库文档为准。'}
              </Text>
            </View>

            {/* Section 01: Why Hot */}
            <View className='gp-editorial-card'>
              <View className='gp-editorial-card__head'>
                <Text className='gp-editorial-card__num gp-tabular'>01</Text>
                <Text className='gp-editorial-card__title'>为什么近期爆火</Text>
              </View>
              <Text className='gp-editorial-card__body'>{repo.ai.whyHot}</Text>
            </View>

            {/* Section 02: 3 Key Highlights */}
            <View className='gp-editorial-card'>
              <View className='gp-editorial-card__head'>
                <Text className='gp-editorial-card__num gp-tabular'>02</Text>
                <Text className='gp-editorial-card__title'>三大核心亮点</Text>
              </View>
              <View className='gp-highlights-list'>
                {repo.ai.highlights.map((item, idx) => (
                  <View key={idx} className='gp-highlight-item'>
                    <View className='gp-highlight-item__bullet gp-tabular'>
                      <Text>{idx + 1}</Text>
                    </View>
                    <Text className='gp-highlight-item__text'>{item}</Text>
                  </View>
                ))}
              </View>
            </View>

            {/* Section 03: Target Audience */}
            <View className='gp-editorial-card'>
              <View className='gp-editorial-card__head'>
                <Text className='gp-editorial-card__num gp-tabular'>03</Text>
                <Text className='gp-editorial-card__title'>最适合谁用</Text>
              </View>
              <Text className='gp-editorial-card__body'>{repo.ai.targetAudience}</Text>
            </View>

            {/* Section 04: Original Description & Link Card */}
            <View className='gp-source-card'>
              <Text className='gp-source-card__label'>GitHub 原始简介</Text>
              <Text className='gp-source-card__desc'>{repo.description || '仓库暂无简介。'}</Text>

              <View className='gp-source-card__url-box'>
                <Text className='gp-source-card__url gp-tabular' userSelect>{repo.url}</Text>
              </View>

              <Text className='gp-source-card__updated'>
                最近上榜收录日期：{formatDateChinese(repo.latestDate)}
              </Text>
              {isWeb && (
                <button className='gp-web-action gp-detail__share' type='button' onClick={handleH5Share}>
                  复制分享文案
                </button>
              )}
            </View>
          </View>
        )}
      </View>

      {/* Fixed Safe-Area Bottom Bar */}
      {repo && !loading && !errorMsg && (
        <View className='gp-detail-bar'>
          <Button
            className={`gp-detail-bar__icon-btn ${bookmarked ? 'gp-detail-bar__icon-btn--saved' : ''}`}
            hoverClass='gp-detail-bar__icon-btn--active'
            disabled={saving}
            aria-pressed={bookmarked}
            aria-label={bookmarked ? '取消收藏' : '加入收藏'}
            onClick={handleToggleBookmark}
          >
            <Text className='gp-detail-bar__icon'>{bookmarked ? '★' : '☆'}</Text>
            <Text className='gp-detail-bar__btn-label'>{bookmarked ? '已收藏' : '收藏'}</Text>
          </Button>

          {isWeb ? (
            <>
              <button className='gp-web-action gp-detail-bar__copy' type='button' onClick={handleCopyUrl}>
                复制链接
              </button>
              {githubUrl && (
                <a className='gp-web-action gp-web-action--primary gp-detail-bar__open' href={githubUrl}
                  target='_blank' rel='noopener noreferrer'
                >
                  打开 GitHub ↗
                </a>
              )}
            </>
          ) : (
            <>
              <Button className='gp-detail-bar__share-btn' openType='share'>分享好友</Button>
              <Button className='gp-detail-bar__primary' hoverClass='gp-detail-bar__primary--active' onClick={handleCopyUrl}>
                <Text className='gp-detail-bar__primary-text'>复制 GitHub 链接</Text>
              </Button>
            </>
          )}
        </View>
      )}
    </View>
  );
}
