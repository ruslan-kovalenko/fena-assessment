import http from "http";
import { errorBody, HttpError } from "./errors";
import {
  deliverDueConfirmations,
  expireUnpaid,
  getOrder,
  listOrders,
  listProducts,
  lookupCustomer,
  payOrder,
  placeOrder,
  previewOrder,
  refundOrder,
  simulateConfirmation,
} from "../orders/service";
import { clockNow } from "../clock";

type Handler = (request: http.IncomingMessage, response: http.ServerResponse, url: URL) => Promise<void>;

async function readJson(request: http.IncomingMessage): Promise<unknown> {
  const chunks: Buffer[] = [];

  for await (const chunk of request) {
    chunks.push(chunk as Buffer);
  }

  if (chunks.length === 0) return {};
  return JSON.parse(Buffer.concat(chunks).toString("utf8"));
}

function send(response: http.ServerResponse, status: number, body: unknown): void {
  response.writeHead(status, {
    "content-type": "application/json",
    "access-control-allow-origin": "*",
    "access-control-allow-methods": "GET,POST,OPTIONS",
    "access-control-allow-headers": "content-type",
  });
  response.end(JSON.stringify(body));
}

const routes: { method: string; match: RegExp; handle: Handler }[] = [
    { method: "GET", match: /^\/products$/, handle: async (_req, res) => send(res, 200, await listProducts()) },
    {
      method: "GET",
      match: /^\/customers\/lookup$/,
      handle: async (_req, res, url) => send(res, 200, await lookupCustomer(url.searchParams.get("email") ?? "")),
    },
    {
      method: "POST",
      match: /^\/orders\/preview$/,
      handle: async (req, res) => send(res, 200, await previewOrder((await readJson(req)) as never)),
    },
    {
      method: "POST",
      match: /^\/orders$/,
      handle: async (req, res) => send(res, 201, await placeOrder((await readJson(req)) as never)),
    },
    { method: "GET", match: /^\/orders$/, handle: async (_req, res) => send(res, 200, await listOrders()) },
    {
      method: "GET",
      match: /^\/orders\/([^/]+)$/,
      handle: async (_req, res, url) => send(res, 200, await getOrder(url.pathname.split("/")[2])),
    },
    {
      method: "POST",
      match: /^\/orders\/([^/]+)\/payments$/,
      handle: async (req, res, url) => {
        const body = (await readJson(req)) as { outcome?: "success" | "failure" };
        const id = url.pathname.split("/")[2];
        send(res, 200, await payOrder(id, body.outcome === "failure" ? "failure" : "success", clockNow()));
      },
    },
    {
      method: "POST",
      match: /^\/orders\/([^/]+)\/refund$/,
      handle: async (_req, res, url) => send(res, 200, await refundOrder(url.pathname.split("/")[2], clockNow())),
    },
    {
      method: "POST",
      match: /^\/orders\/([^/]+)\/confirmation$/,
      handle: async (req, res, url) => {
        const body = (await readJson(req)) as { outcome?: "success" | "failure" };
        send(
          res,
          200,
          await simulateConfirmation(url.pathname.split("/")[2], body.outcome === "failure" ? "failure" : "success", clockNow()),
        );
      },
    },
];

function sendError(response: http.ServerResponse, error: unknown): void {
  if (error instanceof HttpError) {
    send(response, error.status, errorBody(error));
    return;
  }

  if (error instanceof SyntaxError) {
    send(response, 400, errorBody(new HttpError(400, "VALIDATION_ERROR", "The request could not be read. Check the form and try again.")));
    return;
  }

  console.error(error);
  send(response, 500, errorBody(new HttpError(500, "INTERNAL", "Something went wrong. Try the action again.")));
}

async function handle(request: http.IncomingMessage, response: http.ServerResponse): Promise<void> {
  if (request.method === "OPTIONS") {
    send(response, 204, {});
    return;
  }

  const url = new URL(request.url ?? "/", "http://localhost");
  const route = routes.find((candidate) => candidate.method === request.method && candidate.match.test(url.pathname));

  if (!route) {
    send(response, 404, errorBody(new HttpError(404, "NOT_FOUND", "That page was not found. Return to the catalog.")));
    return;
  }

  await route.handle(request, response, url);
}

export function createServer(): http.Server {
  return http.createServer(async (request, response) => {
    try {
      await handle(request, response);
    } catch (error) {
      sendError(response, error);
    }
  });
}

export async function runMaintenance(asOf = clockNow()): Promise<void> {
  await expireUnpaid(asOf);
  await deliverDueConfirmations(asOf);
}
