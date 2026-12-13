import * as decoding from "lib0/decoding";
import * as encoding from "lib0/encoding";
import * as awarenessProtocol from "y-protocols/awareness";
import * as syncProtocol from "y-protocols/sync";
import { WebSocket } from "ws";
import * as Y from "yjs";
import type { User } from "../types";
import type { DocContext } from "./doc-context";
import { assertValidUpdate } from "./validate-update";
import {
  awarenessMessage,
  filterAwarenessUpdate,
  MESSAGE_AWARENESS,
  MESSAGE_SYNC,
  syncStep1Message,
  updateMessage,
} from "./messages";

type AwarenessChange = { added: number[]; updated: number[]; removed: number[] };

export class Session {
  private readonly controlled = new Set<number>();
  private disposed = false;

  constructor(
    private readonly ws: WebSocket,
    private readonly doc: Y.Doc,
    private readonly ctx: DocContext,
    private readonly role: User["role"],
  ) {
    doc.on("update", this.onDocUpdate);
    ctx.awareness.on("update", this.onAwareness);
    this.send(syncStep1Message(doc));
    const clients = [...ctx.awareness.getStates().keys()];
    if (clients.length > 0) this.send(awarenessMessage(ctx.awareness, clients));
  }

  receive(data: Uint8Array): void {
    try {
      const decoder = decoding.createDecoder(data);
      const type = decoding.readVarUint(decoder);
      if (type === MESSAGE_SYNC) this.onSync(decoder);
      else if (type === MESSAGE_AWARENESS) this.onAwarenessMessage(decoder);
    } catch {
      this.ws.close(1007, "malformed message");
    }
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.doc.off("update", this.onDocUpdate);
    this.ctx.awareness.off("update", this.onAwareness);
    awarenessProtocol.removeAwarenessStates(this.ctx.awareness, [...this.controlled], null);
  }

  private send(message: Uint8Array): void {
    if (this.ws.readyState === WebSocket.OPEN) this.ws.send(message);
  }

  private onSync(decoder: decoding.Decoder): void {
    const encoder = encoding.createEncoder();
    encoding.writeVarUint(encoder, MESSAGE_SYNC);
    if (this.role === "viewer") {
      if (decoding.readVarUint(decoder) !== syncProtocol.messageYjsSyncStep1) return;
      syncProtocol.readSyncStep1(decoder, encoder, this.doc);
    } else {
      this.onEditorSync(decoder, encoder);
    }
    if (encoding.length(encoder) > 1) this.send(encoding.toUint8Array(encoder));
  }

  private onEditorSync(decoder: decoding.Decoder, encoder: encoding.Encoder): void {
    const type = decoding.readVarUint(decoder);
    if (type === syncProtocol.messageYjsSyncStep1) {
      syncProtocol.readSyncStep1(decoder, encoder, this.doc);
      return;
    }
    if (type !== syncProtocol.messageYjsSyncStep2 && type !== syncProtocol.messageYjsUpdate) {
      throw new Error("unknown sync message");
    }
    const update = decoding.readVarUint8Array(decoder);
    assertValidUpdate(update);
    Y.applyUpdate(this.doc, update, this);
  }

  private onAwarenessMessage(decoder: decoding.Decoder): void {
    const { owners, awareness } = this.ctx;
    const raw = decoding.readVarUint8Array(decoder);
    const mine = filterAwarenessUpdate(raw, (id) => {
      const owner = owners.get(id);
      return owner === undefined || owner === this;
    });
    if (mine) awarenessProtocol.applyAwarenessUpdate(awareness, mine, this);
  }

  private readonly onDocUpdate = (update: Uint8Array, origin: unknown): void => {
    if (origin !== this) this.send(updateMessage(update));
  };

  private readonly onAwareness = (change: AwarenessChange, origin: unknown): void => {
    const { owners, awareness } = this.ctx;
    for (const id of change.removed) {
      owners.delete(id);
      this.controlled.delete(id);
    }
    if (origin === this) {
      for (const id of change.added) {
        owners.set(id, this);
        this.controlled.add(id);
      }
      return;
    }
    const changed = [...change.added, ...change.updated, ...change.removed];
    this.send(awarenessMessage(awareness, changed));
  };
}
