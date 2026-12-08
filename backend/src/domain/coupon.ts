export type CouponCategory = "furniture" | "electronics" | null;

export type Coupon = {
  code: string;
  expired: boolean;
  discountPercentage: number;
  category: CouponCategory;
};

export type CouponLine = {
  category: CouponCategory;
};

export type CouponAccepted = {
  ok: true;
  percentageFor: (line: CouponLine) => number;
  coupon: Coupon;
};

export type CouponRejected = {
  ok: false;
  code: string;
  message: string;
};

export type CouponDecision = CouponAccepted | CouponRejected;

function percentageForCoupon(coupon: Coupon): (line: CouponLine) => number {
  return (line) => {
    if (coupon.category === null) return coupon.discountPercentage;

    return line.category === coupon.category ? coupon.discountPercentage : 0;
  };
}

export function evaluateCoupon(coupon: Coupon | undefined, lines: CouponLine[]): CouponDecision {
  if (!coupon) {
    return { ok: true, coupon: { code: "", expired: false, discountPercentage: 0, category: null }, percentageFor: () => 0 };
  }

  if (coupon.expired) {
    return { ok: false, code: "COUPON_EXPIRED", message: "That discount code has expired. Remove it or enter a current code." };
  }

  if (!Number.isInteger(coupon.discountPercentage) || coupon.discountPercentage < 0 || coupon.discountPercentage > 100) {
    return {
      ok: false,
      code: "COUPON_INVALID_PERCENTAGE",
      message: "That discount code has a percentage outside 0 through 100. Choose another code.",
    };
  }

  const percentageFor = percentageForCoupon(coupon);

  if (!lines.some((line) => percentageFor(line) > 0)) {
    return {
      ok: false,
      code: "COUPON_NO_ELIGIBLE_LINES",
      message: "That discount code does not apply to any product in this order. Remove it or change the products.",
    };
  }

  return { ok: true, coupon, percentageFor };
}

export function findCoupon(coupons: Coupon[], rawCode: string): Coupon | undefined {
  const code = rawCode.trim();
  return coupons.find((coupon) => coupon.code === code);
}
