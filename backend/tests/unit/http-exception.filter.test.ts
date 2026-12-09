import { ArgumentsHost } from "@nestjs/common";
import { HttpExceptionFilter } from "../../src/http/http-exception.filter";
import { HttpError } from "../../src/http/http-error";

function capture() {
  const json = jest.fn();
  const status = jest.fn(() => ({ json }));
  const host = { switchToHttp: () => ({ getResponse: () => ({ status }) }) } as unknown as ArgumentsHost;
  return { host, status, json };
}

describe("http exception filter", () => {
  const filter = new HttpExceptionFilter();

  it("keeps the error code and message from an HttpError", () => {
    const { host, status, json } = capture();
    filter.catch(new HttpError(404, "ORDER_NOT_FOUND", "That order was not found. Return to the order list."), host);
    expect(status).toHaveBeenCalledWith(404);
    expect(json).toHaveBeenCalledWith({
      error: { code: "ORDER_NOT_FOUND", message: "That order was not found. Return to the order list." },
    });
  });

  it("returns VALIDATION_ERROR when the JSON cannot be read", () => {
    const { host, status, json } = capture();
    filter.catch(new SyntaxError("Unexpected token"), host);
    expect(status).toHaveBeenCalledWith(400);
    expect(json).toHaveBeenCalledWith({
      error: {
        code: "VALIDATION_ERROR",
        message: "The request could not be read. Check the form and try again.",
      },
    });
  });
});
