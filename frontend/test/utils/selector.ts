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

/**
 * Finds the texts of all headings of the given level, trimmed.
 *
 * @param wrapper - The wrapper to search within.
 * @param level - The heading level.
 * @returns The texts in document order; empty when there are no such headings.
 */
export function queryAllHeadingTexts(wrapper: WrapperSelector, level: number) {
  return wrapper.findAll(`h${level}`).map((heading) => heading.text().trim());
}

/**
 * Finds the block headed by the single heading of the given level with the given text,
 * i.e. the element that directly contains that heading.
 * Throws when no heading or more than one heading matches.
 *
 * @param wrapper - The wrapper to search within.
 * @param level - The heading level.
 * @param text - The exact visible text of the heading.
 * @returns The DOMWrapper of the block.
 */
export function getSectionByHeading(wrapper: WrapperSelector, level: number, text: string) {
  const headings = wrapper.findAll(`h${level}`).filter((heading) => heading.text().trim() === text);
  if (headings.length !== 1) {
    throw new Error(`Expected one heading of level ${level} with text "${text}", found ${headings.length}`);
  }
  return new DOMWrapper(headings[0]!.element.parentElement!);
}

/**
 * Finds a single `<p>` whose visible text, trimmed, equals the given text.
 * Throws when no paragraph or more than one paragraph matches.
 *
 * @param wrapper - The wrapper to search within.
 * @param text - The exact visible text of the paragraph.
 * @returns The DOMWrapper of the found paragraph.
 */
export function getParagraphByText(wrapper: WrapperSelector, text: string) {
  const paragraphs = wrapper.findAll("p").filter((paragraph) => paragraph.text().trim() === text);
  if (paragraphs.length !== 1) {
    throw new Error(`Expected one paragraph with text "${text}", found ${paragraphs.length}`);
  }
  return paragraphs[0]!;
}

/**
 * Finds a single link whose visible text, trimmed, equals the given text.
 * Throws when no link or more than one link matches.
 *
 * @param wrapper - The wrapper to search within.
 * @param text - The exact visible text of the link.
 * @returns The DOMWrapper of the found link.
 */
export function getLinkByText(wrapper: WrapperSelector, text: string) {
  const links = wrapper.findAll("a").filter((link) => link.text().trim() === text);
  if (links.length !== 1) {
    throw new Error(`Expected one link with text "${text}", found ${links.length}`);
  }
  return links[0]!;
}

/**
 * Finds the texts marked up with a `<span>` inside `<article>` elements.
 * Meant for test content that is wrapped in an `<article>` and has no spans of its own.
 *
 * @param wrapper - The wrapper to search within.
 * @returns The texts in document order; empty when nothing is marked.
 */
export function queryAllMarkedTexts(wrapper: WrapperSelector) {
  return wrapper.findAll("article span").map((span) => span.text());
}

/**
 * Finds the backdrop of an open dialog: the element that directly contains it.
 * Throws when there is no dialog.
 *
 * @param wrapper - The wrapper to search within.
 * @returns The DOMWrapper of the backdrop.
 */
export function getDialogBackdrop(wrapper: WrapperSelector) {
  return new DOMWrapper(getByRole(wrapper, "dialog").element.parentElement!);
}

/**
 * Finds the texts of all `<button>` elements, trimmed.
 *
 * @param wrapper - The wrapper to search within.
 * @returns The texts in document order; empty when there are no buttons.
 */
export function queryAllButtonTexts(wrapper: WrapperSelector) {
  return wrapper.findAll("button").map((button) => button.text().trim());
}

/**
 * Finds the texts of all elements with the `option` role, trimmed.
 *
 * @param wrapper - The wrapper to search within.
 * @returns The texts in document order; empty when no list is open.
 */
export function queryAllOptionTexts(wrapper: WrapperSelector) {
  return wrapper.findAll("[role='option']").map((option) => option.text().trim());
}

/**
 * Finds a single element with the `option` role whose visible text, trimmed, equals the given text.
 * Throws when no option or more than one option matches.
 *
 * @param wrapper - The wrapper to search within.
 * @param text - The exact visible text of the option.
 * @returns The DOMWrapper of the found option.
 */
export function getOptionByText(wrapper: WrapperSelector, text: string) {
  const options = wrapper.findAll("[role='option']").filter((option) => option.text().trim() === text);
  if (options.length !== 1) {
    throw new Error(`Expected one option with text "${text}", found ${options.length}`);
  }
  return options[0]!;
}

/**
 * Finds the form field with the given placeholder.
 * Throws when no field is found.
 *
 * @param wrapper - The wrapper to search within.
 * @param value - The exact placeholder of the field.
 * @returns The DOMWrapper of the found field.
 */
export function getByPlaceholder(wrapper: WrapperSelector, value: string) {
  const element = wrapper.find(`[placeholder='${value}']`);
  if (!element.exists()) {
    throw new Error(`Unable to find an element with placeholder "${value}"`);
  }
  return element;
}

/**
 * Finds the form field bound to the single `<label>` whose visible text, trimmed, equals the given text.
 * Throws when no label or more than one label matches, or the label has no field.
 *
 * @param wrapper - The wrapper to search within.
 * @param text - The exact visible text of the label.
 * @returns The DOMWrapper of the labelled field.
 */
export function getByLabel(wrapper: WrapperSelector, text: string) {
  const labels = wrapper.findAll("label").filter((label) => label.text().trim() === text);
  if (labels.length !== 1) {
    throw new Error(`Expected one label with text "${text}", found ${labels.length}`);
  }
  const field = wrapper.find(`[id='${labels[0]!.attributes("for")}']`);
  if (!field.exists()) {
    throw new Error(`Unable to find the field labelled "${text}"`);
  }
  return field;
}

function getDialogHeader(dialog: Element) {
  const header = Array.from(dialog.children).find((child) => child.textContent?.trim());
  return header?.textContent?.trim() ?? "";
}

/**
 * Finds the header texts of all elements with the `dialog` role, trimmed.
 * The header is the first block of the dialog that has text, so this covers dialogs and modal drawers.
 *
 * @param wrapper - The wrapper to search within.
 * @returns The texts in document order; empty when no dialog is open.
 */
export function queryAllDialogHeaders(wrapper: WrapperSelector) {
  return wrapper.findAll("[role='dialog']").map((dialog) => getDialogHeader(dialog.element));
}

/**
 * Finds the single element with the `dialog` role and the given header text.
 * Throws when no dialog or more than one dialog matches.
 *
 * @param wrapper - The wrapper to search within.
 * @param header - The exact visible text of the dialog header.
 * @returns The DOMWrapper of the found dialog.
 */
export function getDialogByHeader(wrapper: WrapperSelector, header: string) {
  const dialogs = wrapper.findAll("[role='dialog']").filter((dialog) => getDialogHeader(dialog.element) === header);
  if (dialogs.length !== 1) {
    throw new Error(`Expected one dialog with header "${header}", found ${dialogs.length}`);
  }
  return dialogs[0]!;
}

/**
 * Finds the texts of all list items, trimmed.
 *
 * @param wrapper - The wrapper to search within.
 * @returns The texts in document order; empty when there are no list items.
 */
export function queryAllListItemTexts(wrapper: WrapperSelector) {
  return wrapper.findAll("li").map((item) => item.text().trim());
}

/**
 * Finds a single list item whose visible text, trimmed, equals the given text.
 * Throws when no item or more than one item matches.
 *
 * @param wrapper - The wrapper to search within.
 * @param text - The exact visible text of the item.
 * @returns The DOMWrapper of the found item.
 */
export function getListItemByText(wrapper: WrapperSelector, text: string) {
  const items = wrapper.findAll("li").filter((item) => item.text().trim() === text);
  if (items.length !== 1) {
    throw new Error(`Expected one list item with text "${text}", found ${items.length}`);
  }
  return items[0]!;
}

/**
 * Finds the texts of all elements with the `alert` role, such as toast messages, trimmed.
 *
 * @param wrapper - The wrapper to search within.
 * @returns The texts in document order; empty when there are no alerts.
 */
export function queryAllAlertTexts(wrapper: WrapperSelector) {
  return wrapper.findAll("[role='alert']").map((alert) => alert.text().trim());
}
