/**
 * Reusable Zod Validation Middleware
 * Validates req.body, req.params, or req.query against a provided Zod schema.
 * Returns standardized HTTP 400 VALIDATION_ERROR envelope on failure.
 */
export const validate = (schema, source = 'body') => {
  return (req, res, next) => {
    try {
      const parsed = schema.parse(req[source]);
      req[source] = parsed;
      next();
    } catch (err) {
      if (err.errors) {
        return res.status(400).json({
          success: false,
          error: {
            code: 'VALIDATION_ERROR',
            message: err.errors[0]?.message || 'Validation failed.',
            details: err.errors.map((e) => ({
              field: e.path.join('.'),
              message: e.message
            }))
          }
        });
      }
      next(err);
    }
  };
};
