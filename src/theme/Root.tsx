import type {ReactNode} from 'react';
import AiChatWidget from '@site/src/components/AiChatWidget';

export default function Root({children}: {children: ReactNode}): ReactNode {
  return (
    <>
      {children}
      <AiChatWidget />
    </>
  );
}
