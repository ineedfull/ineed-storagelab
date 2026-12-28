// Small, side-effect-free helpers used by the OSS XML compatibility layer.
// Keeping encoding here makes the provider request code easier to read while
// preserving the provider's existing error shape and XML escaping rules.

export const toArray = (value) =>
  value == null ? [] : Array.isArray(value) ? value : [value];

export const unsupported = (field) =>
  Object.assign(new Error(`OSS does not support ${field}.`), {
    name: "NotImplemented",
    code: "NotImplemented",
  });

function escapeXml(value) {
  const text = String(value);
  for (const character of text) {
    const codePoint = character.codePointAt(0);
    if (
      !(
        codePoint === 9 ||
        codePoint === 10 ||
        codePoint === 13 ||
        (codePoint >= 0x20 && codePoint <= 0xd7ff) ||
        (codePoint >= 0xe000 && codePoint <= 0xfffd) ||
        (codePoint >= 0x10000 && codePoint <= 0x10ffff)
      )
    ) {
      throw unsupported("XML 1.0 character");
    }
  }
  return text.replace(
    /[<>&"'\r]/g,
    (character) =>
      ({
        "<": "&lt;",
        ">": "&gt;",
        "&": "&amp;",
        '"': "&quot;",
        "'": "&apos;",
        "\r": "&#13;",
      })[character],
  );
}

export function buildXml(name, value) {
  const content = Array.isArray(value)
    ? value.map((item) => buildXml(name, item)).join("")
    : value && typeof value === "object"
      ? Object.entries(value)
          .map(([key, item]) =>
            Array.isArray(item)
              ? item.map((nested) => buildXml(key, nested)).join("")
              : buildXml(key, item),
          )
          .join("")
      : escapeXml(value ?? "");
  return `<${name}>${content}</${name}>`;
}
