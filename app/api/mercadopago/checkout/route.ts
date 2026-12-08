import { openCheckout } from '../../../open-checkout';

export function POST(req: Request) {
  return openCheckout(req, false);
}
