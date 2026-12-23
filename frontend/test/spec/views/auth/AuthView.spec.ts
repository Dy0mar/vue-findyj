import { enableAutoUnmount } from "@vue/test-utils";
import { afterEach, describe, expect, it } from "vitest";
import { defineComponent, h } from "vue";
import { sMounter } from "test/utils/options";
import { getParagraphByText } from "test/utils/selector";
import AuthView from "src/views/auth/AuthView.vue";

enableAutoUnmount(afterEach);

describe("AuthView", () => {
  const RouterView = defineComponent({ render: () => h("p", "Routed page") });
  const render = sMounter(AuthView, { global: { stubs: { RouterView } } });

  it("should show the routed page", () => {
    const wrapper = render();

    expect(getParagraphByText(wrapper, "Routed page").text()).toBe("Routed page");
  });
});
