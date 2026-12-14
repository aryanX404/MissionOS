// Runs for any route that didn't match.
export const notFound = (req, res) => {
  res.status(404).json({ message: `Route not found: ${req.originalUrl}` });
};

// Central error handler: every controller error ends up here.
// eslint-disable-next-line no-unused-vars
export const errorHandler = (err, req, res, next) => {
  // Mongoose: invalid ObjectId in a URL, e.g. /api/goals/abc
  if (err.name === "CastError") {
    return res.status(404).json({ message: "Resource not found." });
  }

  // Mongoose: schema validation failed (missing title, bad enum value...)
  if (err.name === "ValidationError") {
    const message = Object.values(err.errors)
      .map((e) => e.message)
      .join(" ");
    return res.status(400).json({ message });
  }

  const status = err.statusCode || 500;
  if (status === 500) console.error(err);

  res.status(status).json({ message: err.message || "Server error." });
};

// Small helper to throw errors with an HTTP status from controllers.
export const httpError = (statusCode, message) => {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
};
