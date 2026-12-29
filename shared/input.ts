import { K } from "./api";

const actions = [K.left, K.right, K.up, K.down, K.jump, K.attack, K.shield];

export const physicalCode = (code: string) =>
  code === "ShiftRight" ? "ShiftLeft" : code;

/** A physical key may map to both up and jump; all other bindings stay exclusive. */
export function inputMask(code: string, bindings: readonly string[]) {
  const wanted = physicalCode(code);
  let mask = 0;
  for (let i = 0; i < actions.length; i++)
    if (physicalCode(bindings[i] ?? "") === wanted) mask |= actions[i];
  // Keep the optional dash binding after the legacy menu and training slots.
  if (physicalCode(bindings[13] ?? "") === wanted) mask |= K.dash;
  return mask;
}
