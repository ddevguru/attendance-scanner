import { NextFunction, Request, Response } from "express";
import { ZodError } from "zod";

export class ApiError extends Error {
  statusCode: number;
  errorCode: string;

  constructor(message: string, errorCode = "BAD_REQUEST", statusCode = 400) {
    super(message);
    this.statusCode = statusCode;
    this.errorCode = errorCode;
  }
}

export function errorHandler(
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction
) {
  if (err instanceof ApiError) {
    return res.status(err.statusCode).json({
      success: false,
      error_code: err.errorCode,
      message: err.message,
    });
  }

  if (err instanceof ZodError) {
    return res.status(422).json({
      success: false,
      error_code: "VALIDATION_ERROR",
      message: "Request validation failed.",
      errors: err.flatten().fieldErrors,
    });
  }

  console.error("Unhandled server error:", err);
  return res.status(500).json({
    success: false,
    error_code: "INTERNAL_SERVER_ERROR",
    message: "An unexpected internal error occurred.",
  });
}

