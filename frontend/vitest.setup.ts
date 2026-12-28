import { config } from "@vue/test-utils";
import { RequestHandler } from "msw";
import { beforeEach, beforeAll, afterEach, afterAll, vi } from "vitest";
import { VueRouterMock, createRouterMock, injectRouterMock } from "vue-router-mock";

import { VueQueryPlugin } from "@tanstack/vue-query";
import { ToastService } from "primevue";
import ConfirmationService from "primevue/confirmationservice";
import PrimeVue from "primevue/config";

import { bus } from "src/bus";
import { EmitterKey } from "src/symbols";
import { FTheme } from "src/themes/f-theme";
import { server } from "test/utils/server";
import { queryClient } from "src/queryClient";
import "src/prototype";
import { faker } from "@faker-js/faker";

vi.mock("@supabase/supabase-js", () => {
  const mockClient = {
    auth: {
      getSession: vi.fn().mockResolvedValue({ data: { access_token: "mock-test-token" } }),
    },
  };
  return { createClient: vi.fn(() => mockClient) };
});

// Router for the tests.
const router = createRouterMock();

// Reset any temporary routes and query the client cache between tests.
afterEach(() => {
  router.reset();
  queryClient.clear();
});

// Inject the router mock into the global configuration.
beforeEach(() => {
  injectRouterMock(router);
  faker.seed(1);
  // PrimeVue Select calls window.matchMedia, which jsdom does not implement.
  vi.stubGlobal(
    "matchMedia",
    vi.fn((query: string) => ({
      matches: false,
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    })),
  );
});

beforeAll(() => {
  // MSW can't fail a test if it receives an unhandled request, instead it yells in the console.
  // Make the yell more comprehensible.
  server.listen({
    onUnhandledRequest: (req) => {
      const requested = `${req.method} ${req.url}`;
      const handlers = server
        .listHandlers()
        .filter(function (handler) {
          // `handler.info` has the ` method ` property, but it is not present in TypeScript definition.
          return handler instanceof RequestHandler ? handler.info.header.startsWith(req.method) : false;
        })
        .map(function (handler) {
          return handler instanceof RequestHandler ? handler.info.header : "";
        });
      console.error(`Unhandled request to: ${requested}.\nAvailable handlers:\n${handlers.join("\n")}`);
    },
  });
});

// Reset any temporary MSW handlers between units and close the server.
afterEach(() => server.resetHandlers());

afterAll(() => {
  server.close();
});

// Add global stubs and provide
config.global.stubs = {
  teleport: true,
};

// Add properties to the wrapper
config.plugins.VueWrapper.install(VueRouterMock);

// Add global plugins and directives
config.global.plugins = [[PrimeVue, FTheme], ToastService, ConfirmationService, [VueQueryPlugin, { queryClient }]];

config.global.provide = {
  [EmitterKey as unknown as string]: bus,
};
