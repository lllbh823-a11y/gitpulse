import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Button, Input, ScrollView, Text, View } from '@tarojs/components';
import Taro, { useDidShow } from '@tarojs/taro';
import NavBar from '@/components/NavBar';
import WeappPaused from '@/components/WeappPaused';
import RepoCard from '@/components/RepoCard';
import SkeletonCard from '@/components/SkeletonCard';
import StateView from '@/components/StateView';
import {
  getAvailableLanguages,
  getLocalBookmarkIds,
  isWeappServicePaused,
  searchRepos,
  toggleBookmark,
} from '@/services/api';
import {
  CATEGORIES,
  type CategoryId,
  type RepoItem,
} from '@/types/gitpulse';
import { isH5Env } from '@/utils/format';
import './index.scss';

const HOT_KEYWORDS = ['Agent', 'Rust', '推理', '浏览器', 'CSS', 'SQL'];
const PAGE_SIZE = 10;

export default function DiscoverPage() {
  return isWeappServicePaused() ? <WeappPaused /> : <DiscoverContent />;
}

function DiscoverContent() {
  const [keyword, setKeyword] = useState<string>('');
  const [submittedKeyword, setSubmittedKeyword] = useState<string>('');
  const [category, setCategory] = useState<CategoryId>('all');
  const [language, setLanguage] = useState<string>('');

  const [items, setItems] = useState<RepoItem[]>([]);
  const [total, setTotal] = useState<number>(0);
  const [page, setPage] = useState<number>(1);
  const [hasMore, setHasMore] = useState<boolean>(false);
  const [bookmarkedSet, setBookmarkedSet] = useState<Set<string>>(new Set());

  const [loading, setLoading] = useState<boolean>(true);
  const [loadingMore, setLoadingMore] = useState<boolean>(false);
  const [error, setError] = useState<{ message: string; append: boolean }>();
  const requestId = useRef(0);
  const loadingNextPage = useRef(false);

  const languages = useMemo(getAvailableLanguages, []);

  const runSearch = useCallback(
    async (targetPage: number, append: boolean) => {
      if (append && loadingNextPage.current) return;
      const request = ++requestId.current;
      loadingNextPage.current = append;
      setLoadingMore(append);
      setLoading(!append);
      setError(undefined);

      try {
        const res = await searchRepos({
          keyword: submittedKeyword,
          category,
          language,
          page: targetPage,
          pageSize: PAGE_SIZE,
        });
        if (request !== requestId.current) return;
        setItems((prev) => {
          if (!append) return res.items;
          const seen = new Set(prev.map((repo) => repo._id));
          return [...prev, ...res.items.filter((repo) => !seen.has(repo._id))];
        });
        setTotal(res.total);
        setPage(targetPage);
        setHasMore(res.hasMore);
        setBookmarkedSet(new Set(res.bookmarkedIds));
      } catch (err) {
        if (request === requestId.current) {
          setError({ message: err instanceof Error ? err.message : '检索失败，请稍后重试', append });
        }
      } finally {
        if (request === requestId.current) {
          loadingNextPage.current = false;
          setLoading(false);
          setLoadingMore(false);
        }
      }
    },
    [submittedKeyword, category, language],
  );

  useEffect(() => {
    runSearch(1, false);
  }, [runSearch]);

  useDidShow(() => {
    if (isH5Env()) {
      setBookmarkedSet(new Set(getLocalBookmarkIds()));
    } else if (!loading && !loadingMore) {
      runSearch(1, false);
    }
  });

  const handleApplyKeyword = (value: string) => {
    const nextKeyword = value.trim();
    setKeyword(value);
    setSubmittedKeyword(nextKeyword);
    if (nextKeyword === submittedKeyword && !loading) runSearch(1, false);
  };

  const handleResetFilters = () => {
    setKeyword('');
    setSubmittedKeyword('');
    setCategory('all');
    setLanguage('');
  };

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
      Taro.showToast({ title: '操作失败，请重试', icon: 'none' });
    }
  };

  const hasActiveFilter = Boolean(submittedKeyword || category !== 'all' || language);

  return (
    <View className='gp-discover'>
      <NavBar title='发现' subtitle='历史收录库' />

      <View className='gp-discover__body'>
        {/* Search Box */}
        <View className='gp-search-box'>
          <Text className='gp-search-box__icon'>⌕</Text>
          <Input
            className='gp-search-box__input'
            aria-label='搜索开源项目'
            value={keyword}
            placeholder='搜项目名、AI 摘要、标签或技术栈'
            placeholderClass='gp-search-box__placeholder'
            confirmType='search'
            onInput={(e) => {
              const val = e.detail.value;
              setKeyword(val);
              if (!val.trim()) {
                setSubmittedKeyword('');
              }
            }}
            onConfirm={(e) => handleApplyKeyword(e.detail.value)}
          />
          {keyword.length > 0 && (
            <Button
              className='gp-discover-control gp-search-box__clear'
              aria-label='清空搜索词'
              onClick={() => handleApplyKeyword('')}
            >
              <Text>×</Text>
            </Button>
          )}
          <Button
            className='gp-discover-control gp-search-box__submit'
            hoverClass='gp-search-box__submit--active'
            onClick={() => handleApplyKeyword(keyword)}
          >
            <Text>搜索</Text>
          </Button>
        </View>

        {/* Hot Queries */}
        <View className='gp-hot-queries'>
          <Text className='gp-hot-queries__label'>试试</Text>
          <View className='gp-hot-queries__list'>
            {HOT_KEYWORDS.map((word) => {
              const active = submittedKeyword.toLowerCase() === word.toLowerCase();
              return (
                <Button
                  key={word}
                  className={`gp-discover-control gp-hot-tag ${active ? 'gp-hot-tag--active' : ''}`}
                  aria-pressed={active}
                  onClick={() => handleApplyKeyword(active ? '' : word)}
                >
                  <Text>{word}</Text>
                </Button>
              );
            })}
          </View>
        </View>

        {/* Category Filter */}
        <ScrollView scrollX enableFlex showScrollbar={false} className='gp-filter-strip'>
          <View className='gp-filter-strip__inner'>
            {CATEGORIES.map((cat) => (
              <Button
                key={cat.id}
                className={`gp-discover-control gp-filter-pill ${category === cat.id ? 'gp-filter-pill--active' : ''}`}
                aria-pressed={category === cat.id}
                onClick={() => setCategory(cat.id)}
              >
                <Text>{cat.label}</Text>
              </Button>
            ))}
          </View>
        </ScrollView>

        {/* Language Filter */}
        <ScrollView scrollX enableFlex showScrollbar={false} className='gp-filter-strip gp-filter-strip--lang'>
          <View className='gp-filter-strip__inner'>
            <Button
              className={`gp-discover-control gp-lang-pill ${language === '' ? 'gp-lang-pill--active' : ''}`}
              aria-pressed={!language}
              onClick={() => setLanguage('')}
            >
              <Text>全部语言</Text>
            </Button>
            {languages.map((lang) => (
              <Button
                key={lang}
                className={`gp-discover-control gp-lang-pill ${language === lang ? 'gp-lang-pill--active' : ''}`}
                aria-pressed={language === lang}
                onClick={() => setLanguage(language === lang ? '' : lang)}
              >
                <Text>{lang}</Text>
              </Button>
            ))}
          </View>
        </ScrollView>

        {/* Result Header */}
        <View className='gp-discover__meta'>
          <Text className='gp-discover__count gp-tabular' aria-live='polite'>
            {loading ? '正在检索…' : error && !error.append ? '检索失败' : `找到 ${total} 个项目`}
          </Text>
          {hasActiveFilter && (
            <Button
              className='gp-discover-control gp-discover__reset'
              onClick={handleResetFilters}
            >
              <Text>清空筛选</Text>
            </Button>
          )}
        </View>

        {/* Results */}
        {loading ? (
          <SkeletonCard count={3} />
        ) : error && !error.append ? (
          <StateView
            variant='error'
            title='检索暂时不可用'
            description={error.message}
            actionText='重新检索'
            onAction={() => runSearch(1, false)}
          />
        ) : items.length === 0 ? (
          <StateView
            variant='empty'
            title={hasActiveFilter ? '没有找到匹配的开源项目' : '暂无收录项目'}
            description={hasActiveFilter ? '试试更短的关键词，或清空分类与语言筛选。' : '新项目发布后会显示在这里。'}
            actionText={hasActiveFilter ? '清空筛选' : undefined}
            onAction={handleResetFilters}
          />
        ) : (
          <View className='gp-discover-results'>
            {items.map((repo) => (
              <RepoCard
                key={repo._id}
                repo={repo}
                periodLabel='热榜'
                bookmarked={bookmarkedSet.has(repo._id)}
                onSelect={handleOpenDetail}
                onToggleBookmark={handleToggleBookmark}
              />
            ))}

            {error?.append ? (
              <StateView
                variant='error'
                title='更多项目加载失败'
                description={error.message}
                actionText='重试加载更多'
                onAction={() => runSearch(page + 1, true)}
              />
            ) : hasMore ? (
              <Button
                className='gp-discover-control gp-load-more'
                hoverClass='gp-load-more--active'
                disabled={loadingMore}
                onClick={() => runSearch(page + 1, true)}
              >
                <Text>{loadingMore ? '正在加载更多…' : '加载更多收录项目'}</Text>
              </Button>
            ) : (
              <View className='gp-discover__end'>
                <Text>— 已显示全部匹配结果 —</Text>
              </View>
            )}
          </View>
        )}
      </View>
    </View>
  );
}
