import { readFileSync } from "fs";
import { join } from "path";
import { products } from "../../seed/data";

describe("seed catalog", () => {
  it("lists ten products across furniture and electronics with varied stock and prices", () => {
    expect(products).toHaveLength(10);

    const categories = new Set(products.map((product) => product.category));
    expect(categories.has("furniture")).toBe(true);
    expect(categories.has("electronics")).toBe(true);

    const stocks = products.map((product) => product.inStock);
    expect(new Set(stocks).size).toBeGreaterThan(3);
    expect(products.some((product) => product.inStock === 0 && !product.allowSellingWhenOutOfStock)).toBe(true);
    expect(products.some((product) => product.inStock === 0 && product.allowSellingWhenOutOfStock)).toBe(true);

    const prices = products.flatMap((product) => [product.prices.GBP, product.prices.EUR]);
    expect(prices.every((amount) => typeof amount === "number" && amount > 0)).toBe(true);
    expect(new Set(prices).size).toBe(prices.length);
  });
});

describe("screen spacing", () => {
  it("gives cards, sections, and actions padding and gaps", () => {
    const css = readFileSync(join(__dirname, "../../../frontend/src/styles.css"), "utf8");
    expect(css).toMatch(/main\s*\{[^}]*padding:\s*1\.5rem/s);
    expect(css).toMatch(/\.catalog\s*\{[^}]*display:\s*grid;[^}]*gap:\s*1rem/s);
    expect(css).toMatch(/\.card\s*\{[^}]*gap:\s*0\.75rem;[^}]*padding:\s*1rem/s);
    expect(css).toMatch(/section\s*\{[^}]*gap:\s*1rem/s);
    expect(css).toMatch(/\.row\s*\{[^}]*gap:\s*0\.75rem/s);
  });
});