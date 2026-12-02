export class AppError extends Error {
  constructor(status, message, code, extra = {}) {
    super(message);
    this.status = status;
    this.code = code;
    this.extra = extra;
  }
}

export const badRequest = (msg, code = 'BAD_REQUEST', extra) => new AppError(400, msg, code, extra);
export const unauthorized = (msg = 'Please sign in', code = 'UNAUTHORIZED') => new AppError(401, msg, code);
export const forbidden = (msg = 'You do not have permission to do that', code = 'FORBIDDEN') => new AppError(403, msg, code);
export const notFound = (msg = 'Not found') => new AppError(404, msg, 'NOT_FOUND');
export const conflict = (msg, code = 'CONFLICT', extra) => new AppError(409, msg, code, extra);
export const validation = (fields, msg = 'Please check the highlighted fields') => new AppError(422, msg, 'VALIDATION', { fields });

/** Wraps an async route handler so rejected promises reach the error middleware. */
export const ah = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
