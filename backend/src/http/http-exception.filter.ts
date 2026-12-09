import { ArgumentsHost, Catch, ExceptionFilter, HttpException } from "@nestjs/common";
import { HttpError } from "./http-error";

type ErrorBody = { status: number; code: string; message: string };

const JSON_ERROR: ErrorBody = {
  status: 400,
  code: "VALIDATION_ERROR",
  message: "The request could not be read. Check the form and try again.",
};

@Catch()
export class HttpExceptionFilter implements ExceptionFilter {
  catch(exception: unknown, host: ArgumentsHost): void {
    const response = host.switchToHttp().getResponse<{ status: (code: number) => { json: (body: unknown) => void } }>();
    const mapped = mapException(exception);
    response.status(mapped.status).json({ error: { code: mapped.code, message: mapped.message } });
  }
}

function mapException(exception: unknown): ErrorBody {
  if (exception instanceof HttpError) {
    return { status: exception.status, code: exception.code, message: exception.message };
  }

  if (exception instanceof SyntaxError) return JSON_ERROR;

  if (exception instanceof HttpException) return mapHttpException(exception);

  console.error(exception);
  return { status: 500, code: "INTERNAL", message: "Something went wrong. Try the action again." };
}

function mapHttpException(exception: HttpException): ErrorBody {
  if (exception.getStatus() === 400) return JSON_ERROR;

  if (exception.getStatus() === 404) {
    return { status: 404, code: "NOT_FOUND", message: "That page was not found. Return to the catalog." };
  }

  return { status: exception.getStatus(), code: "INTERNAL", message: exception.message };
}
