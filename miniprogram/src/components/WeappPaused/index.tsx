import { Button, Text, View } from '@tarojs/components';
import { copyTextWithToast } from '@/utils/format';
import { getNavMetrics } from '@/utils/navMetrics';
import { getPublicSiteUrl } from '@/utils/webLinks';
import './index.scss';

export default function WeappPaused() {
  const site = getPublicSiteUrl();
  const { headerTotalHeight } = getNavMetrics();

  return (
    <View className='gp-paused' style={{ paddingTop: `${headerTotalHeight + 32}px` }}>
      <Text className='gp-paused__brand'>GitPulse</Text>
      <Text className='gp-paused__title'>微信小程序端服务暂未开放</Text>
      <Text className='gp-paused__text'>可在浏览器阅读每日开源热榜，或将 RSS 地址添加到订阅阅读器。</Text>
      <Text className='gp-paused__url' userSelect>{site}</Text>
      <Button className='gp-paused__button' onClick={() => copyTextWithToast(site, '网页版地址已复制')}>
        复制网页版地址
      </Button>
      <Button className='gp-paused__button gp-paused__button--secondary'
        onClick={() => copyTextWithToast(`${site}rss.xml`, 'RSS 地址已复制')}
      >
        复制 RSS 订阅地址
      </Button>
    </View>
  );
}
