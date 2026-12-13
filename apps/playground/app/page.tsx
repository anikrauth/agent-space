import Link from "next/link";
import { randomUUID } from "node:crypto";

export const dynamic = "force-dynamic";

export default function HomePage() {
  const newId = randomUUID().replace(/-/g, "").slice(0, 12);
  const docs = [
    { href: "/doc/welcome", label: "Welcome doc" },
    { href: `/doc/${newId}`, label: "New doc" },
  ];
  return (
    <main className="shell">
      <h1>Agentspace playground</h1>
      <nav aria-label="Documents">
        <ul className="doc-list">
          {docs.map((doc) => (
            <li key={doc.href}>
              <Link href={doc.href}>{doc.label}</Link>
            </li>
          ))}
        </ul>
      </nav>
    </main>
  );
}
