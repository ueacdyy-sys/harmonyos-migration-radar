const test = require("node:test");
const assert = require("node:assert/strict");
const { parseJsonLike, normalizeJsonLike } = require("../src/jsonLike");

test("parseJsonLike supports DevEco JSON5-like syntax without changing string contents", () => {
  const parsed = parseJsonLike(`{
    // DevEco JSON5-like files often include comments.
    module: {
      name: 'entry',
      description: 'literal // slash, /* block */, comma, brace }, bracket ], and "quote"',
      abilities: [
        {
          name: 'EntryAbility',
          srcEntry: './ets/entryability/EntryAbility.ets',
        },
      ],
      requestPermissions: [
        {
          name: 'ohos.permission.LOCATION',
          reason: '$string:location_reason',
          usedScene: {
            abilities: ['EntryAbility',],
            when: 'inuse',
          },
        },
      ],
    },
  }`);

  assert.equal(parsed.module.name, "entry");
  assert.equal(parsed.module.description, 'literal // slash, /* block */, comma, brace }, bracket ], and "quote"');
  assert.equal(parsed.module.abilities[0].srcEntry, "./ets/entryability/EntryAbility.ets");
  assert.equal(parsed.module.requestPermissions[0].name, "ohos.permission.LOCATION");
  assert.deepEqual(parsed.module.requestPermissions[0].usedScene.abilities, ["EntryAbility"]);
});

test("normalizeJsonLike only removes trailing commas outside strings", () => {
  const parsed = parseJsonLike(`{
    app: {
      label: 'keep comma, and brace } inside string,',
      nested: {
        key_name: 'value',
      },
      list: ['a,b', 'c',],
    },
  }`);

  assert.equal(parsed.app.label, "keep comma, and brace } inside string,");
  assert.deepEqual(parsed.app.list, ["a,b", "c"]);
  assert.equal(parsed.app.nested.key_name, "value");
});

test("normalizeJsonLike preserves escaped quotes in single-quoted strings", () => {
  const normalized = normalizeJsonLike(String.raw`{
    app: {
      label: 'Bob\'s "Harmony" app',
    },
  }`);
  const parsed = JSON.parse(normalized);

  assert.equal(parsed.app.label, 'Bob\'s "Harmony" app');
  assert.match(normalized, /Bob's \\"Harmony\\" app/);
});
