import { getAppConfig } from '@/server/config';
import { MockXenditProvider } from './mock-xendit';
import { XenditProvider } from './xendit';
import type { PaymentProvider } from './types';

let cachedMock: MockXenditProvider | null = null;
let cachedXendit: XenditProvider | null = null;

export function getPaymentProvider(): PaymentProvider {
  const { paymentMode } = getAppConfig();
  if (paymentMode === 'xendit_test') {
    if (!cachedXendit) cachedXendit = new XenditProvider();
    return cachedXendit;
  }
  if (!cachedMock) cachedMock = new MockXenditProvider();
  return cachedMock;
}

