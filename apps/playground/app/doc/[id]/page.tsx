import { EditorShell } from "@/components/editor-shell";

type DocPageProps = {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ user?: string; sync?: string }>;
};

export default async function DocPage({ params, searchParams }: DocPageProps) {
  const [{ id }, { user, sync }] = await Promise.all([params, searchParams]);
  return <EditorShell docId={id} userId={user} sync={sync} />;
}
