const isWeb = process.env.TARO_ENV === 'h5';
const showTabs = isWeb || process.env.TARO_APP_WEAPP_ENABLED === 'true';

export default defineAppConfig({
  pages: [
    'pages/today/index',
    'pages/discover/index',
    'pages/mine/index',
    'pages/detail/index',
  ],
  window: {
    backgroundTextStyle: 'dark',
    navigationBarBackgroundColor: '#F7F6F2',
    navigationBarTitleText: 'GitPulse',
    navigationBarTextStyle: 'black',
    navigationStyle: 'custom',
    backgroundColor: '#F7F6F2',
  },
  tabBar: showTabs ? {
    color: '#767F88',
    selectedColor: '#0F9D58',
    backgroundColor: '#FFFFFF',
    borderStyle: 'white',
    list: [
      {
        pagePath: 'pages/today/index',
        text: '今日',
        ...(!isWeb && { iconPath: 'assets/tab/today.png', selectedIconPath: 'assets/tab/today-active.png' }),
      },
      {
        pagePath: 'pages/discover/index',
        text: '发现',
        ...(!isWeb && { iconPath: 'assets/tab/discover.png', selectedIconPath: 'assets/tab/discover-active.png' }),
      },
      {
        pagePath: 'pages/mine/index',
        text: isWeb ? '收藏与订阅' : '我的',
        ...(!isWeb && { iconPath: 'assets/tab/mine.png', selectedIconPath: 'assets/tab/mine-active.png' }),
      },
    ],
  } : undefined,
  style: 'v2',
  lazyCodeLoading: 'requiredComponents',
  sitemapLocation: 'sitemap.json',
});
