// Copy only the allowed keys from req.body.
// This stops a client from setting fields like `user` or `_id` itself.
const pick = (source, keys) =>
  Object.fromEntries(
    keys.filter((key) => source[key] !== undefined).map((key) => [key, source[key]]),
  );

export default pick;
