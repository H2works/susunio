import type {ReactNode} from 'react';
import styles from './styles.module.css';

interface Props {
  locale: string;
  originalUrl: string;
}

const MESSAGES: Record<string, {text: string; linkLabel: string}> = {
  en: {
    text: 'This article is not yet available in English. Showing the Japanese version below.',
    linkLabel: 'View original page',
  },
  ko: {
    text: '이 문서는 아직 한국어로 제공되지 않아 일본어 버전을 표시하고 있습니다.',
    linkLabel: '원본 페이지 보기',
  },
  'zh-Hans': {
    text: '本文暂未提供简体中文版本，当前显示日文原文。',
    linkLabel: '查看原文',
  },
  'zh-Hant': {
    text: '本文暫未提供繁體中文版本，目前顯示日文原文。',
    linkLabel: '查看原文',
  },
};

export default function TranslationNotice({locale, originalUrl}: Props): ReactNode {
  const msg = MESSAGES[locale] || MESSAGES.en;
  return (
    <div className={styles.notice} role="note">
      <span className={styles.icon} aria-hidden="true">
        🌐
      </span>
      <span>
        {msg.text}{' '}
        <a href={originalUrl} className={styles.link}>
          {msg.linkLabel}
        </a>
      </span>
    </div>
  );
}
