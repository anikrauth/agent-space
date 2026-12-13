import { connect } from "node:net";

const tryConnect = (port: number) =>
  new Promise<boolean>((resolve) => {
    const socket = connect(port, "localhost");
    socket.once("connect", () => {
      socket.end();
      resolve(true);
    });
    socket.once("error", () => resolve(false));
  });

export default async function globalSetup() {
  const deadline = Date.now() + 60_000;
  while (!(await tryConnect(4100))) {
    if (Date.now() > deadline) throw new Error("sync server on :4100 did not come up");
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
}
