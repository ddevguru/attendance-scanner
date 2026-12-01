import { NextFunction, Request, Response } from "express";
import jwt from "jsonwebtoken";
import { pool } from "../config/db";
import { env } from "../config/env";

export interface AuthenticatedUser {
  id: string;
  full_name: string;
  email: string;
  phone: string;
  role: string;
  is_active: boolean;
  email_verified: boolean;
  created_at: string;
  updated_at: string;
}

declare global {
  namespace Express {
    interface Request {
      currentUser?: AuthenticatedUser;
    }
  }
}

function extractAccessToken(req: Request): string | null {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith("Bearer ")) {
    return authHeader.slice(7).trim();
  }
  if (req.cookies?.access_token_cookie) {
    return req.cookies.access_token_cookie;
  }
  return null;
}

export async function authRequired(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const token = extractAccessToken(req);
    if (!token) {
      return res.status(401).json({
        success: false,
        error_code: "UNAUTHORIZED",
        message: "Authentication token is required.",
      });
    }

    const decoded = jwt.verify(token, env.jwtAccessSecret) as { sub: string };
    const result = await pool.query(
      `SELECT id, full_name, email, phone, role, is_active, email_verified, created_at, updated_at
       FROM users WHERE id = $1 LIMIT 1`,
      [decoded.sub]
    );

    if (result.rows.length === 0) {
      return res.status(401).json({
        success: false,
        error_code: "USER_NOT_FOUND",
        message: "Authenticated user account no longer exists.",
      });
    }

    const user = result.rows[0] as AuthenticatedUser;
    if (!user.is_active) {
      return res.status(403).json({
        success: false,
        error_code: "ACCOUNT_INACTIVE",
        message: "Your account has been deactivated. Contact an administrator.",
      });
    }

    req.currentUser = user;
    return next();
  } catch {
    return res.status(401).json({
      success: false,
      error_code: "INVALID_TOKEN",
      message: "Access token is invalid or expired.",
    });
  }
}

export function rolesRequired(...allowedRoles: string[]) {
  return async (req: Request, res: Response, next: NextFunction) => {
    await authRequired(req, res, async () => {
      if (!req.currentUser || !allowedRoles.includes(req.currentUser.role)) {
        return res.status(403).json({
          success: false,
          error_code: "FORBIDDEN",
          message: "You do not have permission to perform this action.",
        });
      }
      return next();
    });
  };
}

