// happy-dom defines the WebSocket readyState constants only as statics, while browsers also expose them on instances, which y-websocket relies on. It also has no layout, so offsetParent is undefined and lexical fails reading its bounding rect when syncing remote cursors. Its getModifierState reports AltGraph whenever Alt is pressed, so AltGraph is reported as never pressed here.
const states = { CONNECTING: 0, OPEN: 1, CLOSING: 2, CLOSED: 3 };
for (const [name, value] of Object.entries(states)) {
  if (!(name in WebSocket.prototype)) Object.defineProperty(WebSocket.prototype, name, { value });
}

if (document.body.offsetParent === undefined) {
  Object.defineProperty(HTMLElement.prototype, "offsetParent", {
    configurable: true,
    get(this: HTMLElement) {
      return this.parentElement;
    },
  });
}

const getModifierState = KeyboardEvent.prototype.getModifierState;
KeyboardEvent.prototype.getModifierState = function (this: KeyboardEvent, key: string) {
  return key === "AltGraph" ? false : getModifierState.call(this, key);
};
