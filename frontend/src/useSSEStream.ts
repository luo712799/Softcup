/**
 * Shared SSE streaming hook
 * Eliminates duplicated SSE reader logic between Chat.tsx and Tutoring.tsx
 */

import { useState, useCallback, useRef } from 'react';
import { message } from 'antd';

export interface SSEMessage {
  role: 'user' | 'assistant';
  content: string;
}

interface UseSSEStreamOptions {
  onError?: (err: Error) => void;
  onComplete?: () => void;
  /** Called for SSE events not handled internally (profile_update, etc.) */
  onEvent?: (event: { type: string; content?: string; message?: string }) => void;
}

export function useSSEStream(options?: UseSSEStreamOptions) {
  const [messages, setMessages] = useState<SSEMessage[]>([]);
  const [sending, setSending] = useState(false);
  const abortRef = useRef<AbortController | null>(null);

  /** Append user message + assistant placeholder in a single atomic update */
  const appendUserMessage = useCallback((content: string) => {
    setMessages((prev) => [
      ...prev,
      { role: 'user', content },
      { role: 'assistant', content: '' },
    ]);
  }, []);

  /** Stream a response from the given endpoint */
  const streamResponse = useCallback(
    async (url: string, body: Record<string, unknown>) => {
      setSending(true);
      const controller = new AbortController();
      abortRef.current = controller;

      try {
        const token = localStorage.getItem('token');
        const response = await fetch(url, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify(body),
          signal: controller.signal,
        });

        if (!response.ok) {
          const errData = await response.json().catch(() => ({}));
          throw new Error(errData.detail || `请求失败 (${response.status})`);
        }

        const reader = response.body?.getReader();
        const decoder = new TextDecoder();
        if (!reader) throw new Error('Response body is not readable');

        let buffer = '';
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;

          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split('\n');
          buffer = lines.pop() || '';

          for (const line of lines) {
            if (line.startsWith('data: ')) {
              try {
                const event = JSON.parse(line.slice(6));
                handleSSEEvent(event);
              } catch {
                /* skip invalid JSON chunks */
              }
            }
          }
        }

        options?.onComplete?.();
      } catch (err: any) {
        if (err.name === 'AbortError') return;
        const msg = err.message || '未知错误';
        message.error(`请求失败: ${msg}`);
        setMessages((prev) => prev.filter((m) => m.content !== ''));
        options?.onError?.(err);
      } finally {
        setSending(false);
        abortRef.current = null;
      }
    },
    [options],
  );

  /** Handle individual SSE events — immutable state update */
  const handleSSEEvent = useCallback((event: { type: string; content?: string; message?: string }) => {
    switch (event.type) {
      case 'chunk':
        if (event.content) {
          setMessages((prev) => {
            const updated = [...prev];
            const lastIdx = updated.length - 1;
            if (updated[lastIdx] && updated[lastIdx].role === 'assistant') {
              updated[lastIdx] = {
                ...updated[lastIdx],
                content: updated[lastIdx].content + event.content,
              };
            }
            return updated;
          });
        }
        break;
      case 'warning':
        message.warning(event.message || '');
        break;
      case 'error':
        message.error(event.message || '');
        break;
      case 'done':
        break;
      default:
        // Forward unhandled events to caller
        options?.onEvent?.(event);
        break;
    }
  }, []);

  const cancel = useCallback(() => {
    abortRef.current?.abort();
  }, []);

  const clearMessages = useCallback(() => {
    setMessages([]);
  }, []);

  return {
    messages,
    setMessages,
    sending,
    appendUserMessage,
    streamResponse,
    cancel,
    clearMessages,
  };
}
