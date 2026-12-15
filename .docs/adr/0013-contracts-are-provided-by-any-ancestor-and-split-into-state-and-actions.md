# Contracts are provided by any ancestor, and split into state and actions

Until now each widget and feature declared one contract, in one context, and only its direct parent could provide it: "each parent provides only its direct children's contracts". That made a context a prop with extra steps. Nothing could be provided once, higher up, for every unit below, and nothing could be overridden for one region of the tree. A contract mixed data that changes on every keystroke with functions that change only because they close over that data, so providing one high up would have re-rendered every consumer on every change.

- **A contract is provided by any ancestor in the layer that owns it, and the nearest provider wins.** Apps (App, routes, shells, screens and their components) provide feature contracts. Features provide their widgets' contracts. An app still never provides a widget's contract. To re-wire a region, wrap it in a new provider.
- **Every contract is split in two: state and actions, each in its own context.** The **state contract** (`XxxContract`, in `XxxContext`, read with `useXxx()`) is the data a unit reads, and changes often. A function the unit calls during render is state too, since it must change with what it reads (`resolveCitation`). The **actions** (`XxxActions`, in `XxxActionsContext`, read with `useXxxActions()`) are functions the unit calls only from event handlers and effects. A unit with no actions exports only the first three; one with no state only the last three. A unit's state and actions may be provided at different levels.
- **Neither context has a usable default.** Each accessor throws when its provider is missing: `"useXxx must be used inside a <XxxContext> provider"` and `"useXxxActions must be used inside a <XxxActionsContext> provider"`.
- **Actions keep their identity while their provider is mounted.** A new hook in `@nanite/components`, `useStableActions(actions)`, returns the same object on every render; each of its members calls the member of the same name from the latest `actions` passed, recorded in `useInsertionEffect`, so every effect sees the functions from the latest commit. The set of keys is fixed by the first render, and a change throws. In production code, every value passed to an `XxxActionsContext` comes from `useStableActions`, called in the providing component or in a hook of the same package it calls (`useSearchContract`, `useNoteDrafts`). Tests, test helpers and fake parents may pass plain recording fakes.
- **To replace one action and keep the rest, spread the outer value.** The wrapping parent provides `useStableActions({ ...useChatActions(), openCitation })`.
- **Units read what they use.** A unit that reads only actions calls only `useXxxActions()`, and does not re-render when state changes.
- **All 16 contracts are split now**, the 7 feature contracts and the 9 widget contracts, so there is one rule with no exceptions. No provider moves higher in this change: the rule allows it, and no screen needs it yet.

## Considered Options

- **Relax placement only, with one context per unit.** We rejected it: a contract provided high up would re-render every consumer on every state change, and overriding one action would mean spreading the whole contract.
- **Shared contracts in a new `@nanite/contracts` package.** We rejected it: a shared contract has many consumers, so a change to it ripples to all of them, which the consumer-owned rule exists to stop. It can still be added later for an action many features declare, such as `navigate`.
- **Replace context with props.** We rejected it: providing once and nesting to override cannot be done with props without passing them through every layer.

## Consequences

- The contract is still the seam, and still owned by its consumer. The owning layer still bounds the ripple of a contract change: a widget's change reaches the features in its layer above, and no further.
- Every unit exports six things instead of three, and every provider site provides two contexts. A `defineContract` helper could cut that, if the boilerplate becomes a burden.
- `@nanite/components` now exports a hook as well as components: generic React with no domain knowledge, which consumes no context and does no IO.
- An action reaches the latest closure. A function that bound a value from one render uses the newest render's value if called later from a deferred path; pass such a value as an argument, or keep it in state.
- No tool checks where a contract is provided, as none checked the old rule. An app that provides a widget's contract is caught only in review.
- Widget and feature tests render the unit inside both contexts, with a fake state contract and recording fake actions. App tests are unchanged.
