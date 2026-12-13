// happy-dom defines the WebSocket readyState constants only as statics; browsers also expose them on instances, which y-websocket relies on.
const states = { CONNECTING: 0, OPEN: 1, CLOSING: 2, CLOSED: 3 };
for (const [name, value] of Object.entries(states)) {
  if (!(name in WebSocket.prototype)) Object.defineProperty(WebSocket.prototype, name, { value });
}

// happy-dom has no layout, so offsetParent is undefined; lexical reads its bounding rect when syncing remote cursors.
if (document.body.offsetParent === undefined) {
  Object.defineProperty(HTMLElement.prototype, "offsetParent", {
    configurable: true,
    get(this: HTMLElement) {
      return this.parentElement;
    },
  });
}
