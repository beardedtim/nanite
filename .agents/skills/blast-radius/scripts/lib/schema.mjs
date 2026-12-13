// The part of JSON Schema that report.schema.json uses: type, enum, required, properties,
// additionalProperties: false, items, minItems, minLength and minimum. No dependencies.

const typeOf = (value) => {
  if (Array.isArray(value)) {
    return "array";
  }
  if (Number.isInteger(value)) {
    return "integer";
  }
  return value === null ? "null" : typeof value;
};

const matchesType = (expected, value) =>
  expected === undefined ||
  typeOf(value) === expected ||
  (expected === "number" && typeOf(value) === "integer");

const checkScalar = (schema, value, at, errors) => {
  if (typeof value === "string" && value.length < (schema.minLength ?? 0)) {
    errors.push(`${at}: must not be empty`);
  }
  if (
    typeof value === "number" &&
    value < (schema.minimum ?? Number.NEGATIVE_INFINITY)
  ) {
    errors.push(`${at}: must be at least ${schema.minimum}`);
  }
};

const checkArray = (schema, value, at, context) => {
  if (value.length < (schema.minItems ?? 0)) {
    context.errors.push(`${at}: needs at least ${schema.minItems} item(s)`);
  }
  for (const [index, item] of value.entries()) {
    context.recurse(schema.items ?? {}, item, `${at}[${index}]`);
  }
};

const checkObject = (schema, value, at, context) => {
  for (const key of (schema.required ?? []).filter(
    (name) => !(name in value),
  )) {
    context.errors.push(`${at}: missing "${key}"`);
  }
  for (const [key, child] of Object.entries(value)) {
    const rule = schema.properties?.[key];
    if (rule !== undefined) {
      context.recurse(rule, child, `${at}.${key}`);
    } else if (schema.additionalProperties === false) {
      context.errors.push(`${at}: unknown field "${key}"`);
    }
  }
};

/** Every way `value` breaks `schema`, as messages that name where; empty when it fits. */
const validate = (schema, value, at = "report") => {
  const errors = [];
  const context = {
    errors,
    recurse: (rule, child, where) => {
      if (rule.enum !== undefined && !rule.enum.includes(child)) {
        errors.push(
          `${where}: must be one of ${rule.enum.map((item) => JSON.stringify(item)).join(", ")}`,
        );
      } else if (matchesType(rule.type, child)) {
        checkScalar(rule, child, where, errors);
        if (Array.isArray(child)) {
          checkArray(rule, child, where, context);
        } else if (typeOf(child) === "object") {
          checkObject(rule, child, where, context);
        }
      } else {
        errors.push(
          `${where}: must be ${rule.type === "integer" ? "an" : "a"} ${rule.type}`,
        );
      }
    },
  };
  context.recurse(schema, value, at);
  return errors;
};

export { validate };
