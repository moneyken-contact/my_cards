export type Operator = "+" | "-" | "*" | "/";
type AdditiveOperator = "+" | "-";
type Digit = "0" | "1" | "2" | "3" | "4" | "5" | "6" | "7" | "8" | "9";
export type CalculatorKey = Digit | Operator | "." | "%" | "=" | "sign" | "backspace" | "reset";

type Operation<T extends Operator = Operator> = { left: number; operator: T };
type Operand = { value: number; relativePercent: boolean };
type Repeat = Operand & { operator: Operator };
type CalculatorState = {
  entry: string;
  mode: "idle" | "entry" | "waiting" | "calculated" | "error";
  pending: Operation | null;
  deferredSum: Operation<AdditiveOperator> | null;
  percent: number | null;
  repeat: Repeat | null;
  formula: string;
  entryFormula: string | null;
};

export const initialState: CalculatorState = {
  entry: "0",
  mode: "idle",
  pending: null,
  deferredSum: null,
  percent: null,
  repeat: null,
  formula: "",
  entryFormula: null,
};

const digitLimit = 12;

function isAdditive(operator: Operator): operator is AdditiveOperator {
  return operator === "+" || operator === "-";
}

function apply({ left, operator }: Operation, operand: Operand) {
  const right = operand.relativePercent ? left * (operand.value / 100) : operand.value;
  switch (operator) {
    case "+": return left + right;
    case "-": return left - right;
    case "*": return left * right;
    case "/": return left / right;
  }
}

function absoluteOperand(value: number): Operand {
  return { value, relativePercent: false };
}

function currentOperand(state: CalculatorState): Operand {
  return state.percent === null
    ? absoluteOperand(Number(state.entry))
    : { value: state.percent, relativePercent: true };
}

function roundToPrecision(value: number, precision: number) {
  const rounded = Number(value.toPrecision(precision));
  return Number.isFinite(rounded) ? rounded : value;
}

function complete(state: CalculatorState, value: number, mode: "waiting" | "calculated"): CalculatorState {
  if (!Number.isFinite(value)) return { ...initialState, mode: "error", formula: state.formula };
  return { ...state, entry: String(roundToPrecision(value, 15)), mode, percent: null };
}

const operatorSymbol: Record<Operator, string> = { "+": "+", "-": "−", "*": "×", "/": "÷" };

function entryFormula(state: CalculatorState) {
  return state.entryFormula ?? formatDisplay(state.entry, state.mode === "entry");
}

export function visibleFormula(state: CalculatorState) {
  if (!state.pending) return state.formula || state.entryFormula || "";
  if (state.mode === "waiting") return state.formula;
  return `${state.formula} ${entryFormula(state)}`;
}

function selectOperator(state: CalculatorState, operator: Operator): CalculatorState {
  const { pending, deferredSum, mode } = state;
  let value = Number(state.entry);
  let sum = deferredSum;

  if (pending && mode !== "waiting") {
    if (isAdditive(pending.operator) && !isAdditive(operator)) {
      sum = { left: pending.left, operator: pending.operator };
    } else {
      value = apply(pending, currentOperand(state));
    }
  }

  if (sum && isAdditive(operator)) {
    value = apply(sum, absoluteOperand(value));
    sum = null;
  }

  const expression = pending
    ? mode === "waiting" ? state.formula.slice(0, -2) : `${state.formula} ${entryFormula(state)}`
    : entryFormula(state);
  return complete({
    ...state,
    pending: { left: value, operator },
    deferredSum: sum,
    repeat: null,
    formula: `${expression} ${operatorSymbol[operator]}`,
    entryFormula: null,
  }, value, "waiting");
}

function equals(state: CalculatorState): CalculatorState {
  const { pending, deferredSum, repeat } = state;
  if (pending) {
    const operand = currentOperand(state);
    const partial = apply(pending, operand);
    const value = deferredSum ? apply(deferredSum, absoluteOperand(partial)) : partial;
    const formula = `${state.formula} ${entryFormula(state)}`;
    return complete({ ...initialState, formula, repeat: { ...operand, operator: pending.operator } }, value, "calculated");
  }
  if (repeat) {
    const operand = formatDisplay(String(repeat.value)) + (repeat.relativePercent ? "%" : "");
    const formula = `${entryFormula(state)} ${operatorSymbol[repeat.operator]} ${operand}`;
    return complete({ ...initialState, formula, repeat },
      apply({ left: Number(state.entry), operator: repeat.operator }, repeat), "calculated");
  }
  return state;
}

function enterDigit(state: CalculatorState, key: Digit | "."): CalculatorState {
  const entry = state.mode === "entry" ? state.entry : "0";
  let next = entry;
  if (key === ".") {
    if (!entry.includes(".")) next += ".";
  } else if (entry === "0" || entry === "-0") {
    next = entry.replace("0", key);
  } else if (entry.replace(/\D/g, "").length < digitLimit) {
    next += key;
  }
  return {
    ...state, entry: next, mode: "entry", percent: null,
    formula: state.pending ? state.formula : "", entryFormula: null,
  };
}

export function pressKey(state: CalculatorState, key: CalculatorKey): CalculatorState {
  if (key === "reset") return initialState;
  if (state.mode === "error") {
    return key === "." || /^\d$/.test(key) ? pressKey(initialState, key) : state;
  }

  switch (key) {
    case "+":
    case "-":
    case "*":
    case "/":
      return selectOperator(state, key);
    case "=":
      return equals(state);
    case "%": {
      if (state.mode === "waiting") return state;
      const percent = Number(state.entry);
      const { pending } = state;
      const base = pending && isAdditive(pending.operator) ? pending.left : null;
      const percentFormula = state.entryFormula ? `(${state.entryFormula})%` : `${entryFormula(state)}%`;
      const result = complete({
        ...state, repeat: null,
        formula: pending ? state.formula : "",
        entryFormula: percentFormula,
      }, (base ?? 1) * (percent / 100), "calculated");
      return base !== null && result.mode !== "error" ? { ...result, percent } : result;
    }
    case "sign": {
      const entry = state.mode === "waiting" ? "0" : state.entry;
      return {
        ...state,
        entry: entry.startsWith("-") ? entry.slice(1) : `-${entry}`,
        mode: state.mode === "calculated" ? "calculated" : "entry",
        percent: state.percent === null ? null : -state.percent,
        formula: state.pending ? state.formula : "",
        entryFormula: state.entryFormula ? `−(${state.entryFormula})` : null,
      };
    }
    case "backspace": {
      if (state.mode !== "entry") return state;
      const entry = state.entry.slice(0, -1);
      return { ...state, entry: entry === "-" || entry === "" ? "0" : entry };
    }
    default:
      return enterDigit(state, key);
  }
}

export function formatDisplay(entry: string, editable = false) {
  if (!editable && entry !== "-0") {
    const number = roundToPrecision(Number(entry), digitLimit);
    if (Math.abs(number) >= 1e12 || (number !== 0 && Math.abs(number) < 1e-6)) {
      return number.toExponential().replace(".", ",").replaceAll("-", "−");
    }
    entry = String(number);
  }
  const [whole, fraction] = entry.split(".");
  const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, "\u202f").replace("-", "−");
  return fraction === undefined ? grouped : `${grouped},${fraction}`;
}
