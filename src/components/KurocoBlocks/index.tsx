import type {ReactNode} from 'react';
import CodeBlock from '@theme/CodeBlock';
import type {KurocoBlock, KurocoImageValue} from '@site/src/types/kuroco';
import styles from './styles.module.css';

interface Props {
  blocks: KurocoBlock[];
}

function renderTable(raw: unknown): ReactNode {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const tableObj = raw as Record<string, Record<string, string>>;
  const rowKeys = Object.keys(tableObj)
    .map((k) => Number(k))
    .filter((n) => Number.isFinite(n))
    .sort((a, b) => a - b);

  if (rowKeys.length === 0) return null;

  const toCells = (rowKey: number): string[] => {
    const row = tableObj[String(rowKey)] || {};
    const colKeys = Object.keys(row)
      .map((k) => Number(k))
      .filter((n) => Number.isFinite(n))
      .sort((a, b) => a - b);
    return colKeys.map((ck) => String(row[String(ck)] ?? ''));
  };

  const [headerKey, ...bodyKeys] = rowKeys;
  const headerCells = toCells(headerKey);

  return (
    <div className={styles.tableWrapper}>
      <table className={styles.table}>
        <thead>
          <tr>
            {headerCells.map((cell, idx) => (
              <th key={idx} dangerouslySetInnerHTML={{__html: cell}} />
            ))}
          </tr>
        </thead>
        {bodyKeys.length > 0 && (
          <tbody>
            {bodyKeys.map((rk) => (
              <tr key={rk}>
                {toCells(rk).map((cell, idx) => (
                  <td key={idx} dangerouslySetInnerHTML={{__html: cell}} />
                ))}
              </tr>
            ))}
          </tbody>
        )}
      </table>
    </div>
  );
}

function renderBlock(block: KurocoBlock, index: number): ReactNode {
  switch (block.type) {
    case 'heading': {
      const text = String(block.value ?? '').trim();
      if (!text) return null;
      return (
        <h2 key={index} className={styles.heading}>
          {text}
        </h2>
      );
    }

    case 'body': {
      const html = String(block.value ?? '');
      if (!html) return null;
      return (
        <div
          key={index}
          className={styles.body}
          dangerouslySetInnerHTML={{__html: html}}
        />
      );
    }

    case 'image': {
      const img = (block.value || {}) as KurocoImageValue;
      if (!img.url) return null;
      return (
        <figure key={index} className={styles.figure}>
          <img
            src={img.url}
            alt={img.desc || ''}
            loading="lazy"
            className={styles.image}
          />
          {img.desc && <figcaption className={styles.caption}>{img.desc}</figcaption>}
        </figure>
      );
    }

    case 'callout': {
      const html = String(block.value ?? '');
      if (!html) return null;
      return (
        <aside key={index} className={styles.callout} role="note">
          <div className={styles.calloutIcon} aria-hidden="true">
            ℹ️
          </div>
          <div
            className={styles.calloutBody}
            dangerouslySetInnerHTML={{__html: html}}
          />
        </aside>
      );
    }

    case 'code': {
      const code = String(block.value ?? '');
      if (!code) return null;
      return (
        <div key={index} className={styles.codeWrapper}>
          <CodeBlock>{code}</CodeBlock>
        </div>
      );
    }

    case 'table':
      return <div key={index}>{renderTable(block.value)}</div>;

    case 'embed': {
      const html = String(block.value ?? '');
      if (!html) return null;
      return (
        <div
          key={index}
          className={styles.embed}
          dangerouslySetInnerHTML={{__html: html}}
        />
      );
    }

    default:
      return null;
  }
}

export default function KurocoBlocks({blocks}: Props): ReactNode {
  if (!Array.isArray(blocks) || blocks.length === 0) return null;
  return (
    <div className={styles.container}>
      {blocks.map((block, index) => renderBlock(block, index))}
    </div>
  );
}
