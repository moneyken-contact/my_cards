import Converter from "./Converter";
import SectionNav from "./SectionNav";

export default function Home() {
  return (
    <>
      <main className="exchange-shell">
        <header className="section-header">
          <h1>Конвертер</h1>
          <div className="exchange-illustration" aria-hidden="true"><i /><i /></div>
        </header>
        <Converter />
      </main>
      <SectionNav current="/" />
    </>
  );
}
