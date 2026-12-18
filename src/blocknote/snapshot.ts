import { type Block, docToBlocks } from "@blocknote/core";
import type { Content } from "@tiptap/core";
import type { Node, Schema } from "@tiptap/pm/model";

// Older BlockNote releases require the schema. Newer releases infer it
// from the document and ignore the second argument.
const convert: (doc: Node, schema: Schema) => Block<any, any, any>[] =
  docToBlocks;

export function snapshotToBlocks(snapshot: Content, schema: Schema) {
  const doc = schema.nodeFromJSON(snapshot);
  // BlockNote 0.31 assumes the document has a block group.
  return doc.firstChild ? convert(doc, schema) : [];
}
