import { delay, http } from "msw";
import { enableAutoUnmount } from "@vue/test-utils";
import { nextTick } from "vue";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getRouter } from "vue-router-mock";
import { HttpResponse, server } from "test/utils/server";
import { aMounter } from "test/utils/options";
import { waitForSideEffects } from "test/utils/misc";
import {
  getByAriaLabel,
  getButtonByText,
  getDialogByHeader,
  queryAllDialogHeaders,
  queryAllListItemTexts,
} from "test/utils/selector";
import { bus, EventNames } from "src/bus";
import SettingsDrawer from "src/components/settings/SettingsDrawer.vue";

enableAutoUnmount(afterEach);

const titleUrl = "/v1/api/stop-words/title";
const descriptionUrl = "/v1/api/stop-words/description";

describe("SettingsDrawer", () => {
  const render = aMounter(SettingsDrawer, { props: { visible: true } }, async (wrapper) => {
    if (wrapper) {
      await nextTick();
    }
  });
  const onApply = vi.fn();
  const onRefetch = vi.fn();

  type Wrapper = Awaited<ReturnType<typeof render>>;

  async function click(wrapper: Wrapper, button: string) {
    await getButtonByText(wrapper, button).trigger("click");
  }

  async function close(wrapper: Wrapper, header: string) {
    await getByAriaLabel(getDialogByHeader(wrapper, header), "Close").trigger("click");
    await vi.waitFor(() => expect(queryAllDialogHeaders(wrapper)).not.toContain(header));
  }

  function record({ request }: { request: Request }) {
    const url = new URL(request.url);
    onApply({ method: request.method, path: url.pathname, query: Object.fromEntries(url.searchParams) });
    return HttpResponse.json({});
  }

  beforeEach(() => {
    onApply.mockReset();
    onRefetch.mockReset();
    bus.all.clear();
    bus.on(EventNames.REFETCH_VACANCIES, onRefetch);
    server.use(
      http.get(titleUrl, () => HttpResponse.json([{ id: 1, word: "senior" }])),
      http.get(descriptionUrl, () => HttpResponse.json([{ id: 2, word: "onsite" }])),
      http.get(`${titleUrl}/apply`, record),
      http.get(`${descriptionUrl}/apply`, record),
    );
  });

  it("should show nothing when it is not visible", async () => {
    const wrapper = await render({ props: { visible: false } });

    expect(queryAllDialogHeaders(wrapper)).toStrictEqual([]);
  });

  it("should show only the settings when visible", async () => {
    const wrapper = await render();

    expect(queryAllDialogHeaders(wrapper)).toStrictEqual(["Settings"]);
  });

  it("should open when it becomes visible", async () => {
    const wrapper = await render({ props: { visible: false } });

    await wrapper.setProps({ visible: true });

    expect(queryAllDialogHeaders(wrapper)).toStrictEqual(["Settings"]);
  });

  it("should close when its close button is clicked", async () => {
    const wrapper = await render();

    await getByAriaLabel(wrapper, "Close").trigger("click");

    await vi.waitFor(() => expect(queryAllDialogHeaders(wrapper)).toStrictEqual([]));
    expect(wrapper.emitted("update:visible")).toStrictEqual([[false]]);
  });

  it.each(["Add title stop word", "Add description stop word"])("should open the dialog for %s", async (name) => {
    const wrapper = await render();

    await click(wrapper, name);

    expect(queryAllDialogHeaders(wrapper)).toStrictEqual(["Settings", name]);
  });

  it.each(["Add title stop word", "Add description stop word"])(
    "should open the dialog for %s again after it is cancelled",
    async (name) => {
      const wrapper = await render();
      await click(wrapper, name);
      await getButtonByText(getDialogByHeader(wrapper, name), "Cancel").trigger("click");
      await vi.waitFor(() => expect(queryAllDialogHeaders(wrapper)).toStrictEqual(["Settings"]));

      await click(wrapper, name);

      expect(queryAllDialogHeaders(wrapper)).toStrictEqual(["Settings", name]);
    },
  );

  it.each([
    { button: "Show title stop words", list: "Title", words: ["senior"] },
    { button: "Show description stop words", list: "Description", words: ["onsite"] },
  ])("should show the words from the server on $button", async ({ button, list, words }) => {
    const wrapper = await render();

    await click(wrapper, button);

    await vi.waitFor(() => expect(queryAllListItemTexts(wrapper)).toStrictEqual(words));
    expect(queryAllDialogHeaders(wrapper)).toStrictEqual(["Settings", list]);
  });

  it.each([
    { button: "Show title stop words", list: "Title" },
    { button: "Show description stop words", list: "Description" },
  ])("should open the list again on $button after it is closed", async ({ button, list }) => {
    const wrapper = await render();
    await click(wrapper, button);
    await close(wrapper, list);

    await click(wrapper, button);

    expect(queryAllDialogHeaders(wrapper)).toStrictEqual(["Settings", list]);
  });

  it.each([
    { button: "Apply title stop word", path: "/v1/api/stop-words/title/apply" },
    { button: "Apply description stop word", path: "/v1/api/stop-words/description/apply" },
  ])("should send the request without a category on $button", async ({ button, path }) => {
    const wrapper = await render();

    await click(wrapper, button);

    await vi.waitFor(() => expect(onApply).toHaveBeenCalledExactlyOnceWith({ method: "GET", path, query: {} }));
  });

  it.each([
    { sends: "send no category", button: "Apply title stop word", path: "/v1/api/stop-words/title/apply", query: {} },
    {
      sends: "send the category",
      button: "Apply description stop word",
      path: "/v1/api/stop-words/description/apply",
      query: { category: "Python" },
    },
  ])("should $sends on $button when the URL has a category", async ({ button, path, query }) => {
    const wrapper = await render();
    await getRouter().setQuery({ category: "Python", status: "applied" });

    await click(wrapper, button);

    await vi.waitFor(() => expect(onApply).toHaveBeenCalledExactlyOnceWith({ method: "GET", path, query }));
  });

  it.each(["Apply title stop word", "Apply description stop word"])(
    "should ask to refetch vacancies after %s succeeds",
    async (button) => {
      const wrapper = await render();

      await click(wrapper, button);

      await vi.waitFor(() => expect(onRefetch).toHaveBeenCalledExactlyOnceWith(undefined));
    },
  );

  it.each([
    { button: "Apply title stop word", url: `${titleUrl}/apply` },
    { button: "Apply description stop word", url: `${descriptionUrl}/apply` },
  ])("should not ask to refetch vacancies before $button is finished", async ({ button, url }) => {
    server.use(
      http.get(url, async () => {
        await delay("infinite");
        return HttpResponse.json({});
      }),
    );
    const wrapper = await render();

    await click(wrapper, button);
    await waitForSideEffects();

    expect(onRefetch).not.toHaveBeenCalled();
  });
});
