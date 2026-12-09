import { ArgumentMetadata, Injectable, PipeTransform } from "@nestjs/common";
import { plainToInstance } from "class-transformer";
import { validateSync, ValidationError } from "class-validator";
import { fail } from "./http-error";

const MESSAGES: Record<string, string> = {
  EMPTY_ORDER: "Add at least one product before placing the order.",
  INVALID_QUANTITY: "Enter a whole number of at least 1 for every product.",
  DUPLICATE_PRODUCT: "Each product can appear once. Change the quantity on the existing line.",
};

@Injectable()
export class AppValidationPipe implements PipeTransform {
  transform(value: unknown, metadata: ArgumentMetadata): unknown {
    const metatype = metadata.metatype;

    if (!isDto(metatype)) return value;

    const object = plainToInstance(metatype, value);
    const errors = validateSync(object, { whitelist: false });

    if (errors.length > 0) {
      const code = firstCode(errors);
      fail(400, code, MESSAGES[code] ?? "Check the form and try again.");
    }

    return object;
  }
}

function isDto(metatype: ArgumentMetadata["metatype"]): metatype is new (...args: unknown[]) => object {
  if (!metatype) return false;

  const name = metatype.name;
  return name !== "String" && name !== "Number" && name !== "Boolean" && name !== "Object" && name !== "Array";
}

function firstCode(errors: ValidationError[]): string {
  for (const error of errors) {
    const text = error.constraints ? Object.values(error.constraints)[0] : undefined;

    if (text?.startsWith("CODE:")) return text.slice(5);

    if (error.children && error.children.length > 0) return firstCode(error.children);
  }

  return "INVALID_QUANTITY";
}
