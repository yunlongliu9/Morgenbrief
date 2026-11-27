import type { EditionResponse, Level } from "../shared/edition.js";
import { fetchEdition } from "./edition-client.js";
import { ReaderView } from "./reader-view.js";

const levelKey = "morgenbrief-level";
const view = new ReaderView();
let level: Level = "B2";
try {
  if (localStorage.getItem(levelKey) === "C1") level = "C1";
} catch {
  // Reading mode still works without browser storage.
}

let current: EditionResponse | undefined;
let pending = false;
let failedId: string | undefined;

async function loadEdition(id?: string) {
  if (pending) return;
  pending = true;
  view.setLoading(true);
  let failed = false;
  try {
    const edition = await fetchEdition(id);
    view.renderEdition(edition, level);
    current = edition;
    if (id) view.focusEdition();
  } catch {
    failed = true;
    failedId = id;
  } finally {
    pending = false;
    view.setLoading(false);
    if (failed) view.showError();
  }
}

view.bind({
  levelChanged(selected) {
    level = selected;
    try {
      localStorage.setItem(levelKey, level);
    } catch {
      // A storage failure should not interrupt the current view.
    }
    view.renderLevel(level);
  },
  next() {
    const id = current?.navigation.nextId;
    if (id) void loadEdition(id);
  },
  previous() {
    const id = current?.navigation.previousId;
    if (id) void loadEdition(id);
  },
  retry() {
    void loadEdition(failedId);
  }
});
view.renderLevel(level);
void loadEdition();
