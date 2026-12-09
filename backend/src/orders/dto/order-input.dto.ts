import { Type } from "class-transformer";
import { IsOptional, IsString, Validate, ValidatorConstraint, ValidatorConstraintInterface } from "class-validator";

type LineInput = { productId?: string; quantity?: number };

@ValidatorConstraint({ name: "orderLines", async: false })
export class OrderLinesRule implements ValidatorConstraintInterface {
  private code = "INVALID_QUANTITY";

  validate(lines: LineInput[]): boolean {
    this.code = lineCode(lines);
    return this.code === "";
  }

  defaultMessage(): string {
    return `CODE:${this.code}`;
  }
}

function lineCode(lines: LineInput[]): string {
  if (!Array.isArray(lines) || lines.length === 0) return "EMPTY_ORDER";

  const seen = new Set<string>();

  for (const line of lines) {
    if (!line || !Number.isInteger(line.quantity) || (line.quantity as number) < 1) return "INVALID_QUANTITY";

    const productId = line.productId ?? "";

    if (seen.has(productId)) return "DUPLICATE_PRODUCT";

    seen.add(productId);
  }

  return "";
}

export class OrderLineDto {
  @IsString()
  productId!: string;

  @Type(() => Number)
  quantity!: number;
}

export class OrderInputDto {
  @IsString()
  email!: string;

  @IsOptional()
  @IsString()
  couponCode?: string;

  @Type(() => OrderLineDto)
  @Validate(OrderLinesRule)
  lines!: OrderLineDto[];
}
