import Link from "next/link";
import EditorialCover, { type EditorialCoverVariant } from "./EditorialCover";

export type MaterialItem = {
  label: string;
  href: string;
  pending?: boolean;
  year?: number;
};

function classifyMaterialVariant(item: MaterialItem): EditorialCoverVariant {
  const text = `${item.label} ${item.href}`.toLowerCase();
  if (
    text.includes("emarking") ||
    text.includes("e-marking") ||
    text.includes("marking") ||
    text.includes("answer key") ||
    text.includes("rubric")
  ) {
    return "official-marking";
  }
  if (
    text.includes("guide") ||
    text.includes("notes") ||
    text.includes("syllabus") ||
    text.includes("book") ||
    text.includes("pack") ||
    text.includes("pacing")
  ) {
    return "rise-pack";
  }
  return "official-paper";
}

export default function MaterialList({ items }: { items: MaterialItem[] }) {
  return (
    <ul
      style={{
        listStyle: "none",
        padding: 0,
        margin: "0.75rem 0 0",
        display: "grid",
        gridTemplateColumns: "repeat(auto-fill, minmax(220px, 1fr))",
        gap: "0.9rem",
      }}
    >
      {items.map((item) => (
        <li key={item.href} style={{ minWidth: 0 }}>
          <Link
            href={item.href}
            style={{ textDecoration: "none", display: "block", minWidth: 0 }}
          >
            <EditorialCover
              variant={classifyMaterialVariant(item)}
              title={item.label}
              subtitle={item.pending ? "Coming soon" : undefined}
              year={item.year}
            />
          </Link>
        </li>
      ))}
    </ul>
  );
}
