import { enableAutoUnmount } from "@vue/test-utils";
import { nextTick } from "vue";
import { afterEach, describe, expect, it, vi } from "vitest";
import { aMounter } from "test/utils/options";
import {
  getByAriaLabel,
  getButtonByText,
  getByRole,
  getListItemByText,
  queryAllDialogHeaders,
  queryAllListItemTexts,
  queryByRole,
} from "test/utils/selector";
import StopWordDriver from "src/components/settings/StopWordDriver.vue";

enableAutoUnmount(afterEach);

describe("StopWordDriver", () => {
  const items = [
    { id: 1, word: "senior" },
    { id: 2, word: "lead" },
    { id: 3, word: "onsite" },
  ];
  const render = aMounter(StopWordDriver, { props: { visible: true, header: "Title", items } }, async (wrapper) => {
    if (wrapper) {
      await nextTick();
    }
  });

  type Wrapper = Awaited<ReturnType<typeof render>>;

  async function clickTrash(wrapper: Wrapper, word: string) {
    await getByAriaLabel(getListItemByText(wrapper, word), "ConfirmDelete").trigger("click");
  }

  async function answer(wrapper: Wrapper, button: string) {
    await getButtonByText(getByRole(wrapper, "alertdialog"), button).trigger("click");
  }

  it("should show nothing when it is not visible", async () => {
    const wrapper = await render({ props: { visible: false } });

    expect(queryAllDialogHeaders(wrapper)).toStrictEqual([]);
    expect(queryAllListItemTexts(wrapper)).toStrictEqual([]);
  });

  it("should show the header and the words when visible", async () => {
    const wrapper = await render();

    expect(queryAllDialogHeaders(wrapper)).toStrictEqual(["Title"]);
    expect(queryAllListItemTexts(wrapper)).toStrictEqual(["senior", "lead", "onsite"]);
  });

  it("should open when it becomes visible", async () => {
    const wrapper = await render({ props: { visible: false } });

    await wrapper.setProps({ visible: true });

    expect(queryAllDialogHeaders(wrapper)).toStrictEqual(["Title"]);
  });

  it("should show a new header", async () => {
    const wrapper = await render();

    await wrapper.setProps({ header: "Description" });

    expect(queryAllDialogHeaders(wrapper)).toStrictEqual(["Description"]);
  });

  it("should show a new list of words", async () => {
    const wrapper = await render();

    await wrapper.setProps({ items: [{ id: 4, word: "intern" }] });

    expect(queryAllListItemTexts(wrapper)).toStrictEqual(["intern"]);
  });

  it("should close when its close button is clicked", async () => {
    const wrapper = await render();

    await getByAriaLabel(wrapper, "Close").trigger("click");

    await vi.waitFor(() => expect(queryAllDialogHeaders(wrapper)).toStrictEqual([]));
    expect(wrapper.emitted("update:visible")).toStrictEqual([[false]]);
  });

  it("should ask to confirm the deletion of the word whose trash button is clicked", async () => {
    const wrapper = await render();

    await clickTrash(wrapper, "lead");

    expect(getByRole(wrapper, "alertdialog").text()).toBe('DeleteAre u sure u want to delete "lead"CancelDelete');
    expect(wrapper.emitted("remove")).toBeUndefined();
  });

  it("should emit remove with the confirmed word", async () => {
    const wrapper = await render();
    await clickTrash(wrapper, "lead");

    await answer(wrapper, "Delete");

    expect(wrapper.emitted("remove")).toStrictEqual([[{ id: 2, word: "lead" }]]);
  });

  it("should close the confirmation without emitting remove on Cancel", async () => {
    const wrapper = await render();
    await clickTrash(wrapper, "lead");

    await answer(wrapper, "Cancel");

    await vi.waitFor(() => expect(queryByRole(wrapper, "alertdialog").exists()).toBe(false));
    expect(wrapper.emitted("remove")).toBeUndefined();
  });
});
