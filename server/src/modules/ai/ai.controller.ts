import type { NextFunction, Request, Response } from 'express';
import {
  cancelAiDraft,
  confirmAiDraft,
  getMonthlySavingInsights,
  processAiChat,
} from './ai.service.js';
import { transcribeAudioWithGroqWhisper } from './llm.router.js';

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
