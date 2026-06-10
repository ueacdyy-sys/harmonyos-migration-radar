function parseJsonLike(content) {
  const normalized = normalizeJsonLike(content);
  return JSON.parse(normalized);
}

function normalizeJsonLike(content) {
  return quoteBareKeys(stripTrailingCommas(stripComments(String(content || ""))));
}

function stripComments(input) {
  let output = "";
  let inString = false;
  let quote = "";
  let escaped = false;

  for (let index = 0; index < input.length; index += 1) {
    const char = input[index];
    const next = input[index + 1];

    if (inString) {
      if (escaped) {
        if (quote === "'" && char === "'") {
          output += "'";
        } else if (quote === "'" && char === '"') {
          output += '\\"';
        } else {
          output += `\\${char}`;
        }
        escaped = false;
        continue;
      }
      if (char === "\\") {
        escaped = true;
        continue;
      }
      if (!escaped && char === quote) {
        output += quote === "'" ? '"' : char;
        inString = false;
        continue;
      }
      if (quote === "'" && char === '"') {
        output += '\\"';
        continue;
      }
      output += char;
      continue;
    }

    if (char === '"' || char === "'") {
      inString = true;
      quote = char;
      output += char === "'" ? '"' : char;
      continue;
    }

    if (char === "/" && next === "/") {
      while (index < input.length && input[index] !== "\n") index += 1;
      output += "\n";
      continue;
    }

    if (char === "/" && next === "*") {
      index += 2;
      while (index < input.length && !(input[index] === "*" && input[index + 1] === "/")) index += 1;
      index += 1;
      continue;
    }

    output += char;
  }

  if (inString && escaped) output += "\\";
  return output;
}

function stripTrailingCommas(input) {
  let output = "";
  let inString = false;
  let escaped = false;

  for (let index = 0; index < input.length; index += 1) {
    const char = input[index];

    if (inString) {
      output += char;
      if (escaped) {
        escaped = false;
      } else if (char === "\\") {
        escaped = true;
      } else if (char === '"') {
        inString = false;
      }
      continue;
    }

    if (char === '"') {
      inString = true;
      output += char;
      continue;
    }

    if (char === ",") {
      let nextIndex = index + 1;
      while (/\s/.test(input[nextIndex] || "")) nextIndex += 1;
      if (input[nextIndex] === "}" || input[nextIndex] === "]") continue;
    }

    output += char;
  }

  return output;
}

function quoteBareKeys(input) {
  let output = "";
  let inString = false;
  let escaped = false;

  for (let index = 0; index < input.length; index += 1) {
    const char = input[index];

    if (inString) {
      output += char;
      if (escaped) {
        escaped = false;
      } else if (char === "\\") {
        escaped = true;
      } else if (char === '"') {
        inString = false;
      }
      continue;
    }

    if (char === '"') {
      inString = true;
      output += char;
      continue;
    }

    if (isBareKeyStart(char) && ["{", ","].includes(previousSignificantChar(output))) {
      let end = index + 1;
      while (isBareKeyChar(input[end] || "")) end += 1;
      let colon = end;
      while (/\s/.test(input[colon] || "")) colon += 1;
      if (input[colon] === ":") {
        output += `"${input.slice(index, end)}"`;
        index = end - 1;
        continue;
      }
    }

    output += char;
  }

  return output;
}

function previousSignificantChar(text) {
  for (let index = text.length - 1; index >= 0; index -= 1) {
    if (!/\s/.test(text[index])) return text[index];
  }
  return "";
}

function isBareKeyStart(char) {
  return /[A-Za-z_$]/.test(char || "");
}

function isBareKeyChar(char) {
  return /[A-Za-z0-9_$-]/.test(char || "");
}

module.exports = {
  parseJsonLike,
  normalizeJsonLike
};
