import Converter from "./Converter";
import ToolScreen from "./ToolScreen";

export default function Home() {
  return (
    <ToolScreen title="Конвертер" current="/">
      <Converter />
    </ToolScreen>
  );
}
