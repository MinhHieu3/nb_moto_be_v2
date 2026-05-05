// Validate req.body / req.query / req.params with Zod schemas.
// Usage: router.post('/', validate({ body: schema }), controller)
export function validate(schemas) {
  return (req, _res, next) => {
    if (schemas.body)   req.body   = schemas.body.parse(req.body);
    if (schemas.query)  req.query  = schemas.query.parse(req.query);
    if (schemas.params) req.params = schemas.params.parse(req.params);
    next();
  };
}
