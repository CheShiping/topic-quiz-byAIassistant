import type { NextFunction, Request, Response } from "express";
import { ACCESS_CODE } from "../config";

/** 可选访问码门禁：.env 里 ACCESS_CODE 留空则不启用。 */
export function accessGuard(req: Request, res: Response, next: NextFunction): void {
  if (!ACCESS_CODE) {
    next();
    return;
  }
  const provided = String(req.header("x-access-code") ?? req.query.accessCode ?? "");
  if (provided === ACCESS_CODE) {
    next();
    return;
  }
  res.status(401).json({ error: "需要访问码", hint: "在设置里填写访问码后重试" });
}
