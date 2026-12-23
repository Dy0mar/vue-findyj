import { http } from "msw";
import { vi } from "vitest";
import { HttpResponse, server } from "test/utils/server";

type Method = "get" | "post" | "patch" | "delete";

async function readRequest(request: Request) {
  const url = new URL(request.url);
  const body = await request.text();
  return {
    method: request.method,
    path: url.pathname,
    query: Object.fromEntries(url.searchParams),
    body: body ? (JSON.parse(body) as unknown) : undefined,
  };
}

/**
 * Serves one endpoint with the given JSON answer and records what the server received.
 *
 * @param method - The HTTP method to handle.
 * @param path - The literal path of the endpoint.
 * @param answer - The JSON body of the response.
 * @returns The mock called with `{ method, path, query, body }` for every request.
 */
export function serveEndpoint(method: Method, path: string, answer: object) {
  const onRequest = vi.fn();
  server.use(
    http[method](path, async ({ request }) => {
      onRequest(await readRequest(request));
      return HttpResponse.json(answer);
    }),
  );
  return onRequest;
}
