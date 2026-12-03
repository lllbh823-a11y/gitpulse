import { useCallback, useEffect, useRef, useState } from 'react';
import { Button, ScrollView, Text, View } from '@tarojs/components';
import Taro, {
  useDidShow,
  usePullDownRefresh,
  useRouter,
  useShareAppMessage,
} from '@tarojs/taro';
import NavBar from '@/components/NavBar';
import WeappPaused from '@/components/WeappPaused';
import RepoCard from '@/components/RepoCard';
import SkeletonCard from '@/components/SkeletonCard';
import StateView from '@/components/StateView';
import {
  fetchDailyIssue,
  getRuntimeMode,
  getSnapshotIssueStars,
  isWeappServicePaused,
  requestDailyPushReservation,
  toggleBookmark,
} from '@/services/api';
import {
  CATEGORIES,
  type CategoryId,
  type DailyIssue,
  type PushSubscriptionState,
  type RepoItem,
  type TrendingPeriod,
} from '@/types/gitpulse';
import { formatDateChinese, formatDateShort, getCategoryLabel, isH5Env } from '@/utils/format';
import { getFeedUrl } from '@/utils/webLinks';
import './index.scss';

export default function TodayPage() {
  return isWeappServicePaused() ? <WeappPaused /> : <TodayContent />;
}

function TodayContent() {
  const isWeb = isH5Env();
  const router = useRouter();
  const initialDate = router.params?.date || '';

  const [selectedDate, setSelectedDate] = useState<string>(initialDate);
  const [period, setPeriod] = useState<TrendingPeriod>('daily');
  const [category, setCategory] = useState<CategoryId>('all');

  const [issue, setIssue] = useState<DailyIssue | null>(null);
  const [repos, setRepos] = useState<RepoItem[]>([]);
  const [availableDates, setAvailableDates] = useState<string[]>([]);
  const [bookmarkedSet, setBookmarkedSet] = useState<Set<string>>(new Set());
  const [subscription, setSubscription] = useState<PushSubscriptionState>({
    remainingCount: 0,
    preferredCategory: 'all',
    lastPushedDate: null,
    templateId: '',
  });

  const [loading, setLoading] = useState<boolean>(true);
  const [errorMsg, setErrorMsg] = useState<string>('');
  const [subscribing, setSubscribing] = useState<boolean>(false);
  const [showPreviewNotice, setShowPreviewNotice] = useState<boolean>(
    !isWeb && getRuntimeMode() === 'snapshot',
  );
  const latestRequest = useRef(0);

  const loadIssue = useCallback(
    async (opts?: { silent?: boolean }) => {
      const request = ++latestRequest.current;
      if (!opts?.silent) {
        setLoading(true);
      }
      setErrorMsg('');
      try {
        const res = await fetchDailyIssue({
          date: selectedDate || undefined,
          period,
          category,
        });
        if (request !== latestRequest.current) return;
        setIssue(res.issue);
        setRepos(res.repos);
        setAvailableDates(res.availableDates);
        setBookmarkedSet(new Set(res.bookmarkedIds));
        if (res.subscription) setSubscription(res.subscription);
      } catch (err) {
        const message = err instanceof Error ? err.message : '加载热榜失败，请稍后重试';
        if (request === latestRequest.current) setErrorMsg(message);
      } finally {
        if (request === latestRequest.current) setLoading(false);
        try {
          Promise.resolve(Taro.stopPullDownRefresh()).catch(() => {});
        } catch {
          // Ignore on platforms where stopPullDownRefresh is unsupported
        }
      }
    },
    [selectedDate, period, category],
  );

  useEffect(() => {
    loadIssue();
  }, [loadIssue]);

  useDidShow(() => {
    if (!loading) {
      loadIssue({ silent: true });
    }
  });

  usePullDownRefresh(() => {
    loadIssue({ silent: true });
  });

  useShareAppMessage(() => ({
    title: issue
      ? `GitPulse 第${issue.issueNo}期 · ${issue.summary}`
      : 'GitPulse 开源每日脉搏 · 每日 3 分钟看懂 GitHub 热门项目',
    path: `/pages/today/index${issue?.date ? `?date=${issue.date}` : ''}`,
  }));

  const handleOpenDetail = (repo: RepoItem) => {
    Taro.navigateTo({
      url: `/pages/detail/index?id=${encodeURIComponent(repo._id)}`,
    });
  };

  const handleToggleBookmark = async (repo: RepoItem) => {
    try {
      const result = await toggleBookmark(repo._id);
      setBookmarkedSet((prev) => {
        const next = new Set(prev);
        if (result.bookmarked) next.add(repo._id);
        else next.delete(repo._id);
        return next;
      });
      Taro.showToast({
        title: result.bookmarked ? '已加入收藏夹' : '已取消收藏',
        icon: 'none',
        duration: 1400,
      });
    } catch {
      Taro.showToast({
        title: '操作失败，请重试',
        icon: 'none',
      });
    }
  };

  const handleSubscribe = async () => {
    if (subscribing) return;
    setSubscribing(true);
    try {
      const result = await requestDailyPushReservation(subscription.templateId);
      setSubscription(result.state);
      if (result.accepted) {
        Taro.showToast({
          title:
            result.mode === 'preview'
              ? `预览模式：已预约（剩余 ${result.state.remainingCount} 次）`
              : `预约成功，剩余 ${result.state.remainingCount} 次推送`,
          icon: 'none',
          duration: 2000,
        });
      } else {
        Taro.showToast({
          title: '未开启推送提醒，可随时再次预约',
          icon: 'none',
          duration: 1800,
        });
      }
    } catch {
      Taro.showToast({
        title: '订阅请求失败，请稍后再试',
        icon: 'none',
      });
    } finally {
      setSubscribing(false);
    }
  };

  const issueBadge = issue
    ? `ISSUE #${String(issue.issueNo).padStart(3, '0')}`
    : 'DAILY DIGEST';

  return (
    <View className='gp-today'>
      <NavBar brandMode subtitle={issueBadge} />

      <View className='gp-today__body'>
        {showPreviewNotice && (
          <View className='gp-preview-bar'>
            <Text className='gp-preview-bar__text'>
              快照预览模式 · 接入云开发环境 ID 后自动切换线上实时数据
            </Text>
            <View
              className='gp-preview-bar__close'
              role='button'
              aria-label='关闭提示'
              onClick={() => setShowPreviewNotice(false)}
            >
              <Text>×</Text>
            </View>
          </View>
        )}

        {/* Editorial Digest Header Card */}
        <View className='gp-digest-hero'>
          <View className='gp-digest-hero__meta'>
            <View className='gp-digest-hero__date-col'>
              <Text className='gp-digest-hero__kicker'>开源每日脉搏</Text>
              <Text className='gp-digest-hero__date'>
                {issue ? formatDateChinese(issue.date) : '每日更新'}
              </Text>
            </View>

            <View className='gp-period-switch' role='group' aria-label='榜单周期切换'>
              <Button
                className={`gp-period-switch__item ${period === 'daily' ? 'gp-period-switch__item--active' : ''}`}
                aria-pressed={period === 'daily'}
                onClick={() => setPeriod('daily')}
              >
                <Text>日榜</Text>
              </Button>
              <Button
                className={`gp-period-switch__item ${period === 'weekly' ? 'gp-period-switch__item--active' : ''}`}
                aria-pressed={period === 'weekly'}
                onClick={() => setPeriod('weekly')}
              >
                <Text>周榜</Text>
              </Button>
            </View>
          </View>

          {availableDates.length > 1 && (
            <ScrollView
              scrollX
              enableFlex
              showScrollbar={false}
              className='gp-date-strip'
            >
              <View className='gp-date-strip__inner'>
                {availableDates.map((d, idx) => {
                  const active = (issue?.date ?? availableDates[0]) === d;
                  return (
                    <Button
                      key={d}
                      className={`gp-date-chip gp-tabular ${active ? 'gp-date-chip--active' : ''}`}
                      aria-pressed={active}
                      onClick={() => setSelectedDate(d)}
                    >
                      <Text>{idx === 0 ? `最新 · ${formatDateShort(d)}` : formatDateShort(d)}</Text>
                    </Button>
                  );
                })}
              </View>
            </ScrollView>
          )}

          {issue && <View className='gp-digest-hero__brief'>
            <View className='gp-digest-hero__brief-head'>
              <Text className='gp-digest-hero__brief-label'>本期风向</Text>
              <View className='gp-digest-hero__ai-pill'>
                <Text>AI 辅助生成</Text>
              </View>
            </View>
            <Text className='gp-digest-hero__summary'>
              {issue.summary}
            </Text>
          </View>}

          {isWeb ? (
            <View className='gp-web-edition'>
              <Text>{issue && issue.date === availableDates[0] ? '最新一期' : 'GitHub 开源热榜'} · 每日更新</Text>
              <a className='gp-web-action' href={getFeedUrl('rss.xml')} target='_blank' rel='noopener noreferrer'>
                RSS 订阅 ↗
              </a>
            </View>
          ) : <View className='gp-subscribe-strip'>
            <View className='gp-subscribe-strip__info'>
              <View className='gp-subscribe-strip__status'>
                <View
                  className={`gp-subscribe-strip__indicator ${
                    subscription.remainingCount > 0 ? 'gp-subscribe-strip__indicator--on' : ''
                  }`}
                />
                <Text className='gp-subscribe-strip__title'>
                  {subscription.remainingCount > 0
                    ? `已预约 ${subscription.remainingCount} 次晨报推送`
                    : '每日 08:30 微信晨报提醒'}
                </Text>
              </View>
              <Text className='gp-subscribe-strip__sub'>
                {subscription.remainingCount > 0
                  ? `关注领域：${getCategoryLabel(subscription.preferredCategory)} · 可累加预约`
                  : '一次性订阅，点一次推一次，绝不打扰'}
              </Text>
            </View>

            <View
              className={`gp-subscribe-strip__cta ${subscribing ? 'gp-subscribe-strip__cta--busy' : ''}`}
              hoverClass='gp-subscribe-strip__cta--active'
              role='button'
              aria-label='预约明日热榜推送'
              onClick={handleSubscribe}
            >
              <Text className='gp-subscribe-strip__cta-text'>
                {subscription.remainingCount > 0 ? '+1 续订' : '预约推送'}
              </Text>
            </View>
          </View>}
        </View>

        {/* Horizontal Category Chips */}
        <ScrollView
          scrollX
          enableFlex
          showScrollbar={false}
          className='gp-cat-bar'
        >
          <View className='gp-cat-bar__inner'>
            {CATEGORIES.map((item) => {
              const active = category === item.id;
              return (
                <Button
                  key={item.id}
                  className={`gp-cat-chip ${active ? 'gp-cat-chip--active' : ''}`}
                  aria-pressed={active}
                  onClick={() => setCategory(item.id)}
                >
                  <Text>{item.label}</Text>
                </Button>
              );
            })}
          </View>
        </ScrollView>

        {/* Section Heading */}
        {!loading && !errorMsg && repos.length > 0 && (
          <View className='gp-section-head'>
            <Text className='gp-section-head__title'>
              {period === 'daily' ? '今日精选热榜' : '本周高增长精选'}
            </Text>
            <Text className='gp-section-head__count gp-tabular'>
              共 {repos.length} 项
            </Text>
          </View>
        )}

        {/* Content Area */}
        {loading ? (
          <SkeletonCard count={4} />
        ) : errorMsg ? (
          <StateView
            variant='error'
            title='热榜加载遇到点问题'
            description={errorMsg}
            actionText='重新加载'
            onAction={() => loadIssue()}
          />
        ) : repos.length === 0 ? (
          <StateView
            variant='empty'
            title={issue ? '本期暂无该分类的项目' : '暂无该榜单的期刊'}
            description={issue ? '试试查看全部分类，或切换到其他日期。' : '试试切换日榜或周榜。'}
            actionText={category !== 'all' ? '查看全部分类' : undefined}
            onAction={() => {
              if (category !== 'all') {
                setCategory('all');
              }
            }}
          />
        ) : (
          <View className='gp-repo-list'>
            {repos.map((repo, index) => (
              <RepoCard
                key={repo._id}
                repo={repo}
                rank={index + 1}
                issueStars={isWeb && issue ? getSnapshotIssueStars(issue, repo) : undefined}
                periodLabel={period === 'daily' ? '今日' : '本周'}
                bookmarked={bookmarkedSet.has(repo._id)}
                onSelect={handleOpenDetail}
                onToggleBookmark={handleToggleBookmark}
              />
            ))}
            <View className='gp-list-end'>
              <Text className='gp-list-end__text'>— 已展示本期全部精选项目 —</Text>
              <Text className='gp-list-end__note'>
                中文速览由 AI 辅助生成，仅供参考 · 开源项目归原作者及对应协议所有
              </Text>
            </View>
          </View>
        )}
      </View>
    </View>
  );
}
