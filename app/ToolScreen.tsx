import type { ReactNode } from "react";
import SectionNav from "./SectionNav";

export default function ToolScreen({ title, current, children }: {
  title: string;
  current: "/" | "/calculator";
  children: ReactNode;
}) {
  return (
    <>
      <main className="tool-shell">
        <header className="section-header"><h1>{title}</h1></header>
        {children}
      </main>
      <SectionNav current={current} />
    </>
  );
}
