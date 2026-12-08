import { clockNow } from "../clock";
import { deliverDueConfirmations } from "./deliver";
import { expireUnpaid } from "./expire";

export async function runOnce(asOf = clockNow()): Promise<void> {
  await expireUnpaid(asOf);
  await deliverDueConfirmations(asOf);
}

if (require.main === module) {
  setInterval(() => {
    runOnce().catch((error) => console.error(error));
  }, 1000);
  console.log("worker polling every second");
}
