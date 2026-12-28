import { http } from "msw";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { HttpResponse, server } from "test/utils/server";
import { serveEndpoint } from "test/utils/endpoint";
import { BaseAPIClient, BasePath } from "src/api/client/base";

const { getSessionMock, signOutMock } = vi.hoisted(() => ({ getSessionMock: vi.fn(), signOutMock: vi.fn() }));

vi.mock("@supabase/supabase-js", () => ({
  createClient: () => ({ auth: { getSession: getSessionMock, signOut: signOutMock } }),
}));

class ThingPath extends BasePath<{ id: number }> {
  basePath = "/things";

  list() {
    return this.url({ action: "" });
  }

  run() {
    return this.url({ action: "run" });
  }

  detail(id: number) {
    return this.url({ action: ":id/", params: { id } });
  }
}

class PartPath extends BasePath<{ thingId: number; id: number }> {
  basePath = "/things/:thingId/parts";

  detail(thingId: number, id: number) {
    return this.url({ action: ":id", params: { thingId, id } });
  }
}

class ThingClient extends BaseAPIClient {
  path = new ThingPath();
  partPath = new PartPath();

  list() {
    return this.client.get(this.path.list());
  }

  run() {
    return this.client.get(this.path.run());
  }

  create() {
    return this.client.post(this.path.list(), {});
  }

  detail(id: number) {
    return this.client.get(this.path.detail(id));
  }

  part(thingId: number, id: number) {
    return this.client.get(this.partPath.detail(thingId, id));
  }
}

const thingClient = new ThingClient();

describe("BaseAPIClient", () => {
  beforeEach(() => {
    getSessionMock.mockResolvedValue({ data: { session: null } });
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    getSessionMock.mockReset();
    signOutMock.mockReset();
  });

  describe("URL", () => {
    it.each([
      { name: "without an action", send: () => thingClient.list(), path: "/v1/api/things" },
      { name: "with an action", send: () => thingClient.run(), path: "/v1/api/things/run" },
      { name: "with a parameter and no trailing slash", send: () => thingClient.detail(7), path: "/v1/api/things/7" },
      { name: "of a nested path", send: () => thingClient.part(3, 7), path: "/v1/api/things/3/parts/7" },
    ])("should build the URL $name", async ({ send, path }) => {
      const onRequest = serveEndpoint("get", path, {});

      await send();

      expect(onRequest).toHaveBeenCalledExactlyOnceWith({ method: "GET", path, query: {}, body: undefined });
    });

    it("should send the request to the configured base URL", async () => {
      vi.stubEnv("VITE_BASE_URL", "http://api.test/functions/");
      vi.resetModules();
      const base = await import("src/api/client/base");
      class Client extends base.BaseAPIClient {
        path!: InstanceType<typeof base.BasePath>;
      }
      const onRequest = vi.fn();
      server.use(
        http.get("http://api.test/functions/v1/api/things", ({ request }) => {
          onRequest(request.url);
          return HttpResponse.json({});
        }),
      );

      await new Client().client.get("/v1/api/things");

      expect(onRequest).toHaveBeenCalledExactlyOnceWith("http://api.test/functions/v1/api/things");
    });
  });

  describe("request headers", () => {
    it("should send the access token of the session", async () => {
      getSessionMock.mockResolvedValue({ data: { session: { access_token: "token-123" } } });
      const onRequest = vi.fn();
      server.use(
        http.get("/v1/api/things", ({ request }) => {
          onRequest(request.headers.get("Authorization"));
          return HttpResponse.json({});
        }),
      );

      await thingClient.list();

      expect(onRequest).toHaveBeenCalledExactlyOnceWith("Bearer token-123");
    });

    it("should send the access token of the session on a POST", async () => {
      getSessionMock.mockResolvedValue({ data: { session: { access_token: "token-123" } } });
      const onRequest = vi.fn();
      server.use(
        http.post("/v1/api/things", ({ request }) => {
          onRequest(request.headers.get("Authorization"));
          return HttpResponse.json({});
        }),
      );

      await thingClient.create();

      expect(onRequest).toHaveBeenCalledExactlyOnceWith("Bearer token-123");
    });

    it("should send no Authorization header without a session", async () => {
      const onRequest = vi.fn();
      server.use(
        http.get("/v1/api/things", ({ request }) => {
          onRequest(request.headers.get("Authorization"));
          return HttpResponse.json({});
        }),
      );

      await thingClient.list();

      expect(onRequest).toHaveBeenCalledExactlyOnceWith(null);
    });

    it("should ask for JSON", async () => {
      const onRequest = vi.fn();
      server.use(
        http.get("/v1/api/things", ({ request }) => {
          onRequest(request.headers.get("Accept"));
          return HttpResponse.json({});
        }),
      );

      await thingClient.list();

      expect(onRequest).toHaveBeenCalledExactlyOnceWith("application/json;");
    });
  });

  describe("response", () => {
    it("should give the caller the data of a successful response", async () => {
      serveEndpoint("get", "/v1/api/things", { total: 2 });

      const response = await thingClient.list();

      expect(response.data).toEqual({ total: 2 });
    });

    it.each([401, 403, 500])("should give the caller the original error of a %i response", async (status) => {
      server.use(http.get("/v1/api/things", () => HttpResponse.json({ message: "nope" }, { status })));

      const result = thingClient.list();

      await expect(result).rejects.toMatchObject({
        name: "AxiosError",
        response: { status, data: { message: "nope" } },
      });
    });

    it("should give the caller the original error when there is no response", async () => {
      server.use(http.get("/v1/api/things", () => HttpResponse.error()));

      const result = thingClient.list();

      await expect(result).rejects.toMatchObject({ name: "AxiosError", code: "ERR_NETWORK" });
    });

    it("should sign out on a 401 outside the auth pages", async () => {
      vi.stubGlobal("location", new URL("http://localhost:3000/vacancies"));
      server.use(http.get("/v1/api/things", () => new HttpResponse(null, { status: 401 })));

      await Promise.allSettled([thingClient.list()]);

      expect(signOutMock).toHaveBeenCalledExactlyOnceWith();
    });

    it.each(["/auth", "/auth/login"])("should not sign out on a 401 on the %s page", async (page) => {
      vi.stubGlobal("location", new URL(page, "http://localhost:3000"));
      server.use(http.get("/v1/api/things", () => new HttpResponse(null, { status: 401 })));

      await Promise.allSettled([thingClient.list()]);

      expect(signOutMock).not.toHaveBeenCalled();
    });

    it.each([403, 500])("should not sign out on a %i response", async (status) => {
      server.use(http.get("/v1/api/things", () => new HttpResponse(null, { status })));

      await Promise.allSettled([thingClient.list()]);

      expect(signOutMock).not.toHaveBeenCalled();
    });

    it("should not sign out when there is no response", async () => {
      server.use(http.get("/v1/api/things", () => HttpResponse.error()));

      await Promise.allSettled([thingClient.list()]);

      expect(signOutMock).not.toHaveBeenCalled();
    });
  });
});
