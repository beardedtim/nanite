import {
  Button,
  Field,
  Fieldset,
  Flex,
  Input,
  NativeSelect,
} from "@chakra-ui/react";
import type {
  FacetOption,
  FilterDefinition,
  FilterValue,
} from "@nanite/use-cases";
import {
  type ChangeEvent,
  type ReactNode,
  type SubmitEvent,
  useCallback,
  useId,
  useState,
} from "react";
import { labelOf, listed, optionText } from "./filterText";

/** Sets one Filter on the Collection the control sits in, or clears it. */
type SetValue = (key: string, value: FilterValue | null) => void;

/** How far a child option is indented under its parent, per level. */
const indent = "   ";

/** The text in a number input, or `""` for no number. */
function numberText(value: number | null | undefined): string {
  return value === null || value === undefined ? "" : `${value}`;
}

/** The number typed, `null` for none, or `undefined` when it is no number. */
function parsed(text: string): number | null | undefined {
  if (text.trim() === "") {
    return null;
  }
  const number = Number(text);
  return Number.isFinite(number) ? number : undefined;
}

/**
 * A range or text Filter's form: a group named by the Filter's label, with
 * its description, applied on submit (Enter in a field, or Apply).
 */
function FilterForm({
  definition,
  invalid,
  legendId,
  onSubmit,
  children,
}: {
  readonly definition: FilterDefinition;
  readonly invalid: boolean;
  readonly legendId: string;
  readonly onSubmit: (event: SubmitEvent<HTMLFormElement>) => void;
  readonly children: ReactNode;
}) {
  return (
    <form onSubmit={onSubmit}>
      <Fieldset.Root aria-labelledby={legendId} gap="1" invalid={invalid}>
        <Fieldset.Legend fontWeight="semibold" id={legendId}>
          {definition.label}
        </Fieldset.Legend>
        {definition.description === undefined ? null : (
          <Fieldset.HelperText>{definition.description}</Fieldset.HelperText>
        )}
        {children}
      </Fieldset.Root>
    </form>
  );
}

/**
 * A choice Filter: a select with "Any {label}" first, then each value with
 * its count, children under their parent. Picking one applies it at once.
 */
export function ChoiceFilter({
  definition,
  value,
  values,
  setValue,
}: {
  readonly definition: Extract<FilterDefinition, { kind: "choice" }>;
  readonly value: FilterValue | undefined;
  readonly values: readonly FacetOption[];
  readonly setValue: SetValue;
}) {
  const chosen = value?.kind === "choice" ? value.value : null;
  const handleChange = useCallback(
    (event: ChangeEvent<HTMLSelectElement>) => {
      const picked = event.currentTarget.value;
      setValue(
        definition.key,
        picked === "" ? null : { kind: "choice", value: picked },
      );
    },
    [definition.key, setValue],
  );
  const shown = listed(
    values,
    chosen,
    chosen === null ? "" : labelOf(values, definition, chosen),
  );

  return (
    <Field.Root gap="1">
      <Field.Label fontWeight="semibold">{definition.label}</Field.Label>
      <NativeSelect.Root size="sm">
        <NativeSelect.Field onChange={handleChange} value={chosen ?? ""}>
          <option value="">Any {definition.label.toLowerCase()}</option>
          {shown.map(({ option, depth }) => (
            <option key={option.value} value={option.value}>
              {indent.repeat(depth)}
              {optionText(option)}
            </option>
          ))}
        </NativeSelect.Field>
        <NativeSelect.Indicator />
      </NativeSelect.Root>
      {definition.description === undefined ? null : (
        <Field.HelperText>{definition.description}</Field.HelperText>
      )}
    </Field.Root>
  );
}

/**
 * A range Filter: From and To, applied on Enter in either or on Apply, never
 * while typing. From above To is shown as an error and not applied. One
 * value is both ends equal; both empty clears the Filter.
 */
export function RangeFilter({
  definition,
  value,
  setValue,
}: {
  readonly definition: Extract<FilterDefinition, { kind: "range" }>;
  readonly value: FilterValue | undefined;
  readonly setValue: SetValue;
}) {
  const applied = value?.kind === "range" ? value : undefined;
  const appliedKey = `${numberText(applied?.from)}:${numberText(applied?.to)}`;
  const [from, setFrom] = useState(numberText(applied?.from));
  const [to, setTo] = useState(numberText(applied?.to));
  const [error, setError] = useState<string | null>(null);
  const [shownKey, setShownKey] = useState(appliedKey);
  const legendId = useId();

  // A new value from the parent replaces what was typed.
  if (shownKey !== appliedKey) {
    setShownKey(appliedKey);
    setFrom(numberText(applied?.from));
    setTo(numberText(applied?.to));
    setError(null);
  }

  const handleFrom = useCallback((event: ChangeEvent<HTMLInputElement>) => {
    setFrom(event.currentTarget.value);
  }, []);
  const handleTo = useCallback((event: ChangeEvent<HTMLInputElement>) => {
    setTo(event.currentTarget.value);
  }, []);
  const handleSubmit = useCallback(
    (event: SubmitEvent<HTMLFormElement>) => {
      event.preventDefault();
      const start = parsed(from);
      const end = parsed(to);
      if (start === undefined || end === undefined) {
        setError("Enter a number.");
        return;
      }
      if (start !== null && end !== null && start > end) {
        setError("From can't be above To.");
        return;
      }
      setError(null);
      setValue(
        definition.key,
        start === null && end === null
          ? null
          : { kind: "range", from: start, to: end },
      );
    },
    [definition.key, from, setValue, to],
  );

  const bounds = {
    max: definition.max,
    min: definition.min,
    step: definition.step ?? "any",
  };
  return (
    <FilterForm
      definition={definition}
      invalid={error !== null}
      legendId={legendId}
      onSubmit={handleSubmit}
    >
      <Flex align="flex-end" gap="2">
        <Field.Root gap="1" invalid={error !== null}>
          <Field.Label>From</Field.Label>
          <Input
            {...bounds}
            onChange={handleFrom}
            size="sm"
            type="number"
            value={from}
          />
        </Field.Root>
        <Field.Root gap="1" invalid={error !== null}>
          <Field.Label>To</Field.Label>
          <Input
            {...bounds}
            onChange={handleTo}
            size="sm"
            type="number"
            value={to}
          />
        </Field.Root>
        <Button size="sm" type="submit" variant="outline">
          Apply
        </Button>
      </Flex>
      {error === null ? null : (
        <Fieldset.ErrorText role="alert">{error}</Fieldset.ErrorText>
      )}
    </FilterForm>
  );
}

/**
 * A text Filter: applied on Enter or on Apply, never while typing. Applying
 * blank text clears it.
 */
export function TextFilter({
  definition,
  value,
  setValue,
}: {
  readonly definition: Extract<FilterDefinition, { kind: "text" }>;
  readonly value: FilterValue | undefined;
  readonly setValue: SetValue;
}) {
  const applied = value?.kind === "text" ? value.value : "";
  const [text, setText] = useState(applied);
  const [shown, setShown] = useState(applied);
  const legendId = useId();

  // A new value from the parent replaces what was typed.
  if (shown !== applied) {
    setShown(applied);
    setText(applied);
  }

  const handleChange = useCallback((event: ChangeEvent<HTMLInputElement>) => {
    setText(event.currentTarget.value);
  }, []);
  const handleSubmit = useCallback(
    (event: SubmitEvent<HTMLFormElement>) => {
      event.preventDefault();
      const trimmed = text.trim();
      setValue(
        definition.key,
        trimmed === "" ? null : { kind: "text", value: trimmed },
      );
    },
    [definition.key, setValue, text],
  );

  return (
    <FilterForm
      definition={definition}
      invalid={false}
      legendId={legendId}
      onSubmit={handleSubmit}
    >
      <Flex gap="2">
        <Input
          aria-labelledby={legendId}
          onChange={handleChange}
          placeholder={definition.placeholder}
          size="sm"
          value={text}
        />
        <Button size="sm" type="submit" variant="outline">
          Apply
        </Button>
      </Flex>
    </FilterForm>
  );
}
