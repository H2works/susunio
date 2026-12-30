import {useEffect, useRef, useState, type FormEvent, type ReactNode} from 'react';
import Link from '@docusaurus/Link';
import useDocusaurusContext from '@docusaurus/useDocusaurusContext';
import rawSiteData from '@site/.kuroco/site-data.json';
import type {KurocoSiteData} from '@site/src/types/kuroco';
import SimpleMarkdown from './SimpleMarkdown';
import styles from './styles.module.css';

const siteData = rawSiteData as unknown as KurocoSiteData;

interface ReferencedItem {
  subject?: string;
  slug?: string;
  contents_type_nm?: string;
  vector_distance?: number;
}

interface ChatMessage {
  role: 'user' | 'assistant';
  text: string;
  references?: ReferencedItem[];
  isError?: boolean;
}

export function openAiChat(initialQuery?: string): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(
    new CustomEvent('susunio:open-ai-chat', {detail: {query: initialQuery || ''}}),
  );
}

export default function AiChatWidget(): ReactNode {
  const {i18n} = useDocusaurusContext();
  const locale = i18n.currentLocale || siteData.defaultLocale;
  const kurocoLang = siteData.kurocoLangByLocale?.[locale] || locale;
  const isEn = locale !== 'ja';
  const localeData =
    siteData.localesData[locale] || siteData.localesData[siteData.defaultLocale];
  const routeBySlug = localeData?.articleRouteBySlug || {};

  const [isOpen, setIsOpen] = useState(false);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const listEndRef = useRef<HTMLDivElement | null>(null);

  const sendQuestion = async (question: string) => {
    const trimmed = question.trim();
    if (!trimmed || loading) return;

    setMessages((prev) => [...prev, {role: 'user', text: trimmed}]);
    setInput('');
    setLoading(true);

    try {
      const url = `${siteData.apiBase}/rcms-api/${siteData.aiApiId}/chat?_lang=${encodeURIComponent(kurocoLang)}`;
      const res = await fetch(url, {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({text: trimmed}),
      });

      if (res.status === 429) {
        setMessages((prev) => [
          ...prev,
          {
            role: 'assistant',
            text: isEn
              ? 'Too many requests. Please wait a moment and try again.'
              : 'リクエスト回数の上限に達しました。少し時間をおいてからお試しください。',
            isError: true,
          },
        ]);
        return;
      }

      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }

      const data = (await res.json()) as {
        reply?: string;
        referenced_list?: ReferencedItem[];
      };

      const refs = (data.referenced_list || []).filter(
        (r) => r.slug && (r.vector_distance == null || r.vector_distance <= 0.68),
      );

      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          text:
            data.reply ||
            (isEn
              ? 'I could not find a matching answer in the help articles.'
              : '該当する回答が見つかりませんでした。別の表現でお試しください。'),
          references: refs,
        },
      ]);
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          text: isEn
            ? 'An error occurred while contacting the AI assistant.'
            : 'AIアシスタントへの接続中にエラーが発生しました。',
          isError: true,
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const handler = (ev: Event) => {
      const customEv = ev as CustomEvent<{query?: string}>;
      setIsOpen(true);
      const q = customEv.detail?.query?.trim();
      if (q) {
        void sendQuestion(q);
      }
    };
    window.addEventListener('susunio:open-ai-chat', handler);
    return () => window.removeEventListener('susunio:open-ai-chat', handler);
  });

  useEffect(() => {
    listEndRef.current?.scrollIntoView({behavior: 'smooth'});
  }, [messages, loading, isOpen]);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    void sendQuestion(input);
  };

  return (
    <div className={styles.wrapper}>
      {isOpen && (
        <section
          className={styles.panel}
          aria-label={isEn ? 'AI Help Assistant' : 'AIヘルプアシスタント'}>
          <header className={styles.header}>
            <div>
              <div className={styles.title}>
                {isEn ? 'AI Assistant' : 'AIアシスタント'}
              </div>
              <div className={styles.subtitle}>
                {isEn
                  ? 'Ask questions about our help articles'
                  : 'ヘルプ記事の内容をもとに回答します'}
              </div>
            </div>
            <button
              type="button"
              className={styles.closeBtn}
              onClick={() => setIsOpen(false)}
              aria-label={isEn ? 'Close chat' : 'チャットを閉じる'}>
              ×
            </button>
          </header>

          <div className={styles.messages}>
            {messages.length === 0 && (
              <div className={styles.empty}>
                {isEn
                  ? 'Example: "What are the pricing and payment options?"'
                  : '例：「料金や支払い方法を教えてください」'}
              </div>
            )}
            {messages.map((msg, idx) => (
              <div
                key={idx}
                className={
                  msg.role === 'user'
                    ? styles.userMsg
                    : msg.isError
                      ? styles.errorMsg
                      : styles.assistantMsg
                }>
                {msg.role === 'assistant' && !msg.isError ? (
                  <SimpleMarkdown
                    text={msg.text}
                    onNavigate={() => setIsOpen(false)}
                  />
                ) : (
                  <div className={styles.msgText}>{msg.text}</div>
                )}
                {msg.references && msg.references.length > 0 && (
                  <div className={styles.refs}>
                    <div className={styles.refsLabel}>
                      {isEn ? 'Related articles:' : '参照した記事：'}
                    </div>
                    <ul className={styles.refsList}>
                      {msg.references.map((ref, rIdx) => {
                        const slug = ref.slug || '';
                        const target = routeBySlug[slug];
                        if (!target) {
                          return <li key={rIdx}>{ref.subject || slug}</li>;
                        }
                        return (
                          <li key={rIdx}>
                            <Link to={target} onClick={() => setIsOpen(false)}>
                              {ref.subject || slug}
                            </Link>
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                )}
              </div>
            ))}
            {loading && (
              <div className={styles.assistantMsg}>
                <span className={styles.typing}>
                  {isEn ? 'Thinking...' : '回答を作成しています...'}
                </span>
              </div>
            )}
            <div ref={listEndRef} />
          </div>

          <form onSubmit={handleSubmit} className={styles.form}>
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={
                isEn ? 'Type your question...' : '質問を入力してください...'
              }
              maxLength={500}
              className={styles.input}
              disabled={loading}
            />
            <button
              type="submit"
              className={styles.sendBtn}
              disabled={loading || !input.trim()}>
              {isEn ? 'Send' : '送信'}
            </button>
          </form>
        </section>
      )}

      <button
        type="button"
        className={styles.fab}
        onClick={() => setIsOpen((v) => !v)}
        aria-expanded={isOpen}
        aria-label={isEn ? 'Open AI assistant' : 'AIアシスタントを開く'}>
        {isOpen ? '×' : isEn ? 'Ask AI' : 'AIに質問'}
      </button>
    </div>
  );
}
