import type { NextFunction, Request, Response } from 'express';
import type { ExportQueryInput } from '@finlo/shared';
import {
  changeUserPassword,
  consumeExportDownloadTicket,
  createExportDownloadTicket,
  deleteUserAccount,
  exportUserLedgerData,
  getUserProfile,
  listActiveSessions,
  revokeOtherSessions,
  revokeSessionById,
  setUserPassword,
  updateUserProfile,
} from './profile.service.js';

export async function getProfileController(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const profile = await getUserProfile(req.auth!.userId);
    res.status(200).json({ success: true, data: { profile } });
  } catch (err) {
    next(err);
  }
}

export async function updateProfileController(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const profile = await updateUserProfile(req.auth!.userId, req.body);
    res.status(200).json({ success: true, data: { profile } });
  } catch (err) {
    next(err);
  }
}

export async function changePasswordController(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const data = await changeUserPassword(req.auth!.userId, req.auth!.sessionId, req.body);
    res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

export async function setPasswordController(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const data = await setUserPassword(req.auth!.userId, req.body);
    res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

export async function listSessionsController(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const sessions = await listActiveSessions(req.auth!.userId, req.auth!.sessionId);
    res.status(200).json({ success: true, data: { sessions } });
  } catch (err) {
    next(err);
  }
}

export async function revokeSessionController(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const data = await revokeSessionById(req.auth!.userId, String(req.params.id));
    res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

export async function revokeOtherSessionsController(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const data = await revokeOtherSessions(req.auth!.userId, req.auth!.sessionId);
    res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

export async function deleteAccountController(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const data = await deleteUserAccount(req.auth!.userId, req.body);
    res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

export async function exportDataController(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const exported = await exportUserLedgerData(
      req.auth!.userId,
      req.query as unknown as ExportQueryInput
    );
    res.status(200).json({ success: true, data: exported });
  } catch (err) {
    next(err);
  }
}

export async function createExportTicketController(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const data = await createExportDownloadTicket(req.auth!.userId, req.body as ExportQueryInput);
    res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

export async function downloadExportFileController(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const file = await consumeExportDownloadTicket(String(req.params.ticket));
    res.setHeader('Content-Type', file.contentType);
    res.setHeader('Content-Disposition', `attachment; filename="${file.filename}"`);
    res.setHeader('Cache-Control', 'no-store');
    res.status(200).send(file.buffer);
  } catch (err) {
    next(err);
  }
}
