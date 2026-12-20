export async function uploadImage(file: File): Promise<string> {
  const body = new FormData();
  body.set("file", file);
  const response = await fetch("/api/upload", { method: "POST", body });
  if (!response.ok) throw new Error(`Upload failed with status ${response.status}`);
  const { url } = (await response.json()) as { url: string };
  return url;
}
