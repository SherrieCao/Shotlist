/** Stream an async iterable of JSON events to a response as Server-Sent Events. */

import type { Response } from 'express';

export async function streamSse(res: Response, events: AsyncIterable<unknown>): Promise<void> {
  res.writeHead(200, {
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache, no-transform',
    Connection: 'keep-alive',
  });
  res.flushHeaders?.();
  try {
    for await (const event of events) {
      res.write(`data: ${JSON.stringify(event)}\n\n`);
    }
  } catch (err) {
    // Headers are already sent — surface the error in-stream rather than hang.
    res.write(`data: ${JSON.stringify({ type: 'error', message: (err as Error).message })}\n\n`);
  }
  res.write('event: end\ndata: {}\n\n');
  res.end();
}
