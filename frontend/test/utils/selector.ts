import { DOMWrapper, type VueWrapper } from "@vue/test-utils";

type WrapperSelector = VueWrapper | DOMWrapper<Element>;

/**
 * Finds the DOM element with the given aria-label value.
 * Throws when no element is found. Use `queryByAriaLabel` to assert absence.
 *
 * @param wrapper - The wrapper to search within.
 * @param value - The value of the aria-label to search for.
 * @returns The DOMWrapper of the found element.
 */
export function getByAriaLabel(wrapper: WrapperSelector, value: string) {
  const element = queryByAriaLabel(wrapper, value);
  if (!element.exists()) {
    throw new Error(`Unable to find an element with aria-label "${value}"`);
  }
  return element;
}

/**
 * Finds the DOM element with the given aria-label value without throwing.
 *
 * @param wrapper - The wrapper to search within.
 * @param value - The value of the aria-label to search for.
 * @returns The DOMWrapper of the element; `exists()` is false when not found.
 */
export function queryByAriaLabel(wrapper: WrapperSelector, value: string) {
  return wrapper.find(`[aria-label='${value}']`);
}

/**
 * Finds the DOM element with the given explicit `role` attribute.
 * Implicit roles (e.g. `<button>` without `role`) are not matched.
 * Throws when no element is found. Use `queryByRole` to assert absence.
 *
 * @param wrapper - The wrapper to search within.
 * @param value - The value of the role to search for.
 * @returns The DOMWrapper of the found element.
 */
export function getByRole(wrapper: WrapperSelector, value: string) {
  const element = queryByRole(wrapper, value);
  if (!element.exists()) {
    throw new Error(`Unable to find an element with role "${value}"`);
  }
  return element;
}

/**
 * Finds the DOM element with the given explicit `role` attribute without throwing.
 * Implicit roles (e.g. `<button>` without `role`) are not matched.
 *
 * @param wrapper - The wrapper to search within.
 * @param value - The value of the role to search for.
 * @returns The DOMWrapper of the element; `exists()` is false when not found.
 */
export function queryByRole(wrapper: WrapperSelector, value: string) {
  return wrapper.find(`[role='${value}']`);
}

/**
 * Finds a single `<button>` whose visible text, trimmed, equals the given text.
 * Throws when no button or more than one button matches.
 *
 * @param wrapper - The wrapper to search within.
 * @param text - The exact visible text of the button.
 * @returns The DOMWrapper of the found button.
 */
export function getButtonByText(wrapper: WrapperSelector, text: string) {
  const buttons = wrapper.findAll("button").filter((button) => button.text().trim() === text);
  if (buttons.length !== 1) {
    throw new Error(`Expected one button with text "${text}", found ${buttons.length}`);
  }
  return buttons[0]!;
}
