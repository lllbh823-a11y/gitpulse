import { useCallback, useEffect, useRef, useState } from 'react';
import { Button, Text, View } from '@tarojs/components';
import Taro, { useDidShow } from '@tarojs/taro';
import NavBar from '@/components/NavBar';
import WeappPaused from '@/components/WeappPaused';
import RepoCard from '@/components/RepoCard';
import SkeletonCard from '@/components/SkeletonCard';
import StateView from '@/components/StateView';
import {
  fetchBookmarks,
  fetchSubscriptionState,
  getRuntimeMode,
  isWeappServicePaused,
  requestDailyPushReservation,
  toggleBookmark,
  updateSubscriptionPreference,
} from '@/services/api';
import {
  CATEGORIES,
  type CategoryId,
  type PushSubscriptionState,
  type RepoItem,
} from '@/types/gitpulse';
import { copyTextWithToast, getCategoryLabel, isH5Env } from '@/utils/format';
import { FEEDS, getFeedUrl, PROJECT_ISSUES_URL } from '@/utils/webLinks';
import './index.scss';

export default function MinePage() {
  return isWeappServicePaused() ? <WeappPaused /> : <MineContent />;
}

function MineContent() {
  const isWeb = isH5Env();
  const [bookmarks, setBookmarks] = useState<RepoItem[]>([]);
  const [subscription, setSubscription] = useState<PushSubscriptionState>({
    remainingCount: 0,
    preferredCategory: 'all',
    lastPushedDate: null,
    templateId: '',
  });
  const [loading, setLoading] = useState<boolean>(true);
  const [errorMsg, setErrorMsg] = useState<string>('');
  const [subscribing, setSubscribing] = useState<boolean>(false);
  const [showPrivacy, setShowPrivacy] = useState<boolean>(false);
  const removing = useRef(new Set<string>());

  const loadMineData = useCallback(async (opts?: { silent?: boolean }) => {
    if (!opts?.silent) {
      setLoading(true);
    }
    setErrorMsg('');
    try {
      const [bmRes, subRes] = await Promise.all([
        isWeb ? fetchBookmarks() : fetchBookmarks(1, 50),
        isWeb ? undefined : fetchSubscriptionState(),
      ]);
      setBookmarks(bmRes.items);
      if (subRes) setSubscription(subRes);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : '加载个人中心失败');
    } finally {
      setLoading(false);
    }
  }, [isWeb]);

  useEffect(() => {
    loadMineData();
  }, [loadMineData]);

  useDidShow(() => {
    if (!loading) {
      loadMineData({ silent: true });
    }
  });

  const handleSubscribe = async () => {
    if (subscribing) return;
    setSubscribing(true);
    try {
      const result = await requestDailyPushReservation(subscription.templateId);
      setSubscription(result.state);
      if (result.accepted) {
        Taro.showToast({
          title: `预约成功，当前剩余 ${result.state.remainingCount} 次`,
          icon: 'none',
          duration: 1800,
        });
      }
    } catch {
      Taro.showToast({
        title: '预约失败，请稍后重试',
        icon: 'none',
      });
    } finally {
      setSubscribing(false);
    }
  };

  const handleSelectPreference = async (categoryId: CategoryId) => {
    const prev = subscription.preferredCategory;
    setSubscription((s) => ({ ...s, preferredCategory: categoryId }));
    try {
      const next = await updateSubscriptionPreference(categoryId);
      setSubscription(next);
      Taro.showToast({
        title: `推送偏好已设为：${getCategoryLabel(categoryId)}`,
        icon: 'none',
        duration: 1500,
      });
    } catch {
      setSubscription((s) => ({ ...s, preferredCategory: prev }));
      Taro.showToast({ title: '保存偏好失败', icon: 'none' });
    }
  };

  const handleRemoveBookmark = async (repo: RepoItem) => {
    if (removing.current.has(repo._id)) return;
    removing.current.add(repo._id);
    try {
      const result = await toggleBookmark(repo._id);
      if (result.bookmarked) return;
      setBookmarks((list) => list.filter((item) => item._id !== repo._id));
      Taro.showToast({
        title: '已移出收藏夹',
        icon: 'none',
        duration: 1400,
      });
    } catch {
      Taro.showToast({ title: '移除失败，请重试', icon: 'none' });
    } finally {
      removing.current.delete(repo._id);
    }
  };

  const handleCopyAllBookmarks = () => {
    if (bookmarks.length === 0) return;
    const text = bookmarks
      .map((item) => item.url)
      .join('\n');
    copyTextWithToast(text, `已复制 ${bookmarks.length} 个收藏链接`);
  };

  const handleOpenDetail = (repo: RepoItem) => {
    Taro.navigateTo({
      url: `/pages/detail/index?id=${encodeURIComponent(repo._id)}`,
    });
  };

  return (
    <View className='gp-mine'>
      <NavBar
        title='我的'
        subtitle={isWeb ? '收藏与订阅' : getRuntimeMode() === 'cloudbase' ? '云端收藏' : '本地预览'}
      />

      <View className='gp-mine__body'>
        {isWeb ? (
          <View className='gp-rss-card'>
            <Text className='gp-rss-card__title'>订阅 GitPulse</Text>
            <Text className='gp-rss-card__desc'>复制订阅地址并添加到支持对应格式的阅读器，接收每日热榜和中文速览。</Text>
            {FEEDS.map(({ file, label }) => {
              const url = getFeedUrl(file);
              return (
                <View className='gp-feed-row' key={file}>
                  <View className='gp-feed-row__label'>
                    <Text>{label}</Text>
                    <Text className='gp-feed-row__file gp-tabular'>{file}</Text>
                  </View>
                  <View className='gp-feed-row__actions'>
                    <button className='gp-web-action' type='button' aria-label={`复制 ${label} 地址`}
                      onClick={() => copyTextWithToast(url, `${label} 地址已复制`)}
                    >
                      复制地址
                    </button>
                    <a className='gp-web-action gp-web-action--quiet' href={url} target='_blank'
                      rel='noopener noreferrer' aria-label={`打开 ${label}`}
                    >
                      打开 ↗
                    </a>
                  </View>
                </View>
              );
            })}
          </View>
        ) : <View className='gp-push-card'>
          <View className='gp-push-card__header'>
            <View className='gp-push-card__title-col'>
              <Text className='gp-push-card__kicker'>每日 08:30 晨报订阅</Text>
              <Text className='gp-push-card__title'>微信一次性订阅推送</Text>
            </View>
            <View className='gp-push-card__quota'>
              <Text className='gp-push-card__quota-num gp-tabular'>
                {subscription.remainingCount}
              </Text>
              <Text className='gp-push-card__quota-label'>剩余次数</Text>
            </View>
          </View>

          <Text className='gp-push-card__desc'>
            遵循微信小程序规范，每次点击授权增加 1 次次日晨报推送额度，可多次点击累加，绝不静默骚扰。
          </Text>

          <View className='gp-push-card__pref'>
            <Text className='gp-push-card__pref-title'>推送首选领域（优先推送该赛道 Top 1）</Text>
            <View className='gp-push-card__pref-chips'>
              {CATEGORIES.map((cat) => {
                const active = subscription.preferredCategory === cat.id;
                return (
                  <View
                    key={cat.id}
                    className={`gp-pref-chip ${active ? 'gp-pref-chip--active' : ''}`}
                    role='button'
                    onClick={() => handleSelectPreference(cat.id)}
                  >
                    <Text>{cat.label}</Text>
                  </View>
                );
              })}
            </View>
          </View>

          <View className='gp-push-card__actions'>
            <View
              className='gp-push-card__cta'
              hoverClass='gp-push-card__cta--active'
              role='button'
              onClick={handleSubscribe}
            >
              <Text className='gp-push-card__cta-text'>
                {subscription.remainingCount > 0
                  ? `+1 补充预约推送（当前 ${subscription.remainingCount} 次）`
                  : '立即预约明日 08:30 晨报推送'}
              </Text>
            </View>
          </View>
        </View>}

        {/* Bookmarks Section */}
        <View className='gp-bm-section'>
          <View className='gp-bm-section__head'>
            <View className='gp-bm-section__title-row'>
              <Text className='gp-bm-section__title'>我的收藏夹</Text>
              <View className='gp-bm-section__count gp-tabular'>
                <Text>{bookmarks.length}</Text>
              </View>
            </View>

            {bookmarks.length > 0 && (
              <Button
                className='gp-bm-section__export'
                hoverClass='gp-bm-section__export--active'
                onClick={handleCopyAllBookmarks}
              >
                <Text>批量复制链接</Text>
              </Button>
            )}
          </View>
          {isWeb && (
            <Text className='gp-bm-section__storage'>收藏保存在当前浏览器，清除站点数据会移除收藏。</Text>
          )}

          {loading ? (
            <SkeletonCard count={2} />
          ) : errorMsg ? (
            <StateView
              variant='error'
              title='收藏夹读取失败'
              description={errorMsg}
              actionText='重新加载'
              onAction={() => loadMineData()}
            />
          ) : bookmarks.length === 0 ? (
            <StateView
              variant='empty'
              title='还没有收藏任何开源项目'
              description='在「今日」或「发现」页点击卡片右下角的收藏按钮，即可将感兴趣的仓库收入囊中。'
              actionText='去今日热榜逛逛'
              onAction={() => Taro.switchTab({ url: '/pages/today/index' })}
            />
          ) : (
            <View className='gp-bm-list'>
              {bookmarks.map((repo) => (
                <RepoCard
                  key={repo._id}
                  repo={repo}
                  periodLabel='热榜'
                  bookmarked
                  onSelect={handleOpenDetail}
                  onToggleBookmark={handleRemoveBookmark}
                />
              ))}
            </View>
          )}
        </View>

        {/* Compliance & About Card */}
        <View className='gp-compliance-card'>
          <Text className='gp-compliance-card__title'>数据来源与合规说明</Text>
          <View className='gp-compliance-card__list'>
            <Text className='gp-compliance-card__item'>
              每日汇集 GitHub Trending 中的公开项目。中文速览由 AI 辅助生成或自动整理，项目详情和许可条款以源仓库为准。
            </Text>
          </View>

          <View className='gp-compliance-card__footer'>
            <Button
              className='gp-compliance-btn'
              aria-expanded={showPrivacy}
              onClick={() => setShowPrivacy((v) => !v)}
            >
              <Text>{showPrivacy ? '收起隐私说明' : '隐私说明'}</Text>
            </Button>

            {isWeb ? (
              <a className='gp-web-action gp-web-action--quiet' href={PROJECT_ISSUES_URL}
                target='_blank' rel='noopener noreferrer'
              >
                GitHub 意见反馈 ↗
              </a>
            ) : <Button className='gp-feedback-btn' openType='feedback'>意见反馈</Button>}
          </View>

          {showPrivacy && (isWeb ? (
            <View className='gp-privacy-panel'>
              <Text className='gp-privacy-panel__text'>网页版无需登录。收藏保存在当前浏览器的站点存储中，换用浏览器或设备时需要重新收藏。</Text>
              <Text className='gp-privacy-panel__text'>点击复制时，网页将所选链接写入剪贴板。打开仓库和提交反馈将前往 GitHub。</Text>
            </View>
          ) : (
            <View className='gp-privacy-panel'>
              <Text className='gp-privacy-panel__text'>
                1. 账号识别：仅在云开发环境下使用微信云原生 OPENID 关联你的收藏夹与推送预约额度，不收集手机号、头像或位置信息。
              </Text>
              <Text className='gp-privacy-panel__text'>
                2. 剪贴板权限：仅在你主动点击「复制 GitHub 链接」或「批量复制链接」按钮时写入剪贴板，绝不读取剪贴板内容。
              </Text>
              <Text className='gp-privacy-panel__text'>
                3. 订阅消息：仅在你主动点击预约按钮并授权后发送对应次数的每日精选提醒，可随时停止续订。
              </Text>
            </View>
          ))}
        </View>
      </View>
    </View>
  );
}
