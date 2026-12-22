const fs = require('node:fs');
const path = require('node:path');
const yaml = require('js-yaml');
const Ajv = require('ajv');
const addFormats = require('ajv-formats');

const SPEC_PATH = path.resolve(__dirname, '../../../../docs/api/openapi.yaml');
const spec = yaml.load(fs.readFileSync(SPEC_PATH, 'utf8'));
const ajv = new Ajv({ strict: false, allErrors: true });
addFormats(ajv);

function resolveRef(ref) {
  return ref
    .replace(/^#\//, '')
    .split('/')
    .reduce((node, key) => node[key], spec);
}

/**
 * Chuyển schema OpenAPI 3.0 sang JSON Schema mà Ajv hiểu:
 * giải $ref, `nullable`, `exclusiveMinimum` dạng boolean; bỏ các khóa chỉ để minh họa.
 */
function toJsonSchema(node, seen = new Map()) {
  if (Array.isArray(node)) {
    return node.map((item) => toJsonSchema(item, seen));
  }
  if (!node || typeof node !== 'object') {
    return node;
  }
  if (node.$ref) {
    if (!seen.has(node.$ref)) {
      seen.set(node.$ref, {});
      Object.assign(seen.get(node.$ref), toJsonSchema(resolveRef(node.$ref), seen));
    }
    return seen.get(node.$ref);
  }

  const out = {};
  for (const [key, value] of Object.entries(node)) {
    if (['example', 'examples', 'nullable', 'discriminator', 'xml'].includes(key)) continue;
    if (key.startsWith('x-')) continue;
    out[key] = key === 'properties' ? mapValues(value, seen) : toJsonSchema(value, seen);
  }
  if (node.exclusiveMinimum === true) {
    out.exclusiveMinimum = node.minimum;
    delete out.minimum;
  }
  if (node.exclusiveMaximum === true) {
    out.exclusiveMaximum = node.maximum;
    delete out.maximum;
  }
  return node.nullable ? { anyOf: [{ type: 'null' }, out] } : out;
}

function mapValues(object, seen) {
  return Object.fromEntries(Object.entries(object).map(([k, v]) => [k, toJsonSchema(v, seen)]));
}

const validators = new Map();

function getValidator(method, apiPath, status) {
  const key = `${method} ${apiPath} ${status}`;
  if (validators.has(key)) return validators.get(key);

  const operation = spec.paths[apiPath]?.[method.toLowerCase()];
  if (!operation) throw new Error(`Contract không có ${method.toUpperCase()} ${apiPath}`);

  let response = operation.responses[String(status)] ?? operation.responses.default;
  if (!response) {
    throw new Error(`Contract của ${method.toUpperCase()} ${apiPath} không khai báo mã ${status}`);
  }
  if (response.$ref) response = resolveRef(response.$ref);

  const schema = response.content?.['application/json']?.schema;
  const validate = schema ? ajv.compile(toJsonSchema(schema)) : null;
  validators.set(key, validate);
  return validate;
}

/**
 * Kiểm tra mã HTTP có trong contract và body đúng schema của mã đó.
 * apiPath viết theo contract, không có tiền tố /api, ví dụ '/users/{id}/role'.
 */
function expectContract(res, method, apiPath) {
  const validate = getValidator(method, apiPath, res.status);
  if (validate && !validate(res.body)) {
    const details = validate.errors.map((e) => `${e.instancePath || '/'} ${e.message}`).join('; ');
    throw new Error(
      `${method.toUpperCase()} ${apiPath} ${res.status} lệch contract: ${details}\nBody: ${JSON.stringify(res.body).slice(0, 500)}`
    );
  }
}

module.exports = { expectContract };
