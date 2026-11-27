import assert from "node:assert/strict";
import { once } from "node:events";
import { test } from "node:test";
import { createMorgenbriefServer } from "../build/backend/node-server.js";

test("Node serves the frontend and both non-overlapping editions through the API", async t => {
  const server = createMorgenbriefServer().listen(0, "127.0.0.1");
  t.after(() => server.close());
  await once(server, "listening");
  const base = "http://127.0.0.1:" + server.address().port;

  const page = await fetch(base + "/");
  assert.equal(page.status, 200);
  assert.match(await page.text(), /type="module" src="reader-controller\.js"/);
  for (const file of ["reader-controller.js", "reader-view.js", "edition-client.js", "style.css", "berlin.jpg"]) {
    const asset = await fetch(base + "/" + file);
    assert.equal(asset.status, 200, file);
    assert.ok((await asset.arrayBuffer()).byteLength > 0, file);
  }
  assert.equal((await fetch(base + "/editions.js")).status, 404);

  const response = await fetch(base + "/api/editions");
  assert.equal(response.status, 200);
  const first = await response.json();
  const second = await (await fetch(base + "/api/editions/" + first.navigation.nextId)).json();
  assert.equal(first.navigation.previousId, null);
  assert.equal(second.navigation.previousId, first.edition.id);
  assert.equal(second.navigation.nextId, null);
  assert.equal(first.edition.date, second.edition.date);
  assert.deepEqual(await (await fetch(base + "/api/editions?date=" + first.edition.date)).json(), first);

  const sentences = ({ edition }) => edition.sections.flatMap(section => section.sentences);
  const firstSentences = sentences(first);
  const secondSentences = sentences(second);
  assert.equal(firstSentences.length, 20);
  assert.equal(secondSentences.length, 20);
  assert.equal(new Set([...firstSentences, ...secondSentences].map(sentence => sentence.german)).size, 40);
  for (const sentence of [...firstSentences, ...secondSentences]) {
    assert.ok(sentence.translations.EN && sentence.translations.CN);
    for (const level of ["B2", "C1"]) {
      assert.ok(sentence.annotations[level].highlight);
      assert.ok(sentence.german.includes(sentence.annotations[level].highlight));
    }
  }
  assert.equal(first.edition.study.length, 4);
  assert.notDeepEqual(first.edition.study[0].entries.B2, first.edition.study[0].entries.C1);

  assert.equal((await fetch(base + "/api/editions/missing")).status, 404);
  assert.equal((await fetch(base + "/api/editions?date=2026-02-31")).status, 400);
  assert.equal((await fetch(base + "/api/editions?date=2026-01-01")).status, 404);
  const post = await fetch(base + "/api/editions", { method: "POST" });
  assert.equal(post.status, 405);
  assert.equal(post.headers.get("Allow"), "GET");
});
