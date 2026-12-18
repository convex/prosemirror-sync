// @vitest-environment node
import { BlockNoteEditor } from "@blocknote/core";
import { expect, test } from "vitest";
import { snapshotToBlocks } from "./snapshot.js";

test("restores nested blocks, ids and inline styles from a synced snapshot", () => {
  const source = BlockNoteEditor.create({
    initialContent: [
      {
        id: "parent",
        type: "paragraph",
        content: [{ type: "text", text: "Hello", styles: { bold: true } }],
        children: [{ id: "child", type: "paragraph", content: "Nested" }],
      },
      { id: "sibling", type: "paragraph", content: "Next" },
    ],
  });
  const snapshot = source._tiptapEditor.state.doc.toJSON();
  const target = BlockNoteEditor.create();
  expect(snapshotToBlocks(snapshot, target.pmSchema)).toEqual(source.document);
});

test("an empty snapshot leaves initial content to BlockNote", () => {
  const editor = BlockNoteEditor.create();
  expect(snapshotToBlocks({ type: "doc" }, editor.pmSchema)).toEqual([]);
});
