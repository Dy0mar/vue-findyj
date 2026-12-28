import { delay, http } from "msw";
import { enableAutoUnmount } from "@vue/test-utils";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { defineComponent, h, nextTick, onMounted, ref } from "vue";
import Toast from "primevue/toast";
import { HttpResponse, server } from "test/utils/server";
import { aMounter } from "test/utils/options";
import { waitForSideEffects } from "test/utils/misc";
import {
  getByAriaLabel,
  getButtonByText,
  getByRole,
  getDialogByHeader,
  getListItemByText,
  queryAllAlertTexts,
  queryAllDialogHeaders,
  queryAllListItemTexts,
} from "test/utils/selector";
import StopWordDescription from "src/components/settings/StopWordDescription.vue";

enableAutoUnmount(afterEach);

const url = "/v1/api/stop-words/description";

describe("StopWordDescription", () => {
  const Page = defineComponent({
    inheritAttrs: false,
    props: { visible: { type: Boolean, required: true } },
    setup(props, { attrs }) {
      const isToastMounted = ref(false);
      onMounted(() => {
        isToastMounted.value = true;
      });
      return () => [
        h(Toast),
        isToastMounted.value ? h(StopWordDescription, { ...attrs, visible: props.visible }) : null,
      ];
    },
  });
  const render = aMounter(Page, { props: { visible: true } }, async (wrapper) => {
    if (wrapper) {
      await nextTick();
    }
  });
  const log = vi.fn();
  const success = "RemovedItem has been removed";
  let words: { id: number; word: string }[] = [];

  type Wrapper = Awaited<ReturnType<typeof render>>;

  async function waitForWords(wrapper: Wrapper, expected: string[]) {
    await vi.waitFor(() => expect(queryAllListItemTexts(wrapper)).toStrictEqual(expected));
  }

  async function clickTrash(wrapper: Wrapper, word: string) {
    await getByAriaLabel(getListItemByText(wrapper, word), "ConfirmDelete").trigger("click");
  }

  async function confirm(wrapper: Wrapper) {
    await getButtonByText(getByRole(wrapper, "alertdialog"), "Delete").trigger("click");
  }

  async function remove(wrapper: Wrapper, word: string) {
    await clickTrash(wrapper, word);
    await confirm(wrapper);
  }

  beforeEach(() => {
    log.mockReset();
    words = [
      { id: 7, word: "senior" },
      { id: 8, word: "lead" },
      { id: 9, word: "onsite" },
    ];
    server.use(
      http.get(url, ({ request }) => {
        log({ method: request.method, path: new URL(request.url).pathname });
        return HttpResponse.json(words);
      }),
      http.delete(`${url}/:id`, ({ request, params }) => {
        log({ method: request.method, path: new URL(request.url).pathname });
        words = words.filter(({ id }) => id !== Number(params.id));
        return new HttpResponse(null, { status: 204 });
      }),
    );
  });

  it("should neither show the list nor request it while hidden", async () => {
    const wrapper = await render({ props: { visible: false } });
    await waitForSideEffects();

    expect(queryAllDialogHeaders(wrapper)).toStrictEqual([]);
    expect(log).not.toHaveBeenCalled();
  });

  it("should request and show the words when it becomes visible", async () => {
    const wrapper = await render({ props: { visible: false } });

    await wrapper.setProps({ visible: true });
    await waitForWords(wrapper, ["senior", "lead", "onsite"]);

    expect(log.mock.calls).toStrictEqual([[{ method: "GET", path: url }]]);
  });

  it("should show the words from the server under the Description header", async () => {
    const wrapper = await render();

    await waitForWords(wrapper, ["senior", "lead", "onsite"]);

    expect(queryAllDialogHeaders(wrapper)).toStrictEqual(["Description"]);
  });

  it("should show no words while the list is loading", async () => {
    server.use(
      http.get(url, async () => {
        await delay("infinite");
        return HttpResponse.json([]);
      }),
    );

    const wrapper = await render();
    await waitForSideEffects();

    expect(queryAllListItemTexts(wrapper)).toStrictEqual([]);
  });

  it("should tell the parent to close when the close button is clicked", async () => {
    const onClose = vi.fn();
    const wrapper = await render({ attrs: { "onUpdate:visible": onClose } });

    await getByAriaLabel(getDialogByHeader(wrapper, "Description"), "Close").trigger("click");

    expect(onClose).toHaveBeenCalledExactlyOnceWith(false);
  });

  it("should send a DELETE for the confirmed word", async () => {
    const wrapper = await render();
    await waitForWords(wrapper, ["senior", "lead", "onsite"]);
    log.mockClear();
    await clickTrash(wrapper, "lead");

    await confirm(wrapper);
    await waitForWords(wrapper, ["senior", "onsite"]);

    expect(log.mock.calls).toStrictEqual([[{ method: "DELETE", path: `${url}/8` }], [{ method: "GET", path: url }]]);
  });

  it("should remove the deleted word from the list", async () => {
    const wrapper = await render();
    await waitForWords(wrapper, ["senior", "lead", "onsite"]);

    await remove(wrapper, "lead");

    await waitForWords(wrapper, ["senior", "onsite"]);
  });

  it("should show no message before anything is deleted", async () => {
    const wrapper = await render();

    await waitForWords(wrapper, ["senior", "lead", "onsite"]);

    expect(queryAllAlertTexts(wrapper)).toStrictEqual([]);
  });

  it("should show the success message after a deletion", async () => {
    const wrapper = await render();
    await waitForWords(wrapper, ["senior", "lead", "onsite"]);

    await remove(wrapper, "lead");

    await vi.waitFor(() => expect(queryAllAlertTexts(wrapper)).toStrictEqual([success]));
  });

  it("should not show the success message before the deletion is finished", async () => {
    server.use(
      http.delete(`${url}/:id`, async () => {
        await delay("infinite");
        return new HttpResponse(null, { status: 204 });
      }),
    );
    const wrapper = await render();
    await waitForWords(wrapper, ["senior", "lead", "onsite"]);

    await remove(wrapper, "lead");
    await waitForSideEffects();

    expect(queryAllAlertTexts(wrapper)).toStrictEqual([]);
  });

  it("should show the success message again after a second deletion", async () => {
    const wrapper = await render();
    await waitForWords(wrapper, ["senior", "lead", "onsite"]);
    await remove(wrapper, "lead");
    await waitForWords(wrapper, ["senior", "onsite"]);
    await vi.waitFor(() => expect(queryAllAlertTexts(wrapper)).toStrictEqual([success]));

    await remove(wrapper, "onsite");

    await vi.waitFor(() => expect(queryAllAlertTexts(wrapper)).toStrictEqual([success, success]));
  });
});
