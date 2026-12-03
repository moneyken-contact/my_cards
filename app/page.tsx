import Converter from "./Converter";

export default function Home() {
  return (
    <main className="exchange-shell">
      <header className="exchange-header">
        <h1>Конвертер</h1>
        <div className="exchange-illustration" aria-hidden="true"><i /><i /></div>
      </header>
      <Converter />
    </main>
  );
}
