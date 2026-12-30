import {Fragment, type ReactNode} from 'react';
import Link from '@docusaurus/Link';
import styles from './styles.module.css';

function isSafeUrl(raw: string): boolean {
  const url = raw.trim();
  return (
    url.startsWith('https://') ||
    url.startsWith('http://') ||
    (url.startsWith('/') && !url.startsWith('//'))
  );
}

/**
 * Parses inline Markdown (code, bold, italic, safe links) into React nodes
 * without ever using dangerouslySetInnerHTML.
 */
function renderInline(text: string, onNavigate?: () => void): ReactNode[] {
  const nodes: ReactNode[] = [];
  const pattern =
    /(`[^`\n]+`|\*\*[^*\n]+?\*\*|__[^_\n]+?__|\[[^\]\n]+\]\([^)\s]+\)|\*[^*\n]+?\*)/g;
  let lastIndex = 0;
  let key = 0;
  let match: RegExpExecArray | null;

  while ((match = pattern.exec(text)) !== null) {
    if (match.index > lastIndex) {
      nodes.push(text.slice(lastIndex, match.index));
    }
    const token = match[0];

    if (token.startsWith('`') && token.endsWith('`')) {
      nodes.push(
        <code key={key++} className={styles.mdCode}>
          {token.slice(1, -1)}
        </code>,
      );
    } else if (
      (token.startsWith('**') && token.endsWith('**')) ||
      (token.startsWith('__') && token.endsWith('__'))
    ) {
      nodes.push(
        <strong key={key++}>
          {renderInline(token.slice(2, -2), onNavigate)}
        </strong>,
      );
    } else if (token.startsWith('[') && token.includes('](')) {
      const splitIdx = token.indexOf('](');
      const label = token.slice(1, splitIdx);
      const href = token.slice(splitIdx + 2, -1);
      if (isSafeUrl(href)) {
        if (href.startsWith('/')) {
          nodes.push(
            <Link key={key++} to={href} onClick={onNavigate}>
              {renderInline(label, onNavigate)}
            </Link>,
          );
        } else {
          nodes.push(
            <a
              key={key++}
              href={href}
              target="_blank"
              rel="noopener noreferrer">
              {renderInline(label, onNavigate)}
            </a>,
          );
        }
      } else {
        nodes.push(label);
      }
    } else if (token.startsWith('*') && token.endsWith('*')) {
      nodes.push(
        <em key={key++}>{renderInline(token.slice(1, -1), onNavigate)}</em>,
      );
    } else {
      nodes.push(token);
    }

    lastIndex = pattern.lastIndex;
  }

  if (lastIndex < text.length) {
    nodes.push(text.slice(lastIndex));
  }
  return nodes;
}

function splitTableRow(line: string): string[] {
  const trimmed = line.trim().replace(/^\|/, '').replace(/\|$/, '');
  return trimmed.split('|').map((cell) => cell.trim());
}

function isTableSeparator(line: string): boolean {
  const trimmed = line.trim();
  if (!trimmed.includes('|') || !trimmed.includes('-')) return false;
  return /^\|?[\s:-]+(\|[\s:-]+)+\|?$/.test(trimmed);
}

interface ListMarker {
  indent: number;
  ordered: boolean;
  start: number;
  content: string;
}

function parseListMarker(line: string): ListMarker | null {
  const expanded = line.replace(/\t/g, '  ');
  const ulMatch = expanded.match(/^(\s*)[-*]\s+(.+)$/);
  if (ulMatch) {
    return {
      indent: ulMatch[1].length,
      ordered: false,
      start: 1,
      content: ulMatch[2],
    };
  }
  const olMatch = expanded.match(/^(\s*)(\d+)\.\s+(.+)$/);
  if (olMatch) {
    return {
      indent: olMatch[1].length,
      ordered: true,
      start: Number(olMatch[2]),
      content: olMatch[3],
    };
  }
  return null;
}

function getIndent(line: string): number {
  const expanded = line.replace(/\t/g, '  ');
  const m = expanded.match(/^(\s*)/);
  return m ? m[1].length : 0;
}

function isBlockStarter(lines: string[], idx: number): boolean {
  const cur = lines[idx].trim();
  if (!cur) return true;
  if (cur.startsWith('```')) return true;
  if (/^#{1,4}\s+/.test(cur)) return true;
  if (cur.startsWith('>')) return true;
  if (parseListMarker(lines[idx]) !== null) return true;
  if (
    cur.includes('|') &&
    idx + 1 < lines.length &&
    isTableSeparator(lines[idx + 1])
  ) {
    return true;
  }
  return false;
}

interface ListItemNode {
  lines: string[];
  children: ListNode[];
}

interface ListNode {
  ordered: boolean;
  start: number;
  items: ListItemNode[];
}

function parseList(
  lines: string[],
  startIdx: number,
  baseIndent: number,
): {node: ListNode; nextIdx: number} {
  const first = parseListMarker(lines[startIdx])!;
  const node: ListNode = {
    ordered: first.ordered,
    start: first.start,
    items: [],
  };
  let i = startIdx;

  while (i < lines.length) {
    // Allow blank lines between loose list items if the next non-blank line
    // continues this list (same-level same-type marker or indented child/text).
    let j = i;
    while (j < lines.length && !lines[j].trim()) j++;
    if (j >= lines.length) {
      i = j;
      break;
    }

    const marker = parseListMarker(lines[j]);
    if (
      marker &&
      marker.indent === baseIndent &&
      marker.ordered === node.ordered
    ) {
      node.items.push({lines: [marker.content], children: []});
      i = j + 1;
      continue;
    }

    // Check if the non-blank line belongs inside the current (last) item.
    const curItem = node.items[node.items.length - 1];
    if (curItem && marker && marker.indent > baseIndent) {
      const nested = parseList(lines, j, marker.indent);
      curItem.children.push(nested.node);
      i = nested.nextIdx;
      continue;
    }

    if (
      curItem &&
      !marker &&
      getIndent(lines[j]) > baseIndent &&
      !/^#{1,4}\s+/.test(lines[j].trim()) &&
      !lines[j].trim().startsWith('```')
    ) {
      curItem.lines.push(lines[j].trim());
      i = j + 1;
      continue;
    }

    // Otherwise the list ends right before line i (preserving blank-line advance).
    break;
  }

  return {node, nextIdx: i};
}

function renderList(
  list: ListNode,
  keyPrefix: string,
  onNavigate?: () => void,
): ReactNode {
  const items = list.items.map((item, idx) => (
    <li key={idx}>
      {item.lines.map((l, li) => (
        <Fragment key={li}>
          {li > 0 && <br />}
          {renderInline(l, onNavigate)}
        </Fragment>
      ))}
      {item.children.map((child, ci) =>
        renderList(child, `${keyPrefix}-${idx}-${ci}`, onNavigate),
      )}
    </li>
  ));

  if (list.ordered) {
    return (
      <ol
        key={keyPrefix}
        start={list.start !== 1 ? list.start : undefined}
        className={styles.mdList}>
        {items}
      </ol>
    );
  }
  return (
    <ul key={keyPrefix} className={styles.mdList}>
      {items}
    </ul>
  );
}

interface SimpleMarkdownProps {
  text: string;
  onNavigate?: () => void;
}

export default function SimpleMarkdown({
  text,
  onNavigate,
}: SimpleMarkdownProps): ReactNode {
  const lines = text.replace(/\r\n?/g, '\n').split('\n');
  const blocks: ReactNode[] = [];
  let i = 0;
  let key = 0;

  while (i < lines.length) {
    const line = lines[i];
    const trimmed = line.trim();

    if (!trimmed) {
      i++;
      continue;
    }

    // Fenced code block
    if (trimmed.startsWith('```')) {
      const codeLines: string[] = [];
      i++;
      while (i < lines.length && !lines[i].trim().startsWith('```')) {
        codeLines.push(lines[i]);
        i++;
      }
      if (i < lines.length) i++;
      blocks.push(
        <pre key={key++} className={styles.mdPre}>
          <code>{codeLines.join('\n')}</code>
        </pre>,
      );
      continue;
    }

    // Heading (# .. ####)
    const headingMatch = trimmed.match(/^(#{1,4})\s+(.+)$/);
    if (headingMatch) {
      const level = headingMatch[1].length;
      blocks.push(
        <div
          key={key++}
          className={level <= 2 ? styles.mdHeading : styles.mdSubHeading}>
          {renderInline(headingMatch[2], onNavigate)}
        </div>,
      );
      i++;
      continue;
    }

    // Markdown table
    if (
      trimmed.includes('|') &&
      i + 1 < lines.length &&
      isTableSeparator(lines[i + 1])
    ) {
      const headers = splitTableRow(line);
      i += 2;
      const rows: string[][] = [];
      while (i < lines.length && lines[i].trim().includes('|')) {
        rows.push(splitTableRow(lines[i]));
        i++;
      }
      blocks.push(
        <div key={key++} className={styles.mdTableWrap}>
          <table className={styles.mdTable}>
            <thead>
              <tr>
                {headers.map((h, hi) => (
                  <th key={hi}>{renderInline(h, onNavigate)}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((r, ri) => (
                <tr key={ri}>
                  {headers.map((_, ci) => (
                    <td key={ci}>{renderInline(r[ci] ?? '', onNavigate)}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>,
      );
      continue;
    }

    // Nested / loose ordered or unordered list
    const listMarker = parseListMarker(line);
    if (listMarker) {
      const {node, nextIdx} = parseList(lines, i, listMarker.indent);
      blocks.push(renderList(node, `list-${key++}`, onNavigate));
      i = nextIdx;
      continue;
    }

    // Blockquote (> ...)
    if (trimmed.startsWith('>')) {
      const quoteLines: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith('>')) {
        quoteLines.push(lines[i].trim().replace(/^>\s?/, ''));
        i++;
      }
      blocks.push(
        <blockquote key={key++} className={styles.mdQuote}>
          {quoteLines.map((ql, idx) => (
            <Fragment key={idx}>
              {idx > 0 && <br />}
              {renderInline(ql, onNavigate)}
            </Fragment>
          ))}
        </blockquote>,
      );
      continue;
    }

    // Paragraph (collect until blank line or block starter)
    const paraLines: string[] = [];
    while (i < lines.length && !isBlockStarter(lines, i)) {
      paraLines.push(lines[i].trim());
      i++;
    }
    blocks.push(
      <p key={key++} className={styles.mdPara}>
        {paraLines.map((pl, idx) => (
          <Fragment key={idx}>
            {idx > 0 && <br />}
            {renderInline(pl, onNavigate)}
          </Fragment>
        ))}
      </p>,
    );
  }

  return <div className={styles.mdRoot}>{blocks}</div>;
}
