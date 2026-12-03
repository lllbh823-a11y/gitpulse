import { Button, View, Text } from '@tarojs/components';
import { isH5Env } from '@/utils/format';
import './index.scss';

interface StateViewProps {
  variant: 'empty' | 'error';
  title: string;
  description: string;
  actionText?: string;
  onAction?: () => void;
}

export default function StateView({
  variant,
  title,
  description,
  actionText,
  onAction,
}: StateViewProps) {
  return (
    <View className='gp-state'>
      <View className={`gp-state__badge gp-state__badge--${variant}`}>
        <Text className='gp-state__symbol gp-tabular'>
          {variant === 'error' ? '!' : '◎'}
        </Text>
      </View>
      <Text className='gp-state__title'>{title}</Text>
      <Text className='gp-state__desc'>{description}</Text>
      {actionText && onAction && (isH5Env() ? (
        <button className='gp-state__btn gp-state__btn-text' type='button' onClick={onAction}>
          {actionText}
        </button>
      ) : (
        <Button
          className='gp-state__btn'
          hoverClass='gp-state__btn--active'
          onClick={onAction}
        >
          <Text className='gp-state__btn-text'>{actionText}</Text>
        </Button>
      ))}
    </View>
  );
}
