import type { NextFunction, Request, Response } from 'express';
import {
  cancelAiDraft,
  confirmAiDraft,
  getMonthlySavingInsights,
  processAiChat,
} from './ai.service.js';
import { transcribeAudioBufferWithGroqWhisper, transcribeAudioWithGroqWhisper } from './llm.router.js';

export async function aiChatController(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const data = await processAiChat(req.auth!.userId, req.body);
    res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

export async function aiTranscribeController(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const data = await transcribeAudioWithGroqWhisper(req.body.audioBase64, req.body.mimeType);
    res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

function extractMultipartFile(
  rawBody: Buffer,
  contentType: string
): { buffer: Buffer; filename: string; mimeType: string } | null {
  const boundaryMatch = contentType.match(/boundary=(?:"([^"]+)"|([^;\s]+))/i);
  if (!boundaryMatch) {
    return null;
  }
  const boundary = boundaryMatch[1] ?? boundaryMatch[2];
  if (!boundary) {
    return null;
  }

  const delimiter = Buffer.from(`--${boundary}`);
  const headerEndMarker = Buffer.from('\r\n\r\n');

  let pos = rawBody.indexOf(delimiter);
  while (pos !== -1) {
    const partStart = pos + delimiter.length;
    if (rawBody.subarray(partStart, partStart + 2).toString('utf8') === '--') {
      break;
    }

    const nextPos = rawBody.indexOf(delimiter, partStart);
    if (nextPos === -1) {
      break;
    }

    const headerEnd = rawBody.indexOf(headerEndMarker, partStart);
    if (headerEnd !== -1 && headerEnd < nextPos) {
      const headersText = rawBody.subarray(partStart, headerEnd).toString('utf8');
      if (/filename="/i.test(headersText)) {
        const filenameMatch = headersText.match(/filename="([^"]+)"/i);
        const typeMatch = headersText.match(/content-type:\s*([^\r\n;]+)/i);
        // Strip trailing \r\n before the next boundary delimiter
        let contentEnd = nextPos;
        if (
          contentEnd >= 2 &&
          rawBody[contentEnd - 2] === 0x0d &&
          rawBody[contentEnd - 1] === 0x0a
        ) {
          contentEnd -= 2;
        }
        return {
          buffer: rawBody.subarray(headerEnd + 4, contentEnd),
          filename: filenameMatch?.[1] ?? 'voice.m4a',
          mimeType: (typeMatch?.[1] ?? 'audio/m4a').trim().toLowerCase(),
        };
      }
    }

    pos = nextPos;
  }

  return null;
}

export async function aiTranscribeFileController(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const rawBody = req.body;
    const contentType = req.get('content-type') ?? '';
    if (!Buffer.isBuffer(rawBody) || rawBody.byteLength === 0) {
      res.status(400).json({
        success: false,
        error: { code: 'VALIDATION_ERROR', message: 'No audio file received.' },
      });
      return;
    }

    const extracted = contentType.includes('multipart/form-data')
      ? extractMultipartFile(rawBody, contentType)
      : {
          buffer: rawBody,
          filename: 'voice.m4a',
          mimeType: contentType.split(';')[0]?.trim() || 'audio/m4a',
        };

    if (!extracted || extracted.buffer.byteLength === 0) {
      res.status(400).json({
        success: false,
        error: { code: 'VALIDATION_ERROR', message: 'Audio file is empty.' },
      });
      return;
    }

    const data = await transcribeAudioBufferWithGroqWhisper(
      extracted.buffer,
      extracted.mimeType,
      extracted.filename
    );
    res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

export async function aiInsightsController(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const data = await getMonthlySavingInsights(req.auth!.userId);
    res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

export async function confirmDraftController(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const data = await confirmAiDraft(req.auth!.userId, String(req.params.id));
    res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

export async function cancelDraftController(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const data = await cancelAiDraft(req.auth!.userId, String(req.params.id));
    res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}
