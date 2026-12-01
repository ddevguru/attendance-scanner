"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.ApiError = void 0;
exports.errorHandler = errorHandler;
const zod_1 = require("zod");
class ApiError extends Error {
    statusCode;
    errorCode;
    constructor(message, errorCode = "BAD_REQUEST", statusCode = 400) {
        super(message);
        this.statusCode = statusCode;
        this.errorCode = errorCode;
    }
}
exports.ApiError = ApiError;
function errorHandler(err, _req, res, _next) {
    if (err instanceof ApiError) {
        return res.status(err.statusCode).json({
            success: false,
            error_code: err.errorCode,
            message: err.message,
        });
    }
    if (err instanceof zod_1.ZodError) {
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
