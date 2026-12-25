import { enableAutoUnmount } from "@vue/test-utils";
import { nextTick } from "vue";
import { afterEach, describe, expect, it, vi } from "vitest";
import { aMounter } from "test/utils/options";
import { getByAriaLabel, getButtonByText, getByLabel, queryAllDialogHeaders } from "test/utils/selector";
import AddDialog from "src/components/settings/AddDialog.vue";

enableAutoUnmount(afterEach);

describe("AddDialog", () => {
  const render = aMounter(AddDialog, { props: { header: "Add a word", visible: true } }, async (wrapper) => {
    if (wrapper) {
      await nextTick();
    }
  });

  it("should show nothing when it is not visible", async () => {
    const wrapper = await render({ props: { visible: false } });

    expect(queryAllDialogHeaders(wrapper)).toStrictEqual([]);
  });

  it("should show a dialog with the given header when visible", async () => {
    const wrapper = await render();

    expect(queryAllDialogHeaders(wrapper)).toStrictEqual(["Add a word"]);
  });

  it("should open when it becomes visible", async () => {
    const wrapper = await render({ props: { visible: false } });

    await wrapper.setProps({ visible: true });

    expect(queryAllDialogHeaders(wrapper)).toStrictEqual(["Add a word"]);
  });

  it("should show an empty name field at first", async () => {
    const wrapper = await render();

    expect((getByLabel(wrapper, "Name").element as HTMLInputElement).value).toBe("");
  });

  it.each([
    { button: "Save", save: [["remote"]], apply: undefined },
    { button: "Save and apply", save: undefined, apply: [["remote"]] },
  ])("should send the typed word when $button is clicked", async ({ button, save, apply }) => {
    const wrapper = await render();
    await getByLabel(wrapper, "Name").setValue("remote");

    await getButtonByText(wrapper, button).trigger("click");

    expect({ save: wrapper.emitted("save"), apply: wrapper.emitted("apply") }).toStrictEqual({ save, apply });
  });

  it("should close when Cancel is clicked", async () => {
    const wrapper = await render();

    await getButtonByText(wrapper, "Cancel").trigger("click");

    await vi.waitFor(() => expect(queryAllDialogHeaders(wrapper)).toStrictEqual([]));
    expect(wrapper.emitted("update:visible")).toStrictEqual([[false]]);
  });

  it("should close when the close button is clicked", async () => {
    const wrapper = await render();

    await getByAriaLabel(wrapper, "Close").trigger("click");

    await vi.waitFor(() => expect(queryAllDialogHeaders(wrapper)).toStrictEqual([]));
    expect(wrapper.emitted("update:visible")).toStrictEqual([[false]]);
  });
});
