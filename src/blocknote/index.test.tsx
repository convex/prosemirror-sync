// @vitest-environment happy-dom

import { Activity, type ReactNode, StrictMode, act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { BlockNoteEditor } from "@blocknote/core";
import { BlockNoteViewRaw } from "@blocknote/react";
import { Transform } from "@tiptap/pm/transform";
import type { SyncApi } from "../client/index.js";
import { useBlockNoteSync } from "./index.js";

(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

type SubmitStepsArgs = { steps: string[] };

const server = vi.hoisted(() => ({
  // Steps other clients submitted after version 1.
  steps: [] as string[],
  submittedSteps: [] as string[],
  submits: [] as (() => void)[],
  watching: 0,
}));

vi.mock("convex/react", () => {
  const { pmSchema } = BlockNoteEditor.create();
  const content = JSON.stringify(
    pmSchema.topNodeType.createAndFill()!.toJSON(),
  );
  const snapshot = { content, version: 1 };
  const convex = {
    watchQuery: () => ({
      onUpdate: () => {
        server.watching++;
        return () => server.watching--;
      },
      localQueryResult: () => 1 + server.steps.length,
    }),
    query: async (_reference: unknown, args: { version: number }) => {
      const steps = server.steps.slice(args.version - 1);
      return { steps, clientIds: steps.map(() => "other-client") };
    },
    // Each submitSteps waits until the test lets the server answer.
    mutation: (_reference: unknown, args: SubmitStepsArgs) =>
      new Promise((resolve) => {
        if (!args.steps) return resolve(null);
        server.submits.push(() => {
          server.submittedSteps.push(...args.steps);
          resolve({ status: "synced" });
        });
      }),
  };
  return {
    useConvex: () => convex,
    useQuery: (_query: unknown, args: unknown) =>
      args === "skip" ? undefined : snapshot,
    useMutation: () => ({ withOptimisticUpdate: () => async () => {} }),
  };
});

beforeEach(() => {
  server.steps = [];
  server.submittedSteps = [];
  server.submits = [];
  server.watching = 0;
});

// Let the editors a test unmounted be destroyed before the next test starts.
afterEach(() => new Promise((resolve) => setTimeout(resolve)));

function Note() {
  const sync = useBlockNoteSync<BlockNoteEditor>({} as SyncApi, "note-a");
  return sync.editor && <BlockNoteViewRaw editor={sync.editor} />;
}

async function renderNote(note: ReactNode) {
  const root = createRoot(
    document.body.appendChild(document.createElement("div")),
  );
  await act(async () => root.render(note));
  const view = document.querySelector<HTMLElement>(".ProseMirror")!;
  const editor = (
    view as unknown as { editor: BlockNoteEditor["_tiptapEditor"] }
  ).editor;
  return { root, editor };
}

test("unmounting flushes edits made while a submit was in flight", async () => {
  const { root, editor } = await renderNote(<Note />);

  editor.commands.insertContent("a");
  await vi.waitFor(() => expect(server.submits).toHaveLength(1));
  editor.commands.insertContent("b");

  // The user switches to another note before the server answers.
  await act(async () => root.unmount());
  server.submits.shift()!();

  await vi.waitFor(() => {
    server.submits.shift()?.();
    expect(server.submittedSteps.join()).toContain('"text":"b"');
  });
  expect(server.watching).toBe(0);
});

test("StrictMode's remount keeps the editor syncing", async () => {
  const { root, editor } = await renderNote(
    <StrictMode>
      <Note />
    </StrictMode>,
  );
  await new Promise((resolve) => setTimeout(resolve));

  editor.commands.insertContent("a");
  await vi.waitFor(() => expect(server.submits).toHaveLength(1));
  server.submits.shift()!();
  expect(server.submittedSteps.join()).toContain('"text":"a"');
  expect(editor.isDestroyed).toBe(false);
  await act(async () => root.unmount());
});

test("hiding with Activity and showing again gives an editor that catches up and syncs", async () => {
  const { root } = await renderNote(
    <Activity mode="visible">
      <Note />
    </Activity>,
  );
  await act(async () =>
    root.render(
      <Activity mode="hidden">
        <Note />
      </Activity>,
    ),
  );
  await act(() => new Promise((resolve) => setTimeout(resolve)));
  // Another client types "x" while the note is hidden.
  const { pmSchema } = BlockNoteEditor.create();
  const doc = pmSchema.topNodeType.createAndFill()!;
  const step = new Transform(doc).insert(3, pmSchema.text("x")).steps[0];
  server.steps.push(JSON.stringify(step.toJSON()));
  await act(async () =>
    root.render(
      <Activity mode="visible">
        <Note />
      </Activity>,
    ),
  );

  const view = document.querySelector<HTMLElement>(".ProseMirror")!;
  const editor = (
    view as unknown as { editor: BlockNoteEditor["_tiptapEditor"] }
  ).editor;
  await vi.waitFor(() => expect(editor.state.doc.textContent).toBe("x"));
  editor.commands.insertContent("a");
  await vi.waitFor(() => expect(server.submits).toHaveLength(1));
  server.submits.shift()!();
  expect(server.submittedSteps.join()).toContain('"text":"a"');
  await act(async () => root.unmount());
});
